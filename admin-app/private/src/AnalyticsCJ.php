<?php
declare(strict_types=1);
namespace ITH\Admin;

use RuntimeException;

// Missing configuration means disabled, even when a token already exists.
// Only an explicit boolean true and an exact site identifier enable CJ.
function analytics_cj_config_parse(array $config): ?string {
    if (($config['enabled'] ?? null) === false) return null;
    if (($config['enabled'] ?? null) !== true
        || !is_string($config['publisher_cid'] ?? null)
        || !is_string($config['website_pid'] ?? null)) {
        throw new AnalyticsRemoteError('configuration');
    }
    $property=$config['publisher_cid'].':'.$config['website_pid'];
    try { analytics_identity('cj',$property,ANALYTICS_START); }
    catch (RuntimeException $error) { throw new AnalyticsRemoteError('configuration'); }
    return $property;
}

function analytics_cj_config(?string $file=null): ?string {
    $file ??= dirname(__DIR__).'/cj-config.json';
    if (!file_exists($file) && !is_link($file)) return null;
    if (!is_file($file) || !is_readable($file)) throw new AnalyticsRemoteError('configuration');
    $raw=@file_get_contents($file,false,null,0,8193);
    if ($raw===false || strlen($raw)>8192) throw new AnalyticsRemoteError('configuration');
    try { $config=json_decode($raw,true,16,JSON_THROW_ON_ERROR); }
    catch (\JsonException $error) { throw new AnalyticsRemoteError('configuration'); }
    if (!is_array($config)) throw new AnalyticsRemoteError('configuration');
    return analytics_cj_config_parse($config);
}

function analytics_cj_token(): string {
    $file=dirname(__DIR__).'/cj-token.txt';
    if (!is_file($file) || !is_readable($file)) throw new AnalyticsRemoteError('configuration');
    $raw=@file_get_contents($file,false,null,0,8193);
    if ($raw===false || strlen($raw)>8192) throw new AnalyticsRemoteError('configuration');
    $token=trim($raw);
    if (!preg_match('/^[\x21-\x7e]{1,4096}$/D',$token)) throw new AnalyticsRemoteError('configuration');
    return $token;
}

// Exact signed decimal arithmetic on strings. CJ corrections are deltas;
// negative commissions must reduce totals, not be discarded or rounded.
function analytics_cj_decimal_add(string $a,string $b): string {
    $parts=[];
    foreach ([$a,$b] as $value) {
        if (!preg_match('/^(-?)(0|[1-9][0-9]{0,23})(?:\.([0-9]{1,24}))?$/D',$value,$m)) {
            throw new AnalyticsRemoteError('invalid_response');
        }
        $parts[]=[$m[1]==='-',$m[2],$m[3] ?? ''];
    }
    [$x,$y]=$parts;
    $scale=max(strlen($x[2]),strlen($y[2]));
    $left=$x[1].str_pad($x[2],$scale,'0');
    $right=$y[1].str_pad($y[2],$scale,'0');
    $width=max(strlen($left),strlen($right));
    $left=str_pad($left,$width,'0',STR_PAD_LEFT);
    $right=str_pad($right,$width,'0',STR_PAD_LEFT);
    $negative=$x[0];
    $subtract=$x[0]!==$y[0];
    if ($subtract && strcmp($left,$right)<0) {
        [$left,$right]=[$right,$left];
        $negative=$y[0];
    }
    $result=''; $carry=0;
    for ($i=$width-1;$i>=0;$i--) {
        if ($subtract) {
            $n=(int)$left[$i]-(int)$right[$i]-$carry;
            $carry=$n<0?1:0;
            if ($n<0) $n+=10;
        } else {
            $n=(int)$left[$i]+(int)$right[$i]+$carry;
            $carry=intdiv($n,10);
            $n%=10;
        }
        $result=(string)$n.$result;
    }
    if (!$subtract && $carry) $result=(string)$carry.$result;
    $whole=ltrim($scale?substr($result,0,-$scale):$result,'0');
    $fraction=$scale?rtrim(substr($result,-$scale),'0'):'';
    $result=($whole===''?'0':$whole).($fraction===''?'':'.'.$fraction);
    if ($negative && $result!=='0') $result='-'.$result;
    if (!preg_match('/^-?(?:0|[1-9][0-9]{0,23})(?:\.[0-9]{1,24})?$/D',$result)) {
        throw new AnalyticsRemoteError('invalid_response');
    }
    return $result;
}

function analytics_cj_query(string $property,string $day,?string $cursor): string {
    analytics_identity('cj',$property,$day);
    [$cid,$pid]=explode(':',$property,2);
    $next=(new \DateTimeImmutable($day,new \DateTimeZone('UTC')))->modify('+1 day')->format('Y-m-d');
    // IDs and dates have already been strictly validated. JSON encoding makes
    // these GraphQL string literals safe, including the pagination cursor.
    $q=static fn(string $s): string => json_encode($s,JSON_THROW_ON_ERROR);
    $args='forPublishers:['.$q($cid).'],websiteIds:['.$q($pid).']'
        .',sincePostingDate:'.$q($day.'T00:00:00Z')
        .',beforePostingDate:'.$q($next.'T00:00:00Z');
    if ($cursor!==null) {
        if (!preg_match('/^[1-9][0-9]{0,39}$/D',$cursor)) throw new AnalyticsRemoteError('invalid_response');
        $args.=',sinceCommissionId:'.$q($cursor);
    }
    return '{ publisherCommissions('.$args.') { count payloadComplete maxCommissionId records { commissionId publisherId websiteId postingDate original actionStatus pubCommissionAmountUsd } } }';
}

function analytics_cj_report(string $property,string $day,string $token,callable $http,?string $enabledProperty): array {
    // Also guard the adapter itself; callers cannot accidentally collect
    // another site's data just because the token can access that publisher.
    if ($enabledProperty!==$property) throw new AnalyticsRemoteError('configuration');
    analytics_identity('cj',$property,$day);
    if (!preg_match('/^[\x21-\x7e]{1,4096}$/D',$token)) throw new AnalyticsRemoteError('configuration');
    [$cid,$pid]=explode(':',$property,2);
    $metrics=array_fill_keys(analytics_source('cj'),'0');
    $seen=[]; $cursors=[]; $cursor=null;
    for ($page=0;$page<20;$page++) {
        $query=analytics_cj_query($property,$day,$cursor);
        $response=$http('https://commissions.api.cj.com/query',
            ['Authorization: Bearer '.$token,'Content-Type: application/json','Accept: application/json'],
            json_encode(['query'=>$query],JSON_THROW_ON_ERROR));
        // GraphQL can return HTTP 200 with errors or partial data.
        if (array_key_exists('errors',$response) && $response['errors']!==[]) {
            throw new AnalyticsRemoteError('invalid_response');
        }
        $result=$response['data']['publisherCommissions'] ?? null;
        $rows=is_array($result)?($result['records'] ?? null):null;
        if (!is_array($rows) || !array_is_list($rows)
            || ($result['count'] ?? null)!==count($rows)
            || count($rows)>10000 || !is_bool($result['payloadComplete'] ?? null)) {
            throw new AnalyticsRemoteError('invalid_response');
        }
        foreach ($rows as $row) {
            if (!is_array($row) || ($row['publisherId'] ?? null)!==$cid || ($row['websiteId'] ?? null)!==$pid
                || !is_string($row['postingDate'] ?? null)
                || !preg_match('/^'.preg_quote($day,'/').'T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,9})?Z$/D',$row['postingDate'])
                || !is_bool($row['original'] ?? null)
                || !in_array($row['actionStatus'] ?? null,['new','extended','locked','closed'],true)
                || !is_string($row['commissionId'] ?? null)
                || !preg_match('/^[1-9][0-9]{0,39}$/D',$row['commissionId'])
                || isset($seen[$row['commissionId']])
                || (!is_string($row['pubCommissionAmountUsd'] ?? null) && !is_int($row['pubCommissionAmountUsd'] ?? null))) {
                throw new AnalyticsRemoteError('invalid_response');
            }
            $seen[$row['commissionId']]=true;
            $state=$row['actionStatus'];
            $amount=(string)$row['pubCommissionAmountUsd'];
            foreach (['record_count',$row['original']?'original_count':'correction_count',$state.'_count'] as $key) {
                $metrics[$key]=(string)((int)$metrics[$key]+1);
            }
            foreach (['net_commission_usd_sum',$state.'_commission_usd_sum'] as $key) {
                $metrics[$key]=analytics_cj_decimal_add($metrics[$key],$amount);
            }
        }
        if ($result['payloadComplete']) {
            // Count zero can also indicate a token/CID mismatch per CJ docs.
            // Never manufacture a measured zero from an empty result.
            return ['timezone'=>'UTC','metrics'=>$seen?analytics_metrics('cj',$metrics):null];
        }
        $next=$result['maxCommissionId'] ?? null;
        if (!$rows || !is_string($next) || !preg_match('/^[1-9][0-9]{0,39}$/D',$next)
            || isset($cursors[$next])) throw new AnalyticsRemoteError('invalid_response');
        $cursors[$next]=true;
        $cursor=$next;
    }
    // Never publish partial totals when a bounded page limit is exceeded.
    throw new AnalyticsRemoteError('invalid_response');
}
