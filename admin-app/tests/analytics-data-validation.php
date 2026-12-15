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
