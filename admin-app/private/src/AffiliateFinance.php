<?php
declare(strict_types=1);
namespace ITH\Admin;
use PDO;
use DateTimeImmutable;
use DateTimeZone;
use RuntimeException;

function affiliate_transaction_sources(): array {
    return ['tp-stats','tp-detail','awin-transactions','awin-sales-detail','cj'];
}
function affiliate_transaction_options(array $query): array {
    $status=$query['status']??'all';
    return ['status'=>in_array($status,['all','pending','approved','cancelled','deleted','closed'],true)?$status:'all'];
}
function affiliate_transaction_columns(string $source): array {
    return match($source) {
        'tp-stats'=>['approved'=>['paid_actions_count','Paid actions'],'pending'=>['processing_actions_count','Processing actions'],'cancelled'=>['cancelled_actions_count','Cancelled actions']],
        'awin-transactions'=>['approved'=>['approved_count','Approved'],'pending'=>['pending_count','Pending'],'cancelled'=>['declined_count','Declined'],'deleted'=>['deleted_count','Deleted']],
        'cj'=>['pending'=>['new_count','New records'],'extended'=>['extended_count','Extended records'],'locked'=>['locked_count','Locked records'],'closed'=>['closed_count','Closed records']],
        default=>[],
    };
}
function affiliate_transaction_counts(string $source,array $metrics,string $filter): array {
    $out=[];
    foreach (affiliate_transaction_columns($source) as $state=>[$key,$label]) {
        if ($filter!=='all'&&$state!==$filter) continue;
        if (isset($metrics[$key])) $out[$label]=(string)$metrics[$key];
    }
    return $out;
}
function affiliate_transaction_filter_match(array $counts,string $filter): bool {
    if (!$counts) return false;
    if ($filter==='all') return true;
    foreach ($counts as $n) if ((float)$n>0) return true;
    return false;
}
function affiliate_transaction_commissions(string $source,array $m,string $filter): array {
    $out=[];
    if ($source==='tp-stats') {
        if (in_array($filter,['all','approved'],true)&&isset($m['paid_profit_usd_sum'])) $out['USD']['Paid profit']=$m['paid_profit_usd_sum'];
        if (in_array($filter,['all','pending'],true)&&isset($m['processing_profit_usd_sum'])) $out['USD']['Processing profit']=$m['processing_profit_usd_sum'];
    } elseif ($source==='awin-transactions') {
        foreach ($m['commission_by_currency']??[] as $currency=>$states) {
            foreach ($states as $state=>$amount) {
                if ($filter==='all'||($filter==='cancelled'?'declined':$filter)===$state) $out[$currency][ucfirst($state)]=$amount;
            }
        }
    } elseif ($source==='cj') {
        if ($filter==='all'&&isset($m['net_commission_usd_sum'])) $out['USD']['Net commission']=$m['net_commission_usd_sum'];
        foreach (['new'=>'pending','extended'=>'extended','locked'=>'locked','closed'=>'closed'] as $state=>$group) {
            $key=$state.'_commission_usd_sum';
            if (($filter==='all'||$filter===$group)&&isset($m[$key])) $out['USD'][ucfirst($state)]=$m[$key];
        }
    }
    return $out;
}
function affiliate_render_amounts(array $amounts): void {
    if (!$amounts) {echo '—';return;}
    foreach ($amounts as $currency=>$states) foreach ($states as $label=>$amount) {
        echo '<div>'.escape($label.': '.affiliate_partner_cell((string)$amount).' '.$currency).'</div>';
    }
}
function affiliate_transactions_rows(array $entries,array $options): array {
    $out=[];
    foreach ($entries as $entry) {
        $source=$entry['source'];
        $network=match($source){'tp-stats'=>'tp','awin-transactions'=>'awin','cj'=>'cj',default=>null};
        if ($network===null||!in_array($options['network'],['all',$network],true)) continue;
        foreach ($entry['summary']['daily'] as $day=>$m) {
            $counts=affiliate_transaction_counts($source,$m,$options['status']);
            if (!affiliate_transaction_filter_match($counts,$options['status'])) continue;
            $out[]=['date'=>$day,'label'=>$entry['label'],'counts'=>$counts,'commissions'=>affiliate_transaction_commissions($source,$m,$options['status'])];
        }
    }
    usort($out,static fn($a,$b)=>strcmp($b['date'],$a['date'])?:strcmp($a['label'],$b['label']));
    return $out;
}
function render_affiliate_transactions(PDO $pdo,array $sources,array $entries,string $from,string $to,array $options,DateTimeImmutable $now): void {
    $rows=affiliate_transactions_rows($entries,$options);
    ?><section class="panel"><h2>Transactions</h2>
    <p class="small-muted">Daily provider-reported action and transaction totals, not individual orders. Travelpayouts is website-project scoped; Awin is publisher-wide; CJ uses posting records and corrections. Paid or approved is not a bank payment.</p>
    <form class="analytics-filters" method="get" action="/admin/">
    <?php foreach (['page'=>'affiliate','section'=>'transactions','from'=>$from,'to'=>$to,'compare'=>$options['compare'],'grain'=>$options['grain']] as $k=>$v): ?><input type="hidden" name="<?=escape($k)?>" value="<?=escape($v)?>"><?php endforeach; ?>
    <label>Network<select name="network"><?php foreach (['all'=>'All','tp'=>'Travelpayouts','awin'=>'Awin','cj'=>'CJ Affiliate'] as $k=>$v): ?><option value="<?=escape($k)?>" <?=$options['network']===$k?'selected':''?>><?=escape($v)?></option><?php endforeach; ?></select></label>
    <label>Status<select name="status"><?php foreach (['all'=>'All','pending'=>'Pending / processing / new','approved'=>'Approved / paid','cancelled'=>'Cancelled / declined','deleted'=>'Deleted (Awin)','closed'=>'Closed (CJ)'] as $k=>$v): ?><option value="<?=escape($k)?>" <?=$options['status']===$k?'selected':''?>><?=escape($v)?></option><?php endforeach; ?></select></label>
    <button class="secondary" type="submit">Apply</button></form>
    <p class="small-muted">Recent transaction-date snapshots are refreshed by the existing cron. Older days with pending activity are revisited within the extended window. Use Recheck selected dates to refresh previous reports; existing valid snapshots are replaced only by validated newer data.</p>
    <div class="table-scroll"><table><thead><tr><th>Date</th><th>Report / scope</th><th>Reported status counts</th><th>Commission</th></tr></thead><tbody>
    <?php foreach ($rows as $r): ?><tr><td><?=escape($r['date'])?></td><td><?=escape($r['label'])?></td><td><?php foreach ($r['counts'] as $label=>$n): ?><div><?=escape($label.': '.affiliate_partner_cell($n))?></div><?php endforeach; ?></td><td><?php affiliate_render_amounts($r['commissions']); ?></td></tr><?php endforeach; ?></tbody></table></div>
    <?php if (!$rows): ?><p class="empty-state">No measured reports matching these filters.</p><?php endif; ?>
    <p class="small-muted"><?=count($rows)?> reported daily rows. Missing and provider-empty dates are not zero transactions.</p></section>
    <section class="panel"><h2>Transaction report coverage</h2><dl class="analytics-metrics"><?php foreach ($entries as $entry): if (!in_array($entry['source'],['tp-stats','awin-transactions','cj'],true)) continue; ?><div><dt><?=escape($entry['label'])?></dt><dd><?=escape(affiliate_overview_coverage($entry))?></dd></div><?php endforeach; ?></dl></section><?php
}
function affiliate_finance_fx(DateTimeImmutable $now,?string $root=null): ?array {
    try {
        $raw=seo_read_file($root??seo_webroot(),'data/boi-exchange-rates.json',65536);
        $j=json_decode($raw,true,8,JSON_THROW_ON_ERROR);$r=$j['rates']??null;
        if (!is_array($r)||($r['sourceId']??null)!=='fx-bank-of-israel'||!in_array($j['status']??null,['fresh','cached'],true)) return null;
        $day=$r['publishedAt']??null;
        if (!is_string($day)||!preg_match('/^\d{4}-\d{2}-\d{2}$/D',$day)) return null;
        $date=new DateTimeImmutable($day,new DateTimeZone('Asia/Jerusalem'));
        $today=$now->setTimezone(new DateTimeZone('Asia/Jerusalem'))->setTime(0,0);
        if ($date->format('Y-m-d')!==$day||$date>$today||$date<$today->modify('-7 days')) return null;
        $rates=[];
        foreach (['USD','EUR'] as $currency) {
            $v=$r['ilsPerUnit'][$currency]??null;
            if ((is_int($v)||is_float($v))&&is_finite((float)$v)&&$v>0&&$v<1000) $rates[$currency]=(float)$v;
        }
        return $rates?['day'=>$day,'rates'=>$rates]:null;
    } catch (\Throwable $e) {return null;}
}
function affiliate_finance_ils(?string $amount,string $currency,?array $fx): ?string {
    if ($amount===null||!is_numeric($amount)||!isset($fx['rates'][$currency])) return null;
    $v=(float)$amount*$fx['rates'][$currency];
    return is_finite($v)?number_format($v,2,'.',','):null;
}
function affiliate_finance_amount(?string $amount,string $currency,?array $fx): void {
    echo escape(affiliate_partner_cell($amount,$amount===null?'':' '.$currency));
    $ils=affiliate_finance_ils($amount,$currency,$fx);
    if ($ils!==null) echo '<br><small>'.escape('≈ ₪'.$ils).'</small>';
}
function affiliate_finance_latest(PDO $pdo,array $sources,DateTimeImmutable $now): ?array {
    if (!in_array(['tp-finance','account'],$sources,true)) return null;
    $q=$pdo->prepare("SELECT report_date,metrics_json,collected_at FROM admin_analytics_daily WHERE source='tp-finance' AND property_key='account' AND status='data' AND report_date>=? AND report_date<=? ORDER BY report_date DESC LIMIT 1");
    $q->execute([ANALYTICS_START,$now->setTimezone(new DateTimeZone('Asia/Jerusalem'))->format('Y-m-d')]);
    $r=$q->fetch(PDO::FETCH_ASSOC);
    return $r?['date'=>$r['report_date'],'collected'=>$r['collected_at'],'metrics'=>analytics_metrics('tp-finance',json_decode($r['metrics_json'],true,32,JSON_THROW_ON_ERROR))]:null;
}
function affiliate_finance_months(?array $entry): array {
    $out=[];
    foreach ($entry['summary']['daily']??[] as $day=>$m) {
        $month=substr($day,0,7);
        $out[$month]['days']=($out[$month]['days']??0)+1;
        $out[$month]['totals']=affiliate_partner_merge($out[$month]['totals']??[],$m);
    }
    krsort($out,SORT_STRING);return $out;
}
function render_affiliate_finance(PDO $pdo,array $sources,array $entries,string $from,string $to,array $options,DateTimeImmutable $now): void {
    $fx=affiliate_finance_fx($now);$snapshot=affiliate_finance_latest($pdo,$sources,$now);
    $dates=analytics_chart_dates($from,$to);
    ?><section class="panel"><h2>Finance</h2><p class="small-muted">Commissions, account balances and network-reported payments are different measures and are never added together. Only Travelpayouts balance and payout history are connected.</p>
    <p class="small-muted"><?php if ($fx): ?>Indicative ILS equivalents use Bank of Israel rates published <?=escape($fx['day'])?>, not historical settlement rates. Original currencies are authoritative.<?php else: ?>No recent verified exchange-rate snapshot; amounts shown in original currencies only.<?php endif; ?></p></section>
    <section class="panel"><h2>Travelpayouts · latest account balance</h2>
    <p class="small-muted">Account-wide snapshot, independent of selected dates. Not attributed to this website.</p>
    <?php if ($snapshot): ?><p class="report-coverage">Report date <?=escape($snapshot['date'])?> · updated <?=escape(israel_time($snapshot['collected']))?><?php if ($snapshot['date']<$now->setTimezone(new DateTimeZone('Asia/Jerusalem'))->format('Y-m-d')): ?> · not today's snapshot<?php endif; ?></p>
    <div class="report-kpis"><?php foreach (['balance_usd'=>'Balance','next_payout_usd'=>'Next expected payout'] as $key=>$label): ?><div class="report-kpi"><div class="kpi-label"><?=escape($label)?></div><strong class="kpi-number"><?php affiliate_finance_amount($snapshot['metrics'][$key],'USD',$fx); ?></strong></div><?php endforeach; ?></div>
    <?php else: ?><p class="empty-state">No saved account balance.</p><?php endif; ?></section>
    <section class="panel analytics-breakdown-table"><h2>Commission totals for selected period</h2><div class="table-scroll"><table><thead><tr><th>Network / scope</th><th>Commission status and currency</th><th>Coverage</th></tr></thead><tbody>
    <?php foreach ($entries as $entry): $source=$entry['source']; if (!in_array($source,['tp-stats','awin-transactions','cj'],true)) continue;
        $m=$entry['summary']['totals'];if($source==='awin-transactions')$m['commission_by_currency']=$entry['summary']['currencies'];
        ?><tr><td><?=escape($entry['label'])?></td><td><?php $amounts=affiliate_transaction_commissions($source,$m,'all');if(!$amounts)echo '—';foreach($amounts as $currency=>$states)foreach($states as $label=>$amount): ?><div><?=escape($label)?>: <?php affiliate_finance_amount((string)$amount,$currency,$fx); ?></div><?php endforeach; ?></td><td><?=escape(affiliate_overview_coverage($entry))?></td></tr><?php endforeach; ?>
    </tbody></table></div></section>
    <?php foreach ($entries as $entry): $source=$entry['source'];
    if($source==='tp-stats'): ?><div class="report-charts"><?php affiliate_overview_plot('Travelpayouts profit · USD',$dates,[analytics_chart_series($entry,'paid_profit_usd_sum','Paid profit','#16845b'),analytics_chart_series($entry,'processing_profit_usd_sum','Processing profit','#a56b1f')],$options['grain']); ?></div>
    <?php elseif($source==='awin-transactions'): ?><div class="report-charts"><?php foreach($entry['summary']['currencies'] as $currency=>$states) affiliate_overview_plot('Awin commissions · '.$currency,$dates,[affiliate_overview_awin_currency_series($entry,$currency,'approved','#16845b'),affiliate_overview_awin_currency_series($entry,$currency,'pending','#a56b1f')],$options['grain']); ?></div><?php
    elseif($source==='cj'): ?><div class="report-charts"><?php affiliate_overview_plot('CJ net commission · USD',$dates,[analytics_chart_series($entry,'net_commission_usd_sum','Net commission','#1668c4')],$options['grain']); ?></div><?php endif;endforeach;
    $payout=analytics_overview_entry($entries,'tp-payouts');$months=affiliate_finance_months($payout);
    ?><section class="panel analytics-breakdown-table"><h2>Travelpayouts · reported payments</h2><p class="small-muted">Account-wide payments reported by network; not verified bank receipts. <?=escape($payout?affiliate_overview_coverage($payout):'No configured report.')?></p>
    <div class="table-scroll"><table><thead><tr><th>Month</th><th>Reported days</th><?php foreach(['USD','EUR','RUB'] as $currency): ?><th><?=escape($currency)?> payments</th><th><?=escape($currency)?> amount</th><?php endforeach; ?></tr></thead><tbody>
    <?php foreach($months as $month=>$r): ?><tr><td><?=escape($month)?></td><td><?=$r['days']?></td><?php foreach(['USD','EUR','RUB'] as $currency):$key='payments_'.strtolower($currency); ?><td><?=escape(affiliate_partner_cell($r['totals'][$key.'_count']??null))?></td><td><?php affiliate_finance_amount($r['totals'][$key.'_sum']??null,$currency,$fx); ?></td><?php endforeach; ?></tr><?php endforeach; ?></tbody></table></div>
    <?php if(!$months): ?><p class="empty-state">No saved payment reports for selected dates.</p><?php endif; ?></section>
    <?php if($payout): ?><div class="report-charts"><?php foreach(['USD','EUR','RUB'] as $currency) affiliate_overview_plot('Reported payments · '.$currency,$dates,[analytics_chart_series($payout,'payments_'.strtolower($currency).'_sum','Paid','#16845b')],$options['grain']); ?></div><?php endif;
}
