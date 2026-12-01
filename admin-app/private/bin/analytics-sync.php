<?php
declare(strict_types=1);
namespace ITH\Admin;
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
require dirname(__DIR__).'/src/Core.php';
require dirname(__DIR__).'/src/AnalyticsCollector.php';
ini_set('display_errors','0');
try {
    if ($argc!==4) throw new \RuntimeException('usage');
    [$script,$source,$day,$property]=$argv;
    // Disabled CJ must not require an initialized database or a real PID.
    if ($source==='cj' && analytics_cj_config()===null) {
        fwrite(STDOUT,"CJ: SKIPPED (disabled)\n");
        exit(0);
    }
    $result=analytics_collect(db(),$source,$property,$day);
    if ($result['status']==='skipped') {
        fwrite(STDOUT,"CJ: SKIPPED (disabled)\n");
        exit(0);
    }
    fwrite(STDOUT,strtoupper($source).' '.$day.': '.($result['status']==='empty'?'EMPTY (no reported row)':'STORED')."\n");
    fwrite(STDOUT,'Source timezone: '.$result['timezone']."; data may be provisional.\n");
} catch (\Throwable $error) {
    $code=analytics_error_code($error);
    fwrite(STDERR,"Analytics sync failed ($code). No credentials or response bodies printed.\n");
    fwrite(STDERR,"Usage: php analytics-sync.php ga4|gsc|bing|tp-stats|tp-finance|tp-payouts|awin-performance|awin-transactions|cj YYYY-MM-DD PROPERTY\n");
    exit(1);
}
