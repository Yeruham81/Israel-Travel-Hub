<?php
declare(strict_types=1);
namespace ITH\Admin;

use PDO;
use DateTimeImmutable;
use RuntimeException;

require_once __DIR__.'/ConsentDashboard.php';

const CONSENT_LOG_SIZES=[25,50,100];
const CONSENT_LOG_EXPORT_LIMIT=10000;

function consent_log_can_export(array $user): bool {
    return in_array($user['role']??null,['owner','admin'],true)&&empty($user['must_change_password']);
}

function consent_log_filters(array $query): array {
    $f=[];
    $options=[
        'choice'=>array_merge(['','unknown'],array_keys(CONSENT_ACTIONS)),
        'event_type'=>array_merge(['','unknown'],array_keys(CONSENT_TYPES)),
        'category'=>array_merge([''],array_keys(CONSENT_METRICS)),
        'decision'=>['','granted','denied','withdrawn'],
        'sort'=>['newest','oldest'],
    ];
    foreach ($options as $key=>$values) {
        $value=$query[$key]??($key==='sort'?'newest':'');
        if (!is_string($value)||!in_array($value,$values,true)) throw new RuntimeException('Invalid consent log filter.');
        $f[$key]=$value;
    }
    if (($f['category']==='')!==($f['decision']==='')) throw new RuntimeException('Select both a category and a decision.');
    foreach (['policy'=>32,'q'=>150] as $key=>$max) {
        $value=$query[$key]??'';
        if (!is_string($value)||strlen($value)>$max) throw new RuntimeException('Invalid consent log filter.');
        if ($value!==''&&!preg_match($key==='policy'?'/^[a-zA-Z0-9_.-]+$/D':'~^[a-zA-Z0-9/-]+$~D',$value)) throw new RuntimeException('Invalid consent log search.');
        $f[$key]=$value;
    }
    $size=$query['size']??'50';
    $page=$query['p']??'1';
    if (!is_scalar($size)||!in_array((string)$size,['25','50','100'],true)||!is_scalar($page)||!preg_match('/^[1-9][0-9]{0,8}$/D',(string)$page)) throw new RuntimeException('Invalid consent log pagination.');
    $f['size']=(int)$size;$f['p']=(int)$page;
    return $f;
}

function consent_log_where(array $range,array $f): array {
    $parts=['recorded_at>=?','recorded_at<?'];$params=[$range['start'],$range['end']];
    foreach (['choice'=>'consent_action','event_type'=>'event_type'] as $key=>$column) {
        if ($f[$key]==='unknown') $parts[]=$column.' IS NULL';
        elseif ($f[$key]!=='') {$parts[]=$column.'=?';$params[]=$f[$key];}
    }
    if ($f['policy']!=='') {$parts[]='policy_version=?';$params[]=$f['policy'];}
    // Legacy rows predate the public-sitemap privacy restriction. Do not search or disclose their paths.
    if ($f['q']!=='') {$parts[]='consent_action IS NOT NULL AND source_path LIKE ?';$params[]='%'.$f['q'].'%';}
    if ($f['category']!=='') {
        $column=$f['category'];
        if (!isset(CONSENT_METRICS[$column])) throw new RuntimeException('Invalid category.');
        if ($f['decision']==='withdrawn') {
            $bit=1<<array_search($column,array_keys(CONSENT_METRICS),true);
            $parts[]="event_type='withdrawal' AND (revoked_mask & ?)<>0";$params[]=$bit;
        } else {
            $parts[]=$column.'=?';$params[]=$f['decision']==='granted'?1:0;
        }
    }
    return [implode(' AND ',$parts),$params];
}

function consent_log_total(PDO $pdo,array $range,array $f): int {
    [$where,$params]=consent_log_where($range,$f);
    $q=$pdo->prepare('SELECT COUNT(*) FROM admin_consent_events WHERE '.$where);$q->execute($params);
    return (int)$q->fetchColumn();
}

function consent_log_rows(PDO $pdo,array $range,array $f,int $limit,int $offset=0): array {
    if ($limit<1||$limit>CONSENT_LOG_EXPORT_LIMIT+1||$offset<0) throw new RuntimeException('Invalid consent log bounds.');
    [$where,$params]=consent_log_where($range,$f);
    $dir=$f['sort']==='oldest'?'ASC':'DESC';
    $sql='SELECT policy_version,analytics,external_content,marketing,advertising,consent_action,event_type,revoked_mask,
        CASE WHEN consent_action IS NOT NULL THEN source_path ELSE NULL END AS source_path,recorded_at
        FROM admin_consent_events WHERE '.$where.' ORDER BY recorded_at '.$dir.',id '.$dir.' LIMIT '.$limit.' OFFSET '.$offset;
    $q=$pdo->prepare($sql);$q->execute($params);
    return $q->fetchAll(PDO::FETCH_ASSOC);
}

function consent_log_page(PDO $pdo,array $range,array $f): array {
    $total=consent_log_total($pdo,$range,$f);
    $pages=max(1,(int)ceil($total/$f['size']));
    $page=min($f['p'],$pages);
    return ['total'=>$total,'pages'=>$pages,'page'=>$page,'rows'=>consent_log_rows($pdo,$range,$f,$f['size'],($page-1)*$f['size'])];
}

function consent_log_url(array $range,array $f,array $overrides=[]): string {
    return '/admin/?'.http_build_query(array_replace(['page'=>'consents','range'=>'custom','from'=>$range['from'],'to'=>$range['to'],'consent_open'=>'log'],$f,$overrides),'','&',PHP_QUERY_RFC3986).'#consent-log';
}

function consent_log_revoked(array $r): string {
    if ($r['event_type']!=='withdrawal'||$r['revoked_mask']===null) return '';
    $labels=[]; $i=0;
    foreach (CONSENT_METRICS as $label) {if (((int)$r['revoked_mask']&(1<<$i))!==0) $labels[]=$label;$i++;}
    return implode(', ',$labels);
}

function consent_log_values(array $r): array {
    $values=[israel_time($r['recorded_at']),CONSENT_ACTIONS[$r['consent_action']]??'Unknown',
        CONSENT_TYPES[$r['event_type']]??'Unknown',$r['policy_version']];
    foreach (array_keys(CONSENT_METRICS) as $key) $values[]=(int)$r[$key]===1?'Granted':'Denied';
    $values[]=consent_log_revoked($r);
    $values[]=$r['source_path']??'';
    return $values;
}
function consent_log_csv_cell(mixed $value): string {
    $s=(string)($value??'');
    return preg_match('/^(?:[\p{Z}\p{C}\s]*[=+\-@]|[\t\r\n])/u',$s)===1?"'".$s:$s;
}
function write_consent_log_csv($stream,array $rows): int {
    fwrite($stream,"\xEF\xBB\xBF");
    fputcsv($stream,['Date (Israel time)','Choice','Event type','Policy version','Analytics','External content','Booking widgets','Advertising','Withdrawn categories','Source page'],',','"','');
    foreach ($rows as $r) fputcsv($stream,array_map(__NAMESPACE__.'\\consent_log_csv_cell',consent_log_values($r)),',','"','');
    return count($rows);
}

function consent_log_export_rows(PDO $pdo,array $user,array $range,array $filters): array {
    if (!consent_log_can_export($user)) throw new RuntimeException('Only the owner or an administrator may export consent events.');
    $rows=consent_log_rows($pdo,$range,$filters,CONSENT_LOG_EXPORT_LIMIT+1);
    if (count($rows)>CONSENT_LOG_EXPORT_LIMIT) throw new RuntimeException('More than 10,000 events match. Select a narrower period or filter before exporting.');
    return $rows;
}
function export_consent_log(array $user,array $query): never {
    require_permission($user,'consents');
    try {
        $range=consent_dashboard_range($query,new DateTimeImmutable('now'));
        $f=consent_log_filters($query);
        $rows=consent_log_export_rows(db(),$user,$range,$f);
    } catch (RuntimeException $e) {
        // Database exception text is never exposed.
        http_response_code($e instanceof \PDOException?503:400);
        header('Content-Type: text/plain; charset=utf-8');
        echo $e instanceof \PDOException?'Consent export temporarily unavailable.':$e->getMessage();exit;
    }
    audit((int)$user['id'],'export','consents',null,['count'=>count($rows)]);
    session_write_close();
    header('Content-Type: text/csv; charset=utf-8');
    header('Content-Disposition: attachment; filename="consent-log-'.$range['from'].'-'.$range['to'].'.csv"');
    header('Cache-Control: private, no-store, max-age=0');
    $stream=fopen('php://output','wb');
    write_consent_log_csv($stream,$rows);fclose($stream);exit;
}

function render_consent_log(array $user,array $range,array $query): void {
    require_permission($user,'consents');
    try {$f=consent_log_filters($query);}
    catch (RuntimeException $e) {render_admin_notice($e->getMessage(),'error');$f=consent_log_filters([]);}
    ?><details class="panel consent-log job-fold" id="consent-log" <?=($query['consent_open']??null)==='log'?'open':''?>><summary><h2>Consent log</h2><span class="job-fold-meta">Selected period</span></summary><div class="job-fold-body">
    <form class="consent-log-filters audit-filters" action="/admin/#consent-log" method="get">
    <input type="hidden" name="page" value="consents"><input type="hidden" name="range" value="custom"><input type="hidden" name="consent_open" value="log">
    <input type="hidden" name="from" value="<?=escape($range['from'])?>"><input type="hidden" name="to" value="<?=escape($range['to'])?>">
    <?php foreach ([
        'choice'=>['Choice',[''=>'All choices']+CONSENT_ACTIONS+['unknown'=>'Unknown / legacy']],
        'event_type'=>['Event type',[''=>'All events']+CONSENT_TYPES+['unknown'=>'Unknown / legacy']],
        'category'=>['Category',[''=>'Any category']+CONSENT_METRICS],
        'decision'=>['Decision',[''=>'Any decision','granted'=>'Granted','denied'=>'Denied','withdrawn'=>'Withdrawn']],
        'sort'=>['Order',['newest'=>'Newest first','oldest'=>'Oldest first']],
        'size'=>['Rows per page',['25'=>'25','50'=>'50','100'=>'100']],
    ] as $key=>[$label,$options]): ?>
        <label><?=escape($label)?><select name="<?=escape($key)?>"><?php foreach ($options as $value=>$name): ?>
        <option value="<?=escape((string)$value)?>"<?=(string)$f[$key]===(string)$value?' selected':''?>><?=escape($name)?></option><?php endforeach; ?></select></label>
    <?php endforeach; ?>
    <label>Policy version<input name="policy" maxlength="32" value="<?=escape($f['policy'])?>" placeholder="All versions"></label>
    <label>Source page<input name="q" maxlength="150" value="<?=escape($f['q'])?>" placeholder="Search path"></label>
    <div class="consent-log-actions"><button class="secondary" type="submit">Apply filters</button><a href="<?=escape(consent_log_url($range,consent_log_filters([])))?>">Clear</a></div>
    </form>
    <p class="small-muted">Log filters apply only to this table.</p>
    <?php try {$result=consent_log_page(db(),$range,$f);}
    catch (\Throwable $e) {error_log('ITH consent log read failed.');render_admin_notice('Consent log is temporarily unavailable.','error');echo '</div></details>';return;}
    $rows=$result['rows'];$page=$result['page'];$pages=$result['pages'];$total=$result['total'];
    if (!$rows): ?><p class="empty-state">No consent events match the selected filters.</p>
    <?php else: ?><div class="table-scroll"><table class="consent-log-table"><thead><tr><th>Date · Israel time</th><th>Choice</th><th>Event type</th><th>Policy</th><?php foreach (CONSENT_METRICS as $label): ?><th><?=escape($label)?></th><?php endforeach; ?><th>Withdrawn categories</th><th>Source page</th></tr></thead><tbody>
    <?php foreach ($rows as $r): $v=consent_log_values($r); ?><tr>
        <?php foreach ($v as $i=>$value): ?><td><?php if ($i>=4&&$i<=7): ?><span class="status consent-decision-<?=$value==='Granted'?'granted':'denied'?>"><?=escape($value)?></span><?php else: ?><?=escape((string)($value===''?'—':$value))?><?php endif; ?></td><?php endforeach; ?>
    </tr><?php endforeach; ?></tbody></table></div><?php endif; ?>
    <div class="audit-pagination"><div><span class="small-muted"><?php if ($total): ?>Showing <?=number_format(($page-1)*$f['size']+1)?>–<?=number_format(($page-1)*$f['size']+count($rows))?> of <?=number_format($total)?><?php else: ?>0 matching events<?php endif; ?></span>
    <?php if ($page>1): ?><a href="<?=escape(consent_log_url($range,$f,['p'=>$page-1]))?>">Previous</a><?php endif; ?>
    <span>Page <?=$page?> / <?=$pages?></span>
    <?php if ($page<$pages): ?><a href="<?=escape(consent_log_url($range,$f,['p'=>$page+1]))?>">Next</a><?php endif; ?></div>
    <?php if (consent_log_can_export($user)): ?><a href="<?=escape(consent_log_url($range,$f,['export'=>'consent-csv','p'=>1]))?>">Export filtered CSV</a><?php endif; ?></div>
    </div></details><?php
}
