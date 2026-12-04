<?php
declare(strict_types=1);
namespace ITH\Admin;
require_once dirname(__DIR__).'/private/src/AnalyticsScheduler.php';
function detail_check(bool $ok,string $label): void { if (!$ok) throw new \RuntimeException($label); }
function detail_reject(callable $fn): void {
    try { $fn(); } catch (\RuntimeException $e) { return; }
    throw new \RuntimeException('Invalid detail input accepted');
}
$requests=analytics_ga4_detail_requests('123','2025-01-01','2025-01-31');
detail_check(count($requests)===5 && $requests[0]['dateRanges'][0]['startDate']==='2025-01-01','Historical range');
detail_check($requests[1]['dimensionFilter']['filter']['inListFilter']['values']===analytics_ga4_detail_events(),'Only approved events');
detail_reject(static fn()=>analytics_ga4_detail_requests('123','2025-01-01','2026-03-01'));
$fixture=['reports'=>[]];
foreach (analytics_ga4_detail_specs() as $name=>[$dim,$metrics,$limit]) {
    $row=['metricValues'=>array_map(static fn($v)=>['value'=>'0'],$metrics)];
    if ($dim!==null) $row['dimensionValues']=[['value'=>match($name){'events'=>'generate_lead','channels'=>'Organic Search','countries'=>'Israel','devices'=>'mobile'}]];
    $fixture['reports'][]=['kind'=>'analyticsData#runReport','metadata'=>['timeZone'=>'Asia/Jerusalem'],
        'metricHeaders'=>array_map(static fn($m)=>['name'=>$m],$metrics),
        'dimensionHeaders'=>$dim===null?[]:[['name'=>$dim]],'rowCount'=>1,'rows'=>[$row]];
}
$result=analytics_ga4_detail_report('123','2025-01-01','2025-01-31','fixture',
    static function($url,$headers,$body) use ($fixture,$requests) {
        detail_check(str_ends_with($url,'123:batchRunReports')&&json_decode($body,true)['requests']===$requests,'One batch request');
        return $fixture;
    });
detail_check($result['metrics']['reports']['overview']['rows'][0]['metrics']['sessions']==='0','Measured zero');
detail_check(analytics_metrics('ga4-detail',$result['metrics'])===$result['metrics'],'Stored payload round trip');
$empty=['reports'=>array_fill(0,5,['kind'=>'analyticsData#runReport','metadata'=>['timeZone'=>'Asia/Jerusalem']])];
detail_check(analytics_ga4_detail_parse($empty)['metrics']===null,'Provider empty stays empty');
$empty['reports'][0]['metadata']['subjectToThresholding']=true;
detail_check(analytics_ga4_detail_parse($empty)['metrics']['reports']['overview']['thresholded'],'Privacy flag preserved even on empty');
$bad=$fixture;$bad['reports'][1]['rows'][0]['dimensionValues'][0]['value']='unapproved';
detail_reject(static fn()=>analytics_ga4_detail_parse($bad));
$bad=$fixture;$bad['reports'][0]['rowCount']=3;
detail_reject(static fn()=>analytics_ga4_detail_parse($bad));
$bad=$fixture;$bad['reports'][2]['metadata']['timeZone']='UTC';
detail_reject(static fn()=>analytics_ga4_detail_parse($bad));
$bad=$fixture;$bad['reports'][0]['rows'][0]['metricValues'][0]['value']='-1';
detail_reject(static fn()=>analytics_ga4_detail_parse($bad));
$cfg=['enabled'=>true,'ga4'=>'123','gsc'=>'sc-domain:example.com','bing'=>'https://example.com/',
    'tp-stats'=>'12345','awin-publisher'=>'123456','awin-regions'=>['GB']];
$off=analytics_schedule_sources($cfg);
$on=analytics_schedule_sources($cfg+['ga4-expanded'=>true]);
detail_check(!in_array('ga4-detail',array_column($off,0),true)&&in_array(['ga4-detail','123'],$on,true),'Explicit opt-in');
$jobs=analytics_history_jobs($on,new \DateTimeImmutable('2026-12-04T12:00:00Z'),'2025-01-01','2025-01-02');
detail_check(count(array_filter($jobs,static fn($j)=>$j['source']==='ga4-detail'))===2,'Independent historical import');
detail_check(analytics_schedule_group('ga4-detail')!==analytics_schedule_group('ga4'),'Expanded failure isolated from legacy GA4');
detail_check(analytics_source('ga4')===['sessions','activeUsers','screenPageViews'],'Legacy storage unchanged');
require_once dirname(__DIR__).'/private/src/AnalyticsRefresh.php';
detail_check(in_array(['ga4-detail','123'],analytics_refresh_sources($on,'analytics'),true),'Expanded manual import');
detail_check(!in_array(['ga4-detail','123'],analytics_refresh_sources($on,'affiliate'),true),'Affiliate isolation');
detail_check(!in_array(['ga4-detail','123'],analytics_dashboard_sources($on,'analytics'),true),'No premature UI rendering');
echo "PASS: versioned GA4 aggregates, batch request, strict parsing, privacy flags, opt-in and independent history\n";
