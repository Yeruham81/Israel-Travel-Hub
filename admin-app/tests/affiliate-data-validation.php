<?php
declare(strict_types=1);
namespace ITH\Admin;
require_once dirname(__DIR__).'/private/src/AnalyticsDashboard.php';
function ad_check(bool $ok,string $label):void {if(!$ok)throw new \RuntimeException($label);}
$sources=[['ga4','123'],['tp-stats','123'],['tp-detail','123'],['tp-finance','account'],['tp-payouts','account'],['awin-performance','123:GB'],['awin-sales-detail','123']];
ad_check(count(affiliate_data_sources($sources))===6,'isolated affiliate sources');
ad_check(affiliate_data_filter($sources,'tp-detail')===[['tp-detail','123']],'scoped source selection');
$now=new \DateTimeImmutable('2026-12-05T12:00:00Z');
$jobs=affiliate_history_jobs($sources,$now,'2026-12-01','2026-12-02');
ad_check(count($jobs)===10&&!in_array('tp-finance',array_column($jobs,'source'),true),'history excludes balance');
$job=$jobs[0];$key=$job['source'].'|'.$job['property'].'|'.$job['day'];
ad_check(analytics_schedule_due([$job],[$key=>['status'=>'empty']],$now,true)===[],'skip completed empty history');
$rows=iterator_to_array(affiliate_export_metric_rows(['current','a','b','awin','daily','date','partner'],['commission_by_currency'=>['EUR'=>['approved'=>'2.125'],'GBP'=>['pending'=>'3']],'approved_count'=>'1']),false);
ad_check(count($rows)===3&&$rows[0][9]==='EUR'&&$rows[1][9]==='GBP'&&$rows[2][9]==='','original currencies');
ad_check(analytics_export_cell('=cmd')==="'=cmd",'spreadsheet injection guard');
ad_check(affiliate_overview_options(['section'=>'data'])['section']==='data','data tab selection');
echo "Affiliate data validation passed\n";
