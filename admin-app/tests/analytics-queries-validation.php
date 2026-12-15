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
    analytics_identity($kind,analytics_period_key($prop,$a,$b,$kind),$b);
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
