<?php
declare(strict_types=1);
namespace ITH\Admin;

use DateTimeImmutable;
use DateTimeZone;

// Numeric presentation only; exact persisted decimal totals remain unchanged.
function analytics_chart_dates(string $from,string $to): array {
    $dates=[];
    $d=new DateTimeImmutable($from,new DateTimeZone('UTC'));
    for ($i=0;$i<366 && $d->format('Y-m-d')<=$to;$i++,$d=$d->modify('+1 day')) $dates[]=$d->format('Y-m-d');
    return $dates;
}

function analytics_chart_series(array $entry,string $metric,string $label,string $color): array {
    $values=[];
    foreach ($entry['summary']['daily'] as $date=>$row) {
        if (isset($row[$metric]) && is_numeric($row[$metric]) && is_finite((float)$row[$metric])) {
            $values[$date]=(float)$row[$metric];
        }
    }
    return ['label'=>$label,'color'=>$color,'values'=>$values];
}

// Separate paths at missing dates: absent/empty data is never replaced with zero.
function analytics_chart_segments(array $dates,array $values): array {
    $segments=[]; $current=[];
    foreach ($dates as $i=>$day) {
        if (!array_key_exists($day,$values)) {
            if ($current) $segments[]=$current;
            $current=[];
            continue;
        }
        $current[]=[$i,$values[$day]];
    }
    if ($current) $segments[]=$current;
    return $segments;
}

function render_reporting_chart(string $title,array $dates,array $series): void {
    $all=[];
    foreach ($series as $line) foreach ($dates as $day) if (isset($line['values'][$day])) $all[]=$line['values'][$day];
    ?><section class="panel report-chart"><h2><?=escape($title)?></h2>
    <div class="chart-legend"><?php foreach ($series as $line): ?><span><svg viewBox="0 0 12 12" aria-hidden="true"><circle cx="6" cy="6" r="4" fill="<?=escape($line['color'])?>"/></svg><?=escape($line['label'])?></span><?php endforeach; ?></div>
    <?php if (!$all): ?><p class="report-no-data">No data for this period</p></section><?php return; endif;
    $low=min(0.0,min($all)); $high=max(0.0,max($all)); if ($high===$low) $high=$low+1.0;
    $x=static fn(int $i):float=>count($dates)<=1?281.0:64+434*$i/(count($dates)-1);
    $y=static fn(float $v):float=>20+142*($high-$v)/($high-$low);
    ?><svg class="report-plot" viewBox="0 0 512 190" role="img" aria-label="<?=escape($title.'; reported values, gaps indicate unavailable reports.')?>">
    <?php for($i=0;$i<=4;$i++): $v=$low+($high-$low)*$i/4; $py=$y($v); ?>
      <line class="chart-gridline" x1="64" x2="498" y1="<?=round($py,2)?>" y2="<?=round($py,2)?>"/>
      <text x="59" y="<?=round($py+3,2)?>" text-anchor="end"><?=escape(abs($v)>=1000000?sprintf('%.2g',$v):rtrim(rtrim(number_format($v,2,'.',','),'0'),'.'))?></text>
    <?php endfor; ?>
    <?php foreach ($series as $line): foreach (analytics_chart_segments($dates,$line['values']) as $segment):
        if (count($segment)>1): $points=implode(' ',array_map(static fn($p)=>round($x($p[0]),2).','.round($y($p[1]),2),$segment)); ?>
        <polyline points="<?=escape($points)?>" fill="none" stroke="<?=escape($line['color'])?>" stroke-width="2.3" <?php if (!empty($line['dash'])): ?>stroke-dasharray="5 4"<?php endif; ?> stroke-linejoin="round" stroke-linecap="round"/>
        <?php endif; foreach ($segment as [$i,$v]): ?>
        <circle cx="<?=round($x($i),2)?>" cy="<?=round($y($v),2)?>" r="<?=count($dates)>60 && count($segment)>1?'1.2':'3'?>" fill="<?=escape($line['color'])?>"><title><?=escape($line['label'].' · '.admin_date($dates[$i]).': '.(string)$v)?></title></circle>
        <?php endforeach; endforeach; endforeach;
    $ticks=count($dates)===1?[0]:array_unique([0,(int)floor((count($dates)-1)/2),count($dates)-1]);
    foreach ($ticks as $i): ?><text x="<?=round($x($i),2)?>" y="183" text-anchor="<?=$i===0 && count($dates)>1?'start':($i===count($dates)-1 && count($dates)>1?'end':'middle')?>"><?=escape(admin_date($dates[$i]))?></text><?php endforeach; ?>
    </svg></section><?php
}

function render_reporting_overview(array $entries,string $module,string $from,string $to): void {
    $isAffiliate=$module==='affiliate';
    $keys=$isAffiliate?[
        'tp-stats'=>['redirects_count','paid_profit_usd_sum','processing_profit_usd_sum'],
        'tp-finance'=>['balance_usd','next_payout_usd'],
        'awin-performance'=>['clicks'],'awin-transactions'=>['approved_count'],
        'cj'=>['net_commission_usd_sum'],
    ]:['ga4'=>['sessions','screenPageViews'],'gsc'=>['clicks','impressions'],'bing'=>['clicks','impressions']];
    ?><div class="report-kpis"><?php foreach ($entries as $entry):
        $source=$entry['source']; $s=$entry['summary']; $labels=analytics_dashboard_metrics($source);
        foreach ($keys[$source] ?? [] as $metric): ?>
        <div class="report-kpi"><div class="kpi-source"><?=escape($entry['label'])?></div>
        <div class="kpi-label"><?=escape($labels[$metric])?></div>
        <strong class="kpi-number"><?=escape(analytics_dashboard_number(isset($s['totals'][$metric])?(string)$s['totals'][$metric]:null))?></strong>
        <span class="kpi-coverage"><?php if ($source==='tp-finance' && $s['latest_date']!==null): ?><?=escape(admin_date($s['latest_date']))?><?php else: ?><?=escape((string)$s['data'])?>/<?=escape((string)$s['days'])?> days with data<?php endif; ?></span></div><?php
        endforeach; endforeach; ?></div><?php
    $dates=analytics_chart_dates($from,$to); $traffic=[];$search=[];$impressions=[];$money=[];$orders=[];
    foreach ($entries as $entry) {
        $source=$entry['source'];
        if ($source==='ga4') {
            $traffic[]=analytics_chart_series($entry,'sessions','GA4 sessions','#1668c4');
            $traffic[]=analytics_chart_series($entry,'screenPageViews','GA4 views','#16845b');
        } elseif (in_array($source,['gsc','bing'],true)) {
            $color=$source==='gsc'?'#1668c4':'#16845b'; $label=$source==='gsc'?'Google':'Bing';
            $search[]=analytics_chart_series($entry,'clicks',$label.' clicks',$color);
            $impressions[]=analytics_chart_series($entry,'impressions',$label.' impressions',$color);
        } elseif ($source==='tp-stats') {
            $traffic[]=analytics_chart_series($entry,'redirects_count','Travelpayouts redirects','#1668c4');
            $money[]=analytics_chart_series($entry,'paid_profit_usd_sum','Paid profit','#1668c4');
            $money[]=analytics_chart_series($entry,'processing_profit_usd_sum','Processing profit','#16845b');
        } elseif ($source==='awin-performance') {
            $traffic[]=analytics_chart_series($entry,'clicks',$entry['label'].' clicks','#a56b1f');
        } elseif ($source==='awin-transactions') {
            $orders[]=analytics_chart_series($entry,'approved_count','Awin approved','#16845b');
            $orders[]=analytics_chart_series($entry,'pending_count','Awin pending','#a56b1f');
        }
    }
    ?><div class="report-charts"><?php
    if ($traffic) render_reporting_chart($isAffiliate?'Partner traffic':'Website traffic',$dates,$traffic);
    if ($search) render_reporting_chart('Search clicks',$dates,$search);
    if ($impressions) render_reporting_chart('Search impressions',$dates,$impressions);
    if ($money) render_reporting_chart('Travelpayouts profit · USD',$dates,$money);
    if ($orders) render_reporting_chart('Awin transactions',$dates,$orders);
    ?></div><?php
}
