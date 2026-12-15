<?php
declare(strict_types=1);
namespace ITH\Admin;
require_once dirname(__DIR__).'/private/src/AnalyticsDashboard.php';
require_once dirname(__DIR__).'/private/src/Core.php';
function ai_check(bool $ok,string $label): void { if (!$ok) throw new \RuntimeException($label); }
ai_check(analytics_ai_provider('CHATGPT.COM')==='ChatGPT'&&analytics_ai_provider('chat.openai.com')==='ChatGPT','Known aliases');
ai_check(analytics_ai_provider('google')===null&&analytics_ai_provider('bing.com')===null&&analytics_ai_provider('fake-chatgpt.com')===null,'No generic or spoofed sources');
$req=analytics_ai_requests('123','2025-01-01','2025-01-31');
ai_check(count($req)===2&&in_array('chatgpt.com',$req[0]['dimensionFilter']['filter']['inListFilter']['values'],true),'Dedicated source filter');
$fixture=['reports'=>[]];
foreach (analytics_ai_specs() as $name=>[$dim,$metrics,$limit]) {
    $rows=[];
    foreach (['chatgpt.com'=>10,'chat.openai.com'=>30,'perplexity.ai'=>5] as $source=>$n) {
        $values=$name==='aiTraffic'?[(string)$n,(string)($n*2),(string)$n]:[(string)$n,$n===10?'0.4':'0.2'];
        $rows[]=['dimensionValues'=>[['value'=>$source]],'metricValues'=>array_map(static fn($v)=>['value'=>$v],$values)];
    }
    $fixture['reports'][]=['kind'=>'analyticsData#runReport','metadata'=>['timeZone'=>'Asia/Jerusalem'],'dimensionHeaders'=>[['name'=>$dim]],'metricHeaders'=>array_map(static fn($m)=>['name'=>$m],$metrics),'rowCount'=>count($rows),'rows'=>$rows];
}
$r=analytics_ai_report('123','2025-01-01','2025-01-31','fixture',static fn($u,$h,$b)=>$fixture);
$reports=$r['metrics']['reports'];$s=analytics_ai_summary($reports['aiTraffic'],$reports['aiConversions']);
ai_check($s['groups']['ChatGPT']['sessions']===40.0&&abs($s['groups']['ChatGPT']['rate']-25)<0.0001,'Weighted provider rate');
$reports['aiConversions']['rows'][0]['metrics']['sessions']='9';
ai_check(analytics_ai_summary($reports['aiTraffic'],$reports['aiConversions'])['groups']['ChatGPT']['rate']===null,'Mismatched denominators withheld');
$reports['aiTraffic']['thresholded']=true;
ai_check(analytics_ai_summary($reports['aiTraffic'],$reports['aiConversions'])['limited'],'Quality flag');
$entry=['summary'=>['totals'=>['clicks'=>'11','impressions'=>'100'],'daily'=>['2025-01-01'=>['clicks'=>'1','impressions'=>'10'],'2025-01-02'=>['clicks'=>'10','impressions'=>'90'],'2025-01-03'=>['clicks'=>'0','impressions'=>'0']]]];
ai_check(analytics_search_metrics($entry)['ctr']==='11.00','Weighted CTR');
ai_check(analytics_search_series($entry,'ctr','Bing','#000')['values']===['2025-01-01'=>10.0,'2025-01-02'=>100/9],'Missing zero-denominator point');
analytics_identity('ga4-ai-period','123:2025-01-01','2025-01-31');
ai_check(analytics_overview_options(['section'=>'search'])['section']==='search','Search tab');
echo "PASS: AI referral filtering, alias grouping, weighted conversion and search CTR\n";

$aiDate='2026-06-01';
$gscAi=analytics_google_report('gsc-ai','sc-domain:example.com',$aiDate,'fixture',static function($url,$headers,$body) use ($aiDate) {
    $request=json_decode($body,true,32,JSON_THROW_ON_ERROR);
    ai_check($request['scope']==='generativeAi'&&$request['type']==='web'&&$request['dimensions']===['date'],'Google AI request');
    return ['responseAggregationType'=>'byProperty','rows'=>[['keys'=>[$aiDate],'clicks'=>2,'impressions'=>40,'ctr'=>0.05]]];
});
ai_check($gscAi['metrics']===['clicks'=>'2','impressions'=>'40','ctr'=>0.05],'Google AI response without position');
$empty=analytics_google_parse('gsc-ai',$aiDate,['responseAggregationType'=>'byProperty']);
ai_check($empty['metrics']===null,'Google AI empty response is not zero');
$summary=analytics_dashboard_summary('gsc-ai',[
    ['report_date'=>$aiDate,'source_timezone'=>'America/Los_Angeles','status'=>'data','metrics_json'=>'{"clicks":2,"impressions":40,"ctr":0.05}'],
    ['report_date'=>'2026-06-02','source_timezone'=>'America/Los_Angeles','status'=>'data','metrics_json'=>'{"clicks":8,"impressions":60,"ctr":0.1333333333}']
],3);
ai_check($summary['totals']['ctr']==='10.00%'&&!isset($summary['totals']['position'])&&$summary['missing']===1,'Google AI aggregate and coverage');
$jobs=analytics_history_jobs([['gsc-ai','sc-domain:example.com']],new \DateTimeImmutable('2026-06-01T20:00:00Z'),'2026-05-17','2026-05-19');
ai_check(count($jobs)===2&&$jobs[0]['day']==='2026-05-18','AI history start');
echo "PASS: Google generative AI daily request, parser, aggregate and historical boundary\n";

$gscCalls=[];
$detail=analytics_gsc_ai_detail_report('sc-domain:example.com','2026-05-01','2026-06-01','fixture',static function($url,$headers,$body) use (&$gscCalls) {
    $r=json_decode($body,true,32,JSON_THROW_ON_ERROR);$d=$r['dimensions'][0];$gscCalls[]=$r;
    $key=match($d){'page'=>SEO_PUBLIC_ORIGIN.'/','country'=>'usa','device'=>'MOBILE'};
    return ['responseAggregationType'=>$d==='page'?'byPage':'byProperty','rows'=>[['keys'=>[$key],'clicks'=>2,'impressions'=>40,'ctr'=>0.05]]];
},['/'=>true]);
ai_check(count($gscCalls)===3&&$gscCalls[0]['startDate']==='2026-05-18'&&$gscCalls[0]['aggregationType']==='auto','Google AI breakdown request');
ai_check($detail['metrics']['reports']['pages']['rows'][0]['dimension']==='/'&&$detail['metrics']['reports']['countries']['rows'][0]['dimension']==='USA','Safe breakdown labels');
ai_check(analytics_gsc_ai_detail_label('pages','https://example.com/private/',[])===null,'Foreign URL withheld');
analytics_identity('gsc-ai-detail-period','sc-domain:example.com:2026-05-01','2026-06-01');
$aiDetailReq=analytics_ai_detail_requests('123','2026-06-01','2026-06-30');
ai_check(array_column($aiDetailReq[0]['dimensions'],'name')===['sessionSource','landingPage'],'GA4 paired dimensions');
$fixture=['reports'=>[]];
foreach (analytics_ai_detail_specs() as $name=>[$dims,$metrics,$limit]) {
    $rows=[];
    foreach (['chatgpt.com','chat.openai.com'] as $source) {
        $values=$name==='landing'?['10','8']:['10'];
        $rows[]=['dimensionValues'=>[['value'=>$source],['value'=>$name==='landing'?'/':'20260602']],'metricValues'=>array_map(static fn($v)=>['value'=>$v],$values)];
    }
    $fixture['reports'][]=['kind'=>'analyticsData#runReport','metadata'=>['timeZone'=>'Asia/Jerusalem'],'dimensionHeaders'=>array_map(static fn($d)=>['name'=>$d],$dims),'metricHeaders'=>array_map(static fn($m)=>['name'=>$m],$metrics),'rowCount'=>count($rows),'rows'=>$rows];
}
$detail=analytics_ai_detail_report('123','2026-06-01','2026-06-30','fixture',static fn($u,$h,$b)=>$fixture,['/'=>true]);
$group=analytics_ai_detail_group($detail['metrics']['reports']['trend']);
ai_check($group['ChatGPT']['2026-06-02']['sessions']===20.0,'Provider date grouping');
$fixture['reports'][0]['rows'][0]['dimensionValues'][1]['value']='/private/?email=person@example.com';
$detail=analytics_ai_detail_report('123','2026-06-01','2026-06-30','fixture',static fn($u,$h,$b)=>$fixture,['/'=>true]);
ai_check($detail['metrics']['reports']['landing']['rows'][0]['dimension']==='(withheld 1)'&&$detail['metrics']['reports']['landing']['otherRow'],'Private landing labels withheld');
ai_check($detail['metrics']['reports']['landing']['providerOtherRow']===false,'Provider flag distinct from filtering');
ai_check(analytics_ai_detail_metrics($detail['metrics'])===$detail['metrics'],'Provider flag storage round trip');
ai_check(analytics_data_quality(['status'=>'data','metrics'=>$detail['metrics']],'ga4-ai-detail-period')==='Local label filtering','Quality separates filtering');
echo "PASS: Google AI breakdowns, referral landing pages and platform trends\n";

require __DIR__.'/analytics-queries-validation.php';
