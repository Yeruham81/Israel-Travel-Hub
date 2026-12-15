<?php
declare(strict_types=1);
namespace ITH\Admin;

use PDO;
use RuntimeException;

require_once __DIR__.'/AnalyticsGa4Detail.php';
require_once __DIR__.'/AnalyticsAcquisition.php';
require_once __DIR__.'/AnalyticsContent.php';
require_once __DIR__.'/AnalyticsSearch.php';
require_once __DIR__.'/AnalyticsAiDetail.php';
require_once __DIR__.'/AnalyticsQueries.php';
require_once __DIR__.'/AffiliateDetail.php';

// Commercial attribution starts at the change of affiliate identifiers.
const ANALYTICS_START = '2026-12-01';
const ANALYTICS_GSC_AI_START = '2026-05-18';

function analytics_is_traffic(string $source): bool {
    return in_array($source,['ga4','ga4-detail','gsc','gsc-ai','bing'],true);
}
function analytics_source_start(string $source): string {
    if ($source==='gsc-ai') return ANALYTICS_GSC_AI_START;
    if ($source==='gsc-ai-detail-period'||$source===analytics_page_search_kind()||isset(analytics_query_kinds()[$source])) return '1000-01-01';
    // MySQL DATE's supported lower boundary, not a provider retention promise.
    return (analytics_is_traffic($source)||in_array($source,['ga4-period','ga4-acq-period','ga4-content-period','ga4-conv-period','ga4-ai-period','ga4-ai-detail-period'],true))?'1000-01-01':ANALYTICS_START;
}

function analytics_source(string $source): array {
    return match ($source) {
        'ga4' => ['sessions','activeUsers','screenPageViews'],
        'ga4-detail','ga4-period','ga4-acq-period','ga4-content-period','ga4-conv-period','ga4-ai-period','ga4-ai-detail-period','gsc-ai-detail-period','gsc-page-period','gsc-query-period','gsc-query-pages-period','gsc-brand-period','bing-query-period' => ['version','reports'],
        'gsc' => ['clicks','impressions','ctr','position'],
        'gsc-ai' => ['clicks','impressions','ctr'],
        'bing' => ['clicks','impressions'],
        'tp-detail','awin-partner-detail','awin-sales-detail' => ['version','rows'],
        'tp-stats' => ['redirects_count','inits_count','paid_actions_count','processing_actions_count','cancelled_actions_count','paid_profit_usd_sum','processing_profit_usd_sum','price_usd_sum'],
        'tp-finance' => ['balance_usd','next_payout_usd'],
        'tp-payouts' => ['payments_usd_count','payments_eur_count','payments_rub_count','payments_usd_sum','payments_eur_sum','payments_rub_sum'],
        'awin-performance' => ['clicks','impressions'],
        'awin-transactions' => ['pending_count','approved_count','declined_count','deleted_count','commission_by_currency'],
        'cj' => ['record_count','original_count','correction_count','new_count','extended_count','locked_count','closed_count','net_commission_usd_sum','new_commission_usd_sum','extended_commission_usd_sum','locked_commission_usd_sum','closed_commission_usd_sum'],
        default => throw new RuntimeException('unsupported_source'),
    };
}
function analytics_identity(string $source, string $property, string $day): void {
    analytics_source($source);
    $valid = match ($source) {
        'ga4','ga4-detail' => preg_match('/^[1-9][0-9]{0,19}$/D', $property),
        'ga4-period','ga4-acq-period','ga4-content-period','ga4-conv-period','ga4-ai-period','ga4-ai-detail-period' => preg_match('/^[1-9][0-9]{0,19}:\d{4}-\d{2}-\d{2}$/D',$property),
        'tp-stats','tp-detail' => preg_match('/^[1-9][0-9]{0,14}$/D', $property),
        'tp-finance', 'tp-payouts' => $property === 'account',
        'awin-performance','awin-partner-detail' => preg_match('/^[1-9][0-9]{0,18}:(AT|AU|BE|BR|BU|CA|CH|DE|DK|ES|FI|FR|GB|IE|IT|NL|NO|PL|SE|US)$/D',$property),
        'awin-transactions','awin-sales-detail' => preg_match('/^[1-9][0-9]{0,18}$/D',$property),
        'cj' => preg_match('/^[1-9][0-9]{0,19}:[1-9][0-9]{0,19}$/D',$property),
        'gsc-ai-detail-period','gsc-page-period','gsc-query-period','gsc-query-pages-period','gsc-brand-period' => preg_match('/^sc-domain:[a-z0-9.-]{1,232}:\d{4}-\d{2}-\d{2}$/D',$property),
        'gsc','gsc-ai' => preg_match('/^sc-domain:[a-z0-9.-]{1,243}$/D', $property),
        'bing-query-period' => strlen($property)<=255 && preg_match('~^https://[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?/:\\d{4}-\\d{2}-\\d{2}$~D',$property),
        'bing' => strlen($property) <= 255 && preg_match('~^https://[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?/$~D', $property),
    };
    if (!$valid) throw new RuntimeException('invalid_property');
    if ($source==='gsc-ai-detail-period'||$source===analytics_page_search_kind()||isset(analytics_query_kinds()[$source])) {
        $id=substr($property,0,-11);$from=substr($property,-10);
        $provider=$source==='bing-query-period'?'bing':'gsc';
        analytics_identity($provider,$id,$from);analytics_identity($provider,$id,$day);
        if ($from>$day||(new \DateTimeImmutable($from))->diff(new \DateTimeImmutable($day))->days>365) throw new RuntimeException('invalid_reporting_date');
    }
    if (in_array($source,['ga4-period','ga4-acq-period','ga4-content-period','ga4-conv-period','ga4-ai-period','ga4-ai-detail-period'],true)) {
        [$id,$from]=explode(':',$property,2);
        analytics_identity('ga4',$id,$from);
        analytics_identity('ga4',$id,$day);
        if ($from>$day||(new \DateTimeImmutable($from))->diff(new \DateTimeImmutable($day))->days>365) throw new RuntimeException('invalid_reporting_date');
    }
    if (!preg_match('/^(\d{4})-(\d{2})-(\d{2})$/D', $day, $m)
        || !checkdate((int)$m[2], (int)$m[3], (int)$m[1]) || $day < analytics_source_start($source)) {
        throw new RuntimeException('invalid_reporting_date');
    }
}
function analytics_install(PDO $pdo): void {
    // Separate additive migration: never recreate accounts or alter existing tables.
    $schema = file_get_contents(__DIR__ . '/analytics-schema.sql');
    if ($schema === false) throw new RuntimeException('analytics_schema_missing');
    foreach (explode(';', $schema) as $statement) {
        if (trim($statement) !== '') $pdo->exec($statement);
    }
}
function analytics_begin(PDO $pdo, string $source, string $property, string $day): int {
    analytics_identity($source, $property, $day);
    $q = $pdo->prepare("INSERT INTO admin_analytics_runs (source, property_key, report_date, status) VALUES (?, ?, ?, 'running')");
    $q->execute([$source,$property,$day]);
    return (int)$pdo->lastInsertId();
}
function analytics_metrics(string $source, array $metrics): array {
    if (in_array($source,affiliate_detail_sources(),true)) return affiliate_detail_metrics($source,$metrics);
    if ($source==='ga4-ai-period') return analytics_ai_metrics($metrics);
    if ($source==='ga4-ai-detail-period') return analytics_ai_detail_metrics($metrics);
    if ($source==='gsc-ai-detail-period') return analytics_gsc_ai_detail_metrics($metrics);
    if ($source===analytics_page_search_kind()||isset(analytics_query_kinds()[$source])) return analytics_query_metrics($source,$metrics);
    if (in_array($source,['ga4-content-period','ga4-conv-period'],true)) return analytics_content_metrics($metrics,$source);
    if ($source==='ga4-acq-period') return analytics_acquisition_metrics($metrics);
    if (in_array($source,['ga4-detail','ga4-period'],true)) return analytics_ga4_detail_metrics($metrics);
    $expected = analytics_source($source);
    if (count($metrics) !== count($expected)) throw new RuntimeException('invalid_metrics');
    $out = [];
    foreach ($expected as $key) {
        $value = $metrics[$key] ?? null;
        // Count values retain their exact decimal representation. No negative,
        // non-finite or implicit boolean values enter the database.
        if ($source === 'awin-transactions' && $key === 'commission_by_currency') {
            if (!is_array($value) || count($value)>180) throw new RuntimeException('invalid_metrics');
            $currencies=[];
            foreach ($value as $currency=>$amounts) {
                if (!is_string($currency) || !preg_match('/^[A-Z]{3}$/D',$currency)
                    || !is_array($amounts) || count($amounts)!==4) throw new RuntimeException('invalid_metrics');
                foreach (['pending','approved','declined','deleted'] as $state) {
                    $amount=$amounts[$state] ?? null;
                    if (!is_string($amount) || !preg_match('/^-?(?:0|[1-9][0-9]{0,12})(?:\.[0-9]{1,6})?$/D',$amount)) {
                        throw new RuntimeException('invalid_metrics');
                    }
                    $currencies[$currency][$state]=$amount;
                }
            }
            ksort($currencies,SORT_STRING);
            $out[$key]=$currencies;
        } elseif ((in_array($source,['tp-stats','cj'],true) && str_ends_with($key, '_usd_sum'))
            || $source === 'tp-finance' || ($source === 'tp-payouts' && str_ends_with($key, '_sum'))) {
            // The API reports decimal currency strings. Preserve precision, including
            // possible signed corrections. Do not round or accept float approximations.
            if ((!is_string($value) && !is_int($value))
                || !preg_match('/^-?(?:0|[1-9][0-9]{0,23})(?:\.[0-9]{1,24})?$/D', (string)$value)) {
                throw new RuntimeException('invalid_metrics');
            }
            $out[$key] = (string)$value;
        } elseif ($key === 'ctr' || $key === 'position') {
            if (!is_int($value) && !is_float($value)) throw new RuntimeException('invalid_metrics');
            if (!is_finite((float)$value) || $value < 0 || ($key === 'ctr' && $value > 1)) {
                throw new RuntimeException('invalid_metrics');
            }
            $out[$key] = $value;
        } else {
            if (is_float($value) && is_finite($value) && $value >= 0 && $value <= 9007199254740991 && floor($value) === $value) {
                $value = sprintf('%.0f', $value);
            }
            if ((!is_int($value) && !is_string($value)) || !preg_match('/^(0|[1-9][0-9]{0,19})$/D', (string)$value)) {
                throw new RuntimeException('invalid_metrics');
            }
            $out[$key] = (string)$value;
        }
    }
    return $out;
}
function analytics_publish(PDO $pdo, int $run, string $timezone, ?array $metrics): void {
    if ($timezone !== 'provider-defined') {
        if (!in_array($timezone, \DateTimeZone::listIdentifiers(\DateTimeZone::ALL_WITH_BC), true) && $timezone !== 'UTC'
            && !preg_match('~^[+-](?:(?:0[0-9]|1[0-3]):[0-5][0-9]|14:00)$~D', $timezone)) {
            throw new RuntimeException('invalid_source_timezone');
        }
    }
    $pdo->beginTransaction();
    try {
        $q = $pdo->prepare("SELECT source, property_key, report_date, status FROM admin_analytics_runs WHERE id = ? FOR UPDATE");
        $q->execute([$run]);
        $job = $q->fetch(PDO::FETCH_ASSOC);
        if (!$job || $job['status'] !== 'running') throw new RuntimeException('invalid_run');
        $status = $metrics === null ? 'empty' : 'data';
        $json = $metrics === null ? null : json_encode(analytics_metrics($job['source'], $metrics), JSON_THROW_ON_ERROR);
        // An empty response is not a measured zero. Preserve an older usable
        // snapshot, and prevent an earlier concurrent run replacing a newer one.
        // Assign run_id last: the preceding expressions inspect the old row.
        $eligible = "(VALUES(run_id) > run_id AND (VALUES(status) = 'data' OR status = 'empty'))";
        // Evaluate status last among payload fields so the condition is stable.
        $sql = "INSERT INTO admin_analytics_daily
            (source,property_key,report_date,source_timezone,status,metrics_json,run_id,collected_at)
            VALUES (?,?,?,?,?,?,?,UTC_TIMESTAMP())
            ON DUPLICATE KEY UPDATE
            source_timezone=IF($eligible,VALUES(source_timezone),source_timezone),
            metrics_json=IF($eligible,VALUES(metrics_json),metrics_json),
            collected_at=IF($eligible,VALUES(collected_at),collected_at),
            run_id=IF($eligible,VALUES(run_id),run_id),
            status=IF(run_id=VALUES(run_id),VALUES(status),status)";
        $pdo->prepare($sql)->execute([$job['source'],$job['property_key'],$job['report_date'],$timezone,$status,$json,$run]);
        $pdo->prepare("UPDATE admin_analytics_runs SET status=?,finished_at=UTC_TIMESTAMP() WHERE id=?")
            ->execute([$status,$run]);
        $pdo->commit();
    } catch (\Throwable $error) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        throw $error;
    }
}
function analytics_fail(PDO $pdo, int $run, string $code): void {
    // Only bounded error categories; never store remote response bodies,
    // exception messages, JWTs, service-account JSON or credentials.
    if (!preg_match('/^(http_[1-5][0-9]{2}|transport(?:_timeout|_size)?|invalid_response(?:_rate|_conversion)?|bing_query_(?:json|envelope|row_limit|date|label|metrics|duplicate|no_valid_rows|storage|older)|configuration|internal)$/D', $code)) $code = 'internal';
    $pdo->prepare("UPDATE admin_analytics_runs SET status='failed',error_code=?,finished_at=UTC_TIMESTAMP() WHERE id=? AND status='running'")
        ->execute([$code,$run]);
}
