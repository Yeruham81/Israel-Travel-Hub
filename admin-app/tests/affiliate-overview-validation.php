<?php
declare(strict_types=1);
namespace ITH\Admin;
require_once dirname(__DIR__).'/private/src/AnalyticsDashboard.php';
function ao_check(bool $ok,string $label): void {if (!$ok) throw new \RuntimeException($label);}
$now=new \DateTimeImmutable('2026-12-10T12:00:00Z');
ao_check(affiliate_overview_compare('2026-12-01','2026-12-05','previous')===null,'cutoff');
ao_check(affiliate_overview_compare('2026-12-06','2026-12-08','previous')===['2026-12-03','2026-12-05'],'matched days');
ao_check(affiliate_overview_presets($now)['30 days']===['2026-12-01','2026-12-10'],'preset clamp');
ao_check(!isset(affiliate_overview_presets($now)['Last month']),'no pre-cutoff month');
ao_check(affiliate_overview_options(['grain'=>[],'compare'=>'year'])['grain']==='day'&&affiliate_overview_options(['grain'=>[],'compare'=>'year'])['compare']==='previous','validated options');
$m=['redirects_count'=>'20','inits_count'=>'4','paid_actions_count'=>'2','processing_actions_count'=>'1','cancelled_actions_count'=>'1','paid_profit_usd_sum'=>'7.123456789','processing_profit_usd_sum'=>'2','price_usd_sum'=>'50'];
$e=['source'=>'tp-stats','property'=>'123','summary'=>['days'=>2,'data'=>2,'empty'=>0,'missing'=>0,'totals'=>$m,'daily'=>['2026-12-01'=>$m]]];
$r=affiliate_tp_overview($e,2);
ao_check($r['actions'][1]==='4'&&$r['commission'][1]==='7.123456789','exact sums');
ao_check($r['rate'][1]==='20.0'&&$r['epc'][1]==='0.356'&&$r['cancel_rate'][1]==='33.3','same-scope ratios');
$e['summary']['data']=1;$e['summary']['empty']=1;
ao_check(affiliate_tp_overview($e,2)['epc'][1]===null,'no ratio on incomplete report');
ao_check(affiliate_overview_ratio('10','0')===null,'zero denominator');
ao_check(affiliate_tp_overview(null,2)['actions'][1]===null,'missing is not zero');
[$axis,$series]=affiliate_overview_group_series(['2026-12-01','2026-12-02'],[['values'=>['2026-12-01'=>3.0]]],'week');
ao_check($axis===['2026-12-01']&&$series[0]['values']===[],'gap retained');
$entry=['summary'=>['currencies'=>['EUR'=>['approved'=>'5']],'daily'=>['2026-12-01'=>['commission_by_currency'=>['EUR'=>['approved'=>'5']]]]]];
ao_check(affiliate_overview_currency($entry,'USD','approved')===null,'no cross-currency fallback');
ao_check(affiliate_overview_awin_currency_series($entry,'USD','approved','#16845b')['values']===[],'unknown currency gap');
echo "Affiliate overview validation passed\n";
