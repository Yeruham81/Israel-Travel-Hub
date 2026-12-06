<?php
declare(strict_types=1);
namespace ITH\Admin;
use PDO;
use DateTimeImmutable;
use DateTimeZone;
use RuntimeException;

function affiliate_data_sources(array $sources): array {
    return array_values(array_filter($sources,static fn($s)=>in_array($s[0],array_merge(['tp-stats','tp-finance','tp-payouts','awin-performance','awin-transactions','cj'],affiliate_detail_sources()),true)));
}
function affiliate_data_filter(array $sources,mixed $selected): array {
    $sources=affiliate_data_sources($sources);
    if ($selected===null||$selected==='all') return $sources;
    if (!is_string($selected)||!in_array($selected,array_merge(['tp-stats','tp-finance','tp-payouts','awin-performance','awin-transactions','cj'],affiliate_detail_sources()),true)) throw new RuntimeException('Invalid affiliate source.');
    return array_values(array_filter($sources,static fn($s)=>$s[0]===$selected));
}
function affiliate_data_coverage(PDO $pdo,array $sources,string $from,string $to,DateTimeImmutable $now): array {
    $q=$pdo->prepare("SELECT status,COUNT(*) n,MAX(report_date) latest,MAX(collected_at) updated FROM admin_analytics_daily WHERE source=? AND property_key=? AND report_date BETWEEN ? AND ? GROUP BY status");
    $last=$pdo->prepare("SELECT status,report_date,error_code,started_at,finished_at FROM admin_analytics_runs WHERE source=? AND property_key=? AND report_date BETWEEN ? AND ? ORDER BY id DESC LIMIT 1");
    $out=[];
    foreach(affiliate_data_sources($sources) as [$source,$property]) {
        $today=$now->setTimezone(analytics_zone($source))->format('Y-m-d');
        $end=min($today,$to);
        $n=$end<$from?0:count(analytics_chart_dates($from,$end));
        $q->execute([$source,$property,$from,$end]);$data=0;$empty=0;$latest=null;$updated=null;
        foreach($q->fetchAll(PDO::FETCH_ASSOC) as $r) {
            if($r['status']==='data') {$data=(int)$r['n'];$latest=$r['latest'];}
            elseif($r['status']==='empty') $empty=(int)$r['n'];
            $updated=max($updated??'',(string)$r['updated']);
        }
        $last->execute([$source,$property,$from,$end]);
        $out[]=['source'=>$source,'label'=>analytics_dashboard_label($source,$property),'days'=>$n,'data'=>$data,'empty'=>$empty,'missing'=>max(0,$n-$data-$empty),'latest'=>$latest,'updated'=>$updated?:null,'last'=>$last->fetch(PDO::FETCH_ASSOC)?:null,'snapshot_only'=>$source==='tp-finance'];
    }
    return $out;
}
function render_affiliate_data_status(PDO $pdo,array $sources,string $from,string $to,DateTimeImmutable $now): void {
    $coverage=affiliate_data_coverage($pdo,$sources,$from,$to,$now);
    $enabled=array_column($coverage,'source');
    ?><section class="panel"><div class="panel-heading"><h2>Affiliate collection coverage</h2><a href="/admin/?page=jobs">Automation &amp; logs</a></div>
    <p class="small-muted">Selected dates: <?=escape($from.' – '.$to)?> · Scheduled collection 04:00 / 16:00 UTC. Provider-local dates may differ. Recent reports may be provisional.</p>
    <div class="table-scroll"><table><thead><tr><th>Source</th><th>Covered days</th><th>Data</th><th>Empty</th><th>Missing</th><th>Latest data date</th><th>Last saved</th><th>Latest attempt in range</th></tr></thead><tbody>
    <?php foreach($coverage as $r): ?><tr><td><?=escape($r['label'])?><?php if($r['snapshot_only']): ?><br><small>Account snapshot only</small><?php endif; ?></td><td><?=$r['data']+$r['empty']?> / <?=$r['days']?></td><td><?=$r['data']?></td><td><?=$r['empty']?></td><td><?=$r['missing']?><?php if($r['snapshot_only']): ?><br><small>Past snapshots cannot be recovered</small><?php endif; ?></td><td><?=escape($r['latest']??'—')?></td><td><?=escape(israel_time($r['updated']))?></td><td><?=escape(analytics_data_attempt_text($r['last']))?><?php if($r['last']): ?><br><small><?=escape($r['last']['report_date'].' · '.israel_time($r['last']['started_at']))?></small><?php endif; ?></td></tr><?php endforeach; ?>
    </tbody></table></div><p class="small-muted">Empty means the provider returned no usable rows, not measured zero. Failed refreshes do not erase saved reports. Missing-date import excludes historical balance snapshots and honors the 1 December 2026 cutoff, shared budget, and cooldown.</p></section>
    <section class="panel"><h2>Expanded sources</h2><dl class="analytics-metrics"><?php foreach(['tp-detail'=>'Travelpayouts campaign / SubID','awin-partner-detail'=>'Awin regional advertiser traffic','awin-sales-detail'=>'Awin advertiser commissions','cj'=>'CJ website commissions'] as $key=>$label): ?><div><dt><?=escape($label)?></dt><dd><?=in_array($key,$enabled,true)?'Enabled':'Disabled'?></dd></div><?php endforeach; ?></dl><p class="small-muted">Enabled describes private configuration, not a confirmed successful API response. Run the private affiliate-detail-check.php probe before enabling expanded sources.</p></section><?php
    try {$inventory=affiliate_inventory_read();}catch(\Throwable $e){$inventory=null;}
    ?><section class="panel"><h2>Tracking inventory status</h2>
    <?php if($inventory): $rows=$inventory['rows'];$visible=affiliate_inventory_index($rows);$opaque=0;$shared=0;foreach($rows as $r) {if($r['tracking']===null)$opaque++;}foreach($visible as $ids)if(count($ids)>1)$shared++; ?>
    <dl class="analytics-metrics"><div><dt>Snapshot created</dt><dd><?=escape(israel_time(gmdate('Y-m-d H:i:s',$inventory['created'])))?></dd></div><div><dt>Pages scanned</dt><dd><?=$inventory['pages']?></dd></div><div><dt>Targets</dt><dd><?=count($rows)?></dd></div><div><dt>Visible TP tracking labels</dt><dd><?=count($visible)?></dd></div><div><dt>Targets without visible tracking</dt><dd><?=$opaque?></dd></div><div><dt>Shared tracking labels</dt><dd><?=$shared?></dd></div></dl>
    <?php if($now->getTimestamp()-$inventory['created']>7*86400): ?><p class="small-muted">Snapshot is over seven days old; refresh after website changes.</p><?php endif; ?>
    <?php else: ?><p class="empty-state">No valid inventory snapshot.</p><?php endif; ?>
    <p class="small-muted">Rebuild with php bin/affiliate-inventory.php in private-admin after website changes. Local HTML only; no external requests. Opaque links, client-only widgets and unverified historical placements limit attribution.</p></section>
    <section class="panel"><h2>Reporting limitations</h2><p class="small-muted">Awin publisher-wide transactions are separate from regional clicks. Travelpayouts account balances and payments are not website-only. No individual customer records or transaction IDs are stored. No verified bank reconciliation or external link reachability check. Page reports use only exact visible tracking matches and saved GA4 content data. The existing Analytics &amp; affiliate batch monitor covers collection failures; inspect Automation &amp; logs for scheduling and notification health.</p></section><?php
}
function affiliate_export_metric_rows(array $prefix,array $metrics,string $status='data'): iterable {
    foreach($metrics as $key=>$value) {
        if(is_array($value)) {
            if($key==='commission_by_currency') foreach($value as $currency=>$states) foreach($states as $state=>$amount) yield array_merge($prefix,['commission_'.$state,(string)$amount,(string)$currency,$status]);
            continue;
        }
        $currency=str_contains($key,'_usd')?'USD':(str_contains($key,'_eur')?'EUR':(str_contains($key,'_rub')?'RUB':''));
        if(str_ends_with($key,'_count'))$currency='';
        yield array_merge($prefix,[(string)$key,(string)$value,$currency,$status]);
    }
}
// Stream bounded, aggregate rows; do not export raw provider URLs, unknown
// tracking identifiers, personal records or secret configuration.
function affiliate_export_rows(PDO $pdo,array $sources,string $from,string $to,?array $compare,array $options,DateTimeImmutable $now,?array $inventory=null): iterable {
    $section=$options['section'];
    $base=analytics_dashboard_sources($sources,'affiliate');
    $inventorySections=in_array($section,['pages','links'],true);
    if($inventorySections&&$inventory===null) {try{$inventory=affiliate_inventory_read();}catch(\Throwable $e){$inventory=null;}}
    foreach($compare&&in_array($section,['overview','partners'],true)?[[$from,$to],$compare]:[[$from,$to]] as $i=>[$a,$b]) {
        $scope=$i?'comparison':'current';
        $prefix=static fn($source,$report,$date='',$segment='')=>[$scope,$a,$b,$source,$report,$date,$segment];
        if($section==='data') {
            foreach(affiliate_data_coverage($pdo,$sources,$a,$b,$now) as $r) {
                yield from affiliate_export_metric_rows($prefix($r['source'],'coverage','',$r['label']),['days'=>$r['days'],'data'=>$r['data'],'empty'=>$r['empty'],'missing'=>$r['missing']],'coverage');
                yield array_merge($prefix($r['source'],'latest attempt',$r['last']['report_date']??'',$r['label']),['status',analytics_data_attempt_text($r['last']),'','coverage']);
            }
        } elseif($section==='partners') {
            try{$catalog=affiliate_partner_catalog();}catch(\Throwable $e){$catalog=['tp'=>[],'awin'=>[]];}
            foreach(affiliate_partner_load($pdo,$sources,$a,$b,$now) as $entry) {
                $network=$entry['source']==='tp-detail'?'tp':'awin';
                if(!in_array($options['network'],['all',$network],true))continue;
                foreach(affiliate_partner_rows($entry,$catalog,$options) as $p) {
                    $segment=$entry['label'].' · '.$p['name'].' ('.$p['id'].')';
                    yield from affiliate_export_metric_rows($prefix($entry['source'],'partner','',$segment),$p['totals'],$p['complete']?'data':'partial coverage');
                    yield from affiliate_export_metric_rows($prefix($entry['source'],'partner coverage','',$segment),['reported_days'=>$p['days'],'eligible_days'=>$entry['summary']['days']],'coverage');
                }
            }
        } elseif($inventorySections) {
            if(!$inventory) {yield array_merge($prefix('tp-detail','inventory'),['status','Not collected','','unavailable']);continue;}
            $report=affiliate_pages_totals($pdo,$sources,$a,$b,$inventory);
            if($section==='pages') {
                $ga=affiliate_pages_views($pdo,$sources,$a,$b);
                foreach(affiliate_pages_group($report['pages'],$ga['views']) as $group=>$data) {
                    yield from affiliate_export_metric_rows($prefix('tp-detail','category','',seo_category_label($group)),$data['metrics']??[]);
                    if(isset($data['views']))yield from affiliate_export_metric_rows($prefix('ga4-content-period','category','',seo_category_label($group)),['views'=>$data['views']],$ga['complete']?'data':'limited');
                }
                foreach($report['pages'] as $path=>$m) yield from affiliate_export_metric_rows($prefix('tp-detail','page','',$path),$m);
                foreach($ga['views'] as $path=>$views) yield from affiliate_export_metric_rows($prefix('ga4-content-period','page','',$path),['views'=>$views],$ga['complete']?'data':'limited');
                yield from affiliate_export_metric_rows($prefix('tp-detail','page','','Unattributed'),$report['unknown']);
            } else {
                foreach($inventory['rows'] as $j=>$r) {
                    if($options['partner']!==''&&stripos($r['page'].' '.$r['name'].' '.$r['host'].' '.($r['tracking']??''),$options['partner'])===false)continue;
                    $segment=$r['page'].' · '.$r['kind'].' · '.$r['name'].' · '.$r['host'].' · '.($r['tracking']??'Not visible');
                    yield from affiliate_export_metric_rows($prefix($r['network'],'inventory','',$segment),['placements'=>$r['placements']],'inventory');
                    yield from affiliate_export_metric_rows($prefix('tp-detail','unique target','',$segment),$report['links'][$j]??[]);
                }
            }
            yield from affiliate_export_metric_rows($prefix('tp-detail','coverage'),['data'=>$report['data'],'empty'=>$report['empty'],'missing'=>$report['missing']],'coverage');
        } else {
            $entries=analytics_dashboard_load($pdo,$base,$a,$b,$now);
            if($section==='transactions') {
                foreach(affiliate_transactions_rows($entries,$options) as $r) {
                    yield from affiliate_export_metric_rows($prefix('affiliate','transaction counts',$r['date'],$r['label']),$r['counts']);
                    foreach($r['commissions'] as $currency=>$states)foreach($states as $state=>$amount)yield array_merge($prefix('affiliate','transaction commission',$r['date'],$r['label']),[$state,(string)$amount,$currency,'data']);
                }
            } else {
                foreach($entries as $entry) {
                    $source=$entry['source'];
                    if($section==='finance'&&!in_array($source,['tp-stats','tp-payouts','awin-transactions','cj'],true))continue;
                    if($source==='tp-finance')continue;
                    foreach($entry['summary']['daily'] as $day=>$m)yield from affiliate_export_metric_rows($prefix($source,'daily',$day,$entry['label']),$m);
                    yield from affiliate_export_metric_rows($prefix($source,'coverage','',$entry['label']),array_intersect_key($entry['summary'],array_flip(['days','data','empty','missing'])),'coverage');
                }
                if($section==='finance'||$section==='overview') {
                    $snapshot=affiliate_finance_latest($pdo,$sources,$now);
                    if($snapshot)yield from affiliate_export_metric_rows($prefix('tp-finance','latest account snapshot',$snapshot['date'],'Account-wide'),$snapshot['metrics']);
                }
            }
        }
    }
}
function export_affiliate_csv(array $user,array $query): never {
    require_permission($user,'affiliate');
    if($user['role']!=='owner'){http_response_code(403);exit;}
    $now=new DateTimeImmutable('now',new DateTimeZone('UTC'));
    try{[$from,$to]=analytics_dashboard_range($query,$now,'affiliate');}
    catch(RuntimeException $e){http_response_code(400);echo 'Invalid reporting dates.';exit;}
    $options=affiliate_overview_options($query);$compare=affiliate_overview_compare($from,$to,$options['compare']);
    $sources=analytics_schedule_config(dirname(__DIR__).'/analytics-schedule.json');
    // Spool before sending headers so errors cannot produce a misleading partial file.
    $out=fopen('php://temp/maxmemory:2097152','w+b');
    if(!$out)throw new RuntimeException('export unavailable');
    fputcsv($out,['period','from','to','source','report','date','segment','metric','value','currency','status'],',','"','');
    $count=0;
    foreach(affiliate_export_rows(db(),$sources,$from,$to,$compare,$options,$now) as $row) {
        if(++$count>250000){fclose($out);http_response_code(413);echo 'Export too large; select a shorter period.';exit;}
        fputcsv($out,array_map(__NAMESPACE__.'\analytics_export_cell',array_map('strval',$row)),',','"','');
    }
    audit_best_effort((int)$user['id'],'export','affiliate',null,['section'=>$options['section'],'from'=>$from,'to'=>$to]);
    header('Content-Type: text/csv; charset=UTF-8');header('Content-Disposition: attachment; filename="affiliate-'.$options['section'].'-'.$from.'-'.$to.'.csv"');
    header('Cache-Control: private, no-store, max-age=0');header('X-Content-Type-Options: nosniff');
    rewind($out);fpassthru($out);fclose($out);exit;
}
