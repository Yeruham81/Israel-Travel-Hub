<?php
declare(strict_types=1);
namespace ITH\Admin;

require_once __DIR__.'/AnalyticsStorage.php';
require_once __DIR__.'/AnalyticsGoogle.php';
require_once __DIR__.'/AnalyticsBing.php';
require_once __DIR__.'/AnalyticsTravelpayouts.php';
require_once __DIR__.'/AnalyticsTravelpayoutsFinance.php';
require_once __DIR__.'/AnalyticsAwin.php';
require_once __DIR__.'/AnalyticsCJ.php';

function analytics_zone(string $source): \DateTimeZone {
    return new \DateTimeZone(in_array($source,['gsc','gsc-ai'],true)?'America/Los_Angeles':
        (in_array($source,['bing','awin-performance','awin-transactions','awin-partner-detail','awin-sales-detail','cj'],true)?'UTC':'Asia/Jerusalem'));
}

function analytics_error_code(\Throwable $error): string {
    $code=$error instanceof AnalyticsRemoteError?$error->getMessage():'internal';
    return preg_match('/^(http_[1-5][0-9]{2}|transport(?:_timeout|_size)?|invalid_response(?:_rate|_conversion)?|bing_query_(?:json|envelope|row_limit|date|label|metrics|duplicate|no_valid_rows|storage|older)|configuration|internal)$/D',$code)?$code:'internal';
}

function analytics_collect(\PDO $pdo,string $source,string $property,string $day,?callable $http=null): array {
    $http ??= __NAMESPACE__.'\analytics_http';
    $cjEnabled=null;
    if ($source==='cj') {
        $cjEnabled=analytics_cj_config();
        if ($cjEnabled===null) return ['status'=>'skipped','timezone'=>null];
        if ($cjEnabled!==$property) throw new AnalyticsRemoteError('configuration');
    }
    analytics_identity($source,$property,$day);
    $today=(new \DateTimeImmutable('now',analytics_zone($source)))->format('Y-m-d');
    if ($day>$today || ($source==='tp-finance' && $day!==$today)) throw new AnalyticsRemoteError('configuration');
    $run=analytics_begin($pdo,$source,$property,$day);
    try {
        $report=match ($source) {
            'bing'=>analytics_bing_report($property,$day,analytics_bing_key(),$http),
            'tp-detail'=>affiliate_tp_report($property,$day,analytics_tp_token(),$http),
            'tp-stats'=>analytics_tp_report($property,$day,analytics_tp_token(),$http),
            'tp-finance'=>analytics_tp_finance_report($day,analytics_tp_token(),$http),
            'tp-payouts'=>analytics_tp_payouts_report($day,analytics_tp_token(),$http),
            'awin-partner-detail','awin-sales-detail','awin-performance','awin-transactions'=>analytics_awin_report($source,$property,$day,analytics_awin_token(),$http),
            'cj'=>analytics_cj_report($property,$day,analytics_cj_token(),$http,$cjEnabled),
            'ga4-detail'=>analytics_ga4_detail_report($property,$day,$day,analytics_google_token('ga4',$http),$http),
            'ga4','gsc','gsc-ai'=>analytics_google_report($source,$property,$day,analytics_google_token($source,$http),$http),
        };
        analytics_publish($pdo,$run,$report['timezone'],$report['metrics']);
        return ['status'=>$report['metrics']===null?'empty':'data','timezone'=>$report['timezone']];
    } catch (\Throwable $error) {
        $code=analytics_error_code($error);
        try { analytics_fail($pdo,$run,$code); } catch (\Throwable $ignored) {}
        throw new AnalyticsRemoteError($code);
    }
}
