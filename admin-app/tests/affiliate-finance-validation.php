<?php
declare(strict_types=1);
namespace ITH\Admin;
require_once dirname(__DIR__).'/private/src/AnalyticsDashboard.php';
function af_check(bool $ok,string $label): void {if(!$ok)throw new \RuntimeException($label);}
$m=['pending_count'=>'1','approved_count'=>'2','declined_count'=>'3','deleted_count'=>'0','commission_by_currency'=>['EUR'=>['pending'=>'1','approved'=>'2','declined'=>'-1','deleted'=>'0'],'GBP'=>['pending'=>'2','approved'=>'3','declined'=>'0','deleted'=>'0']]];
af_check(affiliate_transaction_counts('awin-transactions',$m,'cancelled')===['Declined'=>'3'],'declined mapping');
af_check(affiliate_transaction_commissions('awin-transactions',$m,'approved')===['EUR'=>['Approved'=>'2'],'GBP'=>['Approved'=>'3']],'currency separation');
af_check(!affiliate_transaction_filter_match(['Deleted'=>'0'],'deleted'),'zero status filter');
af_check(affiliate_finance_ils('2.5','USD',['rates'=>['USD'=>3.2]])==='8.00','indicative conversion');
af_check(affiliate_finance_ils('2.5','RUB',['rates'=>['USD'=>3.2]])===null,'no invented rates');
$now=new \DateTimeImmutable('2027-05-01T12:00:00Z');
$jobs=affiliate_recheck_jobs([['tp-stats','123'],['tp-finance','account'],['ga4','123'],['awin-sales-detail','123']],$now,'2026-12-01','2026-12-02');
af_check(count($jobs)===4&&array_values(array_unique(array_column($jobs,'source')))===['tp-stats','awin-sales-detail'],'only transaction sources');
$job=$jobs[0];$key=$job['source'].'|'.$job['property'].'|'.$job['day'];
$attempt=['status'=>'data','started_at'=>'2027-04-01 00:00:00','finished_at'=>'2027-04-01 00:01:00'];
af_check(count(analytics_schedule_due([$job],[$key=>$attempt],$now,true))===1,'recheck includes saved old days');
$attempt['finished_at']='2027-05-01 11:59:00';
af_check(analytics_schedule_due([$job],[$key=>$attempt],$now,true)===[],'recheck cooldown');
$p=['summary'=>['daily'=>['2026-12-01'=>['payments_usd_sum'=>'1.123456789'],'2026-12-02'=>['payments_usd_sum'=>'2.2']]]];
af_check(affiliate_finance_months($p)['2026-12']['totals']['payments_usd_sum']==='3.323456789','exact monthly total');
echo "Affiliate finance validation passed\n";
