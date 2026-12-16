<?php
declare(strict_types=1);
namespace ITH\Admin;
use PDO;
use DateTimeImmutable;
use DateTimeZone;

function analytics_period_kinds(): array {
    return ['ga4-period'=>'Overview / core breakdowns','ga4-acq-period'=>'Acquisition & audience','ga4-content-period'=>'Content','ga4-conv-period'=>'Conversions','ga4-ai-period'=>'AI referrals','ga4-ai-detail-period'=>'AI referral detail','gsc-ai-detail-period'=>'Google AI search breakdowns','gsc-page-period'=>'Google search pages']+analytics_query_kinds();
}
function analytics_data_sources(array $sources): array {
    return array_values(array_filter($sources,static fn($s)=>in_array($s[0],['ga4','ga4-detail','gsc','gsc-ai','bing'],true)));
}
function analytics_data_label(string $source): string {
    return match($source){'ga4'=>'GA4 daily','ga4-detail'=>'GA4 expanded daily','gsc'=>'Google Search Console','gsc-ai'=>'Google Search · generative AI','bing'=>'Bing Webmaster Tools',default=>analytics_period_kinds()[$source]??'Unknown'};
}
function analytics_data_filter(array $sources,mixed $selected): array {
    if ($selected===null||$selected==='all') return $sources;
    if (!is_string($selected)||!in_array($selected,['ga4','ga4-detail','gsc','gsc-ai','bing'],true)) throw new \RuntimeException('Invalid report source.');
    return array_values(array_filter($sources,static fn($s)=>$s[0]===$selected));
}
function analytics_data_quality(?array $period,?string $kind=null): string {
    if (!$period) return 'Not collected';
    if ($period['status']==='empty') return 'Provider empty';
    $flags=[];
    foreach ($period['metrics']['reports']??[] as $name=>$r) {
        if ($r['thresholded']) $flags['Thresholding']=true;
        if ($r['sampled']) $flags['Sampling']=true;
        $withheld=isset(analytics_query_kinds()[$kind??''])?0:analytics_report_withheld_count($r);
        if ($withheld) $flags['Local label filtering']=true;
        if ($kind==='gsc-ai-detail-period') {
            $limit=analytics_gsc_ai_detail_specs()[$name][2];
            if ($r['rowCount']===$limit) $flags['Row cap']=true;
        } elseif ($kind==='gsc-page-period') {
            if ($r['rowCount']===analytics_query_spec($kind)[2]) $flags['Row cap']=true;
        } elseif ($kind==='gsc-query-pages-period') {
            if ($r['rowCount']===analytics_query_spec($kind)[2]) $flags['Row cap']=true;
            if ($r['rowCount']>count($r['rows'])) $flags['Local page filtering']=true;
        } elseif ($kind==='bing-query-period') {
            if ($r['rowCap']??($r['otherRow']||$r['rowCount']>count($r['rows']))) $flags['Row cap']=true;
            if ($r['excludedRows']??0) $flags['Invalid/conflicting rows excluded']=true;
            if ($r['duplicateRows']??0) $flags['Identical duplicates removed']=true;
        } elseif ($kind==='gsc-query-period') {
            if ($r['otherRow']||$r['rowCount']>count($r['rows'])) $flags['Row cap']=true;
        } elseif ($kind==='ga4-ai-detail-period') {
            if ($r['rowCount']>count($r['rows'])) $flags['Row cap']=true;
            if ($r['providerOtherRow']??($r['otherRow']&&!$withheld)) $flags['Other-row loss']=true;
            elseif (!isset($r['providerOtherRow'])&&$r['otherRow']&&$withheld) $flags['Legacy flag – refresh to distinguish']=true;
        } else {
            if ($r['otherRow']) $flags['Other-row loss']=true;
            if ($r['rowCount']!==count($r['rows'])) $flags['Row cap']=true;
        }
    }
    return $flags?implode(', ',array_keys($flags)):'No flagged limitation';
}
function analytics_data_coverage(PDO $pdo,array $sources,string $from,string $to,DateTimeImmutable $now): array {
    $q=$pdo->prepare("SELECT status,COUNT(*) AS n,MIN(report_date) AS first_date,MAX(report_date) AS last_date,MAX(collected_at) AS updated FROM admin_analytics_daily WHERE source=? AND property_key=? AND report_date BETWEEN ? AND ? GROUP BY status");
    $last=$pdo->prepare("SELECT status,report_date,error_code,started_at,finished_at FROM admin_analytics_runs WHERE source=? AND property_key=? AND report_date BETWEEN ? AND ? ORDER BY id DESC LIMIT 1");
    $out=[];$days=count(analytics_chart_dates($from,$to));
    foreach (analytics_data_sources($sources) as [$source,$property]) {
        $end=min($to,$now->setTimezone(analytics_zone($source))->format('Y-m-d'));
        $eligibleFrom=max($from,analytics_source_start($source));
        $n=$end<$eligibleFrom?0:count(analytics_chart_dates($eligibleFrom,$end));
        $q->execute([$source,$property,$eligibleFrom,$end]);$data=0;$empty=0;$first=null;$latest=null;$updated=null;
        foreach ($q->fetchAll(PDO::FETCH_ASSOC) as $row) {
            if ($row['status']==='data') {$data=(int)$row['n'];$first=$row['first_date'];$latest=$row['last_date'];}
            elseif ($row['status']==='empty') $empty=(int)$row['n'];
            $updated=max($updated??'',(string)$row['updated']);
        }
        $last->execute([$source,$property,$eligibleFrom,$end]);
        $out[]=['source'=>$source,'eligible'=>$n,'selected'=>$days,'data'=>$data,'empty'=>$empty,'missing'=>max(0,$n-$data-$empty),'first'=>$first,'latest'=>$latest,'updated'=>$updated?:null,'last'=>$last->fetch(PDO::FETCH_ASSOC)?:null];
    }
    return $out;
}
function analytics_data_period_attempt(PDO $pdo,string $kind,string $property,string $from,string $to): ?array {
    $key=analytics_period_key($property,$from,$to,$kind);
    $q=$pdo->prepare('SELECT status,error_code,started_at,finished_at FROM admin_analytics_runs WHERE source=? AND property_key=? AND report_date=? ORDER BY id DESC LIMIT 1');
    $q->execute([$kind,$key,analytics_period_storage_day($kind,$to)]);$row=$q->fetch(PDO::FETCH_ASSOC);
    if (!$row&&$kind==='bing-query-period') {
        $q=$pdo->prepare("SELECT status,error_code,started_at,finished_at FROM admin_analytics_runs WHERE source=? AND property_key LIKE ? ORDER BY id DESC LIMIT 1");
        $q->execute([$kind,$property.':%']);$row=$q->fetch(PDO::FETCH_ASSOC);
    }
    return $row?:null;
}
function analytics_data_attempt_text(?array $last): string {
    if (!$last) return 'Not attempted';
    $error=$last['error_code']??null;
    return ucfirst($last['status']).($error&&preg_match('/^(http_[1-5][0-9]{2}|transport(?:_timeout|_size)?|invalid_response(?:_rate|_conversion)?|bing_query_(?:json|envelope|row_limit|date|label|metrics|duplicate|no_valid_rows|storage|older)|configuration|internal)$/D',$error)?' · '.$error:'');
}
function render_analytics_data_status(PDO $pdo,array $sources,string $from,string $to,?array $compare,DateTimeImmutable $now): void {
    $coverage=analytics_data_coverage($pdo,$sources,$from,$to,$now);
    $property=null;foreach ($sources as [$source,$key]) if ($source==='ga4-detail') $property=$key;
    ?><section class="panel"><div class="panel-heading"><h2>Daily collection coverage</h2><a href="/admin/?page=jobs">Automation &amp; logs</a></div>
    <p class="small-muted">Selected dates: <?=escape(admin_date($from).' – '.admin_date($to))?>. Scheduled collection at 04:00 / 16:00 UTC. Today and recent provider reports may be provisional.</p>
    <div class="table-scroll"><table><thead><tr><th>Source</th><th>Coverage</th><th>Data</th><th>Empty</th><th>Missing</th><th>Latest report date</th><th>Last saved</th><th>Latest attempt in range</th></tr></thead><tbody>
    <?php foreach ($coverage as $row): $covered=$row['data']+$row['empty']; ?><tr><td><?=escape(analytics_data_label($row['source']))?></td><td><?=escape((string)$covered)?> / <?=escape((string)$row['eligible'])?><?php if ($row['eligible']!==$row['selected']): ?> eligible<?php endif; ?></td><td><?=escape((string)$row['data'])?></td><td><?=escape((string)$row['empty'])?></td><td><?=escape((string)$row['missing'])?></td><td><?=escape(admin_date($row['latest']??null))?></td><td><?=escape(israel_time($row['updated']))?></td><td><?=escape(analytics_data_attempt_text($row['last']))?><?php if ($row['last']): ?><br><small><?=escape(admin_date($row['last']['report_date']).' · '.israel_time($row['last']['started_at']))?></small><?php endif; ?></td></tr><?php endforeach; ?>
    </tbody></table></div><p class="small-muted">Coverage includes provider-empty responses but does not treat them as zero activity. Dates outside the provider's current calendar are excluded.</p>
    </section><section class="panel"><div class="panel-heading"><h2>Selected-period report status</h2></div>
    <?php if (!array_filter(analytics_period_kinds(),static fn($label,$kind)=>analytics_ai_period_property($sources,$kind)!==null,ARRAY_FILTER_USE_BOTH)): ?><p class="small-muted">No exact-period reporting sources enabled.</p><?php else: ?>
    <div class="table-scroll"><table><thead><tr><th>Report</th><th>Range</th><th>Saved status</th><th>Last saved</th><th>Quality</th><th>Latest attempt</th><th>Refresh</th></tr></thead><tbody>
    <?php foreach (analytics_period_kinds() as $kind=>$label): $property=analytics_ai_period_property($sources,$kind); if ($property===null) continue; foreach ($compare&&$kind!=='bing-query-period'?[[$from,$to],$compare]:[[$from,$to]] as $i=>[$a,$b]):
        $period=null;$last=null;$readFailed=false;
        try { $period=analytics_period_read($pdo,$property,$a,$b,$kind);$last=analytics_data_period_attempt($pdo,$kind,$property,$a,$b); }
        catch (\Throwable $e) { $readFailed=true;error_log('ITH analytics period status read failed: '.$kind); } ?>
        <tr><td><?=escape($label)?></td><td><?=escape($kind==='bing-query-period'?('Latest provider snapshot'.(isset($period['metrics']['reports']['bingQueries']['providerDate'])?' · '.admin_date($period['metrics']['reports']['bingQueries']['providerDate']):'')):admin_date($a).' – '.admin_date($b))?><?php if ($i): ?><br><small>Comparison</small><?php endif; ?></td><td><?=escape($readFailed?'Read unavailable':($period?ucfirst($period['status']):'Not collected'))?></td><td><?=escape(israel_time($period['collected_at']??null))?></td><td><?=escape($readFailed?'Report read failed':analytics_data_quality($period,$kind))?></td><td><?=escape($readFailed?'Check report storage':analytics_data_attempt_text($last))?></td>
        <td><?php if (!$i): ?><form method="post" action="/admin/?page=analytics"><?=csrf_field()?><input type="hidden" name="action" value="refresh_reports"><input type="hidden" name="module" value="analytics"><input type="hidden" name="section" value="data"><input type="hidden" name="from" value="<?=escape($from)?>"><input type="hidden" name="to" value="<?=escape($to)?>"><input type="hidden" name="compare" value="<?=escape(analytics_overview_options($_GET)['compare'])?>"><button class="secondary" name="period_kind" value="<?=escape($kind)?>" type="submit">Refresh</button></form><?php else: ?>—<?php endif; ?></td></tr>
    <?php endforeach;endforeach; ?></tbody></table></div><p class="small-muted">Exact-period reports are collected on demand, separately from daily collection.</p><?php endif; ?></section><?php
}
function analytics_export_cell(string $value): string {
    // Spreadsheet injection protection, including leading whitespace/control chars.
    return preg_match('/^[\x00-\x20]*[=+\-@]/D',$value)||preg_match('/^[\t\r\n]/D',$value)?"'".$value:$value;
}
function analytics_export_rows(PDO $pdo,array $sources,string $from,string $to,?array $compare,string $section,DateTimeImmutable $now): array {
    $rows=[];$property=null;
    foreach ($sources as [$source,$key]) if ($source==='ga4-detail') $property=$key;
    $kinds=match($section){'overview'=>['ga4-period'],'acquisition','audience'=>['ga4-period','ga4-acq-period'],'content'=>['ga4-content-period','gsc-page-period','ga4-ai-detail-period','gsc-ai-detail-period'],'conversions'=>['ga4-period','ga4-conv-period'],'search'=>['ga4-ai-period','ga4-ai-detail-period','gsc-ai-detail-period'],'queries'=>array_keys(analytics_query_kinds()),'data'=>array_keys(analytics_period_kinds()),default=>[]};
    $reports=match($section){'overview'=>['overview','events'],'acquisition'=>['channels','sources','campaigns'],'audience'=>['countries','devices','languages','returning'],'conversions'=>['events','conversion','channelConversion','sourceConversion'],default=>null};
    $daily=match($section){'overview'=>['ga4','gsc','bing'],'search'=>['gsc','gsc-ai','bing'],'data'=>['ga4','gsc','gsc-ai','bing'],default=>[]};
    foreach ($compare?[[$from,$to],$compare]:[[$from,$to]] as $i=>[$a,$b]) {
        $scope=$i?'comparison':'current';
        foreach (analytics_dashboard_load($pdo,array_values(array_filter($sources,static fn($s)=>in_array($s[0],$daily,true))),$a,$b,$now) as $entry) {
            foreach ($entry['summary']['daily'] as $date=>$metrics) foreach ($metrics as $key=>$value) $rows[]=[$scope,$a,$b,$entry['source'],'daily',$date,'',$key,(string)$value,'data','',''];
            if ($section==='data') {
                $s=$entry['summary'];foreach (['data','empty','missing'] as $metric) $rows[]=[$scope,$a,$b,$entry['source'],'coverage','','',$metric,(string)$s[$metric],'coverage','',''];
            }
        }
        if ($section==='data') {
            foreach (analytics_data_coverage($pdo,$sources,$a,$b,$now) as $c) if ($c['source']==='ga4-detail') foreach (['data','empty','missing'] as $metric) $rows[]=[$scope,$a,$b,$c['source'],'coverage','','',$metric,(string)$c[$metric],'coverage','',$c['updated']??''];
        }
        foreach ($kinds as $kind) {
            if ($i&&$kind==='bing-query-period') continue;
            $property=analytics_ai_period_property($sources,$kind);
            $period=$property?analytics_period_read($pdo,$property,$a,$b,$kind):null;
            if (!$period||$period['status']!=='data') {$rows[]=[$kind==='bing-query-period'?'snapshot':$scope,$kind==='bing-query-period'?'':$a,$kind==='bing-query-period'?'':$b,$kind,'','','','','',$period['status']??'not collected','',$period['collected_at']??''];continue;}
            foreach ($period['metrics']['reports'] as $name=>$report) {
                if ($reports!==null&&!in_array($name,$reports,true)) continue;
                $quality=analytics_data_quality(['status'=>'data','metrics'=>['reports'=>[$name=>$report]]],$kind);
                if (isset(analytics_query_kinds()[$kind])) $quality.= $kind==='bing-query-period'?'; provider snapshot; not selected range':'; top reported rows; not exhaustive';
                if (!$report['rows']) $rows[]=[$scope,$a,$b,$kind,$name,'','','','','empty rows',$quality,$period['collected_at']];
                foreach ($report['rows'] as $row) {
                    $dimension=$row['dimension']??'';
                    if (isset($row['page'])) $dimension.=' · '.$row['page'];
                    if (!isset(analytics_query_kinds()[$kind])&&str_starts_with($dimension,'(withheld ')) continue;
                    foreach ($row['metrics'] as $key=>$value) $rows[]=[$kind==='bing-query-period'?'snapshot':$scope,$kind==='bing-query-period'?($report['providerDate']??''):$a,$kind==='bing-query-period'?($report['providerDate']??''):$b,$kind,$name,$report['providerDate']??'',$dimension,$key,(string)$value,'data',$quality,$period['collected_at']];
                }
            }
        }
        if (in_array($section,['overview','content','conversions'],true)) {
            $inbox=analytics_content_inbox($pdo,$a,$b,analytics_content_paths());
            $rows[]=[$scope,$a,$b,'inbox','retained records','','','enquiries',(string)$inbox['total'],'stored records only','',''];
            if ($section==='content') {
                foreach ($inbox['pages'] as $path=>$n) $rows[]=[$scope,$a,$b,'inbox','source page','',$path,'enquiries',(string)$n,'stored records only','',''];
                $rows[]=[$scope,$a,$b,'inbox','source page','','unknown / outside sitemap','enquiries',(string)$inbox['unattributed'],'stored records only','',''];
            }
            if ($section==='conversions') foreach ($inbox['kinds'] as $kind=>$n) if (in_array($kind,['contact','transfer','driver','shore'],true)) $rows[]=[$scope,$a,$b,'inbox','form type','',$kind,'enquiries',(string)$n,'stored records only','',''];
        }
    }
    return $rows;
}
function export_analytics_csv(array $user,array $query): never {
    require_permission($user,'analytics');
    if ($user['role']!=='owner') { http_response_code(403);exit; }
    $now=new DateTimeImmutable('now',new DateTimeZone('UTC'));
    try { [$from,$to]=analytics_dashboard_range($query,$now,'analytics'); }
    catch (\RuntimeException $e) { http_response_code(400);echo 'Invalid reporting dates.';exit; }
    $options=analytics_overview_options($query);
    $compare=analytics_overview_compare($from,$to,$options['compare']);
    $sources=analytics_schedule_config(dirname(__DIR__).'/analytics-schedule.json');
    if($options['section']==='opportunities'){
        $loaded=analytics_opportunity_load(db(),$sources,$from,$to,$compare,$now);
        $rows=analytics_opportunity_export_rows($loaded['assessment'],analytics_opportunity_filters($loaded['paths'],$query),$from,$to);
    }else $rows=analytics_export_rows(db(),$sources,$from,$to,$compare,$options['section'],$now);
    audit_best_effort((int)$user['id'],'export','analytics',null,['section'=>$options['section'],'from'=>$from,'to'=>$to]);
    header('Content-Type: text/csv; charset=UTF-8');
    header('Content-Disposition: attachment; filename="analytics-'.$options['section'].'-'.$from.'-'.$to.'.csv"');
    header('Cache-Control: private, no-store, max-age=0');
    header('X-Content-Type-Options: nosniff');
    $out=fopen('php://output','wb');
    fputcsv($out,['period','from','to','source','report','date','segment','metric','value','status','quality','collected_at_utc'],',','"','');
    foreach ($rows as $row) fputcsv($out,array_map('ITH\\Admin\\analytics_export_cell',$row),',','"','');
    fclose($out);exit;
}
