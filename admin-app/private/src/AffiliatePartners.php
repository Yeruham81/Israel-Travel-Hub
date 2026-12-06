<?php
declare(strict_types=1);
namespace ITH\Admin;
use PDO;
use DateTimeImmutable;
use DateTimeZone;
use RuntimeException;

function affiliate_partner_categories(): array {
    return ['accommodation'=>'Accommodation','tours'=>'Tours & activities','transfers'=>'Transfers','cars'=>'Car rental','connectivity'=>'Connectivity','other'=>'Other'];
}
function affiliate_partner_options(array $query): array {
    $pick=static fn($key,$allowed,$default)=>in_array($query[$key]??null,$allowed,true)?$query[$key]:$default;
    $q=$query['partner']??'';
    return ['network'=>$pick('network',['all','tp','awin','cj'],'all'),
        'category'=>$pick('category',array_merge(['all'],array_keys(affiliate_partner_categories())),'all'),
        'sort'=>$pick('sort',['clicks','actions','commission','pending','cancelled','epc','name'],'clicks'),
        'partner'=>is_string($q)&&preg_match('/^[A-Za-z0-9 .&_-]{0,80}$/D',$q)?trim($q):''];
}
// Verified campaign IDs from the existing site's widgets and tracking URLs.
// Other names may be added by the owner, never inferred from opaque IDs.
function affiliate_partner_catalog(?string $file=null): array {
    $out=['tp'=>[
        '84'=>['name'=>'Booking.com','category'=>'accommodation'],
        '104'=>['name'=>'Agoda','category'=>'accommodation'],
        '108'=>['name'=>'GetYourGuide','category'=>'tours'],
        '117'=>['name'=>'DiscoverCars','category'=>'cars'],
        '541'=>['name'=>'Airalo','category'=>'connectivity'],
    ],'awin'=>[]];
    $file??=dirname(__DIR__).'/affiliate-partners.json';
    if (!file_exists($file)&&!is_link($file)) return $out;
    if (is_link($file)||!is_file($file)||!is_readable($file)) throw new RuntimeException('invalid_partner_catalog');
    $raw=@file_get_contents($file,false,null,0,65537);
    if (!is_string($raw)||strlen($raw)>65536) throw new RuntimeException('invalid_partner_catalog');
    $data=json_decode($raw,true,8,JSON_THROW_ON_ERROR);
    if (!is_array($data)||!array_is_list($data)||count($data)>500) throw new RuntimeException('invalid_partner_catalog');
    $seen=[];
    foreach ($data as $item) {
        if (!is_array($item)||count($item)!==4||!in_array($item['network']??null,['tp','awin'],true)
            ||!is_string($item['id']??null)||!is_string($item['name']??null)
            ||!preg_match('/^[A-Za-z0-9][A-Za-z0-9 .&+()_-]{0,79}$/D',$item['name'])
            ||!is_string($item['category']??null)||!isset(affiliate_partner_categories()[$item['category']])) throw new RuntimeException('invalid_partner_catalog');
        $id=affiliate_detail_id($item['id']);$network=$item['network'];$key=$network.':'.$id;
        if (isset($seen[$key])) throw new RuntimeException('invalid_partner_catalog');
        $seen[$key]=true;
        $out[$network][$id]=['name'=>$item['name'],'category'=>$item['category']];
    }
    return $out;
}
function affiliate_partner_label(array $catalog,string $source,string $id): array {
    $network=$source==='tp-detail'?'tp':'awin';
    return $catalog[$network][$id]??['name'=>($network==='tp'?'Campaign ':'Advertiser ').$id,'category'=>'other'];
}
function affiliate_partner_merge(array $left,array $right): array {
    foreach ($right as $key=>$value) {
        if (is_array($value)) $left[$key]=affiliate_partner_merge($left[$key]??[],$value);
        else $left[$key]=analytics_cj_decimal_add($left[$key]??'0',(string)$value);
    }
    return $left;
}
// Only aggregate daily snapshots from a single configured source/property.
// The caller streams the rows; a partner's missing day is not a measured zero.
function affiliate_partner_summary(string $source,iterable $rows,int $expected): array {
    $out=['days'=>$expected,'data'=>0,'empty'=>0,'missing'=>$expected,'partners'=>[]];
    $seen=[];
    foreach ($rows as $row) {
        $day=$row['report_date'];
        if (isset($seen[$day])) throw new RuntimeException('invalid_metrics');
        $seen[$day]=true;
        if ($row['status']==='empty') {$out['empty']++;continue;}
        if ($row['status']!=='data') throw new RuntimeException('invalid_metrics');
        $m=analytics_metrics($source,json_decode($row['metrics_json'],true,32,JSON_THROW_ON_ERROR));
        $out['data']++;
        $daily=[];
        foreach ($m['rows'] as $item) {
            $id=$item['partner_id'];
            $daily[$id]=affiliate_partner_merge($daily[$id]??[],$item['metrics']);
        }
        foreach ($daily as $id=>$metrics) {
            if (!isset($out['partners'][$id])) {
                if (count($out['partners'])>=10000) throw new RuntimeException('invalid_metrics');
                $out['partners'][$id]=['id'=>(string)$id,'days'=>0,'totals'=>[]];
            }
            $out['partners'][$id]['days']++;
            $out['partners'][$id]['totals']=affiliate_partner_merge($out['partners'][$id]['totals'],$metrics);
        }
    }
    $out['missing']=max(0,$expected-$out['data']-$out['empty']);
    return $out;
}
function affiliate_partner_load(PDO $pdo,array $sources,string $from,string $to,DateTimeImmutable $now): array {
    $q=$pdo->prepare('SELECT report_date,status,metrics_json FROM admin_analytics_daily WHERE source=? AND property_key=? AND report_date BETWEEN ? AND ? ORDER BY report_date');
    $out=[];
    foreach ($sources as [$source,$property]) {
        if (!in_array($source,affiliate_detail_sources(),true)) continue;
        analytics_identity($source,$property,$from);analytics_identity($source,$property,$to);
        $end=min($to,$now->setTimezone(analytics_zone($source))->format('Y-m-d'));
        $days=$end<$from?0:count(analytics_chart_dates($from,$end));
        $q->execute([$source,$property,$from,$end]);
        $rows=(static function()use($q){while (($r=$q->fetch(PDO::FETCH_ASSOC))!==false) yield $r;})();
        $out[]=['source'=>$source,'property'=>$property,'label'=>analytics_dashboard_label($source,$property),'summary'=>affiliate_partner_summary($source,$rows,$days)];
        $q->closeCursor();
    }
    return $out;
}
function affiliate_partner_value(array $partner,string $source,string $sort,bool $complete): ?string {
    $m=$partner['totals'];
    if ($source==='tp-detail') return match($sort) {
        'clicks'=>$m['redirects_count']??null,
        'actions'=>affiliate_overview_sum($m['paid_actions_count']??null,$m['processing_actions_count']??null,$m['cancelled_actions_count']??null),
        'commission'=>$m['paid_profit_usd_sum']??null,
        'pending'=>$m['processing_profit_usd_sum']??null,
        'cancelled'=>$m['cancelled_actions_count']??null,
        'epc'=>$complete?affiliate_overview_ratio($m['paid_profit_usd_sum']??null,$m['redirects_count']??null):null,
        default=>null,
    };
    if ($source==='awin-partner-detail') return $sort==='clicks'?($m['clicks']??null):null;
    // Currency amounts never rank against amounts in another currency.
    return match($sort) {
        'actions'=>affiliate_overview_sum($m['pending_count']??null,$m['approved_count']??null,$m['declined_count']??null,$m['deleted_count']??null),
        'pending'=>$m['pending_count']??null,'cancelled'=>$m['declined_count']??null,
        default=>null,
    };
}
function affiliate_partner_rows(array $entry,array $catalog,array $options): array {
    $source=$entry['source'];$summary=$entry['summary'];
    $out=[];
    foreach ($summary['partners'] as $p) {
        $info=affiliate_partner_label($catalog,$source,$p['id']);
        if ($options['category']!=='all'&&$info['category']!==$options['category']) continue;
        if ($options['partner']!==''&&stripos($info['name'].' '.$p['id'],$options['partner'])===false) continue;
        $p+=$info;
        $p['complete']=$summary['data']===$summary['days']&&$p['days']===$summary['days'];
        $p['sort_value']=affiliate_partner_value($p,$source,$options['sort'],$p['complete']);
        $out[]=$p;
    }
    usort($out,static function($a,$b)use($options){
        if ($options['sort']!=='name') {
            if (($a['sort_value']===null)!==($b['sort_value']===null)) return $a['sort_value']===null?1:-1;
            if ($a['sort_value']!==null&&$b['sort_value']!==null) {
                $c=(float)$b['sort_value']<=>(float)$a['sort_value'];
                if ($c!==0) return $c;
            }
        }
        return strcasecmp($a['name'],$b['name'])?:strcmp($a['id'],$b['id']);
    });
    return $out;
}
function affiliate_partner_cell(?string $value,string $suffix=''): string {
    return $value===null?'—':analytics_dashboard_number($value).$suffix;
}
function render_affiliate_partner_table(array $entry,array $catalog,array $options,?array $previous,bool $comparable): void {
    $source=$entry['source'];$s=$entry['summary'];$rows=affiliate_partner_rows($entry,$catalog,$options);
    ?><section class="panel analytics-breakdown-table"><div class="panel-heading"><h2><?=escape($entry['label'])?></h2></div>
    <p class="report-coverage"><?=escape(affiliate_overview_coverage($entry))?> · <?=count($rows)?> matching partners</p>
    <?php if ($source==='tp-detail'): ?><p class="small-muted">Website project · USD. EPC requires complete partner-day coverage.</p>
    <?php elseif ($source==='awin-partner-detail'): ?><p class="small-muted">Publisher traffic in this region only. Do not combine with account-wide transaction rates.</p>
    <?php else: ?><p class="small-muted">Publisher-wide transactions, not verified website-only. Commission amounts retain original currencies; commission sorting is not applicable across currencies.</p><?php endif;
    if (!$rows): ?><p class="empty-state">No matching partner data in this period.</p></section><?php return;endif; ?>
    <div class="table-scroll"><table><thead><tr><th>Partner</th><th>Category</th><th>Reported days</th>
    <?php if ($source==='tp-detail'): ?><th>Redirects</th><th>Actions</th><th>Paid profit · USD</th><th>Processing profit · USD</th><th>Cancelled</th><th>EPC · USD</th>
    <?php elseif ($source==='awin-partner-detail'): ?><th>Clicks</th><th>Impressions</th>
    <?php else: ?><th>Approved</th><th>Pending</th><th>Declined</th><th>Deleted</th><th>Commission by currency</th><?php endif; ?>
    </tr></thead><tbody><?php foreach (array_slice($rows,0,100) as $p): $m=$p['totals'];$old=$previous['summary']['partners'][$p['id']]??null;
        $delta=$comparable&&$p['complete']&&$old&&$old['days']===$s['days']?analytics_overview_delta(affiliate_partner_value($p,$source,$options['sort'],true),affiliate_partner_value($old,$source,$options['sort'],true)):null; ?>
        <tr><td><strong><?=escape($p['name'])?></strong><br><small><?=escape($p['id'])?></small><?php if ($delta!==null): ?><br><small><?=escape($delta)?> <?=escape($options['sort'])?> vs. previous</small><?php endif; ?></td>
        <td><?=escape(affiliate_partner_categories()[$p['category']])?></td><td><?=$p['days']?>/<?=$s['days']?></td>
        <?php if ($source==='tp-detail'):
            foreach (['clicks','actions','commission','pending','cancelled','epc'] as $metric): ?><td><?=escape(affiliate_partner_cell(affiliate_partner_value($p,$source,$metric,$p['complete'])))?></td><?php endforeach;
        elseif ($source==='awin-partner-detail'): ?><td><?=escape(affiliate_partner_cell($m['clicks']??null))?></td><td><?=escape(affiliate_partner_cell($m['impressions']??null))?></td>
        <?php else: foreach (['approved','pending','declined','deleted'] as $state): ?><td><?=escape(affiliate_partner_cell($m[$state.'_count']??null))?></td><?php endforeach; ?>
        <td><?php foreach ($m['commission_by_currency']??[] as $currency=>$states): ?><details><summary><?=escape($currency.' · '.affiliate_partner_cell($states['approved']??null).' approved')?></summary><?php foreach ($states as $state=>$amount): ?><div><?=escape(ucfirst($state).': '.affiliate_partner_cell($amount))?></div><?php endforeach; ?></details><?php endforeach; ?></td>
        <?php endif; ?></tr><?php endforeach; ?></tbody></table></div>
    <?php if (count($rows)>100): ?><p class="small-muted">Showing first 100 matches. Search by name or ID to find another partner.</p><?php endif; ?></section><?php
}
function render_affiliate_partners(PDO $pdo,array $sources,string $from,string $to,?array $compare,array $options,DateTimeImmutable $now): void {
    $entries=affiliate_partner_load($pdo,$sources,$from,$to,$now);
    $previous=$compare?affiliate_partner_load($pdo,$sources,$compare[0],$compare[1],$now):[];
    try {$catalog=affiliate_partner_catalog();} catch (\Throwable $e) {$catalog=['tp'=>[],'awin'=>[]];echo '<p class="small-muted">Partner name catalog unavailable; showing verified report IDs.</p>';}
    ?><section class="panel"><div class="panel-heading"><h2>Partner performance</h2></div>
    <form class="analytics-filters" method="get" action="/admin/">
      <?php foreach (['page'=>'affiliate','section'=>'partners','from'=>$from,'to'=>$to,'compare'=>$options['compare'],'grain'=>$options['grain']] as $k=>$v): ?><input type="hidden" name="<?=escape($k)?>" value="<?=escape($v)?>"><?php endforeach; ?>
      <label>Network<select name="network"><?php foreach (['all'=>'All','tp'=>'Travelpayouts','awin'=>'Awin','cj'=>'CJ Affiliate'] as $k=>$v): ?><option value="<?=escape($k)?>" <?=$options['network']===$k?'selected':''?>><?=escape($v)?></option><?php endforeach; ?></select></label>
      <label>Category<select name="category"><?php foreach (['all'=>'All']+affiliate_partner_categories() as $k=>$v): ?><option value="<?=escape($k)?>" <?=$options['category']===$k?'selected':''?>><?=escape($v)?></option><?php endforeach; ?></select></label>
      <label>Sort<select name="sort"><?php foreach (['clicks'=>'Clicks','actions'=>'Actions / transactions','commission'=>'Paid profit (TP)','pending'=>'Processing / pending','cancelled'=>'Cancelled / declined','epc'=>'EPC (TP)','name'=>'Name'] as $k=>$v): ?><option value="<?=escape($k)?>" <?=$options['sort']===$k?'selected':''?>><?=escape($v)?></option><?php endforeach; ?></select></label>
      <label>Partner or ID<input name="partner" maxlength="80" value="<?=escape($options['partner'])?>"></label><button class="secondary" type="submit">Apply</button>
    </form><p class="small-muted">Only saved reports are read. A missing partner row is not evidence of zero activity. Names without a verified mapping appear as IDs. Incomplete periods and provisional recent dates do not show comparison changes.</p></section><?php
    $stable=$to<$now->setTimezone(new DateTimeZone('Asia/Jerusalem'))->modify('-1 day')->format('Y-m-d');
    $days=count(analytics_chart_dates($from,$to));
    foreach (['tp'=>['tp-detail'],'awin'=>['awin-partner-detail','awin-sales-detail']] as $network=>$kinds) {
        if (!in_array($options['network'],['all',$network],true)) continue;
        $selected=array_values(array_filter($entries,static fn($e)=>in_array($e['source'],$kinds,true)));
        if (!$selected) { ?><section class="panel"><h2><?=escape($network==='tp'?'Travelpayouts':'Awin')?></h2><p class="empty-state">Detailed collection is not enabled. Existing network totals remain available in Overview.</p></section><?php continue; }
        foreach ($selected as $entry) {
            $old=affiliate_overview_previous($previous,$entry);
            $comparable=$stable&&$compare&&affiliate_overview_complete($entry,$days)&&affiliate_overview_complete($old,$days);
            render_affiliate_partner_table($entry,$catalog,$options,$old,$comparable);
        }
    }
    if (in_array($options['network'],['all','cj'],true)): ?><section class="panel"><h2>CJ Affiliate</h2><p class="small-muted">Advertiser-level reporting is not collected. Existing website commission totals, if enabled, remain in Overview.</p></section><?php endif;
}
