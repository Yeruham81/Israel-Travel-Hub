<?php
declare(strict_types=1);
namespace ITH\Admin;
require_once dirname(__DIR__).'/private/src/AnalyticsDashboard.php';
require_once dirname(__DIR__).'/private/src/Core.php';
function ac_check(bool $ok,string $label): void { if (!$ok) throw new \RuntimeException($label); }
$specs=analytics_acquisition_specs();$requests=analytics_ga4_detail_requests('123','2025-01-01','2025-01-31',$specs);
ac_check(count($requests)===4&&$requests[0]['dimensions'][0]['name']==='sessionSourceMedium','Four aggregate requests');
$fixture=['reports'=>[]];
foreach ($specs as $name=>[$dim,$metrics,$limit]) {
    $values=match($name){'sources'=>['google / organic','person@example.com / email','chatgpt.com / referral'],'campaigns'=>['approved_campaign','Private Person'],'languages'=>['en-us'],'returning'=>['new','returning']};
    $rows=[];foreach ($values as $i=>$value) $rows[]=['dimensionValues'=>[['value'=>$value]],'metricValues'=>[['value'=>(string)($i+1)],['value'=>'8'],['value'=>'1']]];
    $fixture['reports'][]=['kind'=>'analyticsData#runReport','metadata'=>['timeZone'=>'Asia/Jerusalem'],'dimensionHeaders'=>[['name'=>$dim]],'metricHeaders'=>array_map(static fn($m)=>['name'=>$m],$metrics),'rowCount'=>count($rows),'rows'=>$rows];
}
$r=analytics_acquisition_report('123','2025-01-01','2025-01-31','fixture',static function($url,$headers,$body) use($fixture) {
    $req=json_decode($body,true)['requests'];ac_check(count($req)===4&&$req[0]['orderBys'][0]['metric']['metricName']==='sessions','Largest segments first');return $fixture;
},['approved_campaign']);
$json=json_encode($r);
ac_check(!str_contains($json,'person@example.com')&&!str_contains($json,'Private Person')&&str_contains($json,'approved_campaign'),'Unapproved labels excluded before storage');
$d=analytics_breakdown_rows($r['metrics']['reports']['sources']);
ac_check($d['withheld']===1&&$d['rows'][0]['label']==='chatgpt.com / referral'&&$d['rows'][0]['share']===50.0,'Share includes withheld counts');
$limited=$r['metrics']['reports']['sources'];$limited['thresholded']=true;
ac_check(analytics_breakdown_rows($limited)['rows'][0]['share']===null,'No share under thresholding');
ac_check(analytics_acquisition_label('sources','https://example.com/?email=a / referral')===null,'Raw URL rejected');
ac_check(analytics_acquisition_label('campaigns','arbitrary_slug')===null,'Campaign explicit approval');
ac_check(analytics_acquisition_metrics($r['metrics'],[])['reports']['campaigns']['rows'][0]['dimension']!=='approved_campaign','Approval withdrawal');
analytics_identity('ga4-acq-period','123:2025-01-01','2025-01-31');
ac_check(analytics_overview_options(['section'=>'audience'])['section']==='audience'&&analytics_overview_options(['section'=>'bad'])['section']==='overview','Section whitelist');
ob_start();render_analytics_breakdown('Source / medium',$r['metrics']['reports']['sources'],null,true);$html=ob_get_clean();
ac_check(str_contains($html,'chatgpt.com / referral')&&!str_contains($html,'person@example.com')&&str_contains($html,'Session change'),'Safe markup');
echo "PASS: acquisition reports, privacy, shares, sorting, filters, comparison and rendering\n";
