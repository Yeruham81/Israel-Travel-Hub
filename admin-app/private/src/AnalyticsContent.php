<?php
declare(strict_types=1);
namespace ITH\Admin;
use PDO;
use DateTimeImmutable;
require_once __DIR__.'/SeoInventory.php';

function analytics_content_specs(): array {
    return ['pages'=>['pagePath',['screenPageViews','activeUsers','userEngagementDuration'],500],
        'landing'=>['landingPage',['sessions','engagedSessions'],500],
        'leadPages'=>['pagePath',['eventCount'],500]];
}
function analytics_conversion_specs(): array {
    $m=['sessions','sessionKeyEventRate:generate_lead'];
    return ['conversion'=>[null,$m,1],'channelConversion'=>['sessionDefaultChannelGroup',$m,40],
        'sourceConversion'=>['sessionSourceMedium',$m,250]];
}
function analytics_content_paths(): array {
    static $paths=null;
    if ($paths===null) {
        try { $paths=array_fill_keys(seo_sitemap_paths(seo_webroot()),true); }
        catch (\Throwable $e) { $paths=[]; }
    }
    return $paths;
}
function analytics_content_path(string $value,array $paths): ?string {
    if ($value==='(not set)'||$value==='(other)') return $value;
    $normalized=rtrim($value,'/').'/';
    return isset($paths[$normalized])&&seo_page_path($normalized)?$normalized:null;
}
function analytics_content_metrics(array $payload,string $kind,?array $paths=null): array {
    $specs=$kind==='ga4-content-period'?analytics_content_specs():analytics_conversion_specs();
    $payload=analytics_ga4_detail_metrics($payload,$specs);
    $paths??=analytics_content_paths();
    foreach ($payload['reports'] as $name=>&$report) {
        $seen=[];$counter=0;
        // Reserve all raw labels first so a withheld replacement cannot collide.
        $used=array_fill_keys(array_filter(array_column($report['rows'],'dimension'),'is_string'),true);
        foreach ($report['rows'] as &$row) {
            $d=$row['dimension'];if ($d===null) continue;
            if (preg_match('/^\(withheld [1-9][0-9]{0,3}\)$/D',$d)) continue;
            $safe=$kind==='ga4-content-period'?analytics_content_path($d,$paths):
                ($name==='sourceConversion'?analytics_acquisition_label('sources',$d):$d);
            // Keep duplicate path variants distinct until display; never add active users.
            if ($safe!==null&&!isset($seen[$safe])) { $row['dimension']=$safe;$seen[$safe]=true;continue; }
            do { $replacement='(withheld '.(++$counter).')'; } while(isset($used[$replacement]));
            $used[$replacement]=true;$row['dimension']=$replacement;
        }
        unset($row);
    }
    unset($report);
    return analytics_ga4_detail_metrics($payload,$specs);
}
function analytics_content_report(string $kind,string $property,string $from,string $to,string $token,callable $http,?array $paths=null): array {
    $specs=$kind==='ga4-content-period'?analytics_content_specs():analytics_conversion_specs();
    $requests=analytics_ga4_detail_requests($property,$from,$to,$specs);
    $i=0;
    foreach ($specs as $name=>[$dim,$metrics,$limit]) {
        if ($dim!==null) $requests[$i]['orderBys']=[['metric'=>['metricName'=>$metrics[0]],'desc'=>true],['dimension'=>['dimensionName'=>$dim]]];
        if ($name==='leadPages') $requests[$i]['dimensionFilter']=['filter'=>['fieldName'=>'eventName','stringFilter'=>['matchType'=>'EXACT','value'=>'generate_lead','caseSensitive'=>true]]];
        $i++;
    }
    $response=$http('https://analyticsdata.googleapis.com/v1beta/properties/'.$property.':batchRunReports',
        ['Content-Type: application/json','Authorization: Bearer '.$token],json_encode(['requests'=>$requests],JSON_THROW_ON_ERROR));
    $seen=[];
    $normalize=$kind==='ga4-conv-period'?static function($name,$dims,$i) use (&$seen) {
        $raw=$dims[0]['value']??null;
        if (!is_string($raw)||$raw===''||!preg_match('//u',$raw)) throw new RuntimeException('invalid_metrics');
        $label=$name==='sourceConversion'?analytics_acquisition_label('sources',$raw):$raw;
        if ($label===null||strlen($label)>160||preg_match('/[\x00-\x1f\x7f]/',$label)||str_starts_with($label,'(withheld ')||isset($seen[$name][$label])) return '(withheld '.($i+1).')';
        $seen[$name][$label]=true;return $label;
    }:null;
    try {
        $r=analytics_ga4_detail_parse($response,$specs,$normalize);
        if ($r['metrics']!==null) $r['metrics']=analytics_content_metrics($r['metrics'],$kind,$paths);
        return $r;
    } catch (AnalyticsRemoteError $e) {
        if ($kind==='ga4-conv-period'&&$e->getMessage()==='invalid_response') throw new AnalyticsRemoteError('invalid_response_conversion');
        throw $e;
    } catch (\Throwable $e) { throw new AnalyticsRemoteError($kind==='ga4-conv-period'?'invalid_response_conversion':'invalid_response'); }
}
function analytics_report_withheld_count(array $r): int {
    return count(array_filter($r['rows']??[],static fn($row)=>is_string($row['dimension']??null)&&preg_match('/^\(withheld [1-9][0-9]{0,3}\)$/D',$row['dimension'])));
}
function analytics_content_limited(array $report): bool {
    return $report['thresholded']||$report['otherRow']||$report['sampled']||$report['rowCount']!==count($report['rows'])||analytics_report_withheld_count($report)>0;
}
function analytics_content_inbox(PDO $pdo,string $from,string $to,array $paths): array {
    $zone=new \DateTimeZone('Asia/Jerusalem');$utc=new \DateTimeZone('UTC');
    $a=(new DateTimeImmutable($from,$zone))->setTimezone($utc)->format('Y-m-d H:i:s');
    $b=(new DateTimeImmutable($to,$zone))->modify('+1 day')->setTimezone($utc)->format('Y-m-d H:i:s');
    $q=$pdo->prepare('SELECT kind,source_path,COUNT(*) AS n FROM admin_enquiries WHERE received_at>=? AND received_at<? GROUP BY kind,source_path');
    $q->execute([$a,$b]);$out=['total'=>0,'kinds'=>[],'pages'=>[],'unattributed'=>0];
    while ($r=$q->fetch(PDO::FETCH_ASSOC)) {
        $n=(int)$r['n'];$out['total']+=$n;$out['kinds'][$r['kind']]=($out['kinds'][$r['kind']]??0)+$n;
        $path=analytics_content_path((string)$r['source_path'],$paths);
        if ($path===null||!isset($paths[$path])) $out['unattributed']+=$n;
        else $out['pages'][$path]=($out['pages'][$path]??0)+$n;
    }
    arsort($out['pages']);return $out;
}
function analytics_content_groups(array $report,array $paths): array {
    $groups=[];
    foreach ($report['rows'] as $row) {
        $p=$row['dimension'];$group=isset($paths[$p])?seo_category($p):'other';
        $groups[$group]=($groups[$group]??0)+(float)$row['metrics']['screenPageViews'];
    }
    arsort($groups);return $groups;
}
function analytics_content_rate(?array $row): ?string {
    if ($row===null||!isset($row['metrics']['sessions'])||(float)$row['metrics']['sessions']<=0) return null;
    return number_format((float)$row['metrics']['sessionKeyEventRate:generate_lead']*100,2,'.','');
}
function render_analytics_content_table(string $title,?array $report,array $labels,array $paths=[],?array $inbox=null): void {
    ?><section class="panel analytics-breakdown"><div class="panel-heading"><h2><?=escape($title)?></h2></div>
    <?php if (!$report): ?><p class="report-no-data">No saved report for this period.</p><?php else: ?>
    <?php if (analytics_content_limited($report)): ?><p class="small-muted">Provider limitation or row cap: <?=escape((string)count($report['rows']))?> / <?=escape((string)$report['rowCount'])?> rows.</p><?php endif; ?>
    <div class="table-scroll analytics-breakdown-table"><table><thead><tr><th>Segment</th><?php foreach ($labels as $label): ?><th><?=escape($label)?></th><?php endforeach; ?><?php if ($inbox!==null): ?><th>Stored enquiries</th><?php endif; ?></tr></thead><tbody>
    <?php foreach ($report['rows'] as $row): $p=$row['dimension'];
        if ($p===null||str_starts_with($p,'(withheld ')) continue; ?>
    <tr><td><?php if (isset($paths[$p])): ?><a href="<?=escape(SEO_PUBLIC_ORIGIN.$p)?>" target="_blank" rel="noopener"><?=escape($p)?></a><?php else: ?><?=escape($p)?><?php endif; ?></td>
    <?php foreach ($labels as $key=>$label): $value=$row['metrics'][$key]??null;
        if ($key==='sessionKeyEventRate:generate_lead') $value=analytics_content_rate($row)!==null?analytics_content_rate($row).'%':null; ?>
        <td><?=escape(analytics_dashboard_number($value))?></td><?php endforeach; ?>
    <?php if ($inbox!==null): ?><td><?=isset($paths[$p])?escape((string)($inbox[$p]??0)):'—'?></td><?php endif; ?></tr>
    <?php endforeach; ?></tbody></table></div><?php if (!$report['rows']): ?><p class="report-no-data">No reported rows.</p><?php endif; endif; ?></section><?php
}
function render_analytics_content(PDO $pdo,array $sources,string $from,string $to,?array $compare,string $section,DateTimeImmutable $now): void {
    $property=null;foreach ($sources as [$source,$key]) if ($source==='ga4-detail') $property=$key;
    $paths=analytics_content_paths();$inbox=analytics_content_inbox($pdo,$from,$to,$paths);
    $base=$property?analytics_period_read($pdo,$property,$from,$to):null;
    $kind=$section==='content'?'ga4-content-period':'ga4-conv-period';
    $report=$property?analytics_period_read($pdo,$property,$from,$to,$kind):null;
    $previous=$property&&$compare?analytics_period_read($pdo,$property,$compare[0],$compare[1],$kind):null;
    $r=$report['metrics']['reports']??[];
    ?><p class="small-muted">Selected period: <?=escape(admin_date($from).' – '.admin_date($to))?> · GA4 report updated: <?=escape($report?israel_time($report['collected_at']):'not collected')?></p>
    <?php if (!$property): ?><p class="small-muted">Expanded GA4 collection is disabled. Stored enquiries remain available.</p><?php endif;
    if ($section==='content'): ?>
    <div class="analytics-breakdown-grid"><?php
    render_analytics_content_table('Page performance',$r['pages']??null,['screenPageViews'=>'Views','activeUsers'=>'Active users','userEngagementDuration'=>'Engagement (seconds)'],$paths,$inbox['pages']);
    render_analytics_content_table('Landing pages',$r['landing']??null,['sessions'=>'Sessions','engagedSessions'=>'Engaged sessions'],$paths);
    render_analytics_content_table('GA4 lead events by page',$r['leadPages']??null,['eventCount'=>'Measured lead events'],$paths);
    ?><section class="panel analytics-breakdown"><div class="panel-heading"><h2>Content groups · views</h2><a href="/admin/?page=seo">SEO</a></div>
    <?php if (isset($r['pages'])): $groups=analytics_content_groups($r['pages'],$paths); ?><dl class="analytics-metrics"><?php foreach ($groups as $group=>$value): ?><div><dt><?=escape($group==='other'?'Other / withheld':seo_category_label($group))?></dt><dd><?=escape(number_format($value))?></dd></div><?php endforeach; ?></dl>
    <p class="small-muted">Totals cover returned page rows only. Active users are not summed across pages.</p><?php else: ?><p class="report-no-data">No saved page report.</p><?php endif; ?></section>
    <section class="panel analytics-breakdown"><h2>Stored enquiries by source page</h2><div class="table-scroll"><table><thead><tr><th>Page</th><th>Enquiries</th></tr></thead><tbody><?php foreach ($inbox['pages'] as $path=>$n): ?><tr><td><a href="<?=escape(SEO_PUBLIC_ORIGIN.$path)?>" target="_blank" rel="noopener"><?=escape($path)?></a></td><td><?=escape((string)$n)?></td></tr><?php endforeach; ?><tr><td>Unknown / outside current sitemap</td><td><?=escape((string)$inbox['unattributed'])?></td></tr></tbody></table></div></section></div>
    <?php else:
        $events=analytics_overview_period_metrics($base);
        $row=$r['conversion']['rows'][0]??null;$rate=analytics_content_rate($row);
        $old=$previous['metrics']['reports']['conversion']??null;
        $settled=$to<$now->setTimezone(new \DateTimeZone('Asia/Jerusalem'))->modify('-2 days')->format('Y-m-d');
        $delta=$settled&&isset($r['conversion'])&&$old&&!analytics_content_limited($r['conversion'])&&!analytics_content_limited($old)?analytics_overview_delta($rate,analytics_content_rate($old['rows'][0]??null),true):null;
        ?><div class="report-kpis"><?php foreach (['Stored enquiries'=>(string)$inbox['total'],'GA4 measured leads'=>$events['generate_lead']??null,'Floating contact clicks'=>$events['floating_contact_click']??null,'GA4 lead session rate'=>$rate===null?null:$rate.'%'] as $label=>$value): ?>
        <div class="report-kpi"><div class="kpi-label"><?=escape($label)?></div><strong class="kpi-number"><?=escape(analytics_dashboard_number($value))?></strong><?php if ($label==='GA4 lead session rate'&&$delta!==null): ?><span class="analytics-delta"><?=escape($delta)?></span><?php endif; ?></div><?php endforeach; ?></div>
        <p class="small-muted">GA4 lead session rate is the provider's percentage of sessions with generate_lead registered as a key event. It is not inbox enquiries divided by GA4 sessions. Consent, registration date and delivery can cause differences. Stored inbox counts include only retained records.</p>
        <div class="analytics-breakdown-grid"><section class="panel analytics-breakdown"><h2>Enquiries by type</h2><dl class="analytics-metrics"><?php foreach (['contact','transfer','driver','shore'] as $key): ?><div><dt><?=escape(ucfirst($key))?></dt><dd><?=escape((string)($inbox['kinds'][$key]??0))?></dd></div><?php endforeach; ?></dl></section>
        <?php foreach (['channelConversion'=>'Lead session rate by channel','sourceConversion'=>'Lead session rate by source / medium'] as $key=>$title) render_analytics_content_table($title,$r[$key]??null,['sessions'=>'Sessions','sessionKeyEventRate:generate_lead'=>'Lead session rate']); ?></div>
        <?php if (isset($r['conversion'])&&analytics_content_limited($r['conversion'])): ?><p class="small-muted">Provider quality limitation: conversion comparison unavailable.</p><?php endif;
    endif;
}
