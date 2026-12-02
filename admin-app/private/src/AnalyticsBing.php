<?php
declare(strict_types=1);
namespace ITH\Admin;

use RuntimeException;

function analytics_bing_key(): string {
    $file = dirname(__DIR__) . '/bing-webmaster-token.txt';
    if (!is_file($file) || !is_readable($file)) throw new AnalyticsRemoteError('configuration');
    $raw = @file_get_contents($file, false, null, 0, 8193);
    if ($raw === false || strlen($raw) > 8192) throw new AnalyticsRemoteError('configuration');
    $key = trim($raw);
    if (!preg_match('/^[\x21-\x7e]{1,4096}$/D', $key)) throw new AnalyticsRemoteError('configuration');
    return $key;
}

/** WCF JSON dates contain UTC epoch milliseconds and an optional offset.
 * Use the offset supplied with the row to recover its calendar date, rather
 * than converting the report to the hosting server's or operator's timezone.
 */
function analytics_bing_date(string $date): array {
    if (PHP_INT_SIZE < 8 || !preg_match('~^/Date\(([0-9]{1,13})([+-][0-9]{4})?\)/$~D', $date, $m)) {
        throw new AnalyticsRemoteError('invalid_response');
    }
    $zone = 'UTC';
    if (isset($m[2])) {
        $zone = substr($m[2],0,3) . ':' . substr($m[2],3,2);
        if (!preg_match('~^[+-](?:(?:0[0-9]|1[0-3]):[0-5][0-9]|14:00)$~D', $zone)) {
            throw new AnalyticsRemoteError('invalid_response');
        }
    }
    $instant = new \DateTimeImmutable('@' . intdiv((int)$m[1],1000));
    return ['day'=>$instant->setTimezone(new \DateTimeZone($zone))->format('Y-m-d'),'timezone'=>$zone];
}

function analytics_bing_parse(string $day, array $response): array {
    // GetRankAndTrafficStats has no date-range parameter: filter locally.
    // Only the requested provider-local date is imported, including available historical traffic.
    $rows = $response['d'] ?? null;
    if (!is_array($rows) || !array_is_list($rows)) throw new AnalyticsRemoteError('invalid_response');
    $report = ['timezone'=>'provider-defined','metrics'=>null];
    foreach ($rows as $row) {
        if (!is_array($row) || !is_string($row['Date'] ?? null)) throw new AnalyticsRemoteError('invalid_response');
        $date = analytics_bing_date($row['Date']);
        if ($date['day'] !== $day) continue;
        if ($report['metrics'] !== null) throw new AnalyticsRemoteError('invalid_response');
        try {
            $metrics = analytics_metrics('bing',[
                'clicks'=>$row['Clicks'] ?? null,
                'impressions'=>$row['Impressions'] ?? null,
            ]);
        } catch (RuntimeException $error) {
            throw new AnalyticsRemoteError('invalid_response');
        }
        $report = ['timezone'=>$date['timezone'],'metrics'=>$metrics];
    }
    return $report;
}
function analytics_bing_report(string $property, string $day, string $key, callable $http): array {
    analytics_identity('bing',$property,$day);
    if (!preg_match('/^[\x21-\x7e]{1,4096}$/D', $key)) throw new AnalyticsRemoteError('configuration');
    // API key belongs in the official HTTPS query parameter. Never print this
    // URL or pass the key through the command line, DB, browser or Git.
    $url = 'https://ssl.bing.com/webmaster/api.svc/json/GetRankAndTrafficStats?' .
        http_build_query(['siteUrl'=>$property,'apikey'=>$key],'','&',PHP_QUERY_RFC3986);
    return analytics_bing_parse($day,$http($url,['Accept: application/json'],null));
}
