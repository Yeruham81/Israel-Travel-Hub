<?php
declare(strict_types=1);
namespace ITH\Admin;
use PDO;
use DateTimeImmutable;
use DateTimeZone;

// Explicit known hosts and UTM aliases. Never infer AI referrals from generic
// search engine traffic, e.g. Google AI Overviews or Bing organic results.
function analytics_ai_sources(): array {
    return [
        'ChatGPT'=>['chatgpt','chatgpt.com','chat.openai.com'],
        'Perplexity'=>['perplexity','perplexity.ai','www.perplexity.ai'],
        'Claude'=>['claude','claude.ai','www.claude.ai'],
        'Gemini'=>['gemini','gemini.google.com'],
        'Microsoft Copilot'=>['copilot','copilot.microsoft.com'],
        'Grok'=>['grok','grok.com','www.grok.com'],
        'DeepSeek'=>['deepseek','chat.deepseek.com'],
    ];
}
function analytics_ai_provider(string $source): ?string {
    foreach (analytics_ai_sources() as $provider=>$aliases) if (in_array(strtolower($source),$aliases,true)) return $provider;
    return null;
}
function analytics_ai_specs(): array {
    return ['aiTraffic'=>['sessionSource',['sessions','screenPageViews','engagedSessions'],100],
        'aiConversions'=>['sessionSource',['sessions','sessionKeyEventRate:generate_lead'],100]];
}
function analytics_ai_requests(string $property,string $from,string $to): array {
    $requests=analytics_ga4_detail_requests($property,$from,$to,analytics_ai_specs());
    $aliases=array_merge(...array_values(analytics_ai_sources()));
    foreach ($requests as &$r) {
        $r['dimensionFilter']=['filter'=>['fieldName'=>'sessionSource','inListFilter'=>['values'=>$aliases,'caseSensitive'=>false]]];
        $r['orderBys']=[['metric'=>['metricName'=>'sessions'],'desc'=>true],['dimension'=>['dimensionName'=>'sessionSource']]];
    }
    unset($r);return $requests;
}
function analytics_ai_metrics(array $payload): array {
    $payload=analytics_ga4_detail_metrics($payload,analytics_ai_specs());
    foreach ($payload['reports'] as $report) foreach ($report['rows'] as $row) {
        if (analytics_ai_provider($row['dimension'])===null&&!in_array($row['dimension'],['(other)','(not set)'],true))
            throw new \RuntimeException('invalid_metrics');
    }
    return $payload;
}
function analytics_ai_report(string $property,string $from,string $to,string $token,callable $http): array {
    $requests=analytics_ai_requests($property,$from,$to);
    $response=$http('https://analyticsdata.googleapis.com/v1beta/properties/'.$property.':batchRunReports',
        ['Content-Type: application/json','Authorization: Bearer '.$token],json_encode(['requests'=>$requests],JSON_THROW_ON_ERROR));
    $r=analytics_ga4_detail_parse($response,analytics_ai_specs());
    if ($r['metrics']!==null) $r['metrics']=analytics_ai_metrics($r['metrics']);
    return $r;
}
function analytics_ai_summary(?array $traffic,?array $conversions): array {
    $groups=[];$limited=$traffic===null||analytics_content_limited($traffic);
    foreach ($traffic['rows']??[] as $row) {
        $provider=analytics_ai_provider($row['dimension']);
        if ($provider===null) {$limited=true;continue;}
        $m=$row['metrics'];
        $groups[$provider]??=['sessions'=>0.0,'views'=>0.0,'engaged'=>0.0,'conversionSessions'=>0.0,'weightedRate'=>0.0,'conversionSeen'=>[],'trafficSeen'=>[]];
        $groups[$provider]['sessions']+=(float)$m['sessions'];
        $groups[$provider]['views']+=(float)$m['screenPageViews'];
        $groups[$provider]['engaged']+=(float)$m['engagedSessions'];
        $groups[$provider]['trafficSeen'][$row['dimension']]=(float)$m['sessions'];
    }
    $conversionLimited=$conversions===null||analytics_content_limited($conversions);
    foreach ($conversions['rows']??[] as $row) {
        $provider=analytics_ai_provider($row['dimension']);
        if ($provider===null||!isset($groups[$provider])) {$conversionLimited=true;continue;}
        $m=$row['metrics'];$sessions=(float)$m['sessions'];
        $groups[$provider]['conversionSessions']+=$sessions;
        $groups[$provider]['weightedRate']+=$sessions*(float)$m['sessionKeyEventRate:generate_lead'];
        $groups[$provider]['conversionSeen'][$row['dimension']]=$sessions;
    }
    foreach ($groups as &$g) {
        $trafficKeys=$g['trafficSeen'];$conversionKeys=$g['conversionSeen'];ksort($trafficKeys);ksort($conversionKeys);
        $g['rate']=!$limited&&!$conversionLimited&&$trafficKeys===$conversionKeys&&$g['conversionSessions']>0
            ?$g['weightedRate']/$g['conversionSessions']*100:null;
        unset($g['trafficSeen'],$g['conversionSeen'],$g['weightedRate'],$g['conversionSessions']);
    }
    unset($g);
    uasort($groups,static fn($a,$b)=>$b['sessions']<=>$a['sessions']);
    return ['groups'=>$groups,'limited'=>$limited,'conversionLimited'=>$conversionLimited,
        'sessions'=>array_sum(array_column($groups,'sessions'))];
}
function analytics_search_metrics(?array $entry): array {
    $t=$entry['summary']['totals']??[];
    $clicks=isset($t['clicks'])?(string)$t['clicks']:null;
    $impressions=isset($t['impressions'])?(string)$t['impressions']:null;
    return ['clicks'=>$clicks,'impressions'=>$impressions,
        'ctr'=>$clicks!==null&&$impressions!==null&&(float)$impressions>0?number_format((float)$clicks/(float)$impressions*100,2,'.',''):null,
        'position'=>isset($t['position'])?(string)$t['position']:null];
}
function analytics_search_series(array $entry,string $metric,string $label,string $color): array {
    if ($metric!=='ctr') return analytics_chart_series($entry,$metric,$label,$color);
    $values=[];
    foreach ($entry['summary']['daily'] as $day=>$m) if (isset($m['clicks'],$m['impressions'])&&(float)$m['impressions']>0)
        $values[$day]=(float)$m['clicks']/(float)$m['impressions']*100;
    return ['label'=>$label,'color'=>$color,'values'=>$values];
}
function render_analytics_search(PDO $pdo,array $sources,string $from,string $to,?array $compare,DateTimeImmutable $now): void {
    $search=array_values(array_filter($sources,static fn($s)=>in_array($s[0],['gsc','bing'],true)));
    $entries=analytics_dashboard_load($pdo,$search,$from,$to,$now);
    $previous=$compare?analytics_dashboard_load($pdo,$search,$compare[0],$compare[1],$now):[];
    $dates=analytics_chart_dates($from,$to);
    $settled=$to<$now->setTimezone(new DateTimeZone('Asia/Jerusalem'))->modify('-2 days')->format('Y-m-d');
    ?><section class="panel"><div class="panel-heading"><h2>Organic search performance</h2><a href="/admin/?page=seo">Open SEO</a></div>
    <p class="small-muted">Selected period: <?=escape(admin_date($from).' – '.admin_date($to))?><?php if ($compare): ?> · Comparison: <?=escape(admin_date($compare[0]).' – '.admin_date($compare[1]))?><?php endif; ?>. Provider-local dates; empty reports are not measured zeros.</p>
    <?php if (!$entries): ?><p class="report-no-data">No enabled search providers.</p><?php endif; ?>
    <div class="report-kpis"><?php foreach ($entries as $entry):
        $m=analytics_search_metrics($entry);$old=analytics_overview_entry($previous,$entry['source']);$p=analytics_search_metrics($old);
        $complete=$settled&&$compare&&analytics_overview_complete($entry,count($dates))&&analytics_overview_complete($old,count($dates));
        foreach (['clicks'=>'Clicks','impressions'=>'Impressions','ctr'=>'CTR','position'=>'Avg. position'] as $key=>$label):
            if ($key==='position'&&$entry['source']==='bing') continue;
            $value=$m[$key];$delta=$complete?analytics_overview_delta($value,$p[$key],$key==='ctr'||$key==='position'):null;
            if ($key==='position'&&$delta!==null) $delta=str_replace(' pp',' positions',$delta);
            ?><div class="report-kpi"><div class="kpi-source"><?=escape($entry['label'])?></div><div class="kpi-label"><?=escape($label)?></div><strong class="kpi-number"><?=escape(analytics_dashboard_number($value).($key==='ctr'&&$value!==null?'%':''))?></strong><?php if ($delta!==null): ?><span class="analytics-delta"><?=escape($delta)?></span><?php endif; ?><span class="kpi-coverage"><?=escape((string)$entry['summary']['data'])?>/<?=escape((string)count($dates))?> days with data</span></div><?php
        endforeach;
    endforeach; ?></div>
    <p class="small-muted">CTR uses total reported clicks / impressions, not a mean of daily percentages. Bing position is not available in the current stored reports.<?php if ($compare&&!$settled): ?> Recent comparisons withheld.<?php endif; ?></p>
    </section><div class="report-charts"><?php
    foreach (['clicks'=>'Search clicks','impressions'=>'Search impressions','ctr'=>'Search CTR (%)','position'=>'Google average position'] as $metric=>$title) {
        $lines=[];
        foreach ($entries as $entry) {
            if ($metric==='position'&&$entry['source']!=='gsc') continue;
            $label=$entry['source']==='gsc'?'Google':'Bing';$color=$entry['source']==='gsc'?'#1668c4':'#16845b';
            $lines[]=analytics_search_series($entry,$metric,$label,$color);
            $old=analytics_overview_entry($previous,$entry['source']);
            if ($compare&&$old) {
                $line=analytics_search_series($old,$metric,$label.' · comparison',$color);
                $aligned=[];$oldDates=analytics_chart_dates($compare[0],$compare[1]);
                foreach ($dates as $i=>$day) if (isset($oldDates[$i],$line['values'][$oldDates[$i]])) $aligned[$day]=$line['values'][$oldDates[$i]];
                $line['values']=$aligned;$line['dash']=true;$lines[]=$line;
            }
        }
        if ($lines) render_reporting_chart($title,$dates,$lines);
    }
    ?></div><?php
    render_analytics_gsc_ai($pdo,$sources,$from,$to,$compare,$now,$entries,$settled);
    render_analytics_gsc_ai_details($pdo,$sources,$from,$to,$compare);
    $property=null;foreach ($sources as [$source,$key]) if ($source==='ga4-detail') $property=$key;
    $period=$property?analytics_period_read($pdo,$property,$from,$to,'ga4-ai-period'):null;
    $prior=$property&&$compare?analytics_period_read($pdo,$property,$compare[0],$compare[1],'ga4-ai-period'):null;
    $r=$period['metrics']['reports']??[];$p=$prior['metrics']['reports']??[];
    $ai=analytics_ai_summary($r['aiTraffic']??null,$r['aiConversions']??null);
    $old=analytics_ai_summary($p['aiTraffic']??null,$p['aiConversions']??null);
    $core=$property?analytics_period_read($pdo,$property,$from,$to):null;
    $share=analytics_ai_session_share($ai,$core,$period);
    ?><section class="panel analytics-breakdown"><div class="panel-heading"><h2>AI referral traffic</h2></div>
    <p class="small-muted">GA4 sessions attributed to recognized AI source hosts or explicit UTM source aliases. This measures recorded visits, not citations, mentions, rankings, or AI search impressions.</p>
    <?php if (!$property): ?><p class="report-no-data">Expanded GA4 collection is disabled.</p>
    <?php elseif (!$period): ?><p class="report-no-data">No saved AI referral report for this period. Use Refresh AI referrals.</p>
    <?php elseif ($period['status']==='empty'): ?><p class="report-no-data">No AI referral rows reported for this period; not a measured zero.</p>
    <?php else: ?>
    <p class="small-muted">Updated: <?=escape(israel_time($period['collected_at']))?><?php if ($ai['limited']||$ai['conversionLimited']): ?> · Provider limitations or incomplete rows; comparisons / conversion rates may be unavailable<?php endif; ?>.</p>
    <div class="report-kpis"><div class="report-kpi"><div class="kpi-label">Recorded AI sessions</div><strong class="kpi-number"><?=escape($ai['groups']?number_format($ai['sessions']):'—')?></strong><span class="kpi-coverage">Recognized sources only</span></div><div class="report-kpi"><div class="kpi-label">Share of recorded sessions</div><strong class="kpi-number"><?=escape($share??'—')?></strong><span class="kpi-coverage">Same-period GA4 report</span></div><div class="report-kpi"><div class="kpi-label">AI platforms with rows</div><strong class="kpi-number"><?=escape((string)count($ai['groups']))?></strong></div></div>
    <div class="table-scroll analytics-breakdown-table"><table><thead><tr><th>AI platform</th><th>Sessions</th><th>Views</th><th>Engagement rate</th><th>Lead session rate</th><?php if ($compare): ?><th>Session change</th><?php endif; ?></tr></thead><tbody>
    <?php foreach ($ai['groups'] as $name=>$g):
        $delta=$settled&&!$ai['limited']&&!$old['limited']?analytics_overview_delta((string)$g['sessions'],isset($old['groups'][$name])?(string)$old['groups'][$name]['sessions']:null):null; ?>
        <tr><td><?=escape($name)?></td><td><?=escape(number_format($g['sessions']))?></td><td><?=escape(number_format($g['views']))?></td><td><?=escape($g['sessions']>0?number_format($g['engaged']/$g['sessions']*100,1).'%':'—')?></td><td><?=escape($g['rate']!==null?number_format($g['rate'],2).'%':'—')?></td><?php if ($compare): ?><td><?=escape($delta??'—')?></td><?php endif; ?></tr>
    <?php endforeach; ?></tbody></table></div><?php endif; ?>
    <p class="small-muted">Direct / unattributed traffic, AI features inside ordinary search engines, and visits without analytics consent are not counted here. No dedicated AI citation provider is connected. GA4 key-event registration is required for conversion rates.</p></section><?php
    render_analytics_ai_referral_details($pdo,$sources,$from,$to);
}

/** Only compute a share using complete, compatible GA4 reports for the same period. */
function analytics_ai_session_share(array $ai,?array $core,?array $period): ?string {
    $r=$core['metrics']['reports']['overview']??null;
    if ($ai['limited']||!$r||analytics_content_limited($r)||!$period||($core['source_timezone']??null)!==($period['source_timezone']??null)) return null;
    $total=(float)($r['rows'][0]['metrics']['sessions']??0);
    if ($total<=0||$ai['sessions']>$total) return null;
    return number_format($ai['sessions']/$total*100,2,'.','').'%';
}

function render_analytics_gsc_ai(PDO $pdo,array $sources,string $from,string $to,?array $compare,DateTimeImmutable $now,array $ordinary,bool $settled): void {
    $configured=array_values(array_filter($sources,static fn($s)=>$s[0]==='gsc-ai'));
    $entry=analytics_dashboard_load($pdo,$configured,$from,$to,$now)[0]??null;
    $prior=$compare?(analytics_dashboard_load($pdo,$configured,$compare[0],$compare[1],$now)[0]??null):null;
    $dates=analytics_chart_dates($from,$to);
    $google=analytics_overview_entry($ordinary,'gsc');
    ?><section class="panel"><div class="panel-heading"><h2>Google generative AI search performance</h2></div>
    <p class="small-muted">Search Console web search only · AI Overviews and AI Mode combined. Included in ordinary Google Search totals; not standalone Gemini. Data available from 18 May 2026.</p>
    <?php if (!$configured): ?><p class="report-no-data">Google AI collection is not enabled.</p>
    <?php elseif (!$entry): ?><p class="report-no-data">Selected dates precede available AI reporting.</p>
    <?php else:
        $m=analytics_search_metrics($entry);$p=analytics_search_metrics($prior);
        $complete=$settled&&$compare&&analytics_overview_complete($entry,count($dates))&&analytics_overview_complete($prior,count($dates));
        $share=null;$all=analytics_search_metrics($google);
        if ($settled&&analytics_overview_complete($entry,count($dates))&&analytics_overview_complete($google,count($dates))
            &&(float)$all['impressions']>0&&(float)$m['impressions']<=(float)$all['impressions']) {
            $share=number_format((float)$m['impressions']/(float)$all['impressions']*100,2,'.','').'%';
        }
        ?><div class="report-kpis"><?php foreach (['impressions'=>'AI impressions','clicks'=>'AI clicks','ctr'=>'AI CTR'] as $key=>$label):
            $value=$m[$key];$delta=$complete?analytics_overview_delta($value,$p[$key],$key==='ctr'):null; ?>
            <div class="report-kpi"><div class="kpi-label"><?=escape($label)?></div><strong class="kpi-number"><?=escape(analytics_dashboard_number($value).($key==='ctr'&&$value!==null?'%':''))?></strong><?php if ($delta!==null): ?><span class="analytics-delta"><?=escape($delta)?></span><?php endif; ?></div>
        <?php endforeach; ?><div class="report-kpi"><div class="kpi-label">Share of Google impressions</div><strong class="kpi-number"><?=escape($share??'—')?></strong></div></div>
        <p class="small-muted"><?=escape((string)$entry['summary']['data'])?> / <?=escape((string)$entry['summary']['days'])?> eligible days with data · <?=escape((string)$entry['summary']['empty'])?> empty · <?=escape((string)$entry['summary']['missing'])?> missing. Empty is not a measured zero. Shares and changes require complete settled coverage.</p>
        <?php if ($entry['summary']['data']): ?><div class="report-charts"><?php foreach (['impressions'=>'AI impressions','clicks'=>'AI clicks','ctr'=>'AI CTR (%)'] as $metric=>$title) {
            $lines=[analytics_search_series($entry,$metric,'Google AI','#1668c4')];
            if ($compare&&$prior) {
                $line=analytics_search_series($prior,$metric,'Comparison','#1668c4');$aligned=[];
                $oldDates=analytics_chart_dates($compare[0],$compare[1]);
                foreach ($dates as $i=>$day) if (isset($oldDates[$i],$line['values'][$oldDates[$i]])) $aligned[$day]=$line['values'][$oldDates[$i]];
                $line['values']=$aligned;$line['dash']=true;$lines[]=$line;
            }
            render_reporting_chart($title,$dates,$lines);
        } ?></div><?php endif; ?>
    <?php endif; ?></section><?php
}
