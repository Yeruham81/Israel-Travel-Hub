<?php
declare(strict_types=1);
namespace ITH\Admin;
require_once dirname(__DIR__).'/private/src/AnalyticsDashboard.php';
require_once dirname(__DIR__).'/private/src/Core.php';
require_once dirname(__DIR__).'/private/src/SeoInventory.php';
function query_check(bool $ok,string $label): void { if (!$ok) throw new \RuntimeException($label); }
function query_reject(callable $fn): bool {try {$fn();return false;}catch(\RuntimeException $e){return true;}}
$querySources=[['gsc','sc-domain:israel-taxi.com'],['bing','https://www.israel-taxi.com/']];
$a='2026-10-01';$b='2026-10-31';$gsc='sc-domain:israel-taxi.com';
query_check(analytics_overview_options(['section'=>'queries'])['section']==='queries','Queries tab');
foreach (analytics_query_kinds() as $kind=>$label) {
    $prop=analytics_ai_period_property($querySources,$kind);
    query_check($prop!==null&&strlen($kind)<=24&&analytics_period_supported($kind),'Configured report kind');
    analytics_identity($kind,analytics_period_key($prop,$a,$b,$kind),analytics_period_storage_day($kind,$b));
}
$m=['clicks'=>12,'impressions'=>100,'ctr'=>0.12,'position'=>4.2];
$fixture=static function($url,$headers,$body) use($a,$b,$m) {
    $request=json_decode($body,true,32,JSON_THROW_ON_ERROR);
    query_check($request['startDate']===$a&&$request['endDate']===$b&&$request['dimensions']===['query']&&$request['rowLimit']===500&&$request['dataState']==='final'&&$request['scope']==='overall'&&$request['aggregationType']==='byProperty','Google exact finalized query request');
    return ['responseAggregationType'=>'byProperty','rows'=>[['keys'=>['airport taxi']]+$m,['keys'=>['טיול בישראל']]+$m]];
};
$r=analytics_google_query_report('gsc-query-period',$gsc,$a,$b,'fixture',$fixture);
$rows=$r['metrics']['reports']['queries']['rows'];
query_check(count($rows)===2&&$rows[0]['metrics']['clicks']==='12'&&$r['timezone']==='America/Los_Angeles','Valid normalized rows');
query_check(analytics_query_filter($rows,['query_filter'=>'טיול'])[0]['dimension']==='טיול בישראל','Unicode filter');
query_check(analytics_query_value($rows[0]['metrics'],'ctr')==='12.00%','Weighted CTR');
query_check(analytics_query_value(['clicks'=>'0','impressions'=>'0','ctr'=>0.0,'position'=>0.0],'ctr')==='—','Undefined zero denominator');
query_check(query_reject(fn()=>analytics_google_query_report('gsc-query-period',$gsc,$a,$b,'fixture',fn()=>['responseAggregationType'=>'byPage'])),'Reject aggregation mismatch');
query_check(query_reject(fn()=>analytics_google_query_report('gsc-query-period',$gsc,$a,$b,'fixture',fn()=>['responseAggregationType'=>'byProperty','rows'=>[['keys'=>['same']]+$m,['keys'=>['same']]+$m]])),'Reject duplicate dimensions');
query_check(analytics_google_query_report('gsc-query-period',$gsc,$a,$b,'fixture',fn()=>['responseAggregationType'=>'byProperty'])['metrics']===null,'Empty is not zero');
$pages=analytics_google_query_report('gsc-query-pages-period',$gsc,$a,$b,'fixture',static function($url,$headers,$body) use($m) {
    $request=json_decode($body,true);
    query_check($request['dimensions']===['query','page']&&$request['aggregationType']==='auto'&&$request['rowLimit']===1000,'Page grouping and limit');
    return ['responseAggregationType'=>'byPage','rows'=>[['keys'=>['airport taxi','https://www.israel-taxi.com/']]+$m,['keys'=>['airport taxi','https://external.example/']]+$m]];
},['/'=>true]);
$p=$pages['metrics']['reports']['queryPages'];
query_check(count($p['rows'])===1&&$p['rows'][0]['page']==='/'&&$p['otherRow'],'Only published approved paths');
$brand=analytics_google_query_report('gsc-brand-period',$gsc,$a,$b,'fixture',static function($url,$headers,$body) use($m) {
    query_check(json_decode($body,true)['dimensions']===['brandedClassification'],'Official brand classification');
    return ['responseAggregationType'=>'byProperty','rows'=>[['keys'=>['BRANDED']]+$m,['keys'=>['NON_BRANDED']]+$m]];
});
query_check(count($brand['metrics']['reports']['brand']['rows'])===2&&!$brand['metrics']['reports']['brand']['otherRow'],'Two classifications are complete returned categories');
query_check(analytics_google_query_report('gsc-brand-period',$gsc,'2026-02-20',$b,'fixture',fn()=>throw new \RuntimeException('Unexpected HTTP'))['metrics']===null,'No request before brand availability');
$bing=analytics_bing_query_report('https://www.israel-taxi.com/',$a,$b,'fixture',static function($url,$headers,$body) {
    query_check(str_contains($url,'/GetQueryStats?')&&$body===null&&!str_contains($url,'startDate'),'Bing snapshot not fabricated period');
    $date=static fn($day)=>'/Date('.(new \DateTimeImmutable($day,new \DateTimeZone('UTC')))->getTimestamp().'000)/';
    return ['d'=>[
        ['Query'=>'old','Date'=>$date('2026-11-01'),'Clicks'=>3,'Impressions'=>30,'AvgImpressionPosition'=>8],
        ['Query'=>'latest','Date'=>$date('2026-11-08'),'Clicks'=>12,'Impressions'=>100,'AvgImpressionPosition'=>4],
    ]];
});
$br=$bing['metrics']['reports']['bingQueries'];
query_check($br['providerDate']==='2026-11-08'&&count($br['rows'])===1&&$br['rows'][0]['dimension']==='latest','Provider actual latest date shown independently');
query_check(analytics_query_filter($rows,['query_sort'=>'change'],['airport taxi'=>['clicks'=>'5']])[0]['dimension']==='airport taxi','Missing previous rows never interpreted as zero');
echo "PASS: query reports, exact dates, aggregation, query filter, page allowlist, brand availability and Bing snapshot\n";

query_check(analytics_period_key('https://www.israel-taxi.com/',$a,$b,'bing-query-period')===analytics_period_key('https://www.israel-taxi.com/','2026-11-01','2026-11-30','bing-query-period'),'Bing cache identity independent of dates');
query_check(analytics_period_storage_day('bing-query-period',$b)==='2000-01-01'&&analytics_period_storage_day('gsc-query-period',$b)===$b,'Stable internal snapshot date only for Bing');
$high=$rows[1];$high['metrics']['impressions']='500';
query_check(analytics_query_filter([$rows[0],$high],['query_sort'=>'clicks','query_dir'=>'desc'])[0]['dimension']===$high['dimension'],'Clicks ties prioritize impressions');
query_check(analytics_query_change(['clicks'=>'5'],['clicks'=>'5'])==='0'&&analytics_query_change(['clicks'=>'7'],['clicks'=>'5'])==='+2'&&analytics_query_change(['clicks'=>'5'],null)==='—','Neutral change and missing comparison');
query_check(str_contains(analytics_query_comparison_status(['status'=>'data','metrics'=>$r['metrics']],null,[$a,$b],true),'not collected'),'Comparison missing reason');
query_check(str_contains(analytics_query_comparison_status(['status'=>'data','metrics'=>$r['metrics']],['status'=>'data','metrics'=>$r['metrics']],[$a,$b],true),'2 / 2'),'Comparison match count');
query_check(str_contains(analytics_query_comparison_status(null,null,[$a,$b],false),'not settled'),'Recent dates withheld');
query_check(analytics_data_quality(['status'=>'data','metrics'=>$pages['metrics']],'gsc-query-pages-period')==='Local page filtering','Local filtering not falsely a cap or provider loss');
query_check(analytics_data_attempt_text(['status'=>'failed','error_code'=>'transport_size'])==='Failed · transport_size','Bounded transport diagnosis');
echo "PASS: stage C live corrections, independent snapshot identity, tie-breaks, comparisons and quality\n";


// Microsoft sample shape; malformed historical values cannot invalidate a
// newer valid reporting bucket. Current invalid rows are explicitly counted.
$bingDate=static fn($day)=>'/Date('.(new \DateTimeImmutable($day,new \DateTimeZone('UTC')))->getTimestamp().'000)/';
$bingRow=['__type'=>'QueryStats:#Microsoft.Bing.Webmaster.Api','Query'=>'valid','Date'=>$bingDate('2026-11-08'),'Clicks'=>2,'Impressions'=>20,'AvgImpressionPosition'=>'4.5'];
$badOld=['Query'=>null,'Date'=>$bingDate('2026-11-01')];
$badCurrent=array_replace($bingRow,['Query'=>'bad','Clicks'=>99]);
$conflict1=array_replace($bingRow,['Query'=>'conflicting']);
$conflict2=array_replace($conflict1,['Clicks'=>3]);
$report=analytics_bing_query_report('https://www.israel-taxi.com/',$a,$b,'fixture',static fn()=>['d'=>[$badOld,$bingRow,$bingRow,$badCurrent,$conflict1,$conflict2]]);
$rr=$report['metrics']['reports']['bingQueries'];
query_check(count($rr['rows'])===1&&$rr['rows'][0]['dimension']==='valid'&&$rr['rows'][0]['metrics']['position']===4.5,'Valid latest rows survive malformed/duplicate rows');
query_check($rr['excludedRows']===3&&$rr['duplicateRows']===1&&$rr['rowCount']===5&&!$rr['rowCap'],'Explicit exclusions distinct from row cap');
query_check(str_contains(analytics_data_quality(['status'=>'data','metrics'=>$report['metrics']],'bing-query-period'),'Invalid/conflicting rows excluded'),'Partial data quality visible');
foreach ([
    [['d'=>[$badCurrent]],'bing_query_metrics'],
    [['d'=>[['Query'=>'undated']]],'bing_query_date'],
    [['d'=>[$conflict1,$conflict2]],'bing_query_duplicate'],
    [['unexpected'=>[]],'bing_query_envelope'],
] as [$response,$expected]) {
    $actual=null;try {analytics_bing_query_report('https://www.israel-taxi.com/',$a,$b,'fixture',static fn()=> $response);}catch(AnalyticsRemoteError $e){$actual=analytics_error_code($e);}
    query_check($actual===$expected,'Specific safe Bing diagnostic: '.$expected);
}
query_check(analytics_data_attempt_text(['status'=>'failed','error_code'=>'bing_query_date'])==='Failed · bing_query_date','Diagnostic visible without raw provider response');
echo "PASS: Bing latest bucket, partial rows, conflicting duplicates, explicit quality and safe error codes\n";
