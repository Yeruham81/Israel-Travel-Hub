<?php
declare(strict_types=1);
namespace ITH\Admin;
if (PHP_SAPI!=='cli') {http_response_code(404);exit(1);}
require dirname(__DIR__).'/src/Core.php';
require dirname(__DIR__).'/src/AnalyticsScheduler.php';
ini_set('display_errors','0');umask(0077);
$lock=null;
try {
    if ($argc!==1) throw new \RuntimeException('configuration');
    $private=dirname(__DIR__);
    $lock=analytics_schedule_lock($private.'/analytics-batch.lock');
    if ($lock===null) {echo "Affiliate inventory: BUSY\n";exit(1);}
    $inventory=affiliate_inventory_build(seo_webroot());
    affiliate_inventory_save($private.'/affiliate-inventory.json',$inventory);
    echo 'Affiliate inventory: '.$inventory['pages'].' pages; '.count($inventory['rows']).' targets; '.count(affiliate_inventory_index($inventory['rows']))." visible tracking labels. No external requests.\n";
} catch (\Throwable $e) {fwrite(STDERR,"Affiliate inventory failed; previous snapshot unchanged.\n");exit(1);}
finally {if(is_resource($lock)){flock($lock,LOCK_UN);fclose($lock);}}
