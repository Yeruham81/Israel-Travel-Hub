<?php
declare(strict_types=1);
namespace ITH\Admin;
require_once dirname(__DIR__).'/private/src/AnalyticsScheduler.php';
function aff_check(bool $ok,string $label): void {if (!$ok) throw new \RuntimeException($label);}
function aff_reject(callable $fn): void {try {$fn();} catch (\Throwable $e) {return;} throw new \RuntimeException('Expected rejection');}
$day='2026-12-02';$request=affiliate_tp_request('123',$day);
$row=['traffic_source'=>123,'campaign_id'=>100,'sub_id'=>'known_page','redirects_count'=>2,'inits_count'=>1,'paid_actions_count'=>1,'processing_actions_count'=>0,'cancelled_actions_count'=>0,'paid_profit_usd_sum'=>'1.123456789','processing_profit_usd_sum'=>'0','price_usd_sum'=>'50'];
$r=$request+['results'=>[$row,array_replace($row,['sub_id'=>'private@example.test']),array_replace($row,['sub_id'=>'another_unknown','paid_profit_usd_sum'=>'-0.123456789'])],'total_rows'=>3];
$m=affiliate_tp_parse('123',$day,$r,['id:known_page'=>true])['metrics'];
aff_check(count($m['rows'])===2,'tracking buckets');
aff_check($m['rows'][1]['tracking']===null&&$m['rows'][1]['metrics']['paid_profit_usd_sum']==='1','exact withheld total');
aff_check(!str_contains(json_encode($m),'private@example.test'),'raw private value');
aff_reject(fn()=>affiliate_tp_parse('123',$day,array_replace($r,['total_rows'=>4]),[]));
aff_reject(fn()=>affiliate_tp_parse('123',$day,array_replace($r,['filters'=>[]]),[]));
aff_reject(fn()=>affiliate_tp_parse('123',$day,array_replace($r,['results'=>[$row,$row],'total_rows'=>2]),[]));
aff_reject(fn()=>analytics_identity('tp-detail','123','2026-11-30'));
$a=['publisherId'=>123,'region'=>'GB','advertiserId'=>10,'currency'=>'GBP','clicks'=>2,'impressions'=>3];
$b=array_replace($a,['advertiserId'=>11,'clicks'=>5]);
$m=affiliate_awin_parse('awin-partner-detail','123:GB',$day,[$a,$b])['metrics'];
aff_check(count($m['rows'])===2&&$m['rows'][1]['metrics']['clicks']==='5','advertiser separation');
aff_reject(fn()=>affiliate_awin_parse('awin-partner-detail','123:GB',$day,[$a,$a]));
$t=['publisherId'=>123,'advertiserId'=>10,'id'=>101,'transactionDate'=>$day.'T01:00:00','commissionStatus'=>'approved','commissionAmount'=>['currency'=>'GBP','amount'=>'3.5'],'clickRefs'=>['clickRef'=>'private@example.test']];
$m=affiliate_awin_parse('awin-sales-detail','123',$day,[$t,array_replace($t,['id'=>102,'commissionStatus'=>'pending','commissionAmount'=>['currency'=>'EUR','amount'=>'1.1']])])['metrics'];
aff_check($m['rows'][0]['metrics']['commission_by_currency']['GBP']['approved']==='3.5','currency and status');
aff_check(!str_contains(json_encode($m),'private@example.test'),'no click refs');
aff_reject(fn()=>affiliate_awin_parse('awin-sales-detail','123',$day,[$t,$t]));
$c=['enabled'=>true,'ga4'=>'123','gsc'=>'sc-domain:example.com','bing'=>'https://example.com/','tp-stats'=>'123','awin-publisher'=>'123','awin-regions'=>['GB']];
$old=analytics_schedule_sources($c);
$new=analytics_schedule_sources($c+['affiliate-tp-expanded'=>true,'affiliate-awin-expanded'=>true]);
aff_check(count($new)===count($old)+3&&array_slice($new,0,count($old))===$old,'opt in preserves existing');
aff_check(analytics_schedule_group('tp-detail')!==analytics_schedule_group('tp-stats'),'separate failure group');
aff_reject(fn()=>analytics_schedule_sources($c+['affiliate-tp-expanded'=>'true']));
echo "Affiliate detail validation passed\n";
