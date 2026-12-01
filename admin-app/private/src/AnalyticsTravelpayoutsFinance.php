<?php
declare(strict_types=1);
namespace ITH\Admin;

use RuntimeException;

function analytics_tp_finance_get(string $method,string $token,callable $http): array {
    if (!in_array($method,['get_user_balance','get_user_next_payout','get_user_payments'],true)
        || !preg_match('/^[\x21-\x7e]{1,4096}$/D',$token)) throw new AnalyticsRemoteError('configuration');
    return $http('https://api.travelpayouts.com/finance/v2/'.$method,
        ['Accept: application/json','X-Access-Token: '.$token],null);
}

function analytics_tp_finance_today(\DateTimeImmutable $instant): string {
    return $instant->setTimezone(new \DateTimeZone('Asia/Jerusalem'))->format('Y-m-d');
}

function analytics_tp_finance_report(string $day,string $token,callable $http,?callable $clock=null): array {
    analytics_identity('tp-finance','account',$day);
    $clock ??= static fn(): \DateTimeImmutable => new \DateTimeImmutable('now');
    // Current balances are snapshots, not historical daily measurements.
    if (analytics_tp_finance_today($clock())!==$day) throw new AnalyticsRemoteError('configuration');
    $balance=analytics_tp_finance_get('get_user_balance',$token,$http);
    $next=analytics_tp_finance_get('get_user_next_payout',$token,$http);
    if (analytics_tp_finance_today($clock())!==$day) throw new AnalyticsRemoteError('configuration');
    try {
        $metrics=analytics_metrics('tp-finance',[
            'balance_usd'=>$balance['balance']['usd'] ?? null,
            'next_payout_usd'=>$next['next_payout']['usd'] ?? null,
        ]);
    } catch (RuntimeException $error) { throw new AnalyticsRemoteError('invalid_response'); }
    return ['timezone'=>'Asia/Jerusalem','metrics'=>$metrics];
}

/** Exact nonnegative decimal addition without floating-point or BCMath.
 * The provider's payout amounts are never converted between currencies.
 */
function analytics_tp_payout_add(string $a,string $b): string {
    foreach ([$a,$b] as $v) {
        if (!preg_match('/^(?:0|[1-9][0-9]{0,23})(?:\.[0-9]{1,24})?$/D',$v)) {
            throw new AnalyticsRemoteError('invalid_response');
        }
    }
    [$ai,$af]=array_pad(explode('.',$a,2),2,'');
    [$bi,$bf]=array_pad(explode('.',$b,2),2,'');
    $scale=max(strlen($af),strlen($bf));
    $left=$ai.str_pad($af,$scale,'0');
    $right=$bi.str_pad($bf,$scale,'0');
    $width=max(strlen($left),strlen($right));
    $left=str_pad($left,$width,'0',STR_PAD_LEFT);
    $right=str_pad($right,$width,'0',STR_PAD_LEFT);
    $sum=''; $carry=0;
    for ($i=$width-1;$i>=0;$i--) {
        $n=(int)$left[$i]+(int)$right[$i]+$carry;
        $sum=(string)($n%10).$sum;
        $carry=intdiv($n,10);
    }
    if ($carry) $sum=(string)$carry.$sum;
    if ($scale) {
        $whole=ltrim(substr($sum,0,-$scale),'0');
        $fraction=rtrim(substr($sum,-$scale),'0');
        $sum=($whole===''?'0':$whole).($fraction===''?'':'.'.$fraction);
    } else { $sum=ltrim($sum,'0'); }
    $sum=$sum===''?'0':$sum;
    if (!preg_match('/^(?:0|[1-9][0-9]{0,23})(?:\.[0-9]{1,24})?$/D',$sum)) {
        throw new AnalyticsRemoteError('invalid_response');
    }
    return $sum;
}

function analytics_tp_payouts_parse(string $day,array $rows): array {
    analytics_identity('tp-payouts','account',$day);
    if (!array_is_list($rows)) throw new AnalyticsRemoteError('invalid_response');
    // The generic JSON transport decodes an empty object and array equally.
    // Avoid treating an ambiguous entirely empty response as confirmed zero.
    if (!$rows) return ['timezone'=>'provider-defined','metrics'=>null];
    $metrics=array_fill_keys(analytics_source('tp-payouts'),'0');
    $seen=[];
    foreach ($rows as $row) {
        if (!is_array($row) || !is_string($row['paid_at'] ?? null)
            || !preg_match('/^(\d{4})-(\d{2})-(\d{2}) (?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d$/D',$row['paid_at'],$m)
            || !checkdate((int)$m[2],(int)$m[3],(int)$m[1])) {
            throw new AnalyticsRemoteError('invalid_response');
        }
        if (substr($row['paid_at'],0,10)!==$day) continue;
        $id=$row['payment_uuid'] ?? null;
        $currency=$row['currency'] ?? null;
        $amount=$row['amount'] ?? null;
        if (!is_string($id) || !preg_match('/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iD',$id)
            || isset($seen[strtolower($id)]) || !in_array($currency,['usd','eur','rub'],true)
            || (!is_string($amount) && !is_int($amount))) throw new AnalyticsRemoteError('invalid_response');
        $seen[strtolower($id)]=true;
        $count='payments_'.$currency.'_count';
        $total='payments_'.$currency.'_sum';
        $metrics[$count]=(string)((int)$metrics[$count]+1);
        $metrics[$total]=analytics_tp_payout_add($metrics[$total],(string)$amount);
    }
    // Store aggregates only; never retain payment IDs, payment-method IDs,
    // booking descriptions, comments or out-of-scope historical records.
    return ['timezone'=>'provider-defined','metrics'=>analytics_metrics('tp-payouts',$metrics)];
}

function analytics_tp_payouts_report(string $day,string $token,callable $http): array {
    analytics_identity('tp-payouts','account',$day);
    return analytics_tp_payouts_parse($day,analytics_tp_finance_get('get_user_payments',$token,$http));
}
