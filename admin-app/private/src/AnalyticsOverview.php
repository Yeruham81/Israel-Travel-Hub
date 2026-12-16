<?php
declare(strict_types=1);
namespace ITH\Admin;

use DateTimeImmutable;
use DateTimeZone;
use PDO;
use RuntimeException;

// Date controls are scoped to Analytics, not the shared affiliate module.
function analytics_overview_options(array $query): array {
    $pick=static fn(string $key,array $allowed,string $default): string=>in_array($query[$key]??null,$allowed,true)?$query[$key]:$default;
    return ['section'=>$pick('section',['overview','acquisition','audience','content','conversions','search','queries','opportunities','clarity','data'],'overview'),'compare'=>$pick('compare',['previous','year','none'],'previous'),
        'metric'=>$pick('metric',['sessions','screenPageViews','activeUsers','generate_lead','enquiries'],'sessions'),
        'grain'=>$pick('grain',['day','week','month'],'day'),
        'average'=>$pick('average',['0','1'],'0')];
}
function analytics_overview_presets(DateTimeImmutable $now): array {
    $today=$now->setTimezone(new DateTimeZone('Asia/Jerusalem'))->setTime(0,0);
    $out=[];
    foreach (['Today'=>0,'Yesterday'=>1,'7 days'=>6,'30 days'=>29,'90 days'=>89,'12 months'=>364] as $label=>$offset) {
        $out[$label]=[$today->modify('-'.$offset.' days')->format('Y-m-d'),($label==='Yesterday'?$today->modify('-1 day'):$today)->format('Y-m-d')];
    }
    return $out;
}
function analytics_overview_compare(string $from,string $to,string $mode): ?array {
    if ($mode==='none') return null;
    $a=new DateTimeImmutable($from,new DateTimeZone('UTC'));
    $b=new DateTimeImmutable($to,new DateTimeZone('UTC'));
    $days=(int)$a->diff($b)->days+1;
    if ($mode==='year') {
        $year=(int)$a->format('Y')-1;
        if ($year<1000) return null;
        $day=min((int)$a->format('d'),(int)$a->setDate($year,(int)$a->format('m'),1)->format('t'));
        $start=$a->setDate($year,(int)$a->format('m'),$day);
    } else $start=$a->modify('-'.$days.' days');
    $end=$start->modify('+'.($days-1).' days');
    return $start->format('Y-m-d')<'1000-01-01'?null:[$start->format('Y-m-d'),$end->format('Y-m-d')];
}
function analytics_period_key(string $property,string $from,string $to,string $kind='ga4-period'): string {
    $source=analytics_period_provider($kind);
    analytics_identity($source,$property,$from);
    analytics_identity($source,$property,$to);
    if ($from>$to || (new DateTimeImmutable($from))->diff(new DateTimeImmutable($to))->days>365) throw new RuntimeException('invalid_reporting_date');
    return $property.':'.analytics_period_storage_day($kind,$from);
}
// A fixed identity for an unbounded provider snapshot; never displayed as a reporting date.
function analytics_period_storage_day(string $kind,string $day): string {
    return $kind==='bing-query-period'?'2000-01-01':$day;
}
function analytics_period_read(PDO $pdo,string $property,string $from,string $to,string $kind='ga4-period'): ?array {
    if (!analytics_period_supported($kind)) throw new RuntimeException('unsupported_source');
    $key=analytics_period_key($property,$from,$to,$kind);
    $q=$pdo->prepare("SELECT status,metrics_json,collected_at,source_timezone FROM admin_analytics_daily WHERE source=? AND property_key=? AND report_date=?");
    $q->execute([$kind,$key,analytics_period_storage_day($kind,$to)]);$row=$q->fetch(PDO::FETCH_ASSOC);
    if ($kind==='bing-query-period'&&(!$row||$row['status']!=='data')) {
        // Legacy keys contain a validated ASCII property followed by ':' and
        // an ISO date. Avoid CONCAT/JSON SQL functions and mixed collations:
        // production MariaDB and CI MySQL may differ in coercion rules.
        // Once the fixed-key data exists it is authoritative; collection
        // guards against a provider date older than the best legacy snapshot.
        $legacy=$pdo->prepare("SELECT status,metrics_json,collected_at,source_timezone FROM admin_analytics_daily WHERE source=? AND property_key LIKE ? AND status='data' ORDER BY collected_at DESC");
        $legacy->execute([$kind,$property.':%']);
        $bestDate=null;
        while ($candidate=$legacy->fetch(PDO::FETCH_ASSOC)) {
            try {
                $metrics=analytics_metrics($kind,json_decode($candidate['metrics_json'],true,32,JSON_THROW_ON_ERROR));
                $date=$metrics['reports']['bingQueries']['providerDate'];
                if ($bestDate===null||$date>$bestDate) { $bestDate=$date;$row=$candidate; }
            } catch (\Throwable $e) {
                // A malformed legacy snapshot cannot block access to newer data.
                error_log('ITH analytics: invalid legacy Bing query snapshot');
            }
        }
        $legacy->closeCursor();
    }
    if (!$row) return null;
    $row['metrics']=$row['status']==='data'?analytics_metrics($kind,json_decode($row['metrics_json'],true,32,JSON_THROW_ON_ERROR)):null;
    unset($row['metrics_json']);
    return $row;
}

// A saved report does not become finalized merely because the calendar advances.
// UTC storage timestamps are compared in the actual provider reporting timezone.
function analytics_period_settled(?array $period,string $end,DateTimeImmutable $now,string $kind): bool {
    if(($period['status']??null)!=='data'||!is_string($period['collected_at']??null)||!is_string($period['source_timezone']??null))return false;
    try {
        $zone=new DateTimeZone($period['source_timezone']);
        $stamp=new DateTimeImmutable($period['collected_at'],new DateTimeZone('UTC'));
        $lag=str_starts_with($kind,'gsc-')?4:3;
        $ready=(new DateTimeImmutable($end,$zone))->modify('+'.$lag.' days')->setTime(0,0);
        return $stamp>=$ready&&$stamp<=$now->modify('+60 seconds')&&$now>=$ready;
    } catch(\Throwable $e){return false;}
}
function analytics_period_pair_settled(?array $current,?array $prior,string $end,?array $compare,DateTimeImmutable $now,string $kind): bool {
    if(!$compare||($current['source_timezone']??null)!==($prior['source_timezone']??null))return false;
    return analytics_period_settled($current,$end,$now,$kind)&&analytics_period_settled($prior,$compare[1],$now,$kind);
}
// Keep strict reads for collection and Data status; isolate corrupted cached
// reports in read-only UI components without changing or deleting stored data.
function analytics_period_ui_read(PDO $pdo,string $property,string $from,string $to,string $kind='ga4-period'): ?array {
    try{return analytics_period_read($pdo,$property,$from,$to,$kind);}
    catch(\Throwable $e){error_log('ITH analytics saved report unavailable: '.$kind);return null;}
}
function analytics_daily_pair_quality(?array $a,?array $b,string $source,array $dates,array $priorDates,DateTimeImmutable $now): bool {
    if(!$a||!$b||count($dates)!==count($priorDates)||!$dates)return false;
    $zones=array_keys($a['timezones']??[]);$oldZones=array_keys($b['timezones']??[]);
    if(count($zones)!==1||$zones!==$oldZones)return false;
    $kind=in_array($source,['gsc','gsc-ai'],true)?'gsc-daily':'daily';
    foreach($dates as $i=>$d){
        $x=['status'=>'data','source_timezone'=>$zones[0],'collected_at'=>$a['collected'][$d]??null];
        $y=['status'=>'data','source_timezone'=>$zones[0],'collected_at'=>$b['collected'][$priorDates[$i]]??null];
        if(!analytics_period_settled($x,$d,$now,$kind)||!analytics_period_settled($y,$priorDates[$i],$now,$kind))return false;
    }
    return true;
}
function analytics_daily_entries_comparable(?array $a,?array $b,array $dates,?array $compare,DateTimeImmutable $now): bool {
    if(!$compare||!$a||!$b||$a['source']!==$b['source'])return false;
    return analytics_overview_complete($a,count($dates))&&analytics_overview_complete($b,count($dates))&&analytics_daily_pair_quality($a['summary'],$b['summary'],$a['source'],$dates,analytics_chart_dates($compare[0],$compare[1]),$now);
}
function analytics_position_delta(?string $a,?string $b): ?string {
    $v=analytics_overview_delta($a,$b,true);return $v===null?null:str_replace(' pp',' positions',$v);
}

function analytics_period_collect(PDO $pdo,string $property,string $from,string $to,string $token,callable $http,string $kind='ga4-period'): string {
    if (!analytics_period_supported($kind)) throw new RuntimeException('unsupported_source');
    $key=analytics_period_key($property,$from,$to,$kind);
    $run=analytics_begin($pdo,$kind,$key,analytics_period_storage_day($kind,$to));
    try {
        $report=match($kind){'gsc-page-period','gsc-query-period','gsc-query-pages-period','gsc-brand-period'=>analytics_google_query_report($kind,$property,$from,$to,$token,$http),'bing-query-period'=>analytics_bing_query_report($property,$from,$to,$token,$http),'ga4-ai-period'=>analytics_ai_report($property,$from,$to,$token,$http),'ga4-ai-detail-period'=>analytics_ai_detail_report($property,$from,$to,$token,$http),'gsc-ai-detail-period'=>analytics_gsc_ai_detail_report($property,$from,$to,$token,$http),'ga4-acq-period'=>analytics_acquisition_report($property,$from,$to,$token,$http), 'ga4-content-period','ga4-conv-period'=>analytics_content_report($kind,$property,$from,$to,$token,$http),default=>analytics_ga4_detail_report($property,$from,$to,$token,$http)};
        if ($kind==='bing-query-period'&&$report['metrics']!==null) {
            $prior=analytics_period_read($pdo,$property,$from,$to,$kind);
            $oldDate=$prior['metrics']['reports']['bingQueries']['providerDate']??null;
            $newDate=$report['metrics']['reports']['bingQueries']['providerDate'];
            if ($oldDate!==null&&$newDate<$oldDate) throw new AnalyticsRemoteError('bing_query_older');
        }
        analytics_publish($pdo,$run,$report['timezone'],$report['metrics']);
        return $report['metrics']===null?'empty':'data';
    } catch (\Throwable $e) {
        try { analytics_fail($pdo,$run,analytics_error_code($e)); } catch (\Throwable $ignored) {}
        throw new AnalyticsRemoteError(analytics_error_code($e));
    }
}
function analytics_period_refresh(PDO $pdo,array $sources,array $ranges,DateTimeImmutable $now,string $lockPath,?callable $transport=null,string $kind='ga4-period',?callable $tokenProvider=null): array {
    if (!analytics_period_supported($kind)) throw new RuntimeException('unsupported_source');
    $property=analytics_ai_period_property($sources,$kind);
    if ($property===null) return ['disabled',0,0];
    $provider=analytics_period_provider($kind);
    $mask=umask(0077);
    try { $lock=analytics_schedule_lock($lockPath); } finally { umask($mask); }
    if ($lock===null) return ['busy',0,0];
    $done=0;$pending=0;
    try {
        $deadline=hrtime(true)+25000000000;
        if ($kind==='bing-query-period') $ranges=array_slice($ranges,0,1);
        $http=$transport??static function(string $url,array $headers,?string $body) use ($deadline,$kind): array {
            $remaining=(int)floor(($deadline-hrtime(true))/1000000000)-2;
            if ($remaining<1) throw new AnalyticsRemoteError('transport');
            return analytics_http($url,$headers,$body,min($kind==='bing-query-period'?20:8,$remaining));
        };
        $token=null;
        $last=$pdo->prepare("SELECT status,started_at,finished_at FROM admin_analytics_runs WHERE source=? AND property_key=? AND report_date=? ORDER BY id DESC LIMIT 1");
        foreach ($ranges as [$from,$to]) {
            $key=analytics_period_key($property,$from,$to,$kind);
            if ($to>$now->setTimezone(analytics_zone('ga4'))->format('Y-m-d')) throw new RuntimeException('invalid_reporting_date');
            $last->execute([$kind,$key,analytics_period_storage_day($kind,$to)]);$row=$last->fetch(PDO::FETCH_ASSOC);
            if ($row) {
                $stamp=(new DateTimeImmutable($row['finished_at']??$row['started_at'],new DateTimeZone('UTC')))->getTimestamp();
                if ($now->getTimestamp()-$stamp<($row['status']==='running'?7200:($row['status']==='failed'?900:300))) continue;
            }
            if (hrtime(true)+9000000000>=$deadline) { $pending++;continue; }
            try {
                $token??=$tokenProvider?$tokenProvider():($provider==='bing'?analytics_bing_key():analytics_google_token($provider,$http));
                analytics_period_collect($pdo,$property,$from,$to,$token,$http,$kind);
                $done++;
            } catch (\Throwable $e) { $pending++; }
        }
        return ['completed',$done,$pending];
    } finally { flock($lock,LOCK_UN);fclose($lock); }
}
function analytics_overview_detail(PDO $pdo,string $property,string $from,string $to): array {
    $q=$pdo->prepare("SELECT report_date,metrics_json FROM admin_analytics_daily WHERE source='ga4-detail' AND property_key=? AND report_date BETWEEN ? AND ? AND status='data'");
    $q->execute([$property,$from,$to]);$daily=[];
    foreach ($q->fetchAll(PDO::FETCH_ASSOC) as $row) {
        $m=analytics_ga4_detail_metrics(json_decode($row['metrics_json'],true,32,JSON_THROW_ON_ERROR));
        $r=$m['reports']['events'];
        if (!$r['thresholded']&&!$r['otherRow']&&!$r['sampled']&&$r['rowCount']===count($r['rows'])) {
            foreach ($r['rows'] as $event) if ($event['dimension']==='generate_lead') $daily[$row['report_date']]=(float)$event['metrics']['eventCount'];
        }
    }
    return $daily;
}
function analytics_overview_enquiries(PDO $pdo,string $from,string $to): array {
    $a=new DateTimeImmutable($from,new DateTimeZone('Asia/Jerusalem'));
    $b=(new DateTimeImmutable($to,new DateTimeZone('Asia/Jerusalem')))->modify('+1 day');
    $utc=new DateTimeZone('UTC');
    $q=$pdo->prepare('SELECT received_at FROM admin_enquiries WHERE received_at>=? AND received_at<? ORDER BY received_at');
    $q->execute([$a->setTimezone($utc)->format('Y-m-d H:i:s'),$b->setTimezone($utc)->format('Y-m-d H:i:s')]);
    $daily=[];
    while (($received=$q->fetchColumn())!==false) {
        $day=(new DateTimeImmutable($received,$utc))->setTimezone(new DateTimeZone('Asia/Jerusalem'))->format('Y-m-d');
        $daily[$day]=($daily[$day]??0)+1;
    }
    // No claimed historical coverage before the inbox existed.
    return $daily;
}
function analytics_overview_period_metrics(?array $period): array {
    $reports=$period['metrics']['reports']??null;
    if (!$reports) return [];
    $r=$reports['overview'];$m=$r['rows'][0]['metrics']??[];
    if ($m) {
        if ((float)$m['sessions']>0) {
            $m['viewsPerSession']=number_format((float)$m['screenPageViews']/(float)$m['sessions'],2,'.','');
            $m['engagementRate']=number_format((float)$m['engagedSessions']/(float)$m['sessions']*100,2,'.','');
        }
        if ((float)$m['activeUsers']>0) $m['engagementPerUser']=number_format((float)$m['userEngagementDuration']/(float)$m['activeUsers'],1,'.','');
    }
    foreach ($reports['events']['rows'] as $row) $m[$row['dimension']]=$row['metrics']['eventCount'];
    return $m;
}
function analytics_overview_quality(?array $period): bool {
    if (!$period||$period['status']!=='data'||!$period['metrics']) return false;
    foreach (['overview','events'] as $name) {
        $r=$period['metrics']['reports'][$name];
        if ($r['thresholded']||$r['otherRow']||$r['sampled']||$r['rowCount']!==count($r['rows'])) return false;
    }
    return true;
}
function analytics_overview_delta(?string $a,?string $b,bool $points=false): ?string {
    if ($a===null||$b===null||!is_numeric($a)||!is_numeric($b)) return null;
    $x=(float)$a;$y=(float)$b;
    if (!$points&&$y==0.0) return $x==0.0?'0%':null;
    $v=$points?$x-$y:($x-$y)/abs($y)*100;
    return ($v>0?'+':'').number_format($v,1,'.','').($points?' pp':'%');
}
function analytics_overview_chart_groups(array $dates,string $grain): array {
    $groups=[];
    foreach ($dates as $i=>$day) {
        $key=match($grain){'week'=>intdiv($i,7),'month'=>substr($day,0,7),default=>$day};
        $groups[$key][]=$day;
    }
    return array_values($groups);
}
function analytics_overview_bucket(array $groups,array $values,bool $mean=false): array {
    $out=[];
    foreach ($groups as $group) {
        $sum=0.0;$complete=true;
        foreach ($group as $day) {
            if (!isset($values[$day])) { $complete=false;break; }
            $sum+=(float)$values[$day];
        }
        if ($complete) $out[$group[0]]=$mean?$sum/count($group):$sum;
    }
    return $out;
}
function analytics_overview_moving(array $dates,array $values): array {
    $out=[];
    for ($i=6;$i<count($dates);$i++) {
        $window=array_slice($dates,$i-6,7);$sum=0.0;
        foreach ($window as $day) { if (!isset($values[$day])) continue 2; $sum+=$values[$day]; }
        $out[$dates[$i]]=$sum/7;
    }
    return $out;
}
function analytics_overview_entry(array $entries,string $source): ?array {
    foreach ($entries as $entry) if ($entry['source']===$source) return $entry;
    return null;
}
function analytics_overview_daily(?array $entry,string $metric): array {
    $out=[];
    foreach ($entry['summary']['daily']??[] as $day=>$row) if (isset($row[$metric])) $out[$day]=(float)$row[$metric];
    return $out;
}
function analytics_overview_total(?array $entry,string $metric): ?string {
    return isset($entry['summary']['totals'][$metric])?(string)$entry['summary']['totals'][$metric]:null;
}
function analytics_overview_complete(?array $entry,int $days): bool {
    return $entry!==null&&$entry['summary']['days']===$days&&$entry['summary']['data']===$days;
}
function render_analytics_overview(PDO $pdo,array $entries,array $previous,array $allSources,string $from,string $to,?array $compare,array $options,DateTimeImmutable $now): void {
    $dates=analytics_chart_dates($from,$to);$n=count($dates);
    $ga=analytics_overview_entry($entries,'ga4');$old=analytics_overview_entry($previous,'ga4');
    $property=null;foreach ($allSources as [$s,$p]) if ($s==='ga4-detail') $property=$p;
    $period=$property!==null?analytics_period_ui_read($pdo,$property,$from,$to):null;
    $prior=$property!==null&&$compare?analytics_period_ui_read($pdo,$property,$compare[0],$compare[1]):null;
    $m=analytics_overview_period_metrics($period);$p=analytics_overview_period_metrics($prior);
    $actual=analytics_overview_enquiries($pdo,$from,$to);
    $today=$now->setTimezone(new DateTimeZone('Asia/Jerusalem'))->format('Y-m-d');
    $provisional=$to>=(new DateTimeImmutable($today))->modify('-2 days')->format('Y-m-d');
    $periodComparable=analytics_period_pair_settled($period,$prior,$to,$compare,$now,'ga4-period')&&analytics_overview_quality($period)&&analytics_overview_quality($prior);
    ?><section class="analytics-overview"><div class="panel-heading"><h2>Performance overview</h2></div>
    <?php if ($compare): ?><p class="small-muted">Comparison: <?=escape(admin_date($compare[0]).' – '.admin_date($compare[1]))?> · <?=escape((string)$n)?> calendar days</p><?php endif; ?>
    <?php if ($provisional): ?><p class="small-muted">Recent reports may change; comparisons require matching timezones and reports collected after settlement.</p><?php endif; ?>
    <div class="report-kpis"><?php
    $labels=['activeUsers'=>'Active users','newUsers'=>'New users','sessions'=>'Sessions','screenPageViews'=>'Page views',
        'viewsPerSession'=>'Views / session','engagementRate'=>'Engagement rate','engagementPerUser'=>'Avg. engagement / active user',
        'generate_lead'=>'GA4 measured leads','floating_contact_click'=>'Contact clicks','enquiries'=>'Enquiries received'];
    foreach ($labels as $key=>$label) {
        $isInbox=$key==='enquiries';$value=$isInbox?(string)array_sum($actual):($m[$key]??null);$delta=null;
        $suffix=match($key){'engagementRate'=>'%','engagementPerUser'=>' s',default=>''};
        $hint=$isInbox?'Stored inbox records · Israel dates':($period&&isset($m[$key])?'GA4 · exact period':'GA4 · period report not available');
        if ($value!==null&&!$isInbox&&$periodComparable) $delta=analytics_overview_delta($value,$p[$key]??null,$key==='engagementRate');
        if ($value===null&&in_array($key,['sessions','screenPageViews','activeUsers'],true)) {
            $value=analytics_overview_total($ga,$key);
            if ($value!==null) {
                $hint=($ga['summary']['data']??0).'/'.$n.' days with data';
                if (analytics_daily_entries_comparable($ga,$old,$dates,$compare,$now))
                    $delta=analytics_overview_delta($value,analytics_overview_total($old,$key));
            }
        }
        ?><div class="report-kpi"><div class="kpi-label"><?=escape($label)?></div>
        <strong class="kpi-number"><?=escape(analytics_dashboard_number($value).($value===null?'':$suffix))?></strong>
        <?php if ($delta!==null): ?><span class="analytics-delta"><?=escape($delta)?></span><?php endif; ?>
        <span class="kpi-coverage"><?=escape($hint)?></span></div><?php
    } ?></div>
    <?php if ($property!==null): ?><p class="small-muted">Exact GA4 totals: <?=escape($period?israel_time($period['collected_at']):'not collected')?><?php if ($period&&$period['status']==='data'&&!analytics_overview_quality($period)): ?> · Provider quality limitation<?php endif; ?>.</p>
    <?php else: ?><p class="small-muted">Expanded GA4 collection is disabled. Existing daily reports remain available.</p><?php endif; ?>
    </section><?php
    $metric=$options['metric'];$values=match($metric){'generate_lead'=>$property?analytics_overview_detail($pdo,$property,$from,$to):[],
        'enquiries'=>$actual,default=>analytics_overview_daily($ga,$metric)};
    $oldValues=$compare?match($metric){'generate_lead'=>$property?analytics_overview_detail($pdo,$property,$compare[0],$compare[1]):[],
        'enquiries'=>analytics_overview_enquiries($pdo,$compare[0],$compare[1]),default=>analytics_overview_daily($old,$metric)}:[];
    $groups=analytics_overview_chart_groups($dates,$options['grain']);$chartDates=array_map(static fn($g)=>$g[0],$groups);
    $mean=$metric==='activeUsers'&&$options['grain']!=='day';
    $current=analytics_overview_bucket($groups,$values,$mean);
    $series=[['label'=>'Current period','color'=>'#1668c4','values'=>$current]];
    if ($compare) {
        $prevDates=analytics_chart_dates($compare[0],$compare[1]);$aligned=[];
        foreach ($dates as $i=>$date) if (isset($prevDates[$i],$oldValues[$prevDates[$i]])) $aligned[$date]=$oldValues[$prevDates[$i]];
        $series[]=['label'=>'Comparison · aligned by day','color'=>'#64748b','values'=>analytics_overview_bucket($groups,$aligned,$mean),'dash'=>true];
    }
    if ($options['average']==='1'&&$options['grain']==='day') $series[]=['label'=>'7-day mean','color'=>'#16845b','values'=>analytics_overview_moving($dates,$values)];
    $chartTitle='Website traffic · '.$labels[$metric].($mean?' (daily average)':'');
    render_reporting_chart($chartTitle,$chartDates,$series);
    ?><p class="small-muted">Incomplete days are left blank.</p><?php
    ?><div class="report-charts"><?php
    foreach (['clicks'=>'Search clicks','impressions'=>'Search impressions','ctr'=>'Google CTR (%)','position'=>'Google average position'] as $key=>$title) {
        $lines=[];
        foreach ($entries as $entry) {
            if (!in_array($entry['source'],['gsc','bing'],true)||($entry['source']==='bing'&&in_array($key,['ctr','position'],true))) continue;
            $line=analytics_chart_series($entry,$key,$entry['source']==='gsc'?'Google':'Bing',$entry['source']==='gsc'?'#1668c4':'#16845b');
            if ($key==='ctr') foreach ($line['values'] as &$v) $v*=100;unset($v);
            $lines[]=$line;
        }
        if ($lines) render_reporting_chart($title,$dates,$lines);
    }
    ?></div><?php
    ?><div class="report-kpis"><?php foreach ($entries as $entry) {
        if (!in_array($entry['source'],['gsc','bing'],true)) continue;
        $other=analytics_overview_entry($previous,$entry['source']);
        foreach (analytics_dashboard_metrics($entry['source']) as $key=>$label) {
            $value=analytics_overview_total($entry,$key);$delta=null;
            if (analytics_daily_entries_comparable($entry,$other,$dates,$compare,$now)) {
                $prev=analytics_overview_total($other,$key);
                $delta=$key==='ctr'?analytics_overview_delta($value===null?null:rtrim($value,'%'),$prev===null?null:rtrim($prev,'%'),true):($key==='position'?analytics_position_delta($value,$prev):analytics_overview_delta($value,$prev));
            }
            ?><div class="report-kpi"><div class="kpi-source"><?=escape($entry['label'])?></div><div class="kpi-label"><?=escape($label)?></div><strong class="kpi-number"><?=escape(analytics_dashboard_number($value))?></strong><?php if ($delta!==null): ?><span class="analytics-delta"><?=escape($delta)?></span><?php endif; ?><span class="kpi-coverage"><?=escape((string)$entry['summary']['data'])?>/<?=escape((string)$n)?> days with data</span></div><?php
        }
    } ?></div><?php
}
