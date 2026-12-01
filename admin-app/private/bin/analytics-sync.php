<?php
declare(strict_types=1);
namespace ITH\Admin;
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
require dirname(__DIR__) . '/src/Core.php';
require dirname(__DIR__) . '/src/AnalyticsStorage.php';
require dirname(__DIR__) . '/src/AnalyticsGoogle.php';
require dirname(__DIR__) . '/src/AnalyticsBing.php';
require dirname(__DIR__) . '/src/AnalyticsTravelpayouts.php';
require dirname(__DIR__) . '/src/AnalyticsTravelpayoutsFinance.php';
require dirname(__DIR__) . '/src/AnalyticsAwin.php';
$run = null;
try {
    if ($argc !== 4) throw new \RuntimeException('usage');
    [$script,$source,$day,$property] = $argv;
    analytics_identity($source,$property,$day);
    $zone = new \DateTimeZone($source === 'gsc' ? 'America/Los_Angeles' : (in_array($source,['bing','awin-performance','awin-transactions'],true) ? 'UTC' : 'Asia/Jerusalem'));
    if ($day > (new \DateTimeImmutable('now',$zone))->format('Y-m-d')) throw new \RuntimeException('future_date');
    $pdo = db();
    $run = analytics_begin($pdo,$source,$property,$day);
    $http = __NAMESPACE__ . '\analytics_http';
    if ($source === 'bing') {
        $report = analytics_bing_report($property,$day,analytics_bing_key(),$http);
    } elseif ($source === 'tp-stats') {
        $report = analytics_tp_report($property,$day,analytics_tp_token(),$http);
    } elseif ($source === 'tp-finance') {
        $report = analytics_tp_finance_report($day,analytics_tp_token(),$http);
    } elseif ($source === 'tp-payouts') {
        $report = analytics_tp_payouts_report($day,analytics_tp_token(),$http);
    } elseif (in_array($source,['awin-performance','awin-transactions'],true)) {
        $report = analytics_awin_report($source,$property,$day,analytics_awin_token(),$http);
    } else {
        $token = analytics_google_token($source,$http);
        $report = analytics_google_report($source,$property,$day,$token,$http);
        unset($token);
    }
    analytics_publish($pdo,$run,$report['timezone'],$report['metrics']);
    fwrite(STDOUT, strtoupper($source) . ' ' . $day . ': ' . ($report['metrics'] === null ? 'EMPTY (no reported row)' : 'STORED') . "\n");
    fwrite(STDOUT, 'Source timezone: ' . $report['timezone'] . "; data may be provisional.\n");
} catch (\Throwable $error) {
    $code = $error instanceof AnalyticsRemoteError ? $error->getMessage() : 'internal';
    if ($run !== null) {
        try { analytics_fail($pdo,$run,$code); } catch (\Throwable $ignored) {}
    }
    fwrite(STDERR, "Analytics sync failed ($code). No credentials or response bodies printed.\n");
    fwrite(STDERR, "Usage: php analytics-sync.php ga4|gsc|bing|tp-stats|tp-finance|tp-payouts|awin-performance|awin-transactions YYYY-MM-DD PROPERTY\n");
    exit(1);
}
