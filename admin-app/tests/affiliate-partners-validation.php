<?php
declare(strict_types=1);
namespace ITH\Admin;
require_once dirname(__DIR__).'/private/src/AnalyticsDashboard.php';
function ap_check(bool $ok,string $message): void {if (!$ok) throw new \RuntimeException($message);}
$m=['redirects_count'=>'10','inits_count'=>'3','paid_actions_count'=>'1','processing_actions_count'=>'1','cancelled_actions_count'=>'0','paid_profit_usd_sum'=>'2.123456789','processing_profit_usd_sum'=>'1','price_usd_sum'=>'25'];
$row=static fn($day,$items)=>['report_date'=>$day,'status'=>'data','metrics_json'=>json_encode(['version'=>1,'rows'=>$items],JSON_THROW_ON_ERROR)];
$item=static fn($id,$tracking,$metrics)=>['partner_id'=>$id,'tracking'=>$tracking,'metrics'=>$metrics];
$s=affiliate_partner_summary('tp-detail',[$row('2026-12-01',[$item('84','known',$m),$item('84',null,$m),$item('108',null,$m)]),$row('2026-12-02',[$item('84',null,$m)])],2);
ap_check($s['partners'][84]['totals']['paid_profit_usd_sum']==='6.370370367','exact totals');
ap_check($s['partners'][84]['days']===2&&$s['partners'][108]['days']===1,'one partner-day despite multiple labels');
$entry=['source'=>'tp-detail','property'=>'123','summary'=>$s];
$catalog=affiliate_partner_catalog('/nonexistent/affiliate-catalog.json');
$r=affiliate_partner_rows($entry,$catalog,affiliate_partner_options(['sort'=>'epc']));
ap_check($r[0]['name']==='Booking.com'&&$r[0]['complete']&&$r[1]['sort_value']===null,'coverage gates ratio');
$r=affiliate_partner_rows($entry,$catalog,affiliate_partner_options(['category'=>'tours']));
ap_check(count($r)===1&&$r[0]['name']==='GetYourGuide','category filter');
ap_check(affiliate_partner_label($catalog,'awin-sales-detail','84')['name']==='Advertiser 84','network identity not merged');
ap_check(affiliate_partner_options(['partner'=>['bad'],'network'=>'bad'])['partner']==='','validated filters');
$a=['pending_count'=>'1','approved_count'=>'1','declined_count'=>'0','deleted_count'=>'0','commission_by_currency'=>['EUR'=>['pending'=>'1','approved'=>'2','declined'=>'0','deleted'=>'0']]];
$b=$a;$b['commission_by_currency']=['GBP'=>['pending'=>'3','approved'=>'4','declined'=>'0','deleted'=>'0']];
$sum=affiliate_partner_merge($a,$b);
ap_check($sum['approved_count']==='2'&&$sum['commission_by_currency']['EUR']['approved']==='2'&&$sum['commission_by_currency']['GBP']['approved']==='4','currency separation');
ap_check(affiliate_partner_value(['totals'=>$sum],'awin-sales-detail','commission',true)===null,'no mixed currency sort');
echo "Affiliate partner validation passed\n";
