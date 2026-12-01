<?php
declare(strict_types=1);
namespace ITH\Admin;

use RuntimeException;

function analytics_tp_token(): string {
    $file = dirname(__DIR__) . '/travelpayouts-token.txt';
    if (!is_file($file) || !is_readable($file)) throw new AnalyticsRemoteError('configuration');
    $raw = @file_get_contents($file, false, null, 0, 8193);
    if ($raw === false || strlen($raw) > 8192) throw new AnalyticsRemoteError('configuration');
    $token = trim($raw);
    if (!preg_match('/^[\x21-\x7e]{1,4096}$/D', $token)) throw new AnalyticsRemoteError('configuration');
    return $token;
}

function analytics_tp_request(string $property, string $day): array {
    analytics_identity('tp-stats',$property,$day);
    $next = (new \DateTimeImmutable($day,new \DateTimeZone('UTC')))->modify('+1 day')->format('Y-m-d');
    return [
        'fields'=>array_merge(['traffic_source'],analytics_source('tp-stats')),
        'filters'=>[
            ['field'=>'date','op'=>'ge','value'=>$day],
            ['field'=>'date','op'=>'lt','value'=>$next],
            ['field'=>'traffic_source','op'=>'eq','value'=>(int)$property],
            ['field'=>'is_bot','op'=>'eq','value'=>false],
            ['field'=>'type','op'=>'ne','value'=>'referral'],
        ],
        'group'=>['traffic_source'],
        'offset'=>0,'limit'=>100,
    ];
}

function analytics_tp_parse(string $property, string $day, array $response): array {
    $request = analytics_tp_request($property,$day);
    $rows = $response['results'] ?? null;
    if (!is_array($rows) || !array_is_list($rows) || count($rows)>1
        || !in_array($response['offset'] ?? null,[0,'0'],true)
        || !in_array($response['total_rows'] ?? null,[count($rows),(string)count($rows)],true)
        || ($response['group'] ?? null) !== $request['group']) {
        throw new AnalyticsRemoteError('invalid_response');
    }
    $fields = $response['fields'] ?? null;
    if (!is_array($fields) || !array_is_list($fields) || count($fields)!==count($request['fields'])
        || array_diff($request['fields'],$fields)) throw new AnalyticsRemoteError('invalid_response');
    $filters = $response['filters'] ?? null;
    if (!is_array($filters) || !array_is_list($filters)) throw new AnalyticsRemoteError('invalid_response');
    // Check the echoed scope, not just the requested scope. Refuse unexpected
    // filters rather than accidentally publishing a partial or account-wide total.
    foreach ($filters as $filter) {
        if (!is_array($filter) || !isset($filter['field'],$filter['op']) || !array_key_exists('value',$filter)) {
            throw new AnalyticsRemoteError('invalid_response');
        }
        $matched=false;
        foreach ($request['filters'] as $expected) {
            if ($filter['field']!==$expected['field'] || $filter['op']!==$expected['op']) continue;
            $value=$filter['value'];
            $wanted=$expected['value'];
            $matched=$value===$wanted
                || ($expected['field']==='traffic_source' && is_string($value) && $value===$property)
                || ($expected['field']==='is_bot' && in_array($value,[0,'0','false'],true));
            if ($matched) break;
        }
        if (!$matched) throw new AnalyticsRemoteError('invalid_response');
    }
    foreach ($request['filters'] as $expected) {
        $found=false;
        foreach ($filters as $filter) {
            if ($filter['field']===$expected['field'] && $filter['op']===$expected['op']) {
                $found=true; break;
            }
        }
        if (!$found) throw new AnalyticsRemoteError('invalid_response');
    }
    if (!$rows) return ['timezone'=>'provider-defined','metrics'=>null];
    $row=$rows[0];
    if (!is_array($row) || !in_array($row['traffic_source'] ?? null,[$property,(int)$property],true)) {
        throw new AnalyticsRemoteError('invalid_response');
    }
    try { $metrics=analytics_metrics('tp-stats',array_intersect_key($row,array_flip(analytics_source('tp-stats')))); }
    catch (RuntimeException $error) { throw new AnalyticsRemoteError('invalid_response'); }
    return ['timezone'=>'provider-defined','metrics'=>$metrics];
}

function analytics_tp_report(string $property,string $day,string $token,callable $http): array {
    $request=analytics_tp_request($property,$day);
    if (!preg_match('/^[\x21-\x7e]{1,4096}$/D',$token)) throw new AnalyticsRemoteError('configuration');
    $response=$http('https://api.travelpayouts.com/statistics/v1/execute_query',
        ['Content-Type: application/json','X-Access-Token: '.$token],
        json_encode($request,JSON_THROW_ON_ERROR));
    return analytics_tp_parse($property,$day,$response);
}
