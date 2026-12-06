<?php
declare(strict_types=1);
namespace ITH\Admin;
require_once dirname(__DIR__).'/private/src/AnalyticsDashboard.php';
function ai_check(bool $ok,string $label):void {if(!$ok) throw new \RuntimeException($label);}
$html='<html><body><a href="https://booking.tpk.lv/a?sub_id=hotel1">Hotel</a><a href="https://booking.tpk.lv/a?sub_id=hotel1">Duplicate</a><a href="https://viator.tpm.li/b">Tour</a><a href="https://example.com">Ordinary</a><iframe data-consent-src="/widgets/discovercars.html"></iframe></body></html>';
$rows=affiliate_inventory_scan_html($html,'/accommodation/');
ai_check(count($rows)===3&&$rows[0]['placements']===2,'local link deduplication');
ai_check($rows[0]['tracking']==='hotel1'&&$rows[1]['tracking']===null&&$rows[2]['kind']==='widget','visible vs opaque');
$index=affiliate_inventory_index($rows);
ai_check(affiliate_inventory_match($rows,$index,'hotel1','84')===['page'=>'/accommodation/','row'=>0],'exact match');
ai_check(affiliate_inventory_match($rows,$index,'hotel1','104')===['page'=>null,'row'=>null],'campaign mismatch');
$rows[]=array_replace($rows[0],['page'=>'/travel-blog/']);
$index=affiliate_inventory_index($rows);
ai_check(affiliate_inventory_match($rows,$index,'hotel1','84')===['page'=>null,'row'=>null],'shared pages not attributed');
$rows[3]['page']='/accommodation/';$rows[3]['target']=str_repeat('a',64);
ai_check(affiliate_inventory_match($rows,affiliate_inventory_index($rows),'hotel1','84')===['page'=>'/accommodation/','row'=>null],'page only when ambiguous target');
$groups=affiliate_pages_group(['/accommodation/'=>['paid_profit_usd_sum'=>'1.25'],'/accommodation/test/'=>['paid_profit_usd_sum'=>'2.5']],['/accommodation/'=>'10','/accommodation/test/'=>'15']);
ai_check($groups['accommodation']['metrics']['paid_profit_usd_sum']==='3.75'&&$groups['accommodation']['views']==='25','category sums');
$tmp=tempnam(sys_get_temp_dir(),'affiliate-fixture-');
try {affiliate_inventory_save($tmp,['version'=>1,'created'=>time(),'pages'=>1,'rows'=>$rows]);ai_check(count(affiliate_inventory_read($tmp)['rows'])===4,'snapshot round trip');}finally{unlink($tmp);}
echo "Affiliate inventory validation passed\n";
