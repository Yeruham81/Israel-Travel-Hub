<?php
declare(strict_types=1);
namespace ITH\Admin;
if (PHP_SAPI!=='cli') {http_response_code(404);exit(1);}
require dirname(__DIR__).'/src/Core.php';
require dirname(__DIR__).'/src/AnalyticsScheduler.php';
ini_set('display_errors','0');
umask(0077);
try {
    if ($argc!==2||!preg_match('/^\d{4}-\d{2}-\d{2}$/D',$argv[1])) throw new AnalyticsRemoteError('configuration');
    $day=$argv[1];$private=dirname(__DIR__);
    $sources=analytics_schedule_config($private.'/analytics-schedule.json');
    if (!$sources) throw new AnalyticsRemoteError('configuration');
    $lock=analytics_schedule_lock($private.'/analytics-batch.lock');
    if ($lock===null) {echo "Affiliate detail check: BUSY\n";exit(1);}
    $failed=false;
    try {
        foreach ($sources as [$source,$property]) {
            $detail=match($source) {'tp-stats'=>'tp-detail','awin-performance'=>'awin-partner-detail','awin-transactions'=>'awin-sales-detail',default=>null};
            if ($detail===null) continue;
            try {
                analytics_identity($detail,$property,$day);
                if ($day>(new \DateTimeImmutable('now',analytics_zone($detail)))->format('Y-m-d')) throw new AnalyticsRemoteError('configuration');
                $http=__NAMESPACE__.'\analytics_http';
                $report=$detail==='tp-detail'?affiliate_tp_report($property,$day,analytics_tp_token(),$http):analytics_awin_report($detail,$property,$day,analytics_awin_token(),$http);
                echo $detail.': '.($report['metrics']===null?'EMPTY':'OK; aggregate rows='.count($report['metrics']['rows'])).PHP_EOL;
            } catch (\Throwable $e) {echo $detail.': FAILED ('.analytics_error_code($e).")\n";$failed=true;}
        }
    } finally {flock($lock,LOCK_UN);fclose($lock);}
    exit($failed?1:0);
} catch (\Throwable $e) {fwrite(STDERR,'Affiliate detail check failed ('.analytics_error_code($e)."). No credentials or response bodies printed.\n");exit(1);}
