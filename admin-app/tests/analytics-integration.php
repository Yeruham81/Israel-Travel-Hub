<?php
declare(strict_types=1);
namespace ITH\Admin;

use RuntimeException;
// Loaded by the disposable MySQL integration suite only.
require_once dirname(__DIR__) . '/private/src/AnalyticsStorage.php';
require_once dirname(__DIR__) . '/private/src/AnalyticsGoogle.php';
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
// Traffic history predating the affiliate attribution cutoff remains valid.
foreach ([['ga4','123'],['gsc','sc-domain:example.com']] as [$source,$property]) {
    $accepted=true;
    try { analytics_identity($source,$property,'2026-11-30'); } catch (RuntimeException $e) { $accepted=false; }
    check($accepted,'Pre-cutoff traffic date accepted for '.$source);
}
foreach (['2026-02-30','0999-12-31'] as $invalidDay) {
    $rejected=false;
    try { analytics_identity('ga4','123',$invalidDay); } catch (RuntimeException $e) { $rejected=$e->getMessage()==='invalid_reporting_date'; }
    check($rejected,'Invalid GA4 reporting date rejected: '.$invalidDay);
}
$rejected=false;
try { analytics_google_parse('ga4',$day,['metricHeaders'=>[['name'=>'sessions']]]); } catch (AnalyticsRemoteError $e) { $rejected=true; }
check($rejected,'Unexpected report headers rejected');
// Reproduce the actual metadata-only response shape observed on Hostinger.
// The kind value follows Google's documented RunReportResponse constant.
$gaEmptyEnvelope=['metadata'=>['currencyCode'=>'ILS','timeZone'=>'Asia/Jerusalem'],'kind'=>'analyticsData#runReport'];
check(analytics_google_parse('ga4','2026-12-02',$gaEmptyEnvelope)===['timezone'=>'Asia/Jerusalem','metrics'=>null],'GA4 metadata-only report is empty, not failed');
check(analytics_google_parse('ga4','2026-12-02',$gaEmptyEnvelope+['rows'=>[],'rowCount'=>0])['metrics']===null,'Explicit empty row list accepted');
check(analytics_google_parse('ga4','2026-12-02',$gaEmptyEnvelope+['metricHeaders'=>array_map(static fn($n)=>['name'=>$n],analytics_source('ga4'))])['metrics']===null,'Existing header-bearing empty shape accepted');
foreach ([[],['metadata'=>$gaEmptyEnvelope['metadata']],array_replace($gaEmptyEnvelope,['kind'=>'unknown']),
    array_replace($gaEmptyEnvelope,['metadata'=>['timeZone'=>'invalid']]),
    array_replace($gaEmptyEnvelope,['metadata'=>['currencyCode'=>'ILS']]),
    $gaEmptyEnvelope+['metricHeaders'=>null],$gaEmptyEnvelope+['metricHeaders'=>[]],
    $gaEmptyEnvelope+['rowCount'=>1],$gaEmptyEnvelope+['rowCount'=>null],
    $gaEmptyEnvelope+['rows'=>[['metricValues'=>[['value'=>'1'],['value'=>'2'],['value'=>'3']]]]],
    $gaEmptyEnvelope+['error'=>['message'=>'fixture']],
    $gaEmptyEnvelope+['totals'=>[['metricValues'=>[['value'=>'1']]]]]] as $badGaEnvelope) {
    $rejected=false;
    try { analytics_google_parse('ga4','2026-12-02',$badGaEnvelope); } catch (AnalyticsRemoteError $e) { $rejected=true; }
    check($rejected,'Malformed or contradictory headerless GA4 response rejected');
}
$gaZero=$gaEmptyEnvelope+['metricHeaders'=>array_map(static fn($n)=>['name'=>$n],analytics_source('ga4')),
    'rows'=>[['metricValues'=>[['value'=>'0'],['value'=>'0'],['value'=>'0']]]],'rowCount'=>1];
check(analytics_google_parse('ga4','2026-12-02',$gaZero)['metrics']===array_fill_keys(analytics_source('ga4'),'0'),'Explicit GA4 zero remains data');
$gaEmptyParsed=analytics_google_parse('ga4',$day,$gaEmptyEnvelope);
$gaEmptyRetry=analytics_begin($pdo,'ga4','123',$day);
analytics_publish($pdo,$gaEmptyRetry,$gaEmptyParsed['timezone'],$gaEmptyParsed['metrics']);
check(query_one('SELECT status FROM admin_analytics_runs WHERE id=?',[$gaEmptyRetry])['status']==='empty','Metadata-only response logged as empty');
check((int)query_one("SELECT run_id FROM admin_analytics_daily WHERE source='ga4'")['run_id']===$new,'Metadata-only refresh retains prior valid GA4 data');
fwrite(STDOUT,"PASS: analytics additive schema, mock Google adapters, dates, zero/empty/failure and repeat-safe snapshots\n");

require_once dirname(__DIR__) . '/private/src/AnalyticsBing.php';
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
$historicalBing=analytics_bing_report($bingSite,'2026-11-30','fixture+key',$mockBing);
check($historicalBing['metrics']===['clicks'=>'99','impressions'=>'999'],'Available historical Bing date accepted');
foreach ([['ga4','123'],['gsc','sc-domain:example.com'],['bing',$bingSite]] as [$source,$property]) {
    analytics_identity($source,$property,'2025-01-01');
}
foreach ([['tp-stats','123456'],['tp-finance','account'],['tp-payouts','account'],['awin-performance','123:GB'],['awin-transactions','123'],['cj','123:456']] as [$source,$property]) {
    $rejected=false;
    try { analytics_identity($source,$property,'2026-11-30'); } catch (RuntimeException $error) { $rejected=true; }
    check($rejected,'Affiliate cutoff retained for '.$source);
}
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
fwrite(STDOUT,"PASS: Bing read-only report, date offsets, historical traffic, empty and repeat-safe storage\n");

require_once dirname(__DIR__) . '/private/src/AnalyticsTravelpayouts.php';
$tpProject='123456';
$tpMetrics=['redirects_count'=>'9','inits_count'=>'31','paid_actions_count'=>'1',
    'processing_actions_count'=>'2','cancelled_actions_count'=>'0',
    'paid_profit_usd_sum'=>'12.34567890','processing_profit_usd_sum'=>'7.25000000000000',
    'price_usd_sum'=>'250.00'];
$tpRequest=analytics_tp_request($tpProject,$day);
$tpResponse=$tpRequest+['results'=>[['traffic_source'=>123456]+$tpMetrics],'total_rows'=>1];
$mockTp=static function(string $url,array $headers,?string $body) use ($tpResponse,$tpRequest): array {
    check($url==='https://api.travelpayouts.com/statistics/v1/execute_query','Official statistics endpoint');
    check($headers===['Content-Type: application/json','X-Access-Token: fixture'],'Private token only in header');
    $request=json_decode($body,true,32,JSON_THROW_ON_ERROR);
    check($request===$tpRequest,'Exact daily project query');
    check($request['filters']===[
        ['field'=>'date','op'=>'ge','value'=>'2026-12-01'],
        ['field'=>'date','op'=>'lt','value'=>'2026-12-02'],
        ['field'=>'traffic_source','op'=>'eq','value'=>123456],
        ['field'=>'is_bot','op'=>'eq','value'=>false],
        ['field'=>'type','op'=>'ne','value'=>'referral'],
    ],'Exact project, bot, referral and date scope');
    return $tpResponse;
};
$tp=analytics_tp_report($tpProject,$day,'fixture',$mockTp);
check($tp['metrics']===$tpMetrics && $tp['timezone']==='provider-defined','Exact USD decimals and provider date label');
$tpEmpty=array_replace($tpResponse,['results'=>[],'total_rows'=>0]);
check(analytics_tp_parse($tpProject,$day,$tpEmpty)['metrics']===null,'Empty results not fabricated as zero');
$zero=array_fill_keys(analytics_source('tp-stats'),'0');
$tpZero=array_replace($tpResponse,['results'=>[['traffic_source'=>'123456']+$zero]]);
check(analytics_tp_parse($tpProject,$day,$tpZero)['metrics']===$zero,'Explicit zero retained');
$tpWrongProject=array_replace($tpResponse,['results'=>[['traffic_source'=>654321]+$tpMetrics]]);
$tpMissingFilter=array_replace($tpResponse,['filters'=>array_slice($tpRequest['filters'],0,2)]);
$tpWrongScope=$tpResponse;
$tpWrongScope['filters'][2]['value']=654321;
$tpBotScope=$tpResponse;
$tpBotScope['filters'][3]['value']=true;
$tpFloat=array_replace($tpResponse,['results'=>[['traffic_source'=>123456]+array_replace($tpMetrics,['paid_profit_usd_sum'=>1.25])]]);
foreach ([$tpWrongProject,$tpMissingFilter,$tpWrongScope,$tpBotScope,$tpFloat,
    array_replace($tpResponse,['total_rows'=>2]),array_replace($tpResponse,['results'=>[['traffic_source'=>123456]]])] as $bad) {
    $rejected=false;
    try { analytics_tp_parse($tpProject,$day,$bad); } catch (AnalyticsRemoteError $error) { $rejected=true; }
    check($rejected,'Wrong project, scope, partial results or invalid metrics rejected');
}
$rejected=false;
try { analytics_tp_request($tpProject,'2026-11-30'); } catch (RuntimeException $error) { $rejected=true; }
check($rejected,'Statistics historical date before start rejected');
$tpRun=analytics_begin($pdo,'tp-stats',$tpProject,$day);
analytics_publish($pdo,$tpRun,$tp['timezone'],$tp['metrics']);
$tpRefresh=analytics_begin($pdo,'tp-stats',$tpProject,$day);
$tpUpdated=array_replace($tpMetrics,['redirects_count'=>'12','paid_profit_usd_sum'=>'12.34567891']);
analytics_publish($pdo,$tpRefresh,'provider-defined',$tpUpdated);
$tpEmptyRun=analytics_begin($pdo,'tp-stats',$tpProject,$day);
analytics_publish($pdo,$tpEmptyRun,'provider-defined',null);
$tpFailed=analytics_begin($pdo,'tp-stats',$tpProject,$day);
analytics_fail($pdo,$tpFailed,'http_429');
$tpSaved=query_one("SELECT * FROM admin_analytics_daily WHERE source='tp-stats'");
check((int)$tpSaved['run_id']===$tpRefresh && $tpSaved['status']==='data','Latest successful snapshot survives empty and failed refreshes');
$tpActual=json_decode($tpSaved['metrics_json'],true,32,JSON_THROW_ON_ERROR);
check(is_array($tpActual),'Saved statistics metrics are an object');
$tpExpected=$tpUpdated;
// MySQL JSON object key order is not preserved. Compare keys and exact
// string values after sorting; no numeric coercion or rounding.
ksort($tpActual,SORT_STRING);
ksort($tpExpected,SORT_STRING);
check($tpActual===$tpExpected,'Exact decimals survive refresh and errors');
check(query_count('admin_analytics_daily')===4,'Independent project daily snapshot');
check(query_one("SELECT metrics_json FROM admin_analytics_daily WHERE source='bing'")['metrics_json']===$saved['metrics_json'],'Bing unchanged after affiliate ingestion');
fwrite(STDOUT,"PASS: Travelpayouts project scope, USD precision, daily filtering, empty and repeat-safe storage\n");

require_once dirname(__DIR__) . '/private/src/AnalyticsTravelpayoutsFinance.php';
$financeClock=static fn(): \DateTimeImmutable => new \DateTimeImmutable('2026-11-30T22:30:00Z');
$financeMock=static function(string $url,array $headers,?string $body): array {
    check($headers===['Accept: application/json','X-Access-Token: fixture'] && $body===null,'Finance read-only GET, header token');
    return match ($url) {
        'https://api.travelpayouts.com/finance/v2/get_user_balance'=>['balance'=>['usd'=>'-12.34000001','eur'=>'1']],
        'https://api.travelpayouts.com/finance/v2/get_user_next_payout'=>['next_payout'=>['usd'=>'25.12345678']],
        default=>throw new RuntimeException('unexpected_test_endpoint'),
    };
};
$finance=analytics_tp_finance_report($day,'fixture',$financeMock,$financeClock);
check($finance===['timezone'=>'Asia/Jerusalem','metrics'=>['balance_usd'=>'-12.34000001','next_payout_usd'=>'25.12345678']],'Current-day exact account balance and next payout');
$rejected=false;
try { analytics_tp_finance_report('2026-12-02','fixture',$financeMock,$financeClock); } catch (AnalyticsRemoteError $error) { $rejected=true; }
check($rejected,'Current balance cannot be mislabeled as historical or future');
$clockCalls=0;
$midnightClock=static function() use (&$clockCalls): \DateTimeImmutable {
    return new \DateTimeImmutable($clockCalls++===0?'2026-12-01T21:59:59Z':'2026-12-01T22:00:00Z');
};
$rejected=false;
try { analytics_tp_finance_report($day,'fixture',$financeMock,$midnightClock); } catch (AnalyticsRemoteError $error) { $rejected=true; }
check($rejected,'Midnight crossing does not publish stale date label');
$rejected=false;
try { analytics_identity('tp-finance',$tpProject,$day); } catch (RuntimeException $error) { $rejected=true; }
check($rejected,'Account data cannot be tagged as project data');
$payoutFixture=static fn(string $d,string $id,string $currency,string $amount): array =>
    ['paid_at'=>$d.' 13:34:42','payment_uuid'=>'4af0c247-df4c-4873-a6b6-7bbf91afa3b'.$id,'currency'=>$currency,'amount'=>$amount,'comment'=>'private fixture','payment_info_id'=>1234];
$payoutRows=[
    $payoutFixture('2026-11-30','1','usd','999'),
    $payoutFixture($day,'2','usd','9007199254740993.000000000000000000000001'),
    $payoutFixture($day,'3','usd','0.999999999999999999999999'),
    $payoutFixture($day,'4','eur','7.25'),
    $payoutFixture($day,'5','rub','0'),
    $payoutFixture('2026-12-02','6','usd','999'),
];
$payoutMock=static function(string $url,array $headers,?string $body) use ($payoutRows): array {
    check($url==='https://api.travelpayouts.com/finance/v2/get_user_payments' && $body===null,'Payments history GET');
    check($headers===['Accept: application/json','X-Access-Token: fixture'],'Payments token header');
    return $payoutRows;
};
$payout=analytics_tp_payouts_report($day,'fixture',$payoutMock);
check($payout===['timezone'=>'provider-defined','metrics'=>[
    'payments_usd_count'=>'2','payments_eur_count'=>'1','payments_rub_count'=>'1',
    'payments_usd_sum'=>'9007199254740994','payments_eur_sum'=>'7.25','payments_rub_sum'=>'0'
]],'Exact payout addition, historical exclusion, original currencies, no private details');
check(analytics_tp_payout_add('0.0001','0.00002')==='0.00012','Exact fractional addition');
check(analytics_tp_payouts_parse($day,[])['metrics']===null,'Ambiguous empty account history is not a fabricated zero');
check(analytics_tp_payouts_parse($day,[$payoutRows[0]])['metrics']===array_fill_keys(analytics_source('tp-payouts'),'0'),'Known list without selected date has zero payments');
foreach ([
    [$payoutRows[1],$payoutRows[1]],
    [array_replace($payoutRows[1],['amount'=>0.5])],
    [array_replace($payoutRows[1],['amount'=>'-1'])],
    [array_replace($payoutRows[1],['currency'=>'gbp'])],
    [array_replace($payoutRows[1],['paid_at'=>'2026-11-31 00:00:00'])],
] as $bad) {
    $rejected=false;
    try { analytics_tp_payouts_parse($day,$bad); } catch (AnalyticsRemoteError $error) { $rejected=true; }
    check($rejected,'Invalid or duplicate payout data rejected');
}
foreach (['tp-finance'=>$finance,'tp-payouts'=>$payout] as $financeSource=>$item) {
    $financeRun=analytics_begin($pdo,$financeSource,'account',$day);
    analytics_publish($pdo,$financeRun,$item['timezone'],$item['metrics']);
    $financeRefresh=analytics_begin($pdo,$financeSource,'account',$day);
    analytics_publish($pdo,$financeRefresh,$item['timezone'],$item['metrics']);
    $financeFail=analytics_begin($pdo,$financeSource,'account',$day);
    analytics_fail($pdo,$financeFail,'http_503');
    $financeEmpty=analytics_begin($pdo,$financeSource,'account',$day);
    analytics_publish($pdo,$financeEmpty,$item['timezone'],null);
    $financeSaved=query_one('SELECT * FROM admin_analytics_daily WHERE source=?',[$financeSource]);
    $financeActual=json_decode($financeSaved['metrics_json'],true,32,JSON_THROW_ON_ERROR);
    $financeExpected=$item['metrics'];
    ksort($financeActual,SORT_STRING); ksort($financeExpected,SORT_STRING);
    check((int)$financeSaved['run_id']===$financeRefresh && $financeActual===$financeExpected,'Finance exact snapshot survives repeat and failure');
}
check(query_count('admin_analytics_daily')===6,'Separate account balance and payout snapshots');
check(query_one("SELECT metrics_json FROM admin_analytics_daily WHERE source='tp-stats'")['metrics_json']===$tpSaved['metrics_json'],'Project statistics unchanged by account finance');
fwrite(STDOUT,"PASS: Travelpayouts account finance, dated snapshots, exact currency payout totals and project isolation\n");

require_once dirname(__DIR__) . '/private/src/AnalyticsAwin.php';
$awinPublisher='123456';
$awinProperty=$awinPublisher.':GB';
$awinRow=['publisherId'=>123456,'advertiserId'=>345,'region'=>'GB','currency'=>'GBP','clicks'=>7,'impressions'=>11];
$awinRow2=array_replace($awinRow,['advertiserId'=>346,'currency'=>'EUR','clicks'=>'3','impressions'=>5]);
$awinMock=static function(string $url,array $headers,?string $body) use ($awinRow,$awinRow2): array {
    check(str_starts_with($url,'https://api.awin.com/publishers/123456/reports/advertiser?'),'Awin regional report endpoint');
    parse_str((string)parse_url($url,PHP_URL_QUERY),$q);
    check($q===['startDate'=>'2026-12-01','endDate'=>'2026-12-01','region'=>'GB','dateType'=>'transaction','timezone'=>'UTC','accessToken'=>'fixture+key'],'Exact Awin region and day');
    check($body===null && $headers===['Accept: application/json'],'Awin read-only GET');
    return [$awinRow,$awinRow2];
};
$awinPerf=analytics_awin_report('awin-performance',$awinProperty,$day,'fixture+key',$awinMock);
check($awinPerf===['timezone'=>'UTC','metrics'=>['clicks'=>'10','impressions'=>'16']],'Awin regional traffic sum');
check(analytics_awin_parse('awin-performance',$awinProperty,$day,[])['metrics']===null,'Empty report distinct from zero');
check(analytics_awin_parse('awin-performance',$awinProperty,$day,['statusCodeValue'=>200,'body'=>[$awinRow,$awinRow2]])===$awinPerf,'Documented report wrapper');
foreach ([[$awinRow,$awinRow],[array_replace($awinRow,['region'=>'US'])],[array_replace($awinRow,['publisherId'=>222])],[array_replace($awinRow,['clicks'=>-1])]] as $bad) {
    $rejected=false;
    try { analytics_awin_parse('awin-performance',$awinProperty,$day,$bad); } catch (AnalyticsRemoteError $error) { $rejected=true; }
    check($rejected,'Wrong Awin scope, duplicate or invalid traffic rejected');
}
$awinTxn=['id'=>1,'publisherId'=>123456,'transactionDate'=>$day.'T13:30:00','commissionStatus'=>'pending','commissionAmount'=>['amount'=>5.59,'currency'=>'GBP'],'orderRef'=>'private','ipHash'=>'private'];
$awinTxns=[$awinTxn,
    array_replace($awinTxn,['id'=>2,'commissionAmount'=>['amount'=>'0.000001','currency'=>'GBP']]),
    array_replace($awinTxn,['id'=>3,'commissionStatus'=>'approved','commissionAmount'=>['amount'=>12.34,'currency'=>'USD']]),
    array_replace($awinTxn,['id'=>4,'commissionStatus'=>'declined','commissionAmount'=>['amount'=>'-1.25','currency'=>'GBP']]),
    array_replace($awinTxn,['id'=>5,'commissionStatus'=>'deleted','commissionAmount'=>['amount'=>0,'currency'=>'EUR']])];
$awinTxnMock=static function(string $url,array $headers,?string $body) use ($awinTxns): array {
    check(str_starts_with($url,'https://api.awin.com/publishers/123456/transactions/?') && $body===null,'Awin transaction GET');
    parse_str((string)parse_url($url,PHP_URL_QUERY),$q);
    check($q===['startDate'=>'2026-12-01T00:00:00','endDate'=>'2026-12-01T23:59:59','dateType'=>'transaction','timezone'=>'UTC','showBasketProducts'=>'false','accessToken'=>'fixture'],'Awin transaction date scope');
    return $awinTxns;
};
$awinTrans=analytics_awin_report('awin-transactions',$awinPublisher,$day,'fixture',$awinTxnMock);
$awinExpected=['pending_count'=>'2','approved_count'=>'1','declined_count'=>'1','deleted_count'=>'1','commission_by_currency'=>[
    'EUR'=>['pending'=>'0','approved'=>'0','declined'=>'0','deleted'=>'0'],
    'GBP'=>['pending'=>'5.590001','approved'=>'0','declined'=>'-1.25','deleted'=>'0'],
    'USD'=>['pending'=>'0','approved'=>'12.34','declined'=>'0','deleted'=>'0']]];
check($awinTrans===['timezone'=>'UTC','metrics'=>$awinExpected],'Status totals and separate fixed-point original currencies');
foreach ([[$awinTxn,$awinTxn],[array_replace($awinTxn,['transactionDate'=>'2026-11-30T00:00:00'])],[array_replace($awinTxn,['commissionStatus'=>'unknown'])],[array_replace($awinTxn,['commissionAmount'=>['amount'=>'0.0000001','currency'=>'GBP']])]] as $bad) {
    $rejected=false;
    try { analytics_awin_parse('awin-transactions',$awinPublisher,$day,$bad); } catch (AnalyticsRemoteError $error) { $rejected=true; }
    check($rejected,'Invalid or duplicate Awin transactions rejected');
}
$rejected=false;
try { analytics_identity('awin-performance','123456:ZZ',$day); } catch (RuntimeException $error) { $rejected=true; }
check($rejected,'Explicit supported region required');
$rejected=false;
try { analytics_identity('awin-transactions',$awinPublisher,'2026-11-30'); } catch (RuntimeException $error) { $rejected=true; }
check($rejected,'Awin pre-start data rejected');
foreach (['awin-performance'=>[$awinProperty,$awinPerf],'awin-transactions'=>[$awinPublisher,$awinTrans]] as $awinSource=>[$awinKey,$awinItem]) {
    $awinRun=analytics_begin($pdo,$awinSource,$awinKey,$day);
    analytics_publish($pdo,$awinRun,'UTC',$awinItem['metrics']);
    $awinRefresh=analytics_begin($pdo,$awinSource,$awinKey,$day);
    analytics_publish($pdo,$awinRefresh,'UTC',$awinItem['metrics']);
    $awinEmpty=analytics_begin($pdo,$awinSource,$awinKey,$day);
    analytics_publish($pdo,$awinEmpty,'UTC',null);
    $awinFailed=analytics_begin($pdo,$awinSource,$awinKey,$day);
    analytics_fail($pdo,$awinFailed,'http_429');
    $awinSaved=query_one('SELECT * FROM admin_analytics_daily WHERE source=?',[$awinSource]);
    // Normalize recursively via the same schema validator; MySQL may reorder JSON keys.
    $awinActual=analytics_metrics($awinSource,json_decode($awinSaved['metrics_json'],true,32,JSON_THROW_ON_ERROR));
    check((int)$awinSaved['run_id']===$awinRefresh && $awinActual===$awinItem['metrics'],'Awin typed values survive refresh and failure');
}
check(query_count('admin_analytics_daily')===8,'Independent region and publisher snapshots');
check(query_one("SELECT metrics_json FROM admin_analytics_daily WHERE source='tp-stats'")['metrics_json']===$tpSaved['metrics_json'],'Travelpayouts unchanged');
fwrite(STDOUT,"PASS: Awin regional traffic, publisher transactions, currency isolation and repeat-safe storage\n");

require_once dirname(__DIR__) . '/private/src/AnalyticsCJ.php';
$cjProperty='123456:654321';
check(analytics_cj_config_parse(['enabled'=>false])===null,'CJ disabled explicitly');
$cjMissing=sys_get_temp_dir().'/ith-cj-missing-'.bin2hex(random_bytes(12)).'.json';
check(analytics_cj_config($cjMissing)===null,'CJ missing configuration defaults disabled');
check(analytics_cj_config_parse(['enabled'=>true,'publisher_cid'=>'123456','website_pid'=>'654321'])===$cjProperty,'Exact CJ activation scope');
foreach ([[],['enabled'=>'true'],['enabled'=>true,'publisher_cid'=>'123456'],['enabled'=>true,'publisher_cid'=>'123456','website_pid'=>'0']] as $bad) {
    $rejected=false;
    try { analytics_cj_config_parse($bad); } catch (AnalyticsRemoteError $error) { $rejected=true; }
    check($rejected,'Malformed activation rejected');
}
check(analytics_cj_decimal_add('9007199254740993.000000000000000000000001','0.999999999999999999999999')==='9007199254740994','Exact CJ carry');
check(analytics_cj_decimal_add('1.852','-1.852')==='0','Exact cancelled commission');
check(analytics_cj_decimal_add('-12.34','0.340000000000000000000001')==='-11.999999999999999999999999','Exact signed subtraction');
check(analytics_cj_decimal_add('-1.1','-2.02')==='-3.12','Exact negative addition');
check(analytics_cj_decimal_add('-1','2.01')==='1.01','Opposite signs crossing zero');
$cjRow=['commissionId'=>'100','publisherId'=>'123456','websiteId'=>'654321','postingDate'=>$day.'T01:00:00Z',
    'original'=>true,'actionStatus'=>'new','pubCommissionAmountUsd'=>'12.345678901234567890123456'];
$cjCorrection=array_replace($cjRow,['commissionId'=>'101','original'=>false,'pubCommissionAmountUsd'=>'-2.345678901234567890123456']);
$cjClosed=array_replace($cjRow,['commissionId'=>'102','actionStatus'=>'closed','pubCommissionAmountUsd'=>'7.01']);
$cjEnvelope=static fn(array $rows,bool $complete,?string $cursor): array =>
    ['data'=>['publisherCommissions'=>['count'=>count($rows),'payloadComplete'=>$complete,'maxCommissionId'=>$cursor,'records'=>$rows]]];
$cjCalls=0;
$cjMock=static function(string $url,array $headers,?string $body) use (&$cjCalls,$cjRow,$cjCorrection,$cjClosed,$cjEnvelope): array {
    check($url==='https://commissions.api.cj.com/query','Official CJ endpoint');
    check($headers===['Authorization: Bearer fixture','Content-Type: application/json','Accept: application/json'],'CJ token only in header');
    $query=json_decode($body,true,32,JSON_THROW_ON_ERROR)['query'];
    check(str_contains($query,'forPublishers:["123456"],websiteIds:["654321"]'),'Exact CID and website PID');
    check(str_contains($query,'sincePostingDate:"2026-12-01T00:00:00Z",beforePostingDate:"2026-12-02T00:00:00Z"'),'Exact UTC posting day');
    if ($cjCalls++===0) {
        check(!str_contains($query,'sinceCommissionId:'),'First page has no cursor');
        return $cjEnvelope([$cjRow],false,'100');
    }
    check(str_contains($query,'sinceCommissionId:"100"'),'Next page uses previous cursor');
    return $cjEnvelope([$cjCorrection,$cjClosed],true,'102');
};
$rejected=false;
try { analytics_cj_report($cjProperty,$day,'fixture',$cjMock,null); } catch (AnalyticsRemoteError $error) { $rejected=true; }
check($rejected && $cjCalls===0,'Disabled CJ sends no requests');
$rejected=false;
try { analytics_cj_report($cjProperty,$day,'fixture',$cjMock,'123456:999'); } catch (AnalyticsRemoteError $error) { $rejected=true; }
check($rejected && $cjCalls===0,'Wrong configured property sends no requests');
$cj=analytics_cj_report($cjProperty,$day,'fixture',$cjMock,$cjProperty);
$cjExpected=['record_count'=>'3','original_count'=>'2','correction_count'=>'1','new_count'=>'2','extended_count'=>'0',
    'locked_count'=>'0','closed_count'=>'1','net_commission_usd_sum'=>'17.01','new_commission_usd_sum'=>'10',
    'extended_commission_usd_sum'=>'0','locked_commission_usd_sum'=>'0','closed_commission_usd_sum'=>'7.01'];
check($cjCalls===2 && $cj===['timezone'=>'UTC','metrics'=>$cjExpected],'Complete paginated signed commission aggregates');
$cjEmptyMock=static fn($url,$headers,$body): array => $cjEnvelope([],true,null);
check(analytics_cj_report($cjProperty,$day,'fixture',$cjEmptyMock,$cjProperty)['metrics']===null,'Empty response not measured zero');
foreach ([
    ['errors'=>[['message'=>'fixture']]]+$cjEnvelope([$cjRow],true,'100'),
    $cjEnvelope([$cjRow,$cjRow],true,'100'),
    $cjEnvelope([array_replace($cjRow,['websiteId'=>'999'])],true,'100'),
    $cjEnvelope([array_replace($cjRow,['publisherId'=>'999'])],true,'100'),
    $cjEnvelope([array_replace($cjRow,['postingDate'=>'2026-11-30T23:59:59Z'])],true,'100'),
    $cjEnvelope([array_replace($cjRow,['actionStatus'=>'unknown'])],true,'100'),
    $cjEnvelope([array_replace($cjRow,['pubCommissionAmountUsd'=>1.25])],true,'100'),
    $cjEnvelope([],false,'100'),
    $cjEnvelope([$cjRow],false,null),
] as $bad) {
    $rejected=false;
    try { analytics_cj_report($cjProperty,$day,'fixture',static fn($url,$headers,$body): array=>$bad,$cjProperty); }
    catch (AnalyticsRemoteError $error) { $rejected=true; }
    check($rejected,'CJ rejects partial, wrong-scope, duplicate or malformed data');
}
$rejected=false;
try { analytics_cj_report($cjProperty,$day,'fixture',static fn($url,$headers,$body): array=>$cjEnvelope([$cjRow],false,'100'),$cjProperty); }
catch (AnalyticsRemoteError $error) { $rejected=true; }
check($rejected,'CJ rejects repeated page');
$rejected=false;
try { analytics_cj_query($cjProperty,'2026-11-30',null); } catch (RuntimeException $error) { $rejected=true; }
check($rejected,'CJ pre-start reporting date rejected');
$cjRun=analytics_begin($pdo,'cj',$cjProperty,$day);
analytics_publish($pdo,$cjRun,'UTC',$cj['metrics']);
$cjRefresh=analytics_begin($pdo,'cj',$cjProperty,$day);
analytics_publish($pdo,$cjRefresh,'UTC',$cj['metrics']);
$cjEmpty=analytics_begin($pdo,'cj',$cjProperty,$day);
analytics_publish($pdo,$cjEmpty,'UTC',null);
$cjFailed=analytics_begin($pdo,'cj',$cjProperty,$day);
analytics_fail($pdo,$cjFailed,'http_429');
$cjSaved=query_one("SELECT * FROM admin_analytics_daily WHERE source='cj'");
$cjActual=json_decode($cjSaved['metrics_json'],true,32,JSON_THROW_ON_ERROR);
ksort($cjActual,SORT_STRING); ksort($cjExpected,SORT_STRING);
check((int)$cjSaved['run_id']===$cjRefresh && $cjActual===$cjExpected,'CJ precise snapshot survives repeat, empty and error');
check(query_count('admin_analytics_daily')===9,'CJ independent daily snapshot');
check(query_one("SELECT metrics_json FROM admin_analytics_daily WHERE source='tp-stats'")['metrics_json']===$tpSaved['metrics_json'],'Existing project statistics unchanged');
fwrite(STDOUT,"PASS: CJ opt-in activation, exact website scope, pagination, signed USD corrections and repeat-safe storage\n");

require_once dirname(__DIR__).'/private/src/AnalyticsScheduler.php';
$scheduleCfg=['enabled'=>true,'ga4'=>'123','gsc'=>'sc-domain:example.com','bing'=>'https://example.com/',
    'tp-stats'=>'12345','awin-publisher'=>'123456','awin-regions'=>['GB'],'include-cj'=>false];
$scheduled=analytics_schedule_sources($scheduleCfg,static function(){ throw new RuntimeException('CJ must not be read'); });
check(count($scheduled)===8 && !in_array('cj',array_column($scheduled,0),true),'Scheduler excludes disabled CJ');
check(analytics_schedule_sources(['enabled'=>false])===[],'Disabled scheduler makes no plan');
check(analytics_schedule_config($cjMissing)===[],'Absent scheduler config disables collection');
$rejected=false;
try { analytics_schedule_sources(array_replace($scheduleCfg,['awin-regions'=>['GB','GB']])); } catch (RuntimeException $error) { $rejected=true; }
check($rejected,'Duplicate regional jobs rejected');
$withCj=analytics_schedule_sources(array_replace($scheduleCfg,['include-cj'=>true]),static fn()=> '123456:654321');
check(count($withCj)===9 && end($withCj)===['cj','123456:654321'],'Explicit dual CJ opt-in');
$now=new \DateTimeImmutable('2026-12-01T22:30:00Z');
$jobs=analytics_schedule_jobs($scheduled,$now);
foreach ($jobs as $j) if (!analytics_is_traffic($j['source'])) check($j['day']>=ANALYTICS_START,'Scheduler respects affiliate reporting start');
$financeJobs=array_values(array_filter($jobs,static fn($j)=>$j['source']==='tp-finance'));
check(count($financeJobs)===1 && $financeJobs[0]['day']==='2026-12-02','Finance only current Israel day');
$gscJobs=array_values(array_filter($jobs,static fn($j)=>$j['source']==='gsc'));
check(count($gscJobs)===ANALYTICS_GSC_HISTORY_DAYS && $gscJobs[0]['day']==='2026-12-01' && end($gscJobs)['day']<'2026-12-01','Source-local Pacific date and history');
$futureJobs=analytics_schedule_jobs($scheduled,new \DateTimeImmutable('2027-05-01T12:00:00Z'));
check(count(array_filter($futureJobs,static fn($j)=>$j['source']==='tp-stats'))===90,'Bounded affiliate refresh dates');
check(count(array_filter($futureJobs,static fn($j)=>$j['source']==='ga4'))===ANALYTICS_TRAFFIC_HISTORY_DAYS,'Bounded historical traffic dates');
$sample=['source'=>'ga4','property'=>'123','day'=>'2026-12-01','age'=>0,'interval'=>43200];
$key='ga4|123|2026-12-01';
$attempt=['status'=>'data','started_at'=>'2026-12-01 22:05:00','finished_at'=>'2026-12-01 22:05:03'];
check(analytics_schedule_due([$sample],[$key=>$attempt],$now)===[],'Fresh report not queried again');
check(count(analytics_schedule_due([$sample],[$key=>array_replace($attempt,['finished_at'=>'2026-11-30 21:00:00'])],$now))===1,'Report from an earlier UTC window is due');
check(analytics_schedule_due([$sample],[$key=>array_replace($attempt,['status'=>'failed'])],$now)===[],'Failed report backs off until next UTC window');
check(count(analytics_schedule_due([$sample],[$key=>$attempt],$now,true))===1,'Manual refresh bypasses scheduled cadence');
check(analytics_schedule_due([$sample],[$key=>array_replace($attempt,['finished_at'=>'2026-12-01 22:28:00'])],$now,true)===[],'Manual rapid repeat suppressed');
check(analytics_schedule_due([array_replace($sample,['age'=>2])],[],$now,true)===[],'Manual refresh excludes older historical dates');
check(analytics_schedule_due([$sample],[$key=>['status'=>'running','started_at'=>'2026-12-01 22:00:00','finished_at'=>null]],$now,true)===[],'Manual refresh respects active run');
$weekly=array_replace($sample,['age'=>4,'interval'=>604800]);
$monthly=array_replace($sample,['age'=>20,'interval'=>2592000]);
check(analytics_schedule_due([$weekly],[$key=>array_replace($attempt,['finished_at'=>'2026-11-30 12:00:00'])],$now)===[],'Recent history weekly not daily');
check(count(analytics_schedule_due([$weekly],[$key=>array_replace($attempt,['finished_at'=>'2026-11-25 12:00:00'])],$now))===1,'Weekly history due');
check(analytics_schedule_due([$monthly],[$key=>array_replace($attempt,['finished_at'=>'2026-11-25 12:00:00'])],$now)===[],'Older history not refreshed weekly');
check(count(analytics_schedule_due([$monthly],[$key=>array_replace($attempt,['finished_at'=>'2026-11-02 12:00:00'])],$now))===1,'Older history due after thirty calendar days');
check(analytics_schedule_due([$sample],[$key=>array_replace($attempt,['finished_at'=>'2026-12-01 21:59:00'])],$now)===[],'Israel midnight does not create an extra UTC sync window');
$morning=new \DateTimeImmutable('2026-12-02T04:00:00Z');
$evening=new \DateTimeImmutable('2026-12-02T16:00:00Z');
$beforeEvening=new \DateTimeImmutable('2026-12-02T15:59:59Z');
$morningAttempt=array_replace($attempt,['started_at'=>'2026-12-02 04:00:00','finished_at'=>'2026-12-02 04:04:59']);
check(count(analytics_schedule_due([$sample],[$key=>$attempt],$morning))===1,'Morning UTC window eligible after previous evening');
check(analytics_schedule_due([$sample],[$key=>$morningAttempt],$beforeEvening)===[],'No additional automatic refresh within morning window');
check(count(analytics_schedule_due([$sample],[$key=>$morningAttempt],$evening))===1,'Evening UTC window eligible despite late morning completion');
check(count(analytics_schedule_due([array_replace($sample,['age'=>1])],[$key=>$morningAttempt],$evening))===1,'Yesterday follows same two-window cadence');
check(count(analytics_schedule_due([$sample],[$key=>array_replace($morningAttempt,['status'=>'failed'])],$evening))===1,'Failed morning attempt eligible in evening');
check(count(analytics_schedule_due([$weekly],[$key=>array_replace($morningAttempt,['status'=>'failed'])],$evening))===1,'Historical failure eligible in next window');
check(analytics_schedule_due([$weekly],[$key=>$morningAttempt],$evening)===[],'Successful weekly history not refreshed in evening');
check(analytics_schedule_due([$monthly],[$key=>$morningAttempt],$evening)===[],'Successful monthly history not refreshed in evening');
check(analytics_schedule_slot($beforeEvening->getTimestamp())+1===analytics_schedule_slot($evening->getTimestamp()),'Exact UTC window boundary');
check(analytics_schedule_slot($morning->getTimestamp())+1===analytics_schedule_slot($evening->getTimestamp()),'Twelve-hour UTC window spacing');
foreach ($jobs as $j) if ($j['age']<=1) check($j['interval']===ANALYTICS_RECENT_INTERVAL,'Recent jobs use twelve-hour policy');
check(ANALYTICS_BATCH_LIMIT===48 && ANALYTICS_BATCH_SECONDS===300,'Per-batch workload bounded');
check(count(analytics_schedule_due([$sample],[$key=>['status'=>'running','started_at'=>'2026-12-01 20:00:00','finished_at'=>null]],$now))===1,'Interrupted run can be retried');
$history=array_replace($sample,['age'=>30,'interval'=>2592000,'history'=>true]);
check(analytics_schedule_due([$history],[$key=>$attempt],$now)===[],'Do not recollect completed historical dates');
check(analytics_schedule_due([$history],[$key=>array_replace($attempt,['status'=>'empty'])],$now)===[],'No repeated import of provider-empty historical dates');
check(count(analytics_schedule_due([$history],[],$now,true))===1,'Explicit missing-date import includes older dates');
$partnerJob=['source'=>'tp-stats','property'=>'123456','day'=>'2026-12-01','age'=>1,'interval'=>43200];
$dueHistory=analytics_schedule_due([$history,$partnerJob],[],$now);
check($dueHistory[0]['source']==='tp-stats','Regular affiliate refresh prioritized over backfill');
$requested=analytics_history_jobs($scheduled,$now,'2026-10-01','2026-10-03');
check(count($requested)===9&&count(array_filter($requested,static fn($j)=>!analytics_is_traffic($j['source'])))===0,'Explicit historical range only includes traffic sources');
$bingCalls=0;
$cachedHttp=analytics_batch_http(static function($url,$headers,$body) use (&$bingCalls) { $bingCalls++; return ['d'=>[]]; });
$fixtureUrl='https://ssl.bing.com/webmaster/api.svc/json/GetRankAndTrafficStats?siteUrl=fixture';
$cachedHttp($fixtureUrl,[],null);$cachedHttp($fixtureUrl,[],null);
check($bingCalls===1,'Bing historical collection reuses the same response');
$lasts=analytics_schedule_attempts($pdo,[['cj',$cjProperty]]);
check($lasts['cj|'.$cjProperty.'|'.$day]['status']==='failed','Latest attempt from existing audit table');
$log=[];
$runJobs=[
    ['source'=>'tp-stats','day'=>$day,'property'=>'12345'],
    ['source'=>'tp-finance','day'=>$day,'property'=>'account'],
    ['source'=>'ga4','day'=>$day,'property'=>'123'],
    ['source'=>'gsc','day'=>$day,'property'=>'sc-domain:example.com'],
];
$batchResult=analytics_schedule_run($runJobs,static function($job){
    if ($job['source']==='tp-stats') throw new AnalyticsRemoteError('http_429');
    return 'data';
},static fn()=>true,static function($line) use (&$log){$log[]=$line;},2);
check($batchResult===['attempted'=>2,'data'=>1,'empty'=>0,'failed'=>1,'skipped'=>0,'deferred'=>2],'Bounded attempts; provider failure defers related source and allows unrelated provider');
check(count($log)===2 && str_contains($log[0],'http_429'),'Safe failure log');
$deferred=analytics_schedule_run($runJobs,static function(){throw new RuntimeException('must not run');},static fn()=>false,static function(){});
check($deferred['attempted']===0 && $deferred['deferred']===4,'Time budget respected');
$lockFile=tempnam(sys_get_temp_dir(),'ith-analytics-lock-');
$first=analytics_schedule_lock($lockFile);
check(is_resource($first) && analytics_schedule_lock($lockFile)===null,'Concurrent batch prevented');
flock($first,LOCK_UN); fclose($first); unlink($lockFile);
fwrite(STDOUT,"PASS: analytics scheduler opt-in, source dates, twice-daily UTC windows, bounded refresh, retry isolation and exclusive lock\n");


require_once dirname(__DIR__).'/private/src/AnalyticsDashboard.php';
$dashNow=new \DateTimeImmutable('2026-12-03T12:00:00Z');
check(analytics_dashboard_range([],$dashNow)===['2026-11-04','2026-12-03'],'Traffic dashboard shows full default range');
check(analytics_dashboard_range([],$dashNow,'affiliate')===['2026-12-01','2026-12-03'],'Affiliate dashboard start clamp');
check(analytics_dashboard_range(['from'=>'2026-10-01','to'=>'2026-11-30'],$dashNow)===['2026-10-01','2026-11-30'],'Historical traffic dashboard range');
check(analytics_dashboard_range(['from'=>'2026-12-01','to'=>'2026-12-02'],$dashNow)===['2026-12-01','2026-12-02'],'Dashboard range');
foreach ([['from'=>'2025-01-01','to'=>'2026-12-01'],['from'=>'2026-12-03','to'=>'2026-12-01'],['from'=>['bad'],'to'=>'2026-12-01'],['from'=>'2026-12-01','to'=>'2026-12-04']] as $bad) {
    $rejected=false; try { analytics_dashboard_range($bad,$dashNow); } catch (RuntimeException $error) { $rejected=true; }
    check($rejected,'Invalid date range rejected');
}
$rejected=false; try { analytics_dashboard_range(['from'=>'2026-11-30','to'=>'2026-12-01'],$dashNow,'affiliate'); } catch (RuntimeException $error) { $rejected=true; }
check($rejected,'Affiliate dashboard rejects pre-cutoff dates');
$dashRow=static fn($day,$m,$status='data')=>['report_date'=>$day,'source_timezone'=>'UTC','status'=>$status,'metrics_json'=>$m===null?null:json_encode($m,JSON_THROW_ON_ERROR)];
$dashGa=analytics_dashboard_summary('ga4',[
    $dashRow('2026-12-01',['sessions'=>'5','activeUsers'=>'3','screenPageViews'=>'10']),
    $dashRow('2026-12-02',['sessions'=>'7','activeUsers'=>'4','screenPageViews'=>'13']),
    $dashRow('2026-12-03',null,'empty')],4);
check($dashGa['totals']===['sessions'=>'12','screenPageViews'=>'23'] && $dashGa['data']===2 && $dashGa['empty']===1 && $dashGa['missing']===1,'Coverage and nonadditive active users');
$dashSearch=analytics_dashboard_summary('gsc',[
    $dashRow('2026-12-01',['clicks'=>'2','impressions'=>'10','ctr'=>0.2,'position'=>2]),
    $dashRow('2026-12-02',['clicks'=>'9','impressions'=>'90','ctr'=>0.1,'position'=>8])],2);
check($dashSearch['totals']['ctr']==='11.00%' && $dashSearch['totals']['position']==='7.40','Weighted search metrics');
$dashFinance=analytics_dashboard_summary('tp-finance',[
    $dashRow('2026-12-01',['balance_usd'=>'12.345','next_payout_usd'=>'1']),
    $dashRow('2026-12-02',['balance_usd'=>'22.345','next_payout_usd'=>'2'])],2);
check($dashFinance['totals']['balance_usd']==='22.345' && $dashFinance['latest_date']==='2026-12-02','Latest finance snapshot not sum');
$dashEmpty=analytics_dashboard_summary('bing',[$dashRow('2026-12-01',null,'empty')],1);
check($dashEmpty['totals']===[] && $dashEmpty['empty']===1,'Empty is not zero');
$dashAwin=analytics_dashboard_summary('awin-transactions',[
    $dashRow('2026-12-01',['pending_count'=>'1','approved_count'=>'1','declined_count'=>'0','deleted_count'=>'0','commission_by_currency'=>['EUR'=>['pending'=>'1.1','approved'=>'2.01','declined'=>'0','deleted'=>'0']]]),
    $dashRow('2026-12-02',['pending_count'=>'1','approved_count'=>'1','declined_count'=>'0','deleted_count'=>'0','commission_by_currency'=>['EUR'=>['pending'=>'-0.1','approved'=>'0.09','declined'=>'0','deleted'=>'0'],'USD'=>['pending'=>'3','approved'=>'4','declined'=>'0','deleted'=>'0']]])],2);
check($dashAwin['currencies']['EUR']['pending']==='1' && $dashAwin['currencies']['EUR']['approved']==='2.1' && $dashAwin['currencies']['USD']['approved']==='4','Exact signed commissions and currency isolation');
$scoped=analytics_dashboard_load($pdo,[['ga4','123'],['ga4','999']],'2026-12-01','2026-12-01',$dashNow);
check($scoped[0]['summary']['totals']['sessions']==='4' && $scoped[1]['summary']['totals']===[],'Dashboard property scoping and retained valid snapshot');
$_GET=['page'=>'analytics','from'=>'2026-12-01','to'=>'2026-12-01'];
ob_start(); render_header('Analytics',$identity,'analytics'); render_analytics($identity,[['ga4','123'],['gsc','sc-domain:example.com']],$dashNow); render_footer($identity); $dashHtml=ob_get_clean();
check(str_contains($dashHtml,'Google Analytics 4') && str_contains($dashHtml,'Active users (single day)') && str_contains($dashHtml,'Synchronization status'),'Owner dashboard renders stored reports');
check(!str_contains($dashHtml,'fixture') && !str_contains($dashHtml,'Test-Only-Secure-Passphrase'),'No secret data in dashboard');
$blocked=false; try { render_analytics(['role'=>'admin'],[],$dashNow); } catch (RuntimeException $error) { $blocked=true; }
check($blocked,'Non-owner dashboard rejected before querying data');
http_response_code(200); $_GET=[];
$splitSources=[['ga4','123'],['gsc','sc-domain:example.com'],['bing','https://www.example.com/'],
    ['tp-stats','123'],['tp-finance','account'],['tp-payouts','account'],
    ['awin-performance','123:GB'],['awin-transactions','123'],['cj',$cjProperty]];
check(array_column(analytics_dashboard_sources($splitSources,'analytics'),0)===['ga4','gsc','bing'],'Analytics excludes all affiliate sources before queries');
check(array_column(analytics_dashboard_sources($splitSources,'affiliate'),0)===['tp-stats','tp-finance','tp-payouts','awin-performance','awin-transactions','cj'],'Affiliate excludes website analytics sources before queries');
$_GET=['page'=>'analytics','from'=>'2026-12-01','to'=>'2026-12-01'];
ob_start(); render_analytics($identity,$splitSources,$dashNow); $onlyAnalytics=ob_get_clean();
check(str_contains($onlyAnalytics,'Google Analytics 4') && str_contains($onlyAnalytics,'Search &amp; AI') && str_contains($onlyAnalytics,'name="page" value="analytics"'),'Analytics page and date filter');
check(!str_contains($onlyAnalytics,'AI visibility'),'Obsolete AI visibility panel removed');
check(preg_match('/<details[^>]*id="analytics-reports-by-source"\s*>/',$onlyAnalytics)===1 && preg_match('/<details[^>]*id="daily-reporting"\s*>/',$onlyAnalytics)===1,'Secondary analytics reports closed by default');
foreach (['Travelpayouts','Awin','CJ Affiliate','Account balances'] as $label) check(!str_contains($onlyAnalytics,$label),'No affiliate content in analytics page');
$_GET=['page'=>'affiliate','from'=>'2026-12-01','to'=>'2026-12-01'];
ob_start(); render_affiliate($identity,$splitSources,$dashNow); $onlyAffiliate=ob_get_clean();
check(str_contains($onlyAffiliate,'Travelpayouts') && str_contains($onlyAffiliate,'Awin') && str_contains($onlyAffiliate,'CJ Affiliate') && str_contains($onlyAffiliate,'Account balances &amp; payments') && str_contains($onlyAffiliate,'Daily affiliate reports') && str_contains($onlyAffiliate,'name="page" value="affiliate"'),'Affiliate page and independent date filter');
foreach (['Google Analytics 4','Google Search Console','Bing Webmaster Tools','AI visibility'] as $label) check(!str_contains($onlyAffiliate,$label),'No analytics content in affiliate page');
check(preg_match('/<details[^>]*id="partner-network-performance"\s*>/',$onlyAffiliate)===1 && preg_match('/<details[^>]*id="daily-reporting"\s*>/',$onlyAffiliate)===1,'Secondary affiliate reports closed by default');
ob_start(); render_affiliate($identity,array_filter($splitSources,static fn($pair)=>$pair[0]!=='cj'),$dashNow); $disabledAffiliate=ob_get_clean();
check(str_contains($disabledAffiliate,'CJ Affiliate is disabled'),'Disabled CJ status only in affiliate');
foreach (['admin','editor','viewer'] as $role) {
    $blocked=false; try { render_affiliate(['role'=>$role],[],$dashNow); } catch (RuntimeException $error) { $blocked=true; }
    check($blocked,'Non-owner affiliate access rejected before queries');
}
ob_start(); render_header('Affiliate',$identity,'affiliate'); render_footer($identity); $ownerNav=ob_get_clean();
check(str_contains($ownerNav,'page=analytics') && str_contains($ownerNav,'page=affiliate'),'Both navigation entries visible to owner');
$staffIdentity=array_replace($identity,['role'=>'viewer']);
ob_start(); render_header('Dashboard',$staffIdentity,'dashboard'); render_footer($staffIdentity); $staffNav=ob_get_clean();
check(!str_contains($staffNav,'page=analytics') && !str_contains($staffNav,'page=affiliate'),'Reporting navigation hidden from staff');
http_response_code(200); $_GET=[];
fwrite(STDOUT,"PASS: owner-only separated Analytics and Affiliate dashboards, scoped stored reports, date range, coverage, weighted search and exact currency totals\n");


require_once dirname(__DIR__).'/private/src/AnalyticsRefresh.php';
$refreshSources=[['ga4','987654321'],['gsc','sc-domain:refresh.example'],['bing','https://refresh.example/'],
    ['tp-stats','987654321'],['awin-performance','987654321:GB'],['awin-transactions','987654321']];
$refreshLock=tempnam(sys_get_temp_dir(),'ith-web-refresh-');
$called=[];
$fakeCollect=static function(array $job) use (&$called): string { $called[]=$job; return 'data'; };
$webResult=analytics_web_refresh($pdo,$refreshSources,'analytics',$dashNow,$refreshLock,$fakeCollect,static fn()=>true);
check($webResult['status']==='completed' && $webResult['attempted']===6 && $webResult['data']===6,'Analytics manual refresh collects recent dates only');
check(count(array_unique(array_column($called,'source')))===3 && array_diff(array_column($called,'source'),['ga4','gsc','bing'])===[],'Analytics manual scope excludes affiliate');
check(max(array_column($called,'age'))===1,'Manual scope excludes older dates');
$called=[];
$webResult=analytics_web_refresh($pdo,$refreshSources,'affiliate',$dashNow,$refreshLock,$fakeCollect,static fn()=>true);
check($webResult['attempted']===6 && array_diff(array_column($called,'source'),['tp-stats','awin-performance','awin-transactions'])===[],'Affiliate manual scope excludes analytics');
$called=[];
$held=analytics_schedule_lock($refreshLock);
check(is_resource($held),'Cron lock acquired');
try {
    $busy=analytics_web_refresh($pdo,$refreshSources,'affiliate',$dashNow,$refreshLock,$fakeCollect,static fn()=>true);
    check($busy===['status'=>'busy'] && $called===[],'Web refresh shares cron lock');
} finally { flock($held,LOCK_UN); fclose($held); }
$deferred=analytics_web_refresh($pdo,$refreshSources,'analytics',$dashNow,$refreshLock,$fakeCollect,static fn()=>false);
check($deferred['attempted']===0 && $deferred['deferred']===6 && $called===[],'Browser budget defers safely');
check(analytics_refresh_message($deferred)[1]==='error','Deferred collection reported as partial');
check(analytics_web_refresh($pdo,[],'affiliate',$dashNow,$refreshLock,$fakeCollect)===['status'=>'disabled'],'Disabled collection cannot run');
unlink($refreshLock);
check(str_contains($onlyAnalytics,'value="refresh_reports"') && str_contains($onlyAnalytics,'value="analytics"') && str_contains($onlyAnalytics,'report-refresh-button') && str_contains($onlyAnalytics,'analytics data</span>'),'Analytics refresh form');
check(str_contains($onlyAffiliate,'value="refresh_reports"') && str_contains($onlyAffiliate,'value="affiliate"') && str_contains($onlyAffiliate,'report-refresh-button') && str_contains($onlyAffiliate,'affiliate data</span>'),'Affiliate refresh form');
check(ANALYTICS_WEB_REFRESH_SECONDS===25 && ANALYTICS_WEB_HTTP_SECONDS===8,'Short browser budget independent of cron');
fwrite(STDOUT,"PASS: scoped owner web refresh, recent-only reports, shared cron lock, budget and independent forms\n");


$chartDates=analytics_chart_dates('2026-12-01','2026-12-04');
check(analytics_chart_segments($chartDates,['2026-12-01'=>0.0,'2026-12-03'=>4.0,'2026-12-04'=>2.0])===[[[0,0.0]],[[2,4.0],[3,2.0]]],'Measured zero plotted; missing day splits chart segments');
check(str_contains($onlyAnalytics,'report-toolbar') && str_contains($onlyAnalytics,'report-kpis') && str_contains($onlyAnalytics,'Search clicks') && str_contains($onlyAnalytics,'report-plot'),'Compact analytics overview with real-data charts');
check(str_contains($onlyAffiliate,'report-toolbar') && str_contains($onlyAffiliate,'Travelpayouts profit · USD') && str_contains($onlyAffiliate,'Awin transactions'),'Independent commercial charts');
foreach ([$onlyAnalytics,$onlyAffiliate] as $markup) {
    foreach (['Stored provider reports only','Refreshes today and yesterday for this module only','Different providers report different events and statuses'] as $oldCopy) check(!str_contains($markup,$oldCopy),'Verbose banners removed');
}
ob_start(); render_admin_notice('A test message <script>','error'); $noticeHtml=ob_get_clean();
check(str_contains($noticeHtml,'data-dismiss-notice') && str_contains($noticeHtml,'aria-label="Dismiss notification"') && str_contains($noticeHtml,'&lt;script&gt;'),'Dismissible escaped alert');
$partial=['status'=>'completed','recent'=>4,'eligible'=>4,'data'=>1,'empty'=>1,'failed'=>1,'skipped'=>0,'deferred'=>1,'failures'=>['gsc 2026-12-01 (transport)']];
[$refreshCopy,$refreshType]=analytics_refresh_message($partial);
check($refreshType==='error' && str_contains($refreshCopy,'gsc 2026-12-01 (transport)') && str_contains($refreshCopy,'1 deferred'),'Short refresh summary exposes safe failure context');
fwrite(STDOUT,"PASS: compact independent reporting UI, real-data charts and missing-day gaps, dismissible notices and concise failure details\n");

$periodSpecs=analytics_conversion_specs();
$periodFixture=['reports'=>[]];
foreach ($periodSpecs as $name=>[$dim,$metrics,$limit]) {
    $row=['metricValues'=>[['value'=>'10'],['value'=>'0.2']]];
    if ($dim!==null) $row['dimensionValues']=[['value'=>$name==='channelConversion'?'Organic Search':'google / organic']];
    $periodFixture['reports'][]=['kind'=>'analyticsData#runReport','metadata'=>['timeZone'=>'Asia/Jerusalem'],'dimensionHeaders'=>$dim===null?[]:[['name'=>$dim]],'metricHeaders'=>array_map(static fn($m)=>['name'=>$m],$metrics),'rowCount'=>1,'rows'=>[$row]];
}
$periodLock=tempnam(sys_get_temp_dir(),'analytics-period-');
$periodNow=new \DateTimeImmutable('now',new \DateTimeZone('UTC'));
$transport=static fn($url,$headers,$body)=>$periodFixture;
$periodResult=analytics_period_refresh($pdo,[['ga4-detail','987654321']],[['2025-01-01','2025-01-02']],$periodNow,$periodLock,$transport,'ga4-conv-period',static fn()=> 'fixture');
check($periodResult===['completed',1,0],'Period refresh uses correct SQL parameters and stores data');
$saved=analytics_period_read($pdo,'987654321','2025-01-01','2025-01-02','ga4-conv-period');
check(analytics_content_rate($saved['metrics']['reports']['conversion']['rows'][0])==='20.00','Period storage round trip on MySQL');
check(analytics_period_refresh($pdo,[['ga4-detail','987654321']],[['2025-01-01','2025-01-02']],$periodNow,$periodLock,$transport,'ga4-conv-period',static fn()=> 'fixture')===['completed',0,0],'Period cooldown');
unlink($periodLock);
fwrite(STDOUT,"PASS: exact conversion period refresh and cooldown with real MySQL\n");

$dataSources=[['ga4','987654321'],['ga4-detail','987654321'],['tp-finance','account']];
$dataCoverage=analytics_data_coverage($pdo,$dataSources,'2025-01-01','2025-01-02',$periodNow);
check(count($dataCoverage)===2&&$dataCoverage[0]['missing']===2,'Data coverage isolates analytics and missing dates');
$dataExport=analytics_export_rows($pdo,$dataSources,'2025-01-01','2025-01-02',null,'conversions',$periodNow);
check(count(array_filter($dataExport,static fn($r)=>$r[3]==='ga4-conv-period'&&$r[7]==='sessionKeyEventRate:generate_lead'&&$r[8]==='0.2'))===3,'CSV exact-period conversion metrics');
check(!in_array('tp-finance',array_column($dataExport,3),true),'CSV affiliate scope excluded');
ob_start();render_analytics_data_status($pdo,$dataSources,'2025-01-01','2025-01-02',null,$periodNow);$dataHtml=ob_get_clean();
check(str_contains($dataHtml,'Daily collection coverage')&&str_contains($dataHtml,'Selected-period report status')&&str_contains($dataHtml,'ga4-conv-period'),'Data status real database markup');
foreach (['acquisition','audience','content','conversions','search','opportunities'] as $section) {
    ob_start();
    if ($section==='opportunities') render_analytics_opportunities($pdo,$dataSources,'2025-01-01','2025-01-02',null,$periodNow);
    elseif ($section==='search') render_analytics_search($pdo,$dataSources,'2025-01-01','2025-01-02',null,$periodNow);
    elseif (in_array($section,['content','conversions'],true)) render_analytics_content($pdo,$dataSources,'2025-01-01','2025-01-02',null,$section,$periodNow);
    else render_analytics_acquisition($pdo,$dataSources,'2025-01-01','2025-01-02',null,$section,$periodNow);
    check(strlen(ob_get_clean())>100,'Render analytics section '.$section);
}
fwrite(STDOUT,"PASS: analytics data coverage, scoped CSV and all new tabs on MySQL\n");


// Detailed affiliate snapshots: real DB read and partner page rendering.
$partnerFixture=['version'=>1,'rows'=>[['partner_id'=>'84','tracking'=>null,'metrics'=>['redirects_count'=>'10','inits_count'=>'2','paid_actions_count'=>'1','processing_actions_count'=>'0','cancelled_actions_count'=>'0','paid_profit_usd_sum'=>'2.5','processing_profit_usd_sum'=>'0','price_usd_sum'=>'20']]]];
$partnerRun=analytics_begin($pdo,'tp-detail','987654321','2026-12-01');
analytics_publish($pdo,$partnerRun,'provider-defined',$partnerFixture);
$partnerSources=[['tp-stats','987654321'],['tp-detail','987654321']];
$partnerData=affiliate_partner_load($pdo,$partnerSources,'2026-12-01','2026-12-01',$dashNow);
check(count($partnerData)===1&&$partnerData[0]['summary']['partners'][84]['totals']['paid_profit_usd_sum']==='2.5','Affiliate detail storage and read');
$_GET=['page'=>'affiliate','section'=>'partners','from'=>'2026-12-01','to'=>'2026-12-01'];
ob_start();render_affiliate($identity,$partnerSources,$dashNow);$partnerHtml=ob_get_clean();
check(str_contains($partnerHtml,'class="panel affiliate-table-panel"')&&!str_contains($partnerHtml,'class="panel analytics-breakdown-table"'),'Partner table panel must grow with its content');
check(str_contains($partnerHtml,'Partner performance')&&str_contains($partnerHtml,'Booking.com')&&str_contains($partnerHtml,'2.5')&&!str_contains($partnerHtml,'Daily affiliate reports'),'Partners real DB rendering');
$_GET=[];
fwrite(STDOUT,"PASS: affiliate partner detail storage and separate partner view\n");


$inventoryFixture=['version'=>1,'created'=>time(),'pages'=>2,'rows'=>array_merge(
    affiliate_inventory_scan_html('<a href="https://booking.tpk.lv/a?sub_id=hotel_fixture">Hotel</a><a href="https://booking.tpk.lv/b?sub_id=shared_fixture">Shared</a>','/accommodation/'),
    affiliate_inventory_scan_html('<a href="https://booking.tpk.lv/b?sub_id=shared_fixture">Shared</a>','/travel-blog/'))];
$metricsFixture=$partnerFixture['rows'][0]['metrics'];
$run=analytics_begin($pdo,'tp-detail','987654321','2026-12-02');
analytics_publish($pdo,$run,'provider-defined',['version'=>1,'rows'=>[
    ['partner_id'=>'84','tracking'=>'hotel_fixture','metrics'=>$metricsFixture],
    ['partner_id'=>'84','tracking'=>'shared_fixture','metrics'=>$metricsFixture],
    ['partner_id'=>'84','tracking'=>null,'metrics'=>$metricsFixture]]]);
$pageTotals=affiliate_pages_totals($pdo,$partnerSources,'2026-12-01','2026-12-02',$inventoryFixture);
check($pageTotals['pages']['/accommodation/']['paid_profit_usd_sum']==='2.5'&&$pageTotals['unknown']['paid_profit_usd_sum']==='7.5','Affiliate page attribution and ambiguous labels not duplicated');
check(count($pageTotals['links'])===1&&$pageTotals['links'][0]['redirects_count']==='10','Only unique target gets link metrics');
check(affiliate_pages_rpm(['paid_profit_usd_sum'=>'2.5'],'100',true)==='25.00'&&affiliate_pages_rpm(['paid_profit_usd_sum'=>'2.5'],'100',false)===null,'Attributed RPM coverage gating');
foreach (['pages','links'] as $section) {
    ob_start();render_affiliate_pages($pdo,$partnerSources,'2026-12-01','2026-12-02',$section,affiliate_overview_options([]),$dashNow,$inventoryFixture);$markup=ob_get_clean();
    check(str_contains($markup,'/accommodation/')&&str_contains($markup,$section==='pages'?'Unattributed':'Shared'),'Affiliate '.$section.' fixture rendering');
    check(substr_count($markup,'class="panel affiliate-table-panel"')===($section==='pages'?2:1)&&!str_contains($markup,'class="panel analytics-breakdown-table"'),'Affiliate '.$section.' panels must grow with their content');
}
fwrite(STDOUT,"PASS: affiliate page and link attribution with real MySQL\n");


// Stage 5: pending-date revisits and actual finance/transaction view rendering.
$pendingMetrics=$partnerFixture['rows'][0]['metrics'];$pendingMetrics['processing_actions_count']='1';
$run=analytics_begin($pdo,'tp-stats','987654321','2026-12-01');
analytics_publish($pdo,$run,'provider-defined',$pendingMetrics);
$oldNow=new \DateTimeImmutable('2027-05-01T12:00:00Z');
$pending=affiliate_pending_jobs($pdo,$partnerSources,$oldNow);
check(count($pending)===2&&$pending[0]['day']==='2026-12-01'&&$pending[1]['source']==='tp-detail','Older pending dates and configured detail revisited');
$settled=$pendingMetrics;$settled['processing_actions_count']='0';$settled['paid_actions_count']='2';
$run=analytics_begin($pdo,'tp-stats','987654321','2026-12-01');analytics_publish($pdo,$run,'provider-defined',$settled);
check(affiliate_pending_jobs($pdo,$partnerSources,$oldNow)===[],'Settled day exits pending recheck list');
foreach (['transactions','finance'] as $section) {
    $_GET=['page'=>'affiliate','section'=>$section,'from'=>'2026-12-01','to'=>'2026-12-01'];
    ob_start();render_affiliate($identity,$splitSources,$dashNow);$markup=ob_get_clean();
    check(str_contains($markup,$section==='transactions'?'Recheck selected dates':'latest account balance')&&!str_contains($markup,'Daily affiliate reports'),'Affiliate '.$section.' real database view');
    check(!str_contains($markup,'class="panel analytics-breakdown-table"')&&substr_count($markup,'class="panel affiliate-table-panel"')===($section==='finance'?2:0),'Finance panels use natural height; Transactions layout unchanged');
}
$_GET=[];
fwrite(STDOUT,"PASS: affiliate old pending dates and finance/transactions rendering\n");


// Stage 6: source isolation, saved coverage, all export sections and history.
$coverage=affiliate_data_coverage($pdo,array_merge($partnerSources,[['ga4','123']]),'2026-12-01','2026-12-03',$dashNow);
check(count($coverage)===2&&$coverage[1]['data']===2&&$coverage[1]['missing']===1,'Affiliate source coverage');
foreach(['overview','partners','pages','links','transactions','finance','data'] as $section) {
    $options=affiliate_overview_options(['section'=>$section]);
    $export=iterator_to_array(affiliate_export_rows($pdo,$partnerSources,'2026-12-01','2026-12-02',null,$options,$dashNow,$inventoryFixture),false);
    check(count($export)>0,'Nonempty affiliate export '.$section);
    foreach($export as $r)check(count($r)===11&&!in_array($r[3],['ga4','gsc','bing'],true),'Scoped export row '.$section);
}
$_GET=['page'=>'affiliate','section'=>'data','from'=>'2026-12-01','to'=>'2026-12-03'];
ob_start();render_affiliate($identity,$partnerSources,$dashNow);$markup=ob_get_clean();
check(str_contains($markup,'Affiliate collection coverage')&&str_contains($markup,'Import missing dates')&&str_contains($markup,'affiliate-csv')&&str_contains($markup,'refresh_source'),'Data status controls and owner rendering');
$_GET=[];
fwrite(STDOUT,"PASS: affiliate coverage and seven export sections using real MySQL\n");

$affiliateCss=file_get_contents(dirname(__DIR__).'/web/assets/admin.css');
check(str_contains($affiliateCss,'.affiliate-table-panel{height:auto;max-height:none;min-width:0}')&&str_contains($affiliateCss,'.affiliate-table-panel>.table-scroll{max-width:100%;overflow-x:auto}'),'Affiliate panels do not cap height or lose horizontal scrolling');
fwrite(STDOUT,"PASS: affiliate panel layout regression guards\n");


// Stage C live corrections: independent snapshot identity and preserved data.
$bingProp='https://snapshot.example.com/';
$bingMock=static function($url,$headers,$body): array {
    return ['d'=>[['Query'=>'snapshot fixture','Date'=>'/Date(1796169600000)/','Clicks'=>2,'Impressions'=>20,'AvgImpressionPosition'=>4]]];
};
check(analytics_period_collect($pdo,$bingProp,'2026-10-01','2026-10-31','fixture',$bingMock,'bing-query-period')==='data','Bing snapshot collection');
$snapshot=analytics_period_read($pdo,$bingProp,'2026-11-01','2026-11-30','bing-query-period');
check($snapshot['metrics']['reports']['bingQueries']['rows'][0]['dimension']==='snapshot fixture','Bing snapshot reused across ranges');
check(analytics_period_collect($pdo,$bingProp,'2026-11-01','2026-11-30','fixture',static fn()=>['d'=>[]],'bing-query-period')==='empty','Empty attempt preserved');
check(analytics_period_read($pdo,$bingProp,'2026-12-01','2026-12-01','bing-query-period')['status']==='data','Last valid data survives empty provider response');
check(analytics_data_period_attempt($pdo,'bing-query-period',$bingProp,'2026-12-01','2026-12-01')['status']==='empty','Attempt independent of selected dates');
$exports=analytics_export_rows($pdo,[['bing',$bingProp]],'2026-10-01','2026-10-31',null,'queries',$dashNow);
$matched=array_values(array_filter($exports,static fn($r)=>$r[3]==='bing-query-period'&&$r[8]==='2'));
check(count($matched)===1&&$matched[0][0]==='snapshot'&&$matched[0][1]===$matched[0][5]&&$matched[0][1]!=='2026-10-01','CSV uses actual provider date, not chosen range');
fwrite(STDOUT,"PASS: Bing snapshot identity, preserved data, attempt and CSV with real MySQL\n");


// A configured Bing site with only pre-migration failed attempts must not
// prevent the report status screen from rendering its final row.
$legacyProp='https://legacy-snapshot.example.com/';
$legacyRun=analytics_begin($pdo,'bing-query-period',$legacyProp.':2026-10-01','2026-10-31');
analytics_fail($pdo,$legacyRun,'transport');
check(analytics_period_read($pdo,$legacyProp,'2026-11-01','2026-11-30','bing-query-period')===null,'No Bing snapshot yet');
check(analytics_data_period_attempt($pdo,'bing-query-period',$legacyProp,'2026-11-01','2026-11-30')['error_code']==='transport','Legacy failure visible across date changes');
$_GET=['page'=>'analytics','section'=>'data','from'=>'2026-11-01','to'=>'2026-11-30'];
ob_start();render_analytics_data_status($pdo,[['bing',$legacyProp]],'2026-11-01','2026-11-30',null,$dashNow);$html=ob_get_clean();
check(str_contains($html,'Bing queries')&&str_contains($html,'Failed · transport')&&str_contains($html,'Latest provider snapshot'),'Complete status rendering with failed legacy Bing attempt');
$_GET=[];
$oldRun=analytics_begin($pdo,'bing-query-period',$legacyProp.':2026-10-01','2026-10-31');
$oldMetrics=$snapshot['metrics'];$oldMetrics['reports']['bingQueries']['providerDate']='2026-11-01';
analytics_publish($pdo,$oldRun,'UTC',$oldMetrics);
$newRun=analytics_begin($pdo,'bing-query-period',$legacyProp.':2026-09-01','2026-09-30');
$newMetrics=$snapshot['metrics'];$newMetrics['reports']['bingQueries']['providerDate']='2026-11-08';
analytics_publish($pdo,$newRun,'UTC',$newMetrics);
check(analytics_period_read($pdo,$legacyProp,'2026-11-01','2026-11-30','bing-query-period')['metrics']['reports']['bingQueries']['providerDate']==='2026-11-08','Legacy data selected by actual provider date');
fwrite(STDOUT,"PASS: portable Bing legacy lookup and full status rendering without saved data\n");

// Verify latest saved exact-period fallback with actual MySQL keys.
require_once dirname(__DIR__).'/private/src/OverviewInsights.php';
$insightSources=[['ga4-detail','987654321']];
$insightSaved=overview_insight_saved($pdo,$insightSources,'ga4-conv-period','2025-01-01','2025-01-02');
check($insightSaved!==null&&!$insightSaved['fallback'],'Overview exact saved report');
$insightFallback=overview_insight_saved($pdo,$insightSources,'ga4-conv-period','2025-01-03','2025-01-04');
check($insightFallback!==null&&$insightFallback['fallback']&&$insightFallback['from']==='2025-01-01'&&$insightFallback['to']==='2025-01-02','Overview latest saved report retains dates');
check(overview_insight_saved($pdo,$insightSources,'ga4-conv-period','2024-01-01','2024-01-02')===null,'Overview never selects a future snapshot');
fwrite(STDOUT,"PASS: Overview exact and fallback report keys with real MySQL\n");


// Isolated MySQL regression fixtures: no live provider access or mutation.
$qualityProperty='987654322';$qualitySources=[['ga4-detail',$qualityProperty]];
$qualityMetrics=$insightSaved['period']['metrics'];$qualityZone=$insightSaved['period']['source_timezone'];
foreach([['2025-02-01','2025-02-07'],['2025-02-09','2025-02-09']] as [$qualityFrom,$qualityTo]){
    $qualityRun=analytics_begin($pdo,'ga4-conv-period',analytics_period_key($qualityProperty,$qualityFrom,$qualityTo,'ga4-conv-period'),$qualityTo);
    analytics_publish($pdo,$qualityRun,$qualityZone,$qualityMetrics);
}
$similar=overview_insight_saved($pdo,$qualitySources,'ga4-conv-period','2025-02-04','2025-02-10');
check($similar!==null&&$similar['fallback']&&$similar['from']==='2025-02-01'&&$similar['to']==='2025-02-07','Prefer comparable duration within recent saved window');
$qualityKey=analytics_period_key($qualityProperty,'2025-02-09','2025-02-09','ga4-conv-period');
$corrupt=$pdo->prepare("UPDATE admin_analytics_daily SET metrics_json=? WHERE source='ga4-conv-period' AND property_key=? AND report_date=?");
$corrupt->execute(['{}',$qualityKey,'2025-02-09']);
$strictRejected=false;
try{analytics_period_read($pdo,$qualityProperty,'2025-02-09','2025-02-09','ga4-conv-period');}catch(\Throwable $e){$strictRejected=true;}
check($strictRejected,'Strict reader rejects malformed stored payload');
check(analytics_period_ui_read($pdo,$qualityProperty,'2025-02-09','2025-02-09','ga4-conv-period')===null,'UI isolates malformed exact report');
check(analytics_period_ui_read($pdo,$qualityProperty,'2025-02-01','2025-02-07','ga4-conv-period')['status']==='data','Unrelated valid report survives');
$corrupt->execute([json_encode($qualityMetrics,JSON_THROW_ON_ERROR),$qualityKey,'2025-02-09']);
fwrite(STDOUT,"PASS: H-C actual MySQL similar-duration fallback and isolated malformed snapshot\n");
