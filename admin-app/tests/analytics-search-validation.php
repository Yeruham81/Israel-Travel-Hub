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
