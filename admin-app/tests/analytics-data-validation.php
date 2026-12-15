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
data_check(count(analytics_period_kinds())===11,'All report types');
echo "PASS: data management scope, CSV safety, missing/empty quality and period types\n";
