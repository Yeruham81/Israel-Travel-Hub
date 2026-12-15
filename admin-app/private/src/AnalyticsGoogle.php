<?php
declare(strict_types=1);
namespace ITH\Admin;

use RuntimeException;

final class AnalyticsRemoteError extends RuntimeException {}

function analytics_http(string $url, array $headers, ?string $body, int $timeoutSeconds=40): array {
    if ($timeoutSeconds<1 || $timeoutSeconds>40) throw new AnalyticsRemoteError('configuration');
    if (!function_exists('curl_init')) throw new AnalyticsRemoteError('configuration');
    $handle = curl_init($url);
    if ($handle === false) throw new AnalyticsRemoteError('transport');
    $received = '';
    // GetQueryStats returns a full provider snapshot, not a date-limited page.
    $bingQueries=parse_url($url,PHP_URL_HOST)==='ssl.bing.com'&&parse_url($url,PHP_URL_PATH)==='/webmaster/api.svc/json/GetQueryStats';
    $limit=$bingQueries?8388608:1048576;$oversized=false;
    try {
        curl_setopt_array($handle, [
            CURLOPT_HTTPHEADER => $headers,
            CURLOPT_FOLLOWLOCATION => false, CURLOPT_PROTOCOLS => CURLPROTO_HTTPS,
            CURLOPT_SSL_VERIFYPEER => true, CURLOPT_SSL_VERIFYHOST => 2,
            CURLOPT_CONNECTTIMEOUT => min(10,$timeoutSeconds), CURLOPT_TIMEOUT => $timeoutSeconds,
            CURLOPT_WRITEFUNCTION => static function ($ch, string $chunk) use (&$received,$limit,&$oversized): int {
                if (strlen($received) + strlen($chunk) > $limit) { $oversized=true;return 0; }
                $received .= $chunk;
                return strlen($chunk);
            },
        ] + ($body === null ? [CURLOPT_HTTPGET => true] : [CURLOPT_POST => true, CURLOPT_POSTFIELDS => $body]));
        $ok = curl_exec($handle);
        $status = (int)curl_getinfo($handle, CURLINFO_RESPONSE_CODE);
        if ($ok === false) {
            if ($bingQueries&&$oversized) throw new AnalyticsRemoteError('transport_size');
            if ($bingQueries&&curl_errno($handle)===CURLE_OPERATION_TIMEDOUT) throw new AnalyticsRemoteError('transport_timeout');
            throw new AnalyticsRemoteError('transport');
        }
        if ($status < 200 || $status >= 300) {
            throw new AnalyticsRemoteError($status >= 100 && $status <= 599 ? 'http_' . $status : 'transport');
        }
        try {
            $result = json_decode($received, true, 64, JSON_THROW_ON_ERROR);
        } catch (\JsonException $e) {
            throw new AnalyticsRemoteError($bingQueries?'bing_query_json':'invalid_response');
        }
        if (!is_array($result) || isset($result['error'])) throw new AnalyticsRemoteError($bingQueries?'bing_query_envelope':'invalid_response');
        return $result;
    } finally {
        // PHP 8.5 deprecates curl_close; the handle is released on scope exit.
        unset($handle);
    }
}
function analytics_b64url(string $value): string {
    return rtrim(strtr(base64_encode($value), '+/', '-_'), '=');
}
function analytics_google_token(string $source, callable $http): string {
    if (!in_array($source, ['ga4','gsc','gsc-ai'], true)) throw new RuntimeException('unsupported_source');
    $file = dirname(__DIR__) . '/google-analytics-service-account.json';
    if (!is_file($file) || !is_readable($file) || !function_exists('openssl_sign')) {
        throw new AnalyticsRemoteError('configuration');
    }
    $raw = @file_get_contents($file, false, null, 0, 65537);
    if ($raw === false || strlen($raw) > 65536) throw new AnalyticsRemoteError('configuration');
    try { $credentials = json_decode($raw, true, 32, JSON_THROW_ON_ERROR); }
    catch (\JsonException $e) { throw new AnalyticsRemoteError('configuration'); }
    if (!is_array($credentials) || ($credentials['type'] ?? '') !== 'service_account'
        || !is_string($credentials['client_email'] ?? null) || !is_string($credentials['private_key'] ?? null)) {
        throw new AnalyticsRemoteError('configuration');
    }
    $tokenUrl = 'https://oauth2.googleapis.com/token';
    $scope = $source === 'ga4' ? 'https://www.googleapis.com/auth/analytics.readonly'
        : 'https://www.googleapis.com/auth/webmasters.readonly';
    $now = time();
    $assertion = analytics_b64url(json_encode(['alg'=>'RS256','typ'=>'JWT'], JSON_THROW_ON_ERROR)) . '.'
        . analytics_b64url(json_encode(['iss'=>$credentials['client_email'],'scope'=>$scope,'aud'=>$tokenUrl,
            'iat'=>$now,'exp'=>$now+600], JSON_THROW_ON_ERROR));
    $signature = '';
    if (!@openssl_sign($assertion, $signature, $credentials['private_key'], OPENSSL_ALGO_SHA256)) {
        throw new AnalyticsRemoteError('configuration');
    }
    $result = $http($tokenUrl, ['Content-Type: application/x-www-form-urlencoded'], http_build_query([
        'grant_type'=>'urn:ietf:params:oauth:grant-type:jwt-bearer',
        'assertion'=>$assertion . '.' . analytics_b64url($signature),
    ], '', '&', PHP_QUERY_RFC3986));
    $token = $result['access_token'] ?? null;
    if (!is_string($token) || strlen($token) > 8192 || !preg_match('/^[A-Za-z0-9._~+\/=-]+$/D', $token)) {
        throw new AnalyticsRemoteError('invalid_response');
    }
    return $token;
}
function analytics_google_report(string $source, string $property, string $day, string $token, callable $http): array {
    if (!in_array($source, ['ga4','gsc','gsc-ai'], true)) throw new RuntimeException('unsupported_source');
    analytics_identity($source,$property,$day);
    if ($source === 'ga4') {
        $url = 'https://analyticsdata.googleapis.com/v1beta/properties/' . $property . ':runReport';
        $body = ['dateRanges'=>[['startDate'=>$day,'endDate'=>$day]],
            'metrics'=>array_map(static fn($name)=>['name'=>$name], analytics_source($source)), 'limit'=>1];
    } else {
        $url = 'https://www.googleapis.com/webmasters/v3/sites/' . rawurlencode($property) . '/searchAnalytics/query';
        $body = ['startDate'=>$day,'endDate'=>$day,'dimensions'=>['date'],'type'=>'web',
            'aggregationType'=>'byProperty','dataState'=>'all','rowLimit'=>1];
        if ($source==='gsc-ai') $body['scope']='generativeAi';
    }
    $response = $http($url, ['Content-Type: application/json','Authorization: Bearer ' . $token],
        json_encode($body, JSON_THROW_ON_ERROR));
    return analytics_google_parse($source,$day,$response);
}
function analytics_google_parse(string $source, string $day, array $response): array {
    if (!in_array($source, ['ga4','gsc','gsc-ai'], true)) throw new RuntimeException('unsupported_source');
    $rows = array_key_exists('rows', $response) ? $response['rows'] : [];
    if (!is_array($rows) || !array_is_list($rows) || count($rows) > 1) throw new AnalyticsRemoteError('invalid_response');
    if ($source === 'ga4') {
        if (array_key_exists('rowCount',$response) && $response['rowCount'] !== count($rows)) {
            throw new AnalyticsRemoteError('invalid_response');
        }
        $timezone = $response['metadata']['timeZone'] ?? 'provider-defined';
        if (!is_string($timezone)) throw new AnalyticsRemoteError('invalid_response');
        // GA4 can omit both metricHeaders and rows for an unpopulated report.
        // Observed live on 2026-12-02. Accept only the recognized runReport
        // envelope, real property timezone and explicitly empty/absent rows.
        // Do not accept an arbitrary {}, null headers or a positive rowCount.
        if (!$rows && !array_key_exists('metricHeaders',$response)) {
            if (($response['kind'] ?? null)!=='analyticsData#runReport'
                || !is_array($response['metadata'] ?? null)
                || !isset($response['metadata']['timeZone'])
                || !in_array($timezone,\DateTimeZone::listIdentifiers(\DateTimeZone::ALL_WITH_BC),true)
                || isset($response['error'])
                || !empty($response['dimensionHeaders'])
                || !empty($response['totals']) || !empty($response['maximums']) || !empty($response['minimums'])) {
                throw new AnalyticsRemoteError('invalid_response');
            }
            return ['timezone'=>$timezone,'metrics'=>null];
        }
        $headers = $response['metricHeaders'] ?? null;
        if (!is_array($headers) || array_column($headers, 'name') !== analytics_source('ga4')) {
            throw new AnalyticsRemoteError('invalid_response');
        }
        if (!$rows) return ['timezone'=>$timezone,'metrics'=>null];
        $values = $rows[0]['metricValues'] ?? null;
        if (!is_array($values) || count($values) !== count($headers)) throw new AnalyticsRemoteError('invalid_response');
        $metrics = array_combine(analytics_source('ga4'), array_column($values, 'value'));
        if ($metrics === false || count($metrics) !== count($headers)) throw new AnalyticsRemoteError('invalid_response');
    } else {
        $timezone = 'America/Los_Angeles';
        if (($response['responseAggregationType'] ?? null) !== 'byProperty') throw new AnalyticsRemoteError('invalid_response');
        if (!$rows) return ['timezone'=>$timezone,'metrics'=>null];
        if (($rows[0]['keys'] ?? null) !== [$day]) throw new AnalyticsRemoteError('invalid_response');
        $metrics = array_intersect_key($rows[0], array_flip(analytics_source($source)));
    }
    try { $metrics = analytics_metrics($source,$metrics); }
    catch (RuntimeException $e) { throw new AnalyticsRemoteError('invalid_response'); }
    return ['timezone'=>$timezone,'metrics'=>$metrics];
}
