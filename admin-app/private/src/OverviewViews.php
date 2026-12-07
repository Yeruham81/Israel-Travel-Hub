<?php
declare(strict_types=1);
namespace ITH\Admin;

use DateTimeImmutable;

require_once __DIR__.'/OverviewData.php';
require_once __DIR__.'/AnalyticsDashboard.php';

/** Single configured source only. Never add unlike properties or guess from absent reports. */
function overview_report(?array $section,string $source): ?array {
    $matches=array_values(array_filter($section['data']['reports']??[],static fn($r)=>($r['source']??null)===$source));
    return count($matches)===1?$matches[0]['data']??null:null;
}
function overview_display_state(?array $section,?array $report): string {
    if($report===null||!isset($report['summary'])) return match($section['state']??'unknown'){
        'not_configured'=>'Not configured','not_applicable'=>'Outside reporting period',default=>'Unavailable'};
    $s=$report['summary'];
    return $s['data'].'/'.$s['days'].' days with data';
}

/** Compare the same leading settled dates in adjacent periods. All corresponding
 * daily rows must exist, including measured zero; no percentage from a partial pair. */
function overview_settled_delta(?array $section,?array $report,array $range,string $metric): ?array {
    if(empty($section['data']['comparison_eligible'])||$report===null||empty($report['previous'])||empty($report['settled_through'])) return null;
    $current=analytics_chart_dates($range['from'],$range['to']);
    $prior=analytics_chart_dates($range['prior_from'],$range['prior_to']);
    if(count($current)!==count($prior)) return null;
    $a='0';$b='0';$days=0;
    foreach($current as $i=>$date) {
        if($date>$report['settled_through']) break;
        $x=$report['summary']['daily'][$date][$metric]??null;
        $y=$report['previous']['daily'][$prior[$i]][$metric]??null;
        if($x===null||$y===null||!is_numeric($x)||!is_numeric($y)) return null;
        $a=analytics_cj_decimal_add($a,(string)$x);
        $b=analytics_cj_decimal_add($b,(string)$y);
        $days++;
    }
    if(!$days) return null;
    $delta=analytics_overview_delta($a,$b);
    return $delta===null?null:['value'=>$delta,'days'=>$days];
}
function overview_kpi(string $label,?string $value,string $coverage,string $href,?array $delta=null,string $unit=''): void {
    ?><a class="report-kpi overview-kpi" href="<?=escape($href)?>">
      <span class="kpi-label"><?=escape($label)?></span>
      <strong class="kpi-number"><?=escape($value===null?'—':$unit.analytics_dashboard_number($value))?></strong>
      <span class="kpi-coverage"><?=escape($coverage)?></span>
      <?php if($delta!==null): ?><span class="overview-comparison"><?=escape($delta['value'])?> <small>· <?=$delta['days']?> settled <?=($delta['days']===1?'day':'days')?></small></span><?php endif; ?>
    </a><?php
}
function overview_period_link(string $module,array $range,?array $section=null): string {
    $from=$section['data']['from']??$range['from'];
    $to=$section['data']['to']??$range['to'];
    if($module==='affiliate') $from=max($from,ANALYTICS_START);
    if($from>$to) return '/admin/?page='.$module;
    return '/admin/?'.http_build_query(['page'=>$module,'from'=>$from,'to'=>$to]);
}
function render_overview_performance(array $overview): void {
    $range=$overview['range'];$sections=$overview['sections'];
    $analytics=$sections['analytics']??null;
    $affiliate=$sections['affiliate']??null;
    $inbox=$sections['inbox']??null;
    $specs=[];
    if($analytics!==null) {
        $specs[]=['Sessions',$analytics,'ga4','sessions','analytics',''];
        $specs[]=['Page views',$analytics,'ga4','screenPageViews','analytics',''];
        $specs[]=['Google clicks',$analytics,'gsc','clicks','analytics',''];
    }
    if($affiliate!==null) {
        $specs[]=['Affiliate redirects · TP',$affiliate,'tp-stats','redirects_count','affiliate',''];
        $specs[]=['TP paid profit',$affiliate,'tp-stats','paid_profit_usd_sum','affiliate','$'];
    }
    $prepared=[];
    $hasComparison=false;
    foreach($specs as [$label,$section,$source,$metric,$module,$unit]) {
        $report=overview_report($section,$source);
        $value=$report['summary']['totals'][$metric]??null;
        $delta=overview_settled_delta($section,$report,$range,$metric);
        $hasComparison=$hasComparison||$delta!==null;
        $prepared[]=[$label,$value===null?null:(string)$value,overview_display_state($section,$report),
            overview_period_link($module,$range,$section),$delta,$unit];
    }
    ?><div class="overview-toolbar">
      <nav class="consent-presets" aria-label="Overview reporting period"><?php foreach(['today'=>'Today','7'=>'7 days','30'=>'30 days','90'=>'90 days'] as $key=>$label): ?>
        <a href="/admin/?page=dashboard&amp;period=<?=escape((string)$key)?>"<?=$range['preset']===(string)$key?' aria-current="page"':''?>><?=escape($label)?></a>
      <?php endforeach; ?></nav>
      <span class="small-muted"><?=escape($range['from'])?> – <?=escape($range['to'])?></span>
    </div>
    <section class="overview-performance" aria-label="Website performance">
      <div class="panel-heading"><h2>Performance</h2></div>
      <div class="report-kpis overview-kpis">
      <?php foreach($prepared as $i=>$card) {
          overview_kpi(...$card);
          if($i===1&&$inbox!==null) {
              $n=$inbox['data']['counts']['selected']??null;
              overview_kpi('Enquiries',$n===null?null:(string)$n,$n===null?'Unavailable':'Recorded messages',overview_period_link('inbox',$range));
          }
      }
      if(count($prepared)<2&&$inbox!==null) {
          $n=$inbox['data']['counts']['selected']??null;
          overview_kpi('Enquiries',$n===null?null:(string)$n,$n===null?'Unavailable':'Recorded messages',overview_period_link('inbox',$range));
      } ?>
      </div>
      <?php if($analytics!==null||$affiliate!==null): ?><p class="small-muted overview-period-note">Recent reports may change.<?php if($hasComparison): ?> Changes compare settled days with corresponding days in the previous period.<?php endif; ?></p><?php endif; ?>
    </section>
    <?php if($analytics!==null):
      $report=overview_report($analytics,'ga4');
      $series=$report?analytics_chart_series(['summary'=>$report['summary']],'sessions','Sessions','#1668c4'):
          ['label'=>'Sessions','color'=>'#1668c4','values'=>[]];
      ?><div class="overview-traffic"><?php render_reporting_chart('Website traffic · Sessions',analytics_chart_dates($range['from'],$range['to']),[$series]); ?>
      <a class="overview-chart-link" href="<?=escape(overview_period_link('analytics',$range,$analytics))?>">View Analytics ↗</a></div><?php
    endif;
}

/** Interim panels retain recent inbox and current observed task status until later stages. */
function render_overview_initial_panels(array $overview): void {
    $sections=$overview['sections'];$inbox=$sections['inbox']??null;$jobs=$sections['jobs']??null;
    ?><div class="dashboard-grid overview-panels">
      <?php if($inbox!==null): ?>
      <section class="panel"><div class="panel-heading"><h2>Recent enquiries</h2><a href="/admin/?page=inbox">View all</a></div>
      <?php $rows=$inbox['data']['recent']??[]; $counts=$inbox['data']['counts']??null; ?>
      <?php if($counts!==null): ?><p class="small-muted">Messages today: <?=number_format($counts['today'])?> · All enquiries: <?=number_format($counts['total'])?></p><?php endif; ?>
      <?php if($inbox['state']==='unknown'): ?><p class="empty-state">Message data unavailable.</p>
      <?php elseif(!$rows): ?><p class="empty-state">No enquiry records yet.</p>
      <?php else: ?><div class="table-scroll"><table><thead><tr><th>Subject</th><th>Form</th><th>Received</th></tr></thead><tbody>
      <?php foreach($rows as $row): ?><tr><td><a href="/admin/?page=inbox&amp;id=<?=(int)$row['id']?>"><?=escape($row['subject'])?></a></td><td><?=escape($row['kind'])?></td><td><?=escape(israel_time((string)$row['received_at']))?></td></tr><?php endforeach; ?>
      </tbody></table></div><?php endif; ?></section><?php endif; ?>
      <?php if($jobs!==null): require_once __DIR__.'/JobMonitor.php';
        $tasks=$jobs['data']['tasks']??overview_result('unknown');
        ?><section class="panel"><div class="panel-heading"><h2>Operational health</h2><a href="/admin/?page=jobs">View all</a></div>
        <?php if($tasks['state']!=='available'): ?><p class="empty-state">Scheduled task status unavailable.</p>
        <?php elseif(!$tasks['data']): ?><p class="empty-state">No monitored scheduled tasks.</p>
        <?php else: ?><div class="activity-list"><?php foreach($tasks['data'] as $task): ?>
          <div><span class="dot <?=$task['status']==='healthy'?'good':($task['status']==='failed'?'bad':'neutral')?>"></span><?=escape($task['label'])?><small><?=escape(job_status_label($task['status']))?></small></div>
        <?php endforeach; ?></div><?php endif; ?></section><?php endif; ?>
    </div><?php
}
function render_overview(array $user,?DateTimeImmutable $now=null): void {
    // Stage 2 needs only these sections; SEO inventory and the other readers will
    // join in subsequent stages rather than adding unused work to each page view.
    $data=overview_collect($user,$_GET,$now,null,['analytics','affiliate','inbox','jobs']);
    ?><div class="overview-page"><?php render_overview_performance($data);render_overview_initial_panels($data); ?></div><?php
}
