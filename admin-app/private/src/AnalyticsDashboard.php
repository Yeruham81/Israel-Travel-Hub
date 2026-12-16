<?php
declare(strict_types=1);
namespace ITH\Admin;

use DateTimeImmutable;
use DateTimeZone;
use PDO;
use RuntimeException;

require_once __DIR__.'/AnalyticsScheduler.php';
require_once __DIR__.'/AnalyticsCharts.php';
require_once __DIR__.'/AnalyticsOverview.php';
require_once __DIR__.'/AnalyticsData.php';
require_once __DIR__.'/AnalyticsClarity.php';
require_once __DIR__.'/AnalyticsOpportunities.php';
require_once __DIR__.'/AffiliateOverview.php';
require_once __DIR__.'/AffiliatePartners.php';
require_once __DIR__.'/AffiliatePages.php';
require_once __DIR__.'/AffiliateFinance.php';
require_once __DIR__.'/AffiliateData.php';

function analytics_dashboard_range(array $query,DateTimeImmutable $now,string $module='analytics'): array {
    if (!in_array($module,['analytics','affiliate'],true)) throw new RuntimeException('Invalid reporting module.');
    $minimum=$module==='affiliate'?ANALYTICS_START:'1000-01-01';
    $today=$now->setTimezone(new DateTimeZone('Asia/Jerusalem'))->setTime(0,0);
    $end=$today->format('Y-m-d');
    $start=max($minimum,$today->modify('-29 days')->format('Y-m-d'));
    if (!isset($query['from']) && !isset($query['to'])) return [$start,$end];
    $a=$query['from'] ?? null; $b=$query['to'] ?? null;
    foreach ([$a,$b] as $value) {
        if (!is_string($value) || !preg_match('/^(\d{4})-(\d{2})-(\d{2})$/D',$value,$m)
            || !checkdate((int)$m[2],(int)$m[3],(int)$m[1])) throw new RuntimeException('Choose valid reporting dates.');
    }
    if ($a<$minimum || $b>$end || $a>$b
        || (new DateTimeImmutable($a,new DateTimeZone('UTC')))->diff(new DateTimeImmutable($b,new DateTimeZone('UTC')))->days>365) {
        throw new RuntimeException($module==='affiliate'?'Choose up to 366 days, from 1 December 2026 through today.':'Choose up to 366 valid calendar dates through today.');
    }
    return [$a,$b];
}

// One storage/aggregation implementation, two independent reporting scopes.
function analytics_dashboard_sources(array $sources,string $module): array {
    $allowed=match ($module) {
        'analytics'=>['ga4','gsc','bing'],
        'affiliate'=>['tp-stats','tp-finance','tp-payouts','awin-performance','awin-transactions','cj'],
    };
    return array_values(array_filter($sources,static fn(array $item): bool=>in_array($item[0],$allowed,true)));
}

function analytics_dashboard_label(string $source,string $property): string {
    return match ($source) {
        'ga4'=>'Google Analytics 4',
        'gsc'=>'Google Search Console',
        'gsc-ai'=>'Google Search · generative AI',
        'bing'=>'Bing Webmaster Tools',
        'ga4-detail'=>'Google Analytics 4 · expanded',
        'tp-detail'=>'Travelpayouts · campaign and tracking details',
        'awin-partner-detail'=>'Awin · advertiser details ('.explode(':',$property,2)[1].')',
        'awin-sales-detail'=>'Awin · advertiser commissions',
        'tp-stats'=>'Travelpayouts · website statistics',
        'tp-finance'=>'Travelpayouts · account balance',
        'tp-payouts'=>'Travelpayouts · account payments',
        'awin-performance'=>'Awin · regional traffic ('.explode(':',$property,2)[1].')',
        'awin-transactions'=>'Awin · publisher transactions',
        'cj'=>'CJ Affiliate · website commissions',
    };
}

// Exact sums for decimal currency and counts. No floating-point monetary math.
// Only impression-weighted search position uses floating point (provider metric).
function analytics_dashboard_summary(string $source,array $rows,int $expected,bool $isolateInvalid=false): array {
    $out=['days'=>$expected,'data'=>0,'empty'=>0,'missing'=>$expected,'totals'=>[],'currencies'=>[],
        'daily'=>[],'collected'=>[],'latest_date'=>null,'latest_metrics'=>null,'timezones'=>[]];
    $weighted=0.0; $impressions=0.0;
    foreach ($rows as $row) {
        $day=$row['report_date'];
        $out['timezones'][$row['source_timezone']]=true;
        if ($row['status']==='empty') { $out['empty']++; continue; }
        if ($row['status']!=='data') throw new RuntimeException('invalid_metrics');
        try{$m=analytics_metrics($source,json_decode((string)$row['metrics_json'],true,32,JSON_THROW_ON_ERROR));}
        catch(\Throwable $e){if(!$isolateInvalid)throw $e;error_log('ITH analytics invalid daily snapshot: '.$source);continue;}
        $out['data']++;
        $out['daily'][$day]=$m;
        if(isset($row['collected_at']))$out['collected'][$day]=$row['collected_at'];
        if ($out['latest_date']===null || $day>$out['latest_date']) {
            $out['latest_date']=$day; $out['latest_metrics']=$m;
        }
        if ($source==='tp-finance') continue;
        foreach ($m as $key=>$value) {
            if ($key==='commission_by_currency') {
                foreach ($value as $currency=>$states) foreach ($states as $state=>$amount) {
                    $out['currencies'][$currency][$state]=analytics_cj_decimal_add($out['currencies'][$currency][$state] ?? '0',$amount);
                }
            } elseif ($key==='activeUsers' || $key==='ctr' || $key==='position') {
                continue;
            } else {
                $out['totals'][$key]=analytics_cj_decimal_add($out['totals'][$key] ?? '0',(string)$value);
            }
        }
        if (in_array($source,['gsc','gsc-ai'],true)) {
            $impressions+=(float)$m['impressions'];
            if ($source==='gsc') $weighted+=(float)$m['impressions']*(float)$m['position'];
        }
    }
    $out['missing']=max(0,$expected-$out['data']-$out['empty']);
    if (in_array($source,['gsc','gsc-ai'],true) && $impressions>0) {
        $out['totals']['ctr']=number_format((float)$out['totals']['clicks']/$impressions*100,2,'.','').'%';
        if ($source==='gsc') $out['totals']['position']=number_format($weighted/$impressions,2,'.','');
    }
    if ($source==='ga4' && $expected===1 && $out['data']===1) {
        $out['totals']['activeUsers']=$out['latest_metrics']['activeUsers'];
    }
    if ($source==='tp-finance' && $out['latest_metrics']!==null) $out['totals']=$out['latest_metrics'];
    ksort($out['currencies'],SORT_STRING);
    return $out;
}

function analytics_dashboard_load(PDO $pdo,array $sources,string $from,string $to,DateTimeImmutable $now): array {
    $q=$pdo->prepare('SELECT report_date,source_timezone,status,metrics_json,collected_at FROM admin_analytics_daily
        WHERE source=? AND property_key=? AND report_date BETWEEN ? AND ? ORDER BY report_date');
    $last=$pdo->prepare('SELECT report_date,status,error_code,started_at,finished_at FROM admin_analytics_runs
        WHERE source=? AND property_key=? ORDER BY id DESC LIMIT 1');
    $success=$pdo->prepare("SELECT MAX(finished_at) FROM admin_analytics_runs WHERE source=? AND property_key=? AND status IN ('data','empty')");
    $out=[];
    foreach ($sources as [$source,$property]) {
        $eligibleFrom=max($from,analytics_source_start($source));
        if ($source==='gsc-ai' && $eligibleFrom>$to) continue;
        analytics_identity($source,$property,$eligibleFrom);
        analytics_identity($source,$property,$to);
        $end=min($to,$now->setTimezone(analytics_zone($source))->format('Y-m-d'));
        $days=$end<$eligibleFrom?0:((new DateTimeImmutable($eligibleFrom,new DateTimeZone('UTC')))->diff(new DateTimeImmutable($end,new DateTimeZone('UTC')))->days+1);
        $q->execute([$source,$property,$eligibleFrom,$end]);
        $summary=analytics_dashboard_summary($source,$q->fetchAll(PDO::FETCH_ASSOC),$days,true);
        $last->execute([$source,$property]);
        $success->execute([$source,$property]);
        $out[]=['source'=>$source,'property'=>$property,'label'=>analytics_dashboard_label($source,$property),
            'summary'=>$summary,'last'=>$last->fetch(PDO::FETCH_ASSOC) ?: null,'last_success'=>$success->fetchColumn() ?: null];
    }
    return $out;
}

function analytics_dashboard_metrics(string $source): array {
    return match ($source) {
        'ga4'=>['sessions'=>'Sessions','screenPageViews'=>'Views','activeUsers'=>'Active users (single day)'],
        'gsc'=>['clicks'=>'Clicks','impressions'=>'Impressions','ctr'=>'CTR','position'=>'Avg. position'],
        'gsc-ai'=>['clicks'=>'Clicks','impressions'=>'Impressions','ctr'=>'CTR'],
        'bing','awin-performance'=>['clicks'=>'Clicks','impressions'=>'Impressions'],
        'tp-stats'=>['redirects_count'=>'Redirects','inits_count'=>'Initiated actions','paid_actions_count'=>'Paid actions',
            'processing_actions_count'=>'Processing actions','cancelled_actions_count'=>'Cancelled actions',
            'paid_profit_usd_sum'=>'Paid profit · USD','processing_profit_usd_sum'=>'Processing profit · USD','price_usd_sum'=>'Reported booking value · USD'],
        'tp-finance'=>['balance_usd'=>'Balance · USD','next_payout_usd'=>'Next payout · USD'],
        'tp-payouts'=>['payments_usd_count'=>'USD payments','payments_usd_sum'=>'USD paid','payments_eur_count'=>'EUR payments',
            'payments_eur_sum'=>'EUR paid','payments_rub_count'=>'RUB payments','payments_rub_sum'=>'RUB paid'],
        'awin-transactions'=>['pending_count'=>'Pending','approved_count'=>'Approved','declined_count'=>'Declined','deleted_count'=>'Deleted'],
        'cj'=>['record_count'=>'Commission records','original_count'=>'Original records','correction_count'=>'Corrections',
            'new_count'=>'New','extended_count'=>'Extended','locked_count'=>'Locked','closed_count'=>'Closed',
            'net_commission_usd_sum'=>'Net commission · USD','new_commission_usd_sum'=>'New commission · USD',
            'extended_commission_usd_sum'=>'Extended commission · USD','locked_commission_usd_sum'=>'Locked commission · USD',
            'closed_commission_usd_sum'=>'Closed commission · USD'],
    };
}

function analytics_dashboard_number(?string $value): string {
    if ($value===null) return '—';
    if (!preg_match('/^(-?)(\d+)(\.\d+)?$/D',$value,$m)) return $value;
    return $m[1].preg_replace('/\B(?=(\d{3})+(?!\d))/D',',',$m[2]).($m[3] ?? '');
}

function render_analytics_source(array $entry): void {
    $s=$entry['summary']; $source=$entry['source'];
    ?><section class="panel analytics-source"><div class="panel-heading"><h2><?=escape($entry['label'])?></h2></div>
    <p class="report-coverage" title="Data / expected days; empty and missing reports are not measured zeros. <?=escape(implode(', ',array_keys($s['timezones'])))?>"><?=escape((string)$s['data'])?>/<?=escape((string)$s['days'])?> days with data<?php if ($s['empty'] || $s['missing']): ?> · <?=escape((string)$s['empty'])?> empty · <?=escape((string)$s['missing'])?> missing<?php endif; ?></p>
    <?php if (!$s['data']): ?><p class="report-no-data">No data for this period</p><?php else: ?>
      <dl class="analytics-metrics"><?php foreach (analytics_dashboard_metrics($source) as $key=>$label):
        if ($key==='activeUsers' && $s['days']!==1) continue; ?>
        <div><dt><?=escape($label)?></dt><dd><?=escape(analytics_dashboard_number(isset($s['totals'][$key])?(string)$s['totals'][$key]:null))?></dd></div>
      <?php endforeach; ?></dl>
      <?php if ($source==='ga4' && $s['days']!==1): ?><p class="small-muted">Active users are not summed across days.</p><?php endif; ?>
      <?php if ($source==='tp-finance'): ?><p class="small-muted">Latest available balance snapshot in this range: <?=escape(admin_date($s['latest_date']))?>.</p><?php endif; ?>
      <?php if ($source==='awin-transactions'): ?>
        <div class="table-scroll"><table><thead><tr><th>Currency</th><th>Pending</th><th>Approved</th><th>Declined</th><th>Deleted</th></tr></thead><tbody>
        <?php foreach ($s['currencies'] as $currency=>$states): ?><tr><td><?=escape($currency)?></td>
        <?php foreach (['pending','approved','declined','deleted'] as $state): ?><td><?=escape(analytics_dashboard_number($states[$state]))?></td><?php endforeach; ?></tr><?php endforeach; ?>
        </tbody></table></div>
      <?php endif; ?>
    <?php endif; ?>
    <?php if ($source==='awin-transactions'): ?><p class="small-muted">Publisher-wide, not verified website-only attribution. Commission currencies remain separate.</p><?php endif; ?>
    <?php if (in_array($source,['tp-finance','tp-payouts'],true)): ?><p class="small-muted">Account-wide, not website-only.</p><?php endif; ?>
    <?php if ($source==='cj'): ?><p class="small-muted">Records and corrections by posting date, not unique bookings.</p><?php endif; ?>
    </section><?php
}

function render_analytics_daily(array $entries,string $module): void {
    ?><details class="panel job-fold" id="daily-reporting"><summary><h2><?=$module==='affiliate'?'Daily affiliate reports':'Daily traffic &amp; search'?></h2><span class="job-fold-meta"><?=count($entries)?> sources</span></summary><div class="job-fold-body">
    <?php foreach ($entries as $entry): $source=$entry['source'];
    $s=$entry['summary']; $metrics=analytics_dashboard_metrics($source); ?>
    <details class="analytics-daily"><summary><?=escape($entry['label'])?> · <?=escape((string)$s['data'])?> days with data</summary>
      <?php if (!$s['daily']): ?><p class="small-muted">No reported daily rows.</p><?php else: ?>
      <div class="table-scroll"><table><thead><tr><th>Date</th><?php foreach ($metrics as $label): ?><th><?=escape($label)?></th><?php endforeach; ?></tr></thead><tbody>
      <?php foreach (array_reverse($s['daily'],true) as $date=>$row): ?><tr><td><?=escape(admin_date($date))?></td>
      <?php foreach ($metrics as $key=>$label): $value=$key==='ctr'?number_format((float)$row[$key]*100,2,'.','').'%':(string)$row[$key]; ?><td><?=escape(analytics_dashboard_number($value))?></td><?php endforeach; ?></tr><?php endforeach; ?>
      </tbody></table></div><?php endif; ?>
    </details><?php endforeach; ?></div></details><?php
}

function render_analytics(array $user,?array $sources=null,?DateTimeImmutable $now=null): void {
    render_reporting_module($user,'analytics',$sources,$now);
}

function render_affiliate(array $user,?array $sources=null,?DateTimeImmutable $now=null): void {
    render_reporting_module($user,'affiliate',$sources,$now);
}

function render_reporting_module(array $user,string $module,?array $sources=null,?DateTimeImmutable $now=null): void {
    if (!in_array($module,['analytics','affiliate'],true)) throw new RuntimeException('Unknown reporting module.');
    require_permission($user,$module);
    $affiliate=$module==='affiliate';
    $now ??= new DateTimeImmutable('now',new DateTimeZone('UTC'));
    try { [$from,$to]=analytics_dashboard_range($_GET,$now,$module); }
    catch (RuntimeException $error) {
        render_admin_notice($error->getMessage(),'error');
        [$from,$to]=analytics_dashboard_range([],$now,$module);
    }
    $today=$now->setTimezone(new DateTimeZone('Asia/Jerusalem'))->format('Y-m-d');
    $options=$affiliate?affiliate_overview_options($_GET):analytics_overview_options($_GET);
    $compare=$affiliate?affiliate_overview_compare($from,$to,$options['compare']):analytics_overview_compare($from,$to,$options['compare']);
    if ($affiliate): ?><nav class="analytics-section-nav" aria-label="Affiliate sections"><?php foreach (['overview'=>'Overview','partners'=>'Partners','pages'=>'Pages & Categories','links'=>'Links & Widgets','transactions'=>'Transactions','finance'=>'Finance','data'=>'Data status'] as $key=>$label): ?><a class="<?=$options['section']===$key?'selected':''?>" <?=$options['section']===$key?'aria-current="page"':''?> href="/admin/?<?=escape(http_build_query(['page'=>'affiliate','from'=>$from,'to'=>$to,'section'=>$key]+$options))?>"><?=escape($label)?></a><?php endforeach; ?></nav><?php endif;
    if (!$affiliate): ?><nav class="analytics-section-nav" aria-label="Analytics sections"><?php foreach (['overview'=>'Overview','acquisition'=>'Acquisition','audience'=>'Audience','content'=>'Content','conversions'=>'Conversions','search'=>'Search & AI','queries'=>'Search Queries','opportunities'=>'Opportunities','clarity'=>'Clarity','data'=>'Data status'] as $key=>$label): ?><a class="<?=$options['section']===$key?'selected':''?>" <?=$options['section']===$key?'aria-current="page"':''?> href="/admin/?<?=escape(http_build_query(['page'=>'analytics','from'=>$from,'to'=>$to,'section'=>$key]+$options))?>"><?=escape($label)?></a><?php endforeach; ?></nav><?php endif;
    if (!$affiliate&&$options['section']==='clarity') { render_analytics_clarity(dirname(__DIR__));return; }
    if (!$affiliate): ?><nav class="analytics-presets" aria-label="Reporting period"><?php foreach (analytics_overview_presets($now) as $label=>[$a,$b]): ?><a class="<?=($a===$from&&$b===$to)?'selected':''?>" href="/admin/?<?=escape(http_build_query(['page'=>'analytics','from'=>$a,'to'=>$b]+$options))?>"><?=escape($label)?></a><?php endforeach; ?></nav><?php endif;
    if ($affiliate): ?><nav class="analytics-presets" aria-label="Affiliate reporting period"><?php foreach (affiliate_overview_presets($now) as $label=>[$a,$b]): ?><a class="<?=($a===$from&&$b===$to)?'selected':''?>" href="/admin/?<?=escape(http_build_query(['page'=>'affiliate','from'=>$a,'to'=>$b]+$options))?>"><?=escape($label)?></a><?php endforeach; ?></nav><?php endif;
    ?><div class="report-toolbar">
    <form class="analytics-filters" method="get" action="/admin/">
    <input type="hidden" name="page" value="<?=escape($module)?>"><input type="hidden" name="section" value="<?=escape($options['section'])?>"><?php if ($affiliate): foreach (['network','category','sort','partner','status'] as $key): ?><input type="hidden" name="<?=escape($key)?>" value="<?=escape($options[$key])?>"><?php endforeach; endif; ?>
    <label>From<input type="date" name="from" <?php if ($affiliate): ?>min="<?=ANALYTICS_START?>"<?php endif; ?> max="<?=escape($today)?>" value="<?=escape($from)?>" required></label>
    <label>To<input type="date" name="to" <?php if ($affiliate): ?>min="<?=ANALYTICS_START?>"<?php endif; ?> max="<?=escape($today)?>" value="<?=escape($to)?>" required></label>
    <?php if (!$affiliate): ?><label>Compare<select name="compare"><?php foreach (['previous'=>'Previous period','year'=>'Previous year','none'=>'None'] as $k=>$v): ?><option value="<?=escape($k)?>" <?=$options['compare']===$k?'selected':''?>><?=escape($v)?></option><?php endforeach; ?></select></label>
    <?php if ($options['section']==='overview'): ?><label>Metric<select name="metric"><?php foreach (['sessions'=>'Sessions','screenPageViews'=>'Views','activeUsers'=>'Active users','generate_lead'=>'GA4 leads','enquiries'=>'Enquiries'] as $k=>$v): ?><option value="<?=escape($k)?>" <?=$options['metric']===$k?'selected':''?>><?=escape($v)?></option><?php endforeach; ?></select></label>
    <label>Group<select name="grain"><?php foreach (['day'=>'Daily','week'=>'Weekly','month'=>'Monthly'] as $k=>$v): ?><option value="<?=escape($k)?>" <?=$options['grain']===$k?'selected':''?>><?=escape($v)?></option><?php endforeach; ?></select></label>
    <label><input class="analytics-check" type="checkbox" name="average" value="1" <?=$options['average']==='1'?'checked':''?>> 7-day mean</label><?php else: foreach (['metric','grain','average'] as $key): ?><input type="hidden" name="<?=escape($key)?>" value="<?=escape($options[$key])?>"><?php endforeach; endif; endif; ?>
    <?php if ($affiliate): ?><label>Compare<select name="compare"><?php foreach (['previous'=>'Previous period','none'=>'None'] as $k=>$v): ?><option value="<?=escape($k)?>" <?=$options['compare']===$k?'selected':''?>><?=escape($v)?></option><?php endforeach; ?></select></label><label>Group<select name="grain"><?php foreach (['day'=>'Daily','week'=>'Weekly','month'=>'Monthly'] as $k=>$v): ?><option value="<?=escape($k)?>" <?=$options['grain']===$k?'selected':''?>><?=escape($v)?></option><?php endforeach; ?></select></label><?php endif; ?>
    <button class="secondary" type="submit">Apply</button></form>
    <form class="report-refresh" method="post" action="/admin/?page=<?=escape($module)?>">
      <?=csrf_field()?><input type="hidden" name="action" value="refresh_reports">
      <input type="hidden" name="module" value="<?=escape($module)?>">
      <input type="hidden" name="from" value="<?=escape($from)?>">
      <input type="hidden" name="to" value="<?=escape($to)?>">
      <?php if (!$affiliate): foreach ($options as $key=>$value): ?><input type="hidden" name="<?=escape($key)?>" value="<?=escape($value)?>"><?php endforeach; ?><?php if(in_array($options['section'],['overview','acquisition','audience','conversions','search'],true)): ?><button class="secondary" type="submit" name="refresh_period" value="1" title="Fetch exact GA4 reports for selected and comparison periods">Refresh selected period</button><?php endif; if (in_array($options['section'],['acquisition','audience'],true)): ?><button class="secondary" type="submit" name="refresh_acquisition" value="1">Refresh acquisition &amp; audience</button><?php elseif (in_array($options['section'],['content','conversions'],true)): ?><button class="secondary" type="submit" name="refresh_content" value="1">Refresh <?=$options['section']==='content'?'content':'conversions'?></button><?php if ($options['section']==='content'): ?><button class="secondary" type="submit" name="period_kind" value="gsc-page-period">Refresh Google search pages</button><button class="secondary" type="submit" name="period_kind" value="gsc-ai-detail-period">Refresh Google AI breakdowns</button><button class="secondary" type="submit" name="period_kind" value="ga4-ai-detail-period">Refresh AI referral detail</button><?php endif; ?><?php elseif ($options['section']==='opportunities'): foreach (['gsc-page-period'=>'Google search pages','gsc-query-pages-period'=>'Google query pages','ga4-content-period'=>'content'] as $kind=>$label): ?><button class="secondary" type="submit" name="period_kind" value="<?=escape($kind)?>">Refresh <?=escape($label)?></button><?php endforeach; elseif ($options['section']==='queries'): foreach (analytics_query_kinds() as $kind=>$label): ?><button class="secondary" type="submit" name="period_kind" value="<?=escape($kind)?>">Refresh <?=escape($label)?></button><?php endforeach; elseif ($options['section']==='search'): ?><button class="secondary" type="submit" name="refresh_ai" value="1">Refresh AI referrals</button><button class="secondary" type="submit" name="period_kind" value="gsc-ai-detail-period">Refresh Google AI breakdowns</button><button class="secondary" type="submit" name="period_kind" value="ga4-ai-detail-period">Refresh AI referral detail</button><?php endif; endif; ?>
      <?php if (!$affiliate&&$options['section']==='data'): ?><label>Source <select name="refresh_source"><option value="all">All daily sources</option><?php foreach (['ga4','ga4-detail','gsc','gsc-ai','bing'] as $source): ?><option value="<?=escape($source)?>"><?=escape(analytics_data_label($source))?></option><?php endforeach; ?></select></label><?php endif; ?>
      <?php if ($affiliate): foreach ($options as $key=>$value): ?><input type="hidden" name="<?=escape($key)?>" value="<?=escape($value)?>"><?php endforeach; endif; ?>
      <?php if ($affiliate&&$options['section']==='data'): ?><label>Source <select name="refresh_source"><option value="all">All affiliate sources</option><?php foreach (['tp-stats'=>'Travelpayouts statistics','tp-detail'=>'Travelpayouts detail','tp-finance'=>'Travelpayouts balance','tp-payouts'=>'Travelpayouts payments','awin-performance'=>'Awin traffic','awin-partner-detail'=>'Awin advertiser traffic','awin-transactions'=>'Awin transactions','awin-sales-detail'=>'Awin advertiser commissions','cj'=>'CJ Affiliate'] as $key=>$label): ?><option value="<?=escape($key)?>"><?=escape($label)?></option><?php endforeach; ?></select></label><?php endif; ?>
      <?php if ($affiliate&&$options['section']==='pages'): ?><button class="secondary" type="submit" name="refresh_affiliate_views" value="1">Refresh GA4 views</button><?php endif; ?>
      <?php if ($affiliate&&$options['section']==='transactions'): ?><button class="secondary" type="submit" name="recheck_transactions" value="1" title="Recheck transaction-date reports in the selected period, including previously collected dates">Recheck selected dates</button><?php endif; ?>
      <button class="secondary report-refresh-button" type="submit" title="Refresh today and yesterday for this module"><span aria-hidden="true">↻</span> <span>Refresh</span><span class="sr-only"> <?= $affiliate?'affiliate':'analytics' ?> data</span></button>
      <?php if (!$affiliate||$options['section']==='data'): ?><button class="secondary" type="submit" name="import_history" value="1" title="Import missing daily reports within the applied date range; may require several batches">Import missing dates</button><?php endif; ?>
    </form><?php if (!$affiliate&&$options['section']==='opportunities'): ?><?php elseif (!$affiliate): ?><a class="secondary analytics-export" href="/admin/?<?=escape(http_build_query(['page'=>'analytics','export'=>'analytics-csv','from'=>$from,'to'=>$to]+$options))?>">Export CSV</a><?php else: ?><a class="secondary analytics-export" href="/admin/?<?=escape(http_build_query(['page'=>'affiliate','export'=>'affiliate-csv','from'=>$from,'to'=>$to]+$options))?>">Export CSV</a><?php endif; ?></div><?php
    try {
        $sources ??= analytics_schedule_config(dirname(__DIR__).'/analytics-schedule.json');
        $allSources=$sources;
        $sources=analytics_dashboard_sources($sources,$module);
        if (!$sources) { echo '<p class="empty-state">No enabled data sources are configured for this module.</p>'; return; }
        $pdo=db();
        if ($affiliate&&$options['section']==='data') {render_affiliate_data_status($pdo,$allSources,$from,$to,$now);return;}
        if ($affiliate&&in_array($options['section'],['pages','links'],true)) {render_affiliate_pages($pdo,$allSources,$from,$to,$options['section'],$options,$now);return;}
        if ($affiliate&&$options['section']==='partners') {render_affiliate_partners($pdo,$allSources,$from,$to,$compare,$options,$now);return;}
        if (!$affiliate&&$options['section']!=='overview') {
            if ($options['section']==='data') render_analytics_data_status($pdo,$allSources,$from,$to,$compare,$now);
            elseif ($options['section']==='opportunities') render_analytics_opportunities($pdo,$allSources,$from,$to,$compare,$now);
            elseif ($options['section']==='queries') render_analytics_queries($pdo,$allSources,$from,$to,$compare,$now);
            elseif ($options['section']==='search') render_analytics_search($pdo,$allSources,$from,$to,$compare,$now);
            elseif (in_array($options['section'],['content','conversions'],true)) render_analytics_content($pdo,$allSources,$from,$to,$compare,$options['section'],$now);
            else render_analytics_acquisition($pdo,$allSources,$from,$to,$compare,$options['section'],$now);
            return;
        }
        $entries=analytics_dashboard_load($pdo,$sources,$from,$to,$now);
        if ($affiliate&&$options['section']==='transactions') {render_affiliate_transactions($pdo,$allSources,$entries,$from,$to,$options,$now);return;}
        if ($affiliate&&$options['section']==='finance') {render_affiliate_finance($pdo,$allSources,$entries,$from,$to,$options,$now);return;}
        $previous=$compare?analytics_dashboard_load($pdo,$sources,$compare[0],$compare[1],$now):[];
    } catch (\Throwable $error) {
        error_log('ITH analytics dashboard read failed: '.get_class($error));
        render_admin_notice('Reporting data is temporarily unavailable. Check the private configuration and database.','error');
        return;
    }
    if ($affiliate) render_affiliate_overview($entries,$previous,$from,$to,$compare,$options,$now);
    else {
        try { render_analytics_overview($pdo,$entries,$previous,$allSources,$from,$to,$compare,$options,$now); }
        catch (\Throwable $e) { error_log('ITH analytics overview unavailable: '.get_class($e)); render_reporting_overview($entries,$module,$from,$to); }
    }
    if ($affiliate) {
        ?><details class="panel job-fold" id="partner-network-performance"><summary><h2>Partner network performance</h2><span class="job-fold-meta"><?=count(array_filter($entries,static fn($entry)=>!in_array($entry['source'],['tp-finance','tp-payouts'],true)))?> sources</span></summary><div class="job-fold-body"><div class="analytics-grid"><?php foreach ($entries as $entry) if (!in_array($entry['source'],['tp-finance','tp-payouts'],true)) render_analytics_source($entry); ?></div></div></details>
        <h2>Account balances &amp; payments</h2>
        <div class="analytics-grid"><?php foreach ($entries as $entry) if (in_array($entry['source'],['tp-finance','tp-payouts'],true)) render_analytics_source($entry); ?></div><?php
    } else {
        ?><details class="panel job-fold" id="analytics-reports-by-source"><summary><h2>Reports by source</h2><span class="job-fold-meta"><?=count($entries)?> sources</span></summary><div class="job-fold-body"><div class="analytics-grid"><?php
        foreach ($entries as $entry) render_analytics_source($entry);
        ?></div></div></details><?php
    }
    render_analytics_daily($entries,$module); ?>
    <details class="panel report-status"<?php if (array_filter($entries,static fn($entry)=>($entry['last']['status'] ?? '')==='failed')): ?> open<?php endif; ?>>
    <summary>Synchronization status</summary>
    <p class="small-muted">04:00 / 16:00 UTC · Latest attempts across all dates</p>
    <div class="table-scroll"><table><thead><tr><th>Source</th><th>Latest attempt</th><th>Result</th><th>Last completed collection</th></tr></thead><tbody>
    <?php foreach ($entries as $entry): $last=$entry['last']; ?><tr><td><?=escape($entry['label'])?></td>
      <td><?=escape($last?israel_time($last['started_at']):'Not recorded')?><?php if ($last): ?><br><small>Report: <?=escape(admin_date($last['report_date']))?></small><?php endif; ?></td>
      <td><span class="status <?=$last && in_array($last['status'],['failed','running'],true)?'warn':''?>"><?=escape($last?ucfirst($last['status']):'Not collected')?></span><?php if ($last && $last['status']==='failed'): ?><br><small><?=escape($last['error_code'] ?? 'internal')?></small><?php endif; ?></td>
      <td><?=escape(israel_time($entry['last_success']))?></td></tr><?php endforeach; ?>
    </tbody></table></div>
    <?php if ($affiliate && !in_array('cj',array_column($entries,'source'),true)): ?><p class="small-muted">CJ Affiliate is disabled for scheduled collection.</p><?php endif; ?>
    </details>
    <?php
}
