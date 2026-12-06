<?php
declare(strict_types=1);
namespace ITH\Admin;

use RuntimeException;

function analytics_awin_token(): string {
    $file=dirname(__DIR__).'/awin-token.txt';
    if (!is_file($file) || !is_readable($file)) throw new AnalyticsRemoteError('configuration');
    $raw=@file_get_contents($file,false,null,0,8193);
    if ($raw===false || strlen($raw)>8192) throw new AnalyticsRemoteError('configuration');
    $token=trim($raw);
    if (!preg_match('/^[\x21-\x7e]{1,4096}$/D',$token)) throw new AnalyticsRemoteError('configuration');
    return $token;
}

function analytics_awin_report(string $source,string $property,string $day,string $token,callable $http): array {
    analytics_identity($source,$property,$day);
    if (!preg_match('/^[\x21-\x7e]{1,4096}$/D',$token)) throw new AnalyticsRemoteError('configuration');
    $detail=in_array($source,['awin-partner-detail','awin-sales-detail'],true);
    $requested=$source;
    if ($detail) $source=affiliate_detail_base($source);
    if ($source==='awin-performance') {
        [$publisher,$region]=explode(':',$property,2);
        $path='reports/advertiser';
        $query=['startDate'=>$day,'endDate'=>$day,'region'=>$region,'dateType'=>'transaction','timezone'=>'UTC'];
    } elseif ($source==='awin-transactions') {
        $publisher=$property;
        $path='transactions/';
        $query=['startDate'=>$day.'T00:00:00','endDate'=>$day.'T23:59:59','dateType'=>'transaction','timezone'=>'UTC','showBasketProducts'=>'false'];
    } else { throw new AnalyticsRemoteError('configuration'); }
    // The documented query parameter is supported by the existing private
    // credential. Never print the URL, raw response or token.
    $query['accessToken']=$token;
    $rows=$http('https://api.awin.com/publishers/'.$publisher.'/'.$path.'?'.http_build_query($query,'','&',PHP_QUERY_RFC3986),
        ['Accept: application/json'],null);
    return $detail?affiliate_awin_parse($requested,$property,$day,$rows):analytics_awin_parse($source,$property,$day,$rows);
}

/** Normalize Awin JSON numbers to a bounded, six-decimal fixed-point format.
 * For decoded floats use PHP's shortest round-trip decimal representation;
 * reject unsupported scale, magnitude and scientific notation, not round them.
 */
function analytics_awin_micro(mixed $value): int {
    if (is_float($value)) {
        if (!is_finite($value)) throw new AnalyticsRemoteError('invalid_response');
        $value=json_encode($value,JSON_THROW_ON_ERROR);
    }
    if ((!is_int($value) && !is_string($value))
        || !preg_match('/^(-?)(0|[1-9][0-9]{0,8})(?:\.([0-9]{1,6}))?$/D',(string)$value,$m)
        || PHP_INT_SIZE<8) throw new AnalyticsRemoteError('invalid_response');
    $units=(int)$m[2]*1000000+(int)str_pad($m[3] ?? '',6,'0');
    return $m[1]==='-' ? -$units : $units;
}

function analytics_awin_add(int $a,int $b): int {
    if ($a>9000000000000000 || $a< -9000000000000000 || $b>9000000000000000 || $b< -9000000000000000) {
        throw new AnalyticsRemoteError('invalid_response');
    }
    $sum=$a+$b;
    if (abs($sum)>9000000000000000) throw new AnalyticsRemoteError('invalid_response');
    return $sum;
}

function analytics_awin_decimal(int $units): string {
    $sign=$units<0?'-':'';
    $units=abs($units);
    $fraction=rtrim(str_pad((string)($units%1000000),6,'0',STR_PAD_LEFT),'0');
    return $sign.intdiv($units,1000000).($fraction===''?'':'.'.$fraction);
}

function analytics_awin_count(mixed $value): int {
    if ((!is_int($value) && !is_string($value)) || !preg_match('/^(0|[1-9][0-9]{0,14})$/D',(string)$value)) {
        throw new AnalyticsRemoteError('invalid_response');
    }
    return (int)$value;
}

function analytics_awin_parse(string $source,string $property,string $day,array $rows): array {
    analytics_identity($source,$property,$day);
    // Some report clients expose the documented response wrapper.
    if ($source==='awin-performance' && isset($rows['body'])) {
        if (($rows['statusCodeValue'] ?? null)!==200 || !is_array($rows['body'])) throw new AnalyticsRemoteError('invalid_response');
        $rows=$rows['body'];
    }
    if (!array_is_list($rows)) throw new AnalyticsRemoteError('invalid_response');
    // Shared JSON decoder cannot distinguish [] from {}; do not manufacture zero.
    if (!$rows) return ['timezone'=>'UTC','metrics'=>null];
    $seen=[];
    if ($source==='awin-performance') {
        [$publisher,$region]=explode(':',$property,2);
        $metrics=['clicks'=>0,'impressions'=>0];
        foreach ($rows as $row) {
            if (!is_array($row) || !in_array($row['publisherId'] ?? null,[$publisher,(int)$publisher],true)
                || ($row['region'] ?? null)!==$region
                || !preg_match('/^(0|[1-9][0-9]{0,18})$/D',(string)($row['advertiserId'] ?? ''))
                || !is_string($row['currency'] ?? null) || !preg_match('/^[A-Z]{3}$/D',$row['currency'])) {
                throw new AnalyticsRemoteError('invalid_response');
            }
            $id=(string)$row['advertiserId'].':'.$row['currency'];
            if (isset($seen[$id])) throw new AnalyticsRemoteError('invalid_response');
            $seen[$id]=true;
            foreach ($metrics as $key=>$total) $metrics[$key]=analytics_awin_add($total,analytics_awin_count($row[$key] ?? null));
        }
    } elseif ($source==='awin-transactions') {
        $states=['pending','approved','declined','deleted'];
        $metrics=array_fill_keys(array_map(static fn($s)=>$s.'_count',$states),0);
        $totals=[];
        foreach ($rows as $row) {
            if (!is_array($row) || !in_array($row['publisherId'] ?? null,[$property,(int)$property],true)
                || !preg_match('/^[1-9][0-9]{0,18}$/D',(string)($row['id'] ?? ''))
                || !is_string($row['transactionDate'] ?? null)
                || !preg_match('/^'.preg_quote($day,'/').'T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,6})?(?:Z|\+00:00)?$/D',$row['transactionDate'])) {
                throw new AnalyticsRemoteError('invalid_response');
            }
            $id=(string)$row['id'];
            $status=$row['commissionStatus'] ?? null;
            $commission=$row['commissionAmount'] ?? null;
            if (isset($seen[$id]) || !in_array($status,$states,true) || !is_array($commission)
                || !is_string($commission['currency'] ?? null) || !preg_match('/^[A-Z]{3}$/D',$commission['currency'])) {
                throw new AnalyticsRemoteError('invalid_response');
            }
            $seen[$id]=true;
            $currency=$commission['currency'];
            $totals[$currency] ??= array_fill_keys($states,0);
            $totals[$currency][$status]=analytics_awin_add($totals[$currency][$status],analytics_awin_micro($commission['amount'] ?? null));
            $metrics[$status.'_count']++;
        }
        $metrics['commission_by_currency']=[];
        foreach ($totals as $currency=>$amounts) {
            $metrics['commission_by_currency'][$currency]=array_map(__NAMESPACE__.'\analytics_awin_decimal',$amounts);
        }
        // No transaction IDs, order refs, customer IP hashes, click refs,
        // customer countries or personal details are persisted.
    } else { throw new AnalyticsRemoteError('configuration'); }
    try { $metrics=analytics_metrics($source,$metrics); }
    catch (RuntimeException $error) { throw new AnalyticsRemoteError('invalid_response'); }
    return ['timezone'=>'UTC','metrics'=>$metrics];
}
