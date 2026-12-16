<?php
declare(strict_types=1);
namespace ITH\Admin;
require_once dirname(__DIR__).'/private/src/AnalyticsDashboard.php';
function ct_check(bool $ok,string $label): void { if (!$ok) throw new \RuntimeException($label); }
$paths=['/'=>true,'/airport-transfers/jerusalem/'=>true];
ct_check(analytics_content_path('/airport-transfers/jerusalem',$paths)==='/airport-transfers/jerusalem/','Canonical page');
ct_check(analytics_content_path('/airport-transfers/jerusalem?email=a',$paths)===null,'No query strings');
ct_check(analytics_content_path('/unknown-person/',$paths)===null,'No non-sitemap paths');
ct_check(analytics_content_rate(['metrics'=>['sessions'=>'20','sessionKeyEventRate:generate_lead'=>'0.15']])==='15.00','Provider session rate');
ct_check(analytics_content_rate(['metrics'=>['sessions'=>'0','sessionKeyEventRate:generate_lead'=>'0']])===null,'No zero denominator');
foreach (['ga4-content-period','ga4-conv-period'] as $kind) {
    $specs=$kind==='ga4-content-period'?analytics_content_specs():analytics_conversion_specs();
    $fixture=['reports'=>[]];
    foreach ($specs as $name=>[$dim,$metrics,$limit]) {
        $row=['metricValues'=>array_map(static fn($m)=>['value'=>$m==='sessionKeyEventRate:generate_lead'?'0.2':'10'],$metrics)];
        if ($dim!==null) $row['dimensionValues']=[['value'=>match($name){'pages'=>'/unknown-person/','landing'=>'/airport-transfers/jerusalem','leadPages'=>'/','channelConversion'=>'Organic Search','sourceConversion'=>'google / organic'}]];
        $fixture['reports'][]=['kind'=>'analyticsData#runReport','metadata'=>['timeZone'=>'Asia/Jerusalem'],'dimensionHeaders'=>$dim===null?[]:[['name'=>$dim]],'metricHeaders'=>array_map(static fn($m)=>['name'=>$m],$metrics),'rowCount'=>1,'rows'=>[$row]];
    }
    $r=analytics_content_report($kind,'123','2025-01-01','2025-01-31','fixture',static function($url,$headers,$body) use($fixture,$kind) {
        $req=json_decode($body,true)['requests'];ct_check(count($req)===3,'Independent three-report batch');
        if ($kind==='ga4-content-period') ct_check($req[2]['dimensionFilter']['filter']['stringFilter']['value']==='generate_lead','Filtered event');
        return $fixture;
    },$paths);
    ct_check(!str_contains(json_encode($r),'unknown-person'),'Unsafe page removed');
    ct_check(analytics_content_metrics($r['metrics'],$kind,$paths)===$r['metrics'],'Storage round trip');
    analytics_identity($kind,'123:2025-01-01','2025-01-31');
}
$bad=false;try {analytics_ga4_detail_value('sessionKeyEventRate:generate_lead','1.1');}catch(\RuntimeException $e){$bad=true;}
ct_check($bad,'Reject impossible rate');
echo "PASS: content paths, private labels, page and landing reports, conversion rates and event scope\n";

foreach (['0.123456789012345678','1.2e-6','1E0','0.0000000000000000001'] as $validRate) {
    ct_check(analytics_ga4_detail_value('sessionKeyEventRate:generate_lead',$validRate)===$validRate,'Accept real floating point notation without rounding');
}
foreach (['NaN','-0.1','1.2e0','2','INF','0.2junk'] as $invalidRate) {
    $rejected=false;try {analytics_ga4_detail_value('sessionKeyEventRate:generate_lead',$invalidRate);}catch(\RuntimeException $e){$rejected=true;}
    ct_check($rejected,'Reject invalid rate');
}
$fixture['reports'][2]['rows'][0]['dimensionValues'][0]['value']=str_repeat('sensitive',30).' / organic';
$fixture['reports'][0]['rows'][0]['metricValues'][1]['value']='1.2345678901234567e-2';
$live=analytics_content_report('ga4-conv-period','123','2025-01-01','2025-01-31','fixture',static fn()=> $fixture,$paths);
ct_check($live['metrics']['reports']['sourceConversion']['rows'][0]['dimension']==='(withheld 1)'&&!str_contains(json_encode($live),'sensitive'),'Long private source labels safely withheld before validation');
ct_check($live['metrics']['reports']['conversion']['rows'][0]['metrics']['sessionKeyEventRate:generate_lead']==='1.2345678901234567e-2','Scientific rate survives storage');
echo "PASS: conversion live-response tolerance and private source normalization\n";

$groupPaths=['/'=>true,'/travel-blog/a/'=>true,'/travel-blog/b/'=>true,'/airport-transfers/'=>true];
$report=static fn($rows)=>['rows'=>$rows,'rowCount'=>count($rows),'thresholded'=>false,'sampled'=>false,'otherRow'=>false];
$row=static fn($path,$m)=>['dimension'=>$path,'metrics'=>$m];
$views=$report([$row('/travel-blog/a/',['screenPageViews'=>'10']),$row('/travel-blog/b/',['screenPageViews'=>'20']),$row('(withheld 1)',['screenPageViews'=>'10'])]);
$land=$report([$row('/travel-blog/a/',['sessions'=>'10','engagedSessions'=>'5']),$row('/travel-blog/b/',['sessions'=>'30','engagedSessions'=>'24'])]);
$search=$report([$row('/travel-blog/a/',['impressions'=>'100','clicks'=>'5','position'=>'2']),$row('/travel-blog/b/',['impressions'=>'300','clicks'=>'15','position'=>'10'])]);
$ai=$report([$row('chatgpt.com|/travel-blog/a/',['sessions'=>'2']),$row('perplexity.ai|/travel-blog/a/',['sessions'=>'3'])]);
$snap=analytics_group_snapshot($groupPaths,['views'=>[$views,'screenPageViews'],'sessions'=>[$land,'sessions'],'engaged'=>[$land,'engagedSessions'],'impressions'=>[$search,'impressions'],'clicks'=>[$search,'clicks'],'aiSessions'=>[$ai,'sessions']],['pages'=>['/travel-blog/a/'=>2],'unattributed'=>1]);
$g=$snap['groups']['travel-blog'];
ct_check($g['pages']===2&&$g['views']===30.0&&$g['share']===75.0&&$g['engagement']===72.5&&$g['position']===8.0&&$g['ctr']===5.0&&$g['aiSessions']===5.0,'Group weighted metrics and share');
ct_check($g['enquiries']===2.0&&$snap['groups']['other']['views']===10.0&&!isset($snap['groups']['home']['views'])&&!$snap['quality']['views'],'Unattributed and missing stay distinct');
ct_check(analytics_group_delta('views',30,10,false)===null&&analytics_group_delta('ctr',5,2,true)==='+3.0 pp','Comparison quality gate');
ct_check(array_key_first(analytics_group_sorted($snap['groups'],'views','desc'))==='travel-blog','Sort known values before missing');
$gscFixture=['responseAggregationType'=>'byPage','rows'=>[['keys'=>[SEO_PUBLIC_ORIGIN.'/travel-blog/a/'],'clicks'=>5,'impressions'=>100,'ctr'=>0.05,'position'=>2],['keys'=>[SEO_PUBLIC_ORIGIN.'/unknown-private/'],'clicks'=>1,'impressions'=>10,'ctr'=>0.1,'position'=>3]]];
$pageSearch=analytics_google_query_report('gsc-page-period','sc-domain:israel-taxi.com','2026-10-01','2026-10-31','fixture',static function($url,$headers,$body) use($gscFixture) {
    $q=json_decode($body,true);ct_check($q['dimensions']===['page']&&$q['dataState']==='final'&&$q['scope']==='overall','Independent GSC page-only report');return $gscFixture;
},$groupPaths);
ct_check(!str_contains(json_encode($pageSearch),'unknown-private')&&$pageSearch['metrics']['reports']['searchPages']['rows'][1]['dimension']==='(withheld 2)','Page privacy and retained aggregate');
ct_check(analytics_metrics('gsc-page-period',$pageSearch['metrics'])===$pageSearch['metrics'],'Page search storage round trip');
analytics_identity('gsc-page-period','sc-domain:israel-taxi.com:2026-10-01','2026-10-31');
echo "PASS: content group weighted metrics, missing values, quality, sorting and GSC page privacy\n";

// Comparison position units are consistent across Analytics.
