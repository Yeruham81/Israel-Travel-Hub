<?php
declare(strict_types=1);
namespace ITH\Admin;
// Loaded by the disposable MySQL integration suite only.
require dirname(__DIR__) . '/private/src/AnalyticsStorage.php';
require dirname(__DIR__) . '/private/src/AnalyticsGoogle.php';
$pdo = db();
$ownersBefore = query_count('admin_users');
analytics_install($pdo);
analytics_install($pdo);
check(query_count('admin_users') === $ownersBefore, 'Analytics migration preserves users and is repeatable');
$day = '2026-12-01';
$mockGa4 = static function (string $url, array $headers, string $body): array {
    check(str_ends_with($url, '/123:runReport'), 'GA4 property endpoint');
    check(in_array('Authorization: Bearer fixture', $headers, true), 'Read-only report token attached');
    $request = json_decode($body,true,32,JSON_THROW_ON_ERROR);
    check($request['dateRanges'] === [['startDate'=>'2026-12-01','endDate'=>'2026-12-01']], 'Exact report day');
    return ['metricHeaders'=>[['name'=>'sessions'],['name'=>'activeUsers'],['name'=>'screenPageViews']],
        'rows'=>[['metricValues'=>[['value'=>'2'],['value'=>'1'],['value'=>'3']]]],
        'rowCount'=>1,'metadata'=>['timeZone'=>'Asia/Jerusalem']];
};
$report = analytics_google_report('ga4','123',$day,'fixture',$mockGa4);
check($report['metrics']['sessions'] === '2' && $report['timezone'] === 'Asia/Jerusalem', 'GA4 parser');
$run = analytics_begin($pdo,'ga4','123',$day);
analytics_publish($pdo,$run,$report['timezone'],$report['metrics']);
$old = analytics_begin($pdo,'ga4','123',$day);
$new = analytics_begin($pdo,'ga4','123',$day);
analytics_publish($pdo,$new,'Asia/Jerusalem',['sessions'=>'4','activeUsers'=>'3','screenPageViews'=>'5']);
analytics_publish($pdo,$old,'Asia/Jerusalem',['sessions'=>'1','activeUsers'=>'1','screenPageViews'=>'1']);
$empty = analytics_begin($pdo,'ga4','123',$day);
analytics_publish($pdo,$empty,'Asia/Jerusalem',null);
$failed = analytics_begin($pdo,'ga4','123',$day);
analytics_fail($pdo,$failed,'http_429');
$daily = query_one("SELECT * FROM admin_analytics_daily WHERE source='ga4'");
check((int)$daily['run_id'] === $new && $daily['status'] === 'data', 'New data survives stale, empty and failed runs');
check(json_decode($daily['metrics_json'],true)['sessions'] === '4', 'No double counting on refresh');
check(query_one('SELECT status FROM admin_analytics_runs WHERE id=?',[$empty])['status'] === 'empty', 'Empty distinct from zero');
check(query_one('SELECT error_code FROM admin_analytics_runs WHERE id=?',[$failed])['error_code'] === 'http_429', 'Bounded failure code recorded');
$mockGsc = static function (string $url,array $headers,string $body): array {
    check(str_contains($url,'sc-domain%3Aexample.com/searchAnalytics/query'), 'Encoded GSC domain');
    $request=json_decode($body,true,32,JSON_THROW_ON_ERROR);
    check($request['type']==='web' && $request['aggregationType']==='byProperty' && $request['dataState']==='all', 'GSC report scope');
    return ['responseAggregationType'=>'byProperty','rows'=>[['keys'=>['2026-12-01'],'clicks'=>0,'impressions'=>0,'ctr'=>0,'position'=>0]]];
};
$gsc = analytics_google_report('gsc','sc-domain:example.com',$day,'fixture',$mockGsc);
check($gsc['metrics']['clicks']==='0' && $gsc['timezone']==='America/Los_Angeles', 'Explicit zero and provider timezone retained');
$gscRun = analytics_begin($pdo,'gsc','sc-domain:example.com',$day);
analytics_publish($pdo,$gscRun,$gsc['timezone'],$gsc['metrics']);
check(query_count('admin_analytics_daily')===2, 'Independent property and provider snapshots');
check(analytics_google_parse('gsc',$day,['responseAggregationType'=>'byProperty'])['metrics']===null, 'Absent rows not fabricated');
$rejected=false;
try { analytics_identity('ga4','123','2026-11-30'); } catch (\RuntimeException $e) { $rejected=true; }
check($rejected,'Pre-start dates rejected');
$rejected=false;
try { analytics_google_parse('ga4',$day,['metricHeaders'=>[['name'=>'sessions']]]); } catch (AnalyticsRemoteError $e) { $rejected=true; }
check($rejected,'Unexpected report headers rejected');
fwrite(STDOUT,"PASS: analytics additive schema, mock Google adapters, dates, zero/empty/failure and repeat-safe snapshots\n");
