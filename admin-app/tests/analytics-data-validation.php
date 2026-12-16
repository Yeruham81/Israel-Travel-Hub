<?php
declare(strict_types=1);
namespace ITH\Admin;
require_once dirname(__DIR__).'/private/src/AnalyticsDashboard.php';
function data_check(bool $ok,string $label): void { if (!$ok) throw new \RuntimeException($label); }
data_check(analytics_overview_options(['section'=>'data'])['section']==='data','Data tab');
data_check(analytics_export_cell('=HYPERLINK("https://example.com")')[0]==="'"&&analytics_export_cell('  +1')[0]==="'"&&analytics_export_cell('123')==='123','CSV formula injection');
$sources=[['ga4','123'],['ga4-detail','123'],['gsc','sc-domain:example.com'],['tp-finance','account']];
data_check(count(analytics_data_sources($sources))===3&&analytics_data_filter(analytics_data_sources($sources),'ga4-detail')===[['ga4-detail','123']],'Source refresh isolated');
$bad=false;try {analytics_data_filter($sources,'tp-finance');} catch(\RuntimeException $e){$bad=true;}
data_check($bad,'Reject affiliate refresh in Analytics');
data_check(analytics_data_quality(null)==='Not collected'&&analytics_data_quality(['status'=>'empty'])==='Provider empty','Different missing and empty states');
data_check(analytics_data_quality(['status'=>'data','metrics'=>['reports'=>[['thresholded'=>true,'sampled'=>true,'otherRow'=>false,'rowCount'=>2,'rows'=>[]]]]])==='Thresholding, Sampling, Row cap','Provider limitation');
data_check(array_keys(analytics_period_kinds())===['ga4-period','ga4-acq-period','ga4-content-period','ga4-conv-period','ga4-ai-period','ga4-ai-detail-period','gsc-ai-detail-period','gsc-page-period','gsc-query-period','gsc-query-pages-period','gsc-brand-period','bing-query-period'],'All report types including Google search pages');
data_check(analytics_period_supported('gsc-page-period')&&analytics_period_provider('gsc-page-period')==='gsc'&&analytics_ai_period_property($sources,'gsc-page-period')==='sc-domain:example.com','Page-only report uses existing GSC source');
data_check(!isset(analytics_query_kinds()['gsc-page-period']),'Page-only report remains separate from Search Queries');
echo "PASS: data management scope, CSV safety, missing/empty quality and period types\n";

data_check(analytics_overview_options(['section'=>'opportunities'])['section']==='opportunities','Opportunities tab');
$oppPaths=['/travel-blog/a/'=>true,'/travel-blog/b/'=>true,'/travel-blog/c/'=>true,'/tours/'=>true];
$report=static fn($rows)=>['rows'=>$rows,'rowCount'=>count($rows),'otherRow'=>false,'sampled'=>false,'thresholded'=>false];
$row=static fn($p,$m)=>['dimension'=>$p,'metrics'=>$m];
$search=$report([$row('/travel-blog/a/',['impressions'=>'1200','clicks'=>'5','position'=>'6']),$row('/travel-blog/b/',['impressions'=>'500','clicks'=>'30','position'=>'8']),$row('/unknown/',['impressions'=>'5000','clicks'=>'0','position'=>'1'])]);
$prior=$report([$row('/travel-blog/a/',['impressions'=>'1200','clicks'=>'50','position'=>'6'])]);
$q=$report([['dimension'=>'test query','page'=>'/travel-blog/a/','metrics'=>['impressions'=>'150','clicks'=>'1','position'=>'12']],['dimension'=>'test query','page'=>'/travel-blog/b/','metrics'=>['impressions'=>'100','clicks'=>'2','position'=>'10']]]);
$land=$report([$row('/travel-blog/a/',['sessions'=>'200','engagedSessions'=>'50']),$row('/travel-blog/b/',['sessions'=>'100','engagedSessions'=>'80']),$row('/travel-blog/c/',['sessions'=>'100','engagedSessions'=>'70'])]);
$now=new \DateTimeImmutable('2026-12-15T12:00:00Z');
$index=['/tours/'=>['verdict'=>'FAIL','checked_at'=>$now->getTimestamp()-100],'/travel-blog/b/'=>['verdict'=>'FAIL','checked_at'=>$now->getTimestamp()-8*86400]];
$reviews=[['path'=>'/travel-blog/a/','reviewed_age'=>null],['path'=>'/travel-blog/b/','reviewed_age'=>80]];
$find=analytics_opportunity_find($oppPaths,$search,$prior,$q,$land,$index,$reviews,$now,true);
foreach (array_keys(analytics_opportunity_types()) as $type) data_check(in_array($type,array_column($find,'type'),true),'Opportunity detected: '.$type);
data_check(!in_array('/unknown/',array_column($find,'path'),true),'Unknown path not exposed');
data_check(count(analytics_opportunity_filter($find,['type'=>'index']))===1,'Stale index excluded');
data_check(count(analytics_opportunity_filter($find,['type'=>'review']))===1,'Review date and missing review distinct');
data_check(!in_array('decline',array_column(analytics_opportunity_find($oppPaths,$search,$prior,$q,$land,$index,$reviews,$now,false),'type'),true),'No provisional comparison');
$prior['otherRow']=true;
data_check(!in_array('decline',array_column(analytics_opportunity_find($oppPaths,$search,$prior,null,null,null,null,$now,true),'type'),true),'No flagged comparison');
data_check(analytics_opportunity_find($oppPaths,null,null,null,null,null,null,$now,true)===[],'Missing inputs not zero or fault');
echo "PASS: all eight opportunity rules, sample thresholds, stale index, missing evidence and filters\n";

$stamp=['status'=>'data','source_timezone'=>'America/Los_Angeles','collected_at'=>'2026-12-12 12:00:00'];
$now=new \DateTimeImmutable('2026-12-15T12:00:00Z');
data_check(analytics_period_settled($stamp,'2026-12-08',$now,'gsc-page-period'),'Saved report collected after Google settlement');
$early=$stamp;$early['collected_at']='2026-12-08 23:59:00';
data_check(!analytics_period_settled($early,'2026-12-08',$now,'gsc-page-period'),'Old provisional report does not settle by passage of time');
$other=$stamp;$other['source_timezone']='UTC';
data_check(!analytics_period_pair_settled($stamp,$other,'2026-12-08',['2026-11-25','2026-12-01'],$now,'gsc-page-period'),'Timezone mismatch blocks delta');
data_check(analytics_position_delta('4','7')==='-3.0 positions','Position change in positions');
$assessment=analytics_opportunity_evaluate($oppPaths,null,null,null,null,null,null,'2026-12-08',null,$now);
data_check($assessment['counts']===null&&$assessment['rows']===[],'No evidence yields unavailable counts');
$assessment=analytics_opportunity_evaluate($oppPaths,null,null,null,null,null,$reviews,'2026-12-08',null,$now);
data_check($assessment['counts']['low']===1,'Available review evidence remains usable');
echo "PASS: saved report settlement, timezone and missing opportunity evidence\n";

$exportAssessment=['rows'=>$find,'counts'=>array_count_values(array_column($find,'priority'))+['high'=>0,'medium'=>0,'low'=>0]];
$matching=analytics_opportunity_filter($find,['priority'=>'medium']);
data_check(count($matching)>0,'CSV fixture contains matching medium-priority findings');
$exported=analytics_opportunity_export_rows($exportAssessment,['priority'=>'medium'],'2026-11-01','2026-11-30');
data_check(count($exported)===2*count($matching),'Opportunity CSV respects priority filter and exports both evidence and next action');
foreach($matching as $i=>$finding){
    data_check($exported[2*$i][6]===$finding['path']&&$exported[2*$i][7]==='priority'&&$exported[2*$i][8]==='medium'&&$exported[2*$i+1][7]==='next action','CSV contains matching priority and action for each finding');
}
data_check(count(array_filter($exported,static fn($r)=>count($r)!==12))===0,'Opportunity CSV fits common protected export format');
data_check(analytics_opportunity_filter($find,['priority'=>'low'])===[],'CSV fixture contains no low-priority findings');
$noMatches=analytics_opportunity_export_rows($exportAssessment,['priority'=>'low'],'2026-11-01','2026-11-30');
data_check(count($noMatches)===1&&count($noMatches[0])===12&&$noMatches[0][9]==='no matching findings','Empty filtered CSV contains one informative status row');
data_check(analytics_opportunity_export_rows(['rows'=>[],'counts'=>null],[],'2026-11-01','2026-11-30')[0][9]==='evidence unavailable','Unknown opportunity evidence in export');
echo "PASS: filtered opportunity CSV with shared format and unavailable evidence\n";


$dailyNow=new \DateTimeImmutable('2026-12-15T12:00:00Z');
$dailyA=['timezones'=>['America/Los_Angeles'=>true],'collected'=>['2026-12-08'=>'2026-12-12 12:00:00']];
$dailyB=['timezones'=>['America/Los_Angeles'=>true],'collected'=>['2026-12-01'=>'2026-12-05 12:00:00']];
data_check(analytics_daily_pair_quality($dailyA,$dailyB,'gsc',['2026-12-08'],['2026-12-01'],$dailyNow),'Daily pair collected after local settlement');
$earlyDay=$dailyA;$earlyDay['collected']['2026-12-08']='2026-12-12 07:59:59';
data_check(!analytics_daily_pair_quality($earlyDay,$dailyB,'gsc',['2026-12-08'],['2026-12-01'],$dailyNow),'UTC midnight is not California midnight');
$missingStamp=$dailyA;unset($missingStamp['collected']['2026-12-08']);
data_check(!analytics_daily_pair_quality($missingStamp,$dailyB,'gsc',['2026-12-08'],['2026-12-01'],$dailyNow),'Missing collection stamp suppresses daily change');
$otherZone=$dailyB;$otherZone['timezones']=['UTC'=>true];
data_check(!analytics_daily_pair_quality($dailyA,$otherZone,'gsc',['2026-12-08'],['2026-12-01'],$dailyNow),'Daily timezone mismatch suppresses change');
$filteredReport=$report([$row('/travel-blog/a/',['impressions'=>'100','clicks'=>'5','position'=>'2']),$row('(withheld 2)',['impressions'=>'50','clicks'=>'1','position'=>'3'])]);
$pair=$stamp+['metrics'=>['reports'=>['searchPages'=>$filteredReport]]];
$groupQuality=analytics_group_comparison_quality(['impressions'=>false],[null,$pair],[null,$pair],'2026-12-02','2026-12-08',['2026-11-25','2026-12-01'],$dailyNow);
$pageQuality=analytics_group_comparison_quality(['impressions'=>false],[null,$pair],[null,$pair],'2026-12-02','2026-12-08',['2026-11-25','2026-12-01'],$dailyNow,true);
data_check(!$groupQuality['impressions']&&$pageQuality['impressions'],'Local withheld labels permit matched page but not limited group comparison');
$capped=$pair;$capped['metrics']['reports']['searchPages']['rowCount']=1000;
$capQuality=analytics_group_comparison_quality(['impressions'=>true],[null,$capped],[null,$pair],'2026-12-02','2026-12-08',['2026-11-25','2026-12-01'],$dailyNow,true);
data_check(!$capQuality['impressions'],'Provider cap blocks page comparison');
$privateQuery=$find[0];$privateQuery['query']='=PRIVATE_QUERY_SENTINEL';$privateQuery['related']=['/private-sentinel/'=>123];
$privacyExport=analytics_opportunity_export_rows(['rows'=>[$privateQuery],'counts'=>['high'=>1]],[],'2026-12-02','2026-12-08');
data_check(!str_contains(json_encode($privacyExport),'PRIVATE_QUERY_SENTINEL')&&!str_contains(json_encode($privacyExport),'private-sentinel'),'Opportunity export excludes raw queries and related page paths');
foreach(['=1+1',' +1','-1','@SUM(1,2)',"\tunsafe"] as $cell)data_check(analytics_export_cell($cell)[0]==="'",'Common CSV escaping covers formula/control prefixes');
echo "PASS: H-C daily timezone and freshness, page cap, opportunity CSV privacy and escaping\n";
