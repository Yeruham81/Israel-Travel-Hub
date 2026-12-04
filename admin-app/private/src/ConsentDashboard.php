<?php
declare(strict_types=1);
namespace ITH\Admin;

use DateTimeImmutable;
use DateTimeZone;
use PDO;
use RuntimeException;

require_once __DIR__.'/ConsentLedger.php';
require_once __DIR__.'/AnalyticsCharts.php';

const CONSENT_RANGES=['today'=>1,'yesterday'=>1,'7'=>7,'30'=>30,'90'=>90,'365'=>365];
const CONSENT_ACTIONS=['accept_all'=>'Accept all','essential_only'=>'Essential only','custom'=>'Custom choices'];
const CONSENT_METRICS=['analytics'=>'Analytics','external_content'=>'External content','marketing'=>'Booking widgets','advertising'=>'Advertising'];
const CONSENT_TYPES=['initial'=>'Initial choices','renewal'=>'Renewals','change'=>'Changes','withdrawal'=>'Withdrawals'];

/** Inclusive Israel calendar dates; UTC half-open query bounds, including DST. */
function consent_dashboard_range(array $query,DateTimeImmutable $now): array {
    $zone=new DateTimeZone('Asia/Jerusalem');
    $today=$now->setTimezone($zone)->setTime(0,0);
    $preset=$query['range']??((isset($query['from'])||isset($query['to']))?'custom':'30');
    if (!is_string($preset)||($preset!=='custom'&&!array_key_exists($preset,CONSENT_RANGES))) throw new RuntimeException('Choose a valid consent reporting period.');
    if ($preset==='custom') {
        $dates=[];
        foreach (['from','to'] as $key) {
            $value=$query[$key]??null;
            if (!is_string($value)||!preg_match('/^(\d{4})-(\d{2})-(\d{2})$/D',$value,$m)
                ||!checkdate((int)$m[2],(int)$m[3],(int)$m[1])||$value<'2000-01-01') throw new RuntimeException('Choose valid reporting dates.');
            $dates[]=new DateTimeImmutable($value,$zone);
        }
        [$start,$end]=$dates;
        if ($start>$end||$end>$today||$start->diff($end)->days>364) throw new RuntimeException('Choose up to 365 calendar dates through today.');
    } else {
        $end=$preset==='yesterday'?$today->modify('-1 day'):$today;
        $start=$end->modify('-'.(CONSENT_RANGES[$preset]-1).' days');
    }
    $days=$start->diff($end)->days+1;
    $priorEnd=$start->modify('-1 day');
    $priorStart=$start->modify('-'.$days.' days');
    $utc=new DateTimeZone('UTC');
    $bound=static fn(DateTimeImmutable $d):string=>$d->setTimezone($utc)->format('Y-m-d H:i:s');
    return ['preset'=>$preset,'from'=>$start->format('Y-m-d'),'to'=>$end->format('Y-m-d'),'today'=>$today->format('Y-m-d'),
        'start'=>$bound($start),'end'=>$bound($end->modify('+1 day')),'prior_from'=>$priorStart->format('Y-m-d'),'prior_to'=>$priorEnd->format('Y-m-d'),
        'prior_start'=>$bound($priorStart),'prior_end'=>$bound($start),'days'=>$days];
}

function consent_empty_counts(): array {
    return array_fill_keys(array_merge(['total','classified','unknown'],array_keys(CONSENT_ACTIONS),array_keys(CONSENT_METRICS),array_keys(CONSENT_TYPES),
        ['revoked_analytics','revoked_external_content','revoked_marketing','revoked_advertising']),0);
}

/** Aggregate in MySQL with indexed UTC bounds. No time-zone tables or per-visitor joins needed. */
function consent_dashboard_load(PDO $pdo,array $range): array {
    $dates=analytics_chart_dates($range['from'],$range['to']);
    $zone=new DateTimeZone('Asia/Jerusalem'); $utc=new DateTimeZone('UTC');
    $dayBounds=[];$params=[];
    foreach ($dates as $day) {
        $start=new DateTimeImmutable($day,$zone);
        $dayBounds[]='SELECT ? AS day, ? AS start_utc, ? AS end_utc';
        array_push($params,$day,$start->setTimezone($utc)->format('Y-m-d H:i:s'),$start->modify('+1 day')->setTimezone($utc)->format('Y-m-d H:i:s'));
    }
    $cols="COUNT(e.id) AS total,
        COALESCE(SUM(e.consent_action IS NOT NULL),0) AS classified,
        COALESCE(SUM(e.id IS NOT NULL AND e.consent_action IS NULL),0) AS unknown";
    foreach (CONSENT_ACTIONS as $key=>$label) $cols.=",COALESCE(SUM(e.consent_action='$key'),0) AS `$key`";
    foreach (CONSENT_METRICS as $key=>$label) $cols.=",COALESCE(SUM(e.$key=1),0) AS `$key`";
    foreach (CONSENT_TYPES as $key=>$label) $cols.=",COALESCE(SUM(e.event_type='$key'),0) AS `$key`";
    foreach (array_keys(CONSENT_METRICS) as $i=>$key) $cols.=",COALESCE(SUM(e.event_type='withdrawal' AND (e.revoked_mask & ".(1<<$i).")<>0),0) AS `revoked_$key`";
    // Daily buckets use explicit UTC boundaries, so DST days can be 23 or 25 hours.
    $stmt=$pdo->prepare('SELECT d.day,'.$cols.' FROM ('.implode(' UNION ALL ',$dayBounds).') d LEFT JOIN admin_consent_events e
        ON e.recorded_at>=d.start_utc AND e.recorded_at<d.end_utc GROUP BY d.day ORDER BY d.day');
    $stmt->execute($params);
    $totals=consent_empty_counts();$daily=[];
    foreach ($stmt->fetchAll(PDO::FETCH_ASSOC) as $row) {
        $day=$row['day'];unset($row['day']);
        $row=array_map('intval',$row);$daily[$day]=$row;
        foreach ($totals as $key=>$count) $totals[$key]+=$row[$key];
    }
    $prior=$pdo->prepare('SELECT '.$cols.' FROM admin_consent_events e WHERE e.recorded_at>=? AND e.recorded_at<?');
    $prior->execute([$range['prior_start'],$range['prior_end']]);
    $previous=array_map('intval',$prior->fetch(PDO::FETCH_ASSOC)?:consent_empty_counts());
    $first=$pdo->query('SELECT MIN(recorded_at) FROM admin_consent_events')->fetchColumn();
    return ['totals'=>$totals,'daily'=>$daily,'previous'=>$previous,'first'=>$first?:null];
}

function consent_percentage(int $count,int $total): ?float {
    return $total>0?round(100*$count/$total,1):null;
}
function consent_rate_text(?float $rate): string {
    return $rate===null?'—':number_format($rate,1).'%';
}
function consent_delta(int $current,int $previous): string {
    if (!$previous) return 'No previous choices';
    return sprintf('%+.1f%% vs previous period',100*($current-$previous)/$previous);
}
function consent_rate_delta(?float $current,?float $previous): string {
    return $current===null||$previous===null?'No comparable rate':sprintf('%+.1f pp vs previous period',$current-$previous);
}

function render_consent_dashboard(array $query,?DateTimeImmutable $now=null): array {
    $now??=new DateTimeImmutable('now',new DateTimeZone('UTC'));
    try { $range=consent_dashboard_range($query,$now); }
    catch (RuntimeException $e) {
        render_admin_notice($e->getMessage(),'error');
        $range=consent_dashboard_range([],$now);
    }
    ?><div class="report-toolbar consent-toolbar">
    <form method="get" action="/admin/" class="analytics-filters">
        <input type="hidden" name="page" value="consents">
        <label>From<input type="date" name="from" min="2000-01-01" max="<?=escape($range['today'])?>" value="<?=escape($range['from'])?>" required></label>
        <label>To<input type="date" name="to" min="2000-01-01" max="<?=escape($range['today'])?>" value="<?=escape($range['to'])?>" required></label>
        <input type="hidden" name="range" value="custom"><button class="secondary" type="submit">Apply</button>
    </form>
    <nav class="consent-presets" aria-label="Consent reporting period"><?php foreach (['today'=>'Today','yesterday'=>'Yesterday','7'=>'Last 7 days','30'=>'Last 30 days','90'=>'Last 90 days','365'=>'Last 365 days'] as $key=>$label): ?>
        <a href="/admin/?page=consents&amp;range=<?=escape((string)$key)?>"<?php if ($range['preset']===(string)$key): ?> aria-current="page"<?php endif; ?>><?=escape($label)?></a>
    <?php endforeach; ?></nav></div>
    <p class="small-muted">Israel time · <?=escape($range['from'])?> to <?=escape($range['to'])?> · Comparison: <?=escape($range['prior_from'])?> to <?=escape($range['prior_to'])?></p>
    <p class="notice-strip">Counts represent recorded consent actions, not unique visitors or all banner impressions. Rates describe only recorded choices; a missing receipt does not imply refusal. Comparisons are against retained receipts, not independently verified coverage. Today is incomplete.</p><?php
    try { $data=consent_dashboard_load(db(),$range); }
    catch (\Throwable $e) {
        error_log('ITH consent dashboard read failed.');
        render_admin_notice('Consent statistics are temporarily unavailable.','error');
        return $range;
    }
    render_consent_statistics($data,$range);
    return $range;
}

function render_consent_statistics(array $data,array $range): void {
    $t=$data['totals'];$p=$data['previous'];
    $compare=$data['first']!==null&&$data['first']<=$range['prior_start'];
    ?><div class="report-kpis consent-kpis">
    <div class="report-kpi"><div class="kpi-label">Recorded choices</div><strong class="kpi-number"><?=number_format($t['total'])?></strong><span class="kpi-coverage"><?=escape($compare?consent_delta($t['total'],$p['total']):'Previous period coverage unknown')?></span></div>
    <?php foreach (CONSENT_ACTIONS as $key=>$label): $rate=consent_percentage($t[$key],$t['classified']); ?>
      <div class="report-kpi"><div class="kpi-label"><?=escape($label)?> rate</div><strong class="kpi-number"><?=escape(consent_rate_text($rate))?></strong><span class="kpi-coverage"><?=number_format($t[$key])?> choices · <?=escape($compare?consent_rate_delta($rate,consent_percentage($p[$key],$p['classified'])):'Previous period coverage unknown')?></span></div>
    <?php endforeach; ?></div>
    <?php if (!$t['total']): ?><p class="empty-state">No consent choices recorded for this period. This does not mean no visitors or refusals.</p><?php endif; ?>
    <div class="analytics-grid consent-distribution">
      <section class="panel"><div class="panel-heading"><h2>Consent distribution</h2></div>
      <?php foreach (CONSENT_ACTIONS as $key=>$label): $rate=consent_percentage($t[$key],$t['classified']); ?>
        <div class="consent-bar-row"><div><strong><?=escape($label)?></strong><span><?=number_format($t[$key])?> · <?=escape(consent_rate_text($rate))?></span></div>
        <?php if ($rate!==null): ?><progress class="consent-bar consent-<?=escape($key)?>" max="100" value="<?=$rate?>" aria-label="<?=escape($label)?>"></progress><?php endif; ?></div>
      <?php endforeach; ?>
      <p class="small-muted"><?=number_format($t['classified'])?> classified choices<?php if ($t['unknown']): ?> · <?=number_format($t['unknown'])?> legacy choices with unknown action, excluded from action rates<?php endif; ?>. Based on the selected button, not inferred from category combinations.</p></section>
      <section class="panel"><div class="panel-heading"><h2>Consent by category</h2></div>
      <?php foreach (CONSENT_METRICS as $key=>$label): $rate=consent_percentage($t[$key],$t['total']); ?>
        <div class="consent-bar-row"><div><strong><?=escape($label)?><?php if ($key==='advertising'): ?> <small>(inactive)</small><?php endif; ?></strong><span><?=number_format($t[$key])?> · <?=escape(consent_rate_text($rate))?></span></div>
        <?php if ($rate!==null): ?><progress class="consent-bar" max="100" value="<?=$rate?>" aria-label="<?=escape($label)?>"></progress><?php endif; ?>
        <span class="small-muted"><?=escape($compare?consent_rate_delta($rate,consent_percentage($p[$key],$p['total'])):'Previous period coverage unknown')?></span></div>
      <?php endforeach; ?><p class="small-muted">Advertising preference does not activate advertising. Category rates include legacy events with recorded category flags.</p></section>
    </div>
    <div class="report-kpis consent-event-kpis"><?php foreach (CONSENT_TYPES as $key=>$label): ?><div class="report-kpi"><div class="kpi-label"><?=escape($label)?></div><strong class="kpi-number"><?=number_format($t[$key])?></strong><span class="kpi-coverage"><?=escape($compare?consent_delta($t[$key],$p[$key]):'Previous period coverage unknown')?></span></div><?php endforeach; ?></div>
    <section class="panel"><div class="panel-heading"><h2>Withdrawn categories</h2></div>
    <dl class="analytics-metrics"><?php foreach (CONSENT_METRICS as $key=>$label): ?><div><dt><?=escape($label)?></dt><dd><?=number_format($t['revoked_'.$key])?></dd></div><?php endforeach; ?></dl><p class="small-muted">One withdrawal may affect several categories.</p></section>
    <?php if ($t['total']):
        $series=[];$colors=['#16845b','#66839d','#a56b1f'];
        $i=0;foreach (CONSENT_ACTIONS as $key=>$label) {
            $values=[];foreach ($data['daily'] as $day=>$row) if ($row['classified']>0) $values[$day]=(float)$row[$key];
            $series[]=['label'=>$label,'color'=>$colors[$i++],'values'=>$values];
        }
        ?><div class="consent-trends"><?php render_reporting_chart('Consent choices by day',array_keys($data['daily']),$series); ?></div>
        <p class="small-muted">Gaps indicate days without classified choices; receipt coverage is not independently measured.</p>
        <details class="panel analytics-daily"><summary>Daily consent totals</summary><div class="table-scroll"><table><thead><tr><th>Date</th><th>Recorded</th><th>Accept all</th><th>Essential only</th><th>Custom</th><th>Unknown action</th><th>Withdrawals</th></tr></thead><tbody>
        <?php foreach (array_reverse($data['daily'],true) as $day=>$row): ?><tr><td><?=escape($day)?></td><?php foreach (['total','accept_all','essential_only','custom','unknown','withdrawal'] as $key): ?><td><?=number_format($row[$key])?></td><?php endforeach; ?></tr><?php endforeach; ?>
        </tbody></table></div></details><?php
    endif;
}
