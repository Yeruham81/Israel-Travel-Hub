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
