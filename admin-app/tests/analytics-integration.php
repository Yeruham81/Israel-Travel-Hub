<?php
declare(strict_types=1);
namespace ITH\Admin;

use RuntimeException;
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

require dirname(__DIR__) . '/private/src/AnalyticsBing.php';
$bingSite = 'https://example.com/';
$bingDay = static fn(string $utc, string $offset): string =>
    '/Date(' . ((new \DateTimeImmutable($utc))->getTimestamp()*1000) . $offset . ')/';
$bingRow = ['Date'=>$bingDay('2026-12-01T08:00:00Z','-0800'),'Clicks'=>0,'Impressions'=>17];
$mockBing = static function(string $url,array $headers,?string $body) use ($bingRow,$bingDay): array {
    check(str_starts_with($url,'https://ssl.bing.com/webmaster/api.svc/json/GetRankAndTrafficStats?'), 'Official Bing endpoint');
    parse_str((string)parse_url($url,PHP_URL_QUERY),$query);
    check($query===['siteUrl'=>'https://example.com/','apikey'=>'fixture+key'], 'Exact Bing property and encoded query key');
    check($body===null && $headers===['Accept: application/json'], 'Read-only Bing GET');
    return ['d'=>[
        ['Date'=>$bingDay('2026-11-30T08:00:00Z','-0800'),'Clicks'=>99,'Impressions'=>999],
        $bingRow
    ]];
};
$bing = analytics_bing_report($bingSite,$day,'fixture+key',$mockBing);
check($bing['metrics']===['clicks'=>'0','impressions'=>'17'] && $bing['timezone']==='-08:00', 'Bing daily filter and explicit zero');
check(analytics_bing_date($bingDay('2026-11-30T22:00:00Z','+0200'))===['day'=>'2026-12-01','timezone'=>'+02:00'], 'Date crosses UTC boundary correctly');
check(analytics_bing_date($bingDay('2026-12-01T00:00:00Z',''))===['day'=>'2026-12-01','timezone'=>'UTC'], 'UTC WCF date');
check(analytics_bing_parse($day,['d'=>[]])['metrics']===null, 'No reported Bing day is not zero');
check(analytics_bing_parse('2026-12-02',['d'=>[$bingRow]])['metrics']===null, 'Other dates not imported');
foreach ([[],['d'=>[$bingRow,$bingRow]],['d'=>[['Date'=>'invalid']]],['d'=>[array_replace($bingRow,['Clicks'=>-1])]]] as $bad) {
    $rejected=false;
    try { analytics_bing_parse($day,$bad); } catch (AnalyticsRemoteError $error) { $rejected=true; }
    check($rejected,'Malformed or duplicated Bing data rejected');
}
foreach (['http://example.com/','https://user@example.com/','https://example.com/?x=1'] as $badSite) {
    $rejected=false;
    try { analytics_identity('bing',$badSite,$day); } catch (RuntimeException $error) { $rejected=true; }
    check($rejected,'Unexpected Bing site identifier rejected');
}
$rejected=false;
try { analytics_identity('bing',$bingSite,'2026-11-30'); } catch (RuntimeException $error) { $rejected=true; }
check($rejected,'Historical Bing date before start rejected');
$bingRun=analytics_begin($pdo,'bing',$bingSite,$day);
analytics_publish($pdo,$bingRun,$bing['timezone'],$bing['metrics']);
$bingRefresh=analytics_begin($pdo,'bing',$bingSite,$day);
analytics_publish($pdo,$bingRefresh,'-08:00',['clicks'=>2,'impressions'=>20]);
$bingEmpty=analytics_begin($pdo,'bing',$bingSite,$day);
analytics_publish($pdo,$bingEmpty,'provider-defined',null);
$bingFail=analytics_begin($pdo,'bing',$bingSite,$day);
analytics_fail($pdo,$bingFail,'http_503');
$saved=query_one("SELECT * FROM admin_analytics_daily WHERE source='bing'");
check((int)$saved['run_id']===$bingRefresh && json_decode($saved['metrics_json'],true)===['clicks'=>'2','impressions'=>'20'], 'Bing refresh safe, empty and error do not erase');
check(query_count('admin_analytics_daily')===3, 'Bing snapshot independent of Google; no duplicates or history');
check(query_one("SELECT metrics_json FROM admin_analytics_daily WHERE source='ga4'")['metrics_json']===$daily['metrics_json'], 'GA4 unchanged after Bing');
fwrite(STDOUT,"PASS: Bing read-only report, date offsets, historical exclusion, empty and repeat-safe storage\n");
