<?php
declare(strict_types=1);
namespace ITH\Admin;
use DateTimeImmutable;
use DateTimeZone;

function affiliate_overview_options(array $query): array {
    return [
        'section'=>in_array($query['section']??null,['overview','partners','pages','links','transactions','finance','data'],true)?$query['section']:'overview',
        'compare'=>in_array($query['compare']??null,['previous','none'],true)?$query['compare']:'previous',
        'grain'=>in_array($query['grain']??null,['day','week','month'],true)?$query['grain']:'day',
    ]+affiliate_partner_options($query)+affiliate_transaction_options($query);
}
function affiliate_overview_presets(DateTimeImmutable $now): array {
    $today=$now->setTimezone(new DateTimeZone('Asia/Jerusalem'))->setTime(0,0);
    $out=analytics_overview_presets($now);
    unset($out['12 months']);
    $month=$today->modify('first day of this month');
    $out['This month']=[$month->format('Y-m-d'),$today->format('Y-m-d')];
    $out['Last month']=[$month->modify('-1 month')->format('Y-m-d'),$month->modify('-1 day')->format('Y-m-d')];
    foreach ($out as $label=>[$from,$to]) {
        if ($to<ANALYTICS_START) unset($out[$label]);
        else $out[$label]=[max($from,ANALYTICS_START),$to];
    }
    return $out;
}
function affiliate_overview_compare(string $from,string $to,string $mode): ?array {
    $range=analytics_overview_compare($from,$to,$mode);
    return $range&&$range[0]>=ANALYTICS_START?$range:null;
}
function affiliate_overview_complete(?array $entry,int $days): bool {
    return $entry!==null&&$entry['summary']['days']===$days&&$entry['summary']['data']===$days;
}
function affiliate_overview_value(?array $entry,string $metric): ?string {
    return isset($entry['summary']['totals'][$metric])?(string)$entry['summary']['totals'][$metric]:null;
}
function affiliate_overview_sum(?string ...$values): ?string {
    $sum='0';foreach ($values as $v) {
        if ($v===null) return null;
        $sum=analytics_cj_decimal_add($sum,$v);
    }
    return $sum;
}
function affiliate_overview_ratio(?string $a,?string $b,bool $percent=false): ?string {
    if ($a===null||$b===null||!is_numeric($a)||!is_numeric($b)||(float)$b<=0) return null;
    return number_format((float)$a/(float)$b*($percent?100:1),$percent?1:3,'.','');
}
// Snapshot statuses are not necessarily click-date cohorts. Use only reported
// actions and same-scope ratios; no booking or bank receipt inference.
function affiliate_tp_overview(?array $entry,int $days): array {
    $v=static fn($key)=>affiliate_overview_value($entry,$key);
    $paid=$v('paid_actions_count');$pending=$v('processing_actions_count');$cancelled=$v('cancelled_actions_count');
    $actions=affiliate_overview_sum($paid,$pending,$cancelled);
    $decided=affiliate_overview_sum($paid,$cancelled);
    $complete=affiliate_overview_complete($entry,$days);
    return [
        'redirects'=>['Affiliate redirects',$v('redirects_count'),''],
        'actions'=>['Reported actions',$actions,''],
        'paid'=>['Paid actions',$paid,''],
        'pending'=>['Processing actions',$pending,''],
        'cancelled'=>['Cancelled actions',$cancelled,''],
        'commission'=>['Paid profit',$v('paid_profit_usd_sum'),'USD'],
        'processing'=>['Processing profit',$v('processing_profit_usd_sum'),'USD'],
        'value'=>['Reported booking value',$v('price_usd_sum'),'USD'],
        'epc'=>['Paid profit per redirect',$complete?affiliate_overview_ratio($v('paid_profit_usd_sum'),$v('redirects_count')):null,'USD'],
        'rate'=>['Actions per 100 redirects',$complete?affiliate_overview_ratio($actions,$v('redirects_count'),true):null,''],
        'average'=>['Paid profit per paid action',$complete?affiliate_overview_ratio($v('paid_profit_usd_sum'),$paid):null,'USD'],
        'cancel_rate'=>['Cancelled share of decided actions',$complete?affiliate_overview_ratio($cancelled,$decided,true):null,'%'],
    ];
}
function affiliate_overview_previous(array $entries,array $entry): ?array {
    foreach ($entries as $e) if ($e['source']===$entry['source']&&$e['property']===$entry['property']) return $e;
    return null;
}
function affiliate_overview_currency(?array $entry,string $currency,string $state): ?string {
    return isset($entry['summary']['currencies'][$currency][$state])?(string)$entry['summary']['currencies'][$currency][$state]:null;
}
function affiliate_overview_card(string $label,?string $value,string $unit,string $coverage,?string $delta=null): void {
    ?><div class="report-kpi"><div class="kpi-label"><?=escape($label)?></div><strong class="kpi-number"><?=escape($value===null?'—':analytics_dashboard_number($value).($unit==='%'?'%':($unit!==''?' '.$unit:'')))?></strong>
    <?php if ($delta!==null): ?><span class="analytics-delta"><?=escape($delta)?> vs. previous</span><?php endif; ?>
    <span class="kpi-coverage"><?=escape($coverage)?></span></div><?php
}
function affiliate_overview_coverage(array $entry): string {
    $s=$entry['summary'];
    return $s['data'].'/'.$s['days'].' days with data · '.$s['empty'].' empty · '.$s['missing'].' missing';
}
function affiliate_overview_group_series(array $dates,array $lines,string $grain): array {
    $groups=analytics_overview_chart_groups($dates,$grain);
    $axis=array_map(static fn($g)=>$g[0],$groups);
    foreach ($lines as &$line) $line['values']=analytics_overview_bucket($groups,$line['values']);
    unset($line);
    return [$axis,$lines];
}
function affiliate_overview_plot(string $title,array $dates,array $lines,string $grain): void {
    [$axis,$lines]=affiliate_overview_group_series($dates,$lines,$grain);
    render_reporting_chart($title,$axis,$lines);
}
function affiliate_overview_awin_currency_series(array $entry,string $currency,string $state,string $color): array {
    $values=[];
    foreach ($entry['summary']['daily'] as $day=>$row) {
        if (isset($row['commission_by_currency'][$currency][$state])) $values[$day]=(float)$row['commission_by_currency'][$currency][$state];
    }
    return ['label'=>ucfirst($state),'color'=>$color,'values'=>$values];
}
function render_affiliate_overview(array $entries,array $previous,string $from,string $to,?array $compare,array $options,DateTimeImmutable $now): void {
    $dates=analytics_chart_dates($from,$to);$days=count($dates);
    $today=$now->setTimezone(new DateTimeZone('Asia/Jerusalem'))->setTime(0,0);
    // The two newest dates may be provisional even with a stored row.
    $stable=$to<$today->modify('-1 day')->format('Y-m-d');
    ?><section class="affiliate-overview"><div class="panel-heading"><h2>Affiliate overview</h2></div>
    <p class="small-muted">Website project and publisher/account scopes are separate. No cross-network commission or click total.</p>
    <?php if ($compare): ?><p class="small-muted">Previous period: <?=escape(admin_date($compare[0]).' – '.admin_date($compare[1]))?>. Changes require full data coverage for both periods and exclude the two newest dates.</p>
    <?php elseif ($options['compare']!=='none'): ?><p class="small-muted">Previous period unavailable before the 1 December 2026 attribution start.</p><?php endif; ?>
    <?php if (!$stable): ?><p class="small-muted">Recent reports may be provisional; period changes are withheld.</p><?php endif;
    foreach ($entries as $entry) {
        $source=$entry['source'];
        if (in_array($source,['tp-finance','tp-payouts'],true)) continue;
        $old=affiliate_overview_previous($previous,$entry);
        $comparable=$stable&&$compare&&affiliate_overview_complete($entry,$days)&&affiliate_overview_complete($old,$days);
        $coverage=affiliate_overview_coverage($entry);
        if ($source==='tp-stats') {
            $metrics=affiliate_tp_overview($entry,$days);$prior=affiliate_tp_overview($old,$days);
            ?><h3>Travelpayouts · website project</h3><div class="report-kpis"><?php
            foreach ($metrics as $key=>[$label,$value,$unit]) affiliate_overview_card($label,$value,$unit,$coverage,$comparable?analytics_overview_delta($value,$prior[$key][1],in_array($key,['rate','cancel_rate'],true)):null);
            ?></div><p class="small-muted">Action/redirect ratios are same-period indicators, not tracked click-to-booking conversion cohorts. Paid profit is the network metric, not a payment received.</p>
            <div class="report-charts"><?php
            affiliate_overview_plot('Travelpayouts redirects',$dates,[analytics_chart_series($entry,'redirects_count','Redirects','#1668c4')],$options['grain']);
            affiliate_overview_plot('Travelpayouts profit · USD',$dates,[analytics_chart_series($entry,'paid_profit_usd_sum','Paid profit','#16845b'),analytics_chart_series($entry,'processing_profit_usd_sum','Processing profit','#a56b1f')],$options['grain']);
            affiliate_overview_plot('Travelpayouts actions',$dates,[analytics_chart_series($entry,'paid_actions_count','Paid','#16845b'),analytics_chart_series($entry,'processing_actions_count','Processing','#a56b1f'),analytics_chart_series($entry,'cancelled_actions_count','Cancelled','#a23c43')],$options['grain']);
            ?></div><?php
        } elseif ($source==='awin-performance') {
            ?><h3><?=escape($entry['label'])?></h3><div class="report-kpis"><?php
            foreach (['clicks'=>'Clicks','impressions'=>'Impressions'] as $key=>$label) {
                $v=affiliate_overview_value($entry,$key);
                affiliate_overview_card($label,$v,'',$coverage,$comparable?analytics_overview_delta($v,affiliate_overview_value($old,$key)):null);
            }
            ?></div><div class="report-charts"><?php affiliate_overview_plot($entry['label'].' · clicks',$dates,[analytics_chart_series($entry,'clicks','Clicks','#1668c4')],$options['grain']); ?></div><?php
        } elseif ($source==='awin-transactions') {
            ?><h3>Awin · publisher transactions</h3><p class="small-muted">Publisher-wide, not verified website-only. Regional clicks are not used as the denominator for these transactions.</p><div class="report-kpis"><?php
            foreach (['pending','approved','declined','deleted'] as $state) {
                $key=$state.'_count';$v=affiliate_overview_value($entry,$key);
                affiliate_overview_card(ucfirst($state).' transactions',$v,'',$coverage,$comparable?analytics_overview_delta($v,affiliate_overview_value($old,$key)):null);
            }
            $approved=affiliate_overview_value($entry,'approved_count');$declined=affiliate_overview_value($entry,'declined_count');
            $r=affiliate_overview_complete($entry,$days)?affiliate_overview_ratio($approved,affiliate_overview_sum($approved,$declined),true):null;
            $pa=affiliate_overview_value($old,'approved_count');$pd=affiliate_overview_value($old,'declined_count');
            affiliate_overview_card('Approval share of decided transactions',$r,'%',$coverage,$comparable?analytics_overview_delta($r,affiliate_overview_ratio($pa,affiliate_overview_sum($pa,$pd),true),true):null);
            ?></div><div class="report-charts"><?php
            affiliate_overview_plot('Awin transactions',$dates,[analytics_chart_series($entry,'approved_count','Approved','#16845b'),analytics_chart_series($entry,'pending_count','Pending','#a56b1f'),analytics_chart_series($entry,'declined_count','Declined','#a23c43')],$options['grain']);
            ?></div><?php
            foreach ($entry['summary']['currencies'] as $currency=>$states) {
                ?><h4>Commission · <?=escape($currency)?></h4><div class="report-kpis"><?php
                foreach (['approved','pending','declined','deleted'] as $state) affiliate_overview_card(ucfirst($state).' commission',$states[$state],$currency,$coverage,$comparable?analytics_overview_delta($states[$state],affiliate_overview_currency($old,$currency,$state)):null);
                ?></div><div class="report-charts"><?php
                affiliate_overview_plot('Awin commission · '.$currency,$dates,[affiliate_overview_awin_currency_series($entry,$currency,'approved','#16845b'),affiliate_overview_awin_currency_series($entry,$currency,'pending','#a56b1f')],$options['grain']);
                ?></div><?php
            }
        } elseif ($source==='cj') {
            ?><h3>CJ Affiliate · website commissions</h3><p class="small-muted">Posting-date records include corrections, not unique bookings.</p><div class="report-kpis"><?php
            foreach (['record_count'=>['Commission records',''],'net_commission_usd_sum'=>['Net commission','USD']] as $key=>[$label,$unit]) {
                $v=affiliate_overview_value($entry,$key);
                affiliate_overview_card($label,$v,$unit,$coverage,$comparable?analytics_overview_delta($v,affiliate_overview_value($old,$key)):null);
            }
            ?></div><div class="report-charts"><?php affiliate_overview_plot('CJ net commission · USD',$dates,[analytics_chart_series($entry,'net_commission_usd_sum','Net commission','#1668c4')],$options['grain']); ?></div><?php
        }
    }
    ?></section><?php
}
