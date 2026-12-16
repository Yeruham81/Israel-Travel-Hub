<?php
declare(strict_types=1);
namespace ITH\Admin;
use PDO;
use DateTimeImmutable;
use DateTimeZone;

function analytics_ai_period_property(array $sources,string $kind): ?string {
    $target=$kind==='gsc-ai-detail-period'?'gsc-ai':(($kind===analytics_page_search_kind()||isset(analytics_query_kinds()[$kind]))?analytics_period_provider($kind):'ga4-detail');
    foreach ($sources as [$source,$property]) if ($source===$target) return $property;
    return null;
}

function analytics_gsc_ai_detail_specs(): array {
    $m=['clicks','impressions'];
    return ['pages'=>['page',$m,500],'countries'=>['country',$m,300],'devices'=>['device',$m,10]];
}
function analytics_gsc_ai_detail_label(string $name,string $value,array $paths): ?string {
    if ($name==='pages') {
        if (!str_starts_with($value,SEO_PUBLIC_ORIGIN.'/')) return null;
        $path=substr($value,strlen(SEO_PUBLIC_ORIGIN));
        return strlen($path)<=160&&isset($paths[$path])&&seo_page_path($path)?$path:null;
    }
    if ($name==='countries') return preg_match('/^[a-z]{3}$/D',$value)?strtoupper($value):null;
    return in_array(strtoupper($value),['DESKTOP','MOBILE','TABLET'],true)?strtoupper($value):null;
}
function analytics_gsc_ai_detail_metrics(array $payload): array {
    $payload=analytics_ga4_detail_metrics($payload,analytics_gsc_ai_detail_specs());
    foreach ($payload['reports'] as $name=>$report) foreach ($report['rows'] as $row) {
        $d=$row['dimension'];
        if (preg_match('/^\(withheld [1-9][0-9]{0,3}\)$/D',$d)) continue;
        if (!match($name){
            'pages'=>seo_page_path($d),
            'countries'=>preg_match('/^[A-Z]{3}$/D',$d)===1,
            'devices'=>in_array($d,['DESKTOP','MOBILE','TABLET'],true)
        }) throw new \RuntimeException('invalid_metrics');
    }
    return $payload;
}
function analytics_gsc_ai_detail_report(string $property,string $from,string $to,string $token,callable $http,?array $paths=null): array {
    analytics_period_key($property,$from,$to,'gsc-ai-detail-period');
    $zone='America/Los_Angeles';
    if ($to<ANALYTICS_GSC_AI_START) return ['timezone'=>$zone,'metrics'=>null];
    $from=max($from,ANALYTICS_GSC_AI_START);$paths??=analytics_content_paths();
    $payload=['version'=>1,'reports'=>[]];$any=false;
    try {
        foreach (analytics_gsc_ai_detail_specs() as $name=>[$dimension,$metrics,$limit]) {
            $body=['startDate'=>$from,'endDate'=>$to,'dimensions'=>[$dimension],'type'=>'web','scope'=>'generativeAi',
                'aggregationType'=>$dimension==='page'?'auto':'byProperty','dataState'=>'final','rowLimit'=>$limit];
            $response=$http('https://www.googleapis.com/webmasters/v3/sites/'.rawurlencode($property).'/searchAnalytics/query',
                ['Content-Type: application/json','Authorization: Bearer '.$token],json_encode($body,JSON_THROW_ON_ERROR));
            if (($response['responseAggregationType']??null)!==($dimension==='page'?'byPage':'byProperty')) throw new \RuntimeException('invalid_metrics');
            $rows=$response['rows']??[];
            if (!is_array($rows)||!array_is_list($rows)||count($rows)>$limit||isset($response['error'])) throw new \RuntimeException('invalid_metrics');
            $report=['timezone'=>$zone,'rowCount'=>count($rows),'thresholded'=>false,'otherRow'=>count($rows)===$limit,'sampled'=>false,'rows'=>[]];
            $seen=[];
            foreach ($rows as $i=>$row) {
                if (!is_array($row)||!is_array($row['keys']??null)||count($row['keys'])!==1||!is_string($row['keys'][0]??null)) throw new \RuntimeException('invalid_metrics');
                $label=analytics_gsc_ai_detail_label($name,$row['keys'][0],$paths);
                if ($label===null||isset($seen[$label])) { $label='(withheld '.($i+1).')';$report['otherRow']=true; }
                $seen[$label]=true;
                $m=analytics_metrics('gsc-ai',array_intersect_key($row,array_flip(analytics_source('gsc-ai'))));
                $report['rows'][]=['dimension'=>$label,'metrics'=>['clicks'=>$m['clicks'],'impressions'=>$m['impressions']]];
            }
            $payload['reports'][$name]=$report;$any=$any||$rows!==[];
        }
        return ['timezone'=>$zone,'metrics'=>$any?analytics_gsc_ai_detail_metrics($payload):null];
    } catch (AnalyticsRemoteError $e) { throw $e; }
      catch (\Throwable $e) { throw new AnalyticsRemoteError('invalid_response'); }
}

function analytics_ai_detail_specs(): array {
    return ['landing'=>[['sessionSource','landingPage'],['sessions','engagedSessions'],500],
        'trend'=>[['sessionSource','date'],['sessions'],2500]];
}
function analytics_ai_detail_requests(string $property,string $from,string $to): array {
    $requests=analytics_ga4_detail_requests($property,$from,$to,analytics_ai_detail_specs());
    $aliases=array_merge(...array_values(analytics_ai_sources()));
    foreach ($requests as &$r) {
        $r['dimensionFilter']=['filter'=>['fieldName'=>'sessionSource','inListFilter'=>['values'=>$aliases,'caseSensitive'=>false]]];
        $r['orderBys']=[['metric'=>['metricName'=>'sessions'],'desc'=>true]];
    }
    unset($r);return $requests;
}
function analytics_ai_detail_date(string $value): ?string {
    if (!preg_match('/^(\d{4})(\d{2})(\d{2})$/D',$value,$m)||!checkdate((int)$m[2],(int)$m[3],(int)$m[1])) return null;
    return $m[1].'-'.$m[2].'-'.$m[3];
}
function analytics_ai_detail_metrics(array $payload): array {
    // Preserve the actual GA4 provider flag separately from local withheld labels.
    $flags=[];
    if (is_array($payload['reports']??null)) foreach ($payload['reports'] as $name=>&$r) if (is_array($r)&&array_key_exists('providerOtherRow',$r)) {
        if (!is_bool($r['providerOtherRow'])) throw new \RuntimeException('invalid_metrics');
        $flags[$name]=$r['providerOtherRow'];unset($r['providerOtherRow']);
    }
    unset($r);
    $payload=analytics_ga4_detail_metrics($payload,analytics_ai_detail_specs());
    foreach ($flags as $name=>$flag) $payload['reports'][$name]['providerOtherRow']=$flag;
    foreach ($payload['reports'] as $name=>$r) foreach ($r['rows'] as $row) {
        $d=$row['dimension'];
        if (preg_match('/^\(withheld [1-9][0-9]{0,3}\)$/D',$d)) continue;
        $parts=explode('|',$d,2);
        if (count($parts)!==2||analytics_ai_provider($parts[0])===null) throw new \RuntimeException('invalid_metrics');
        if ($name==='landing'&&!seo_page_path($parts[1])) throw new \RuntimeException('invalid_metrics');
        if ($name==='trend'&&analytics_ai_detail_date(str_replace('-','',$parts[1]))!==$parts[1]) throw new \RuntimeException('invalid_metrics');
    }
    return $payload;
}
function analytics_ai_detail_report(string $property,string $from,string $to,string $token,callable $http,?array $paths=null): array {
    $requests=analytics_ai_detail_requests($property,$from,$to);
    $response=$http('https://analyticsdata.googleapis.com/v1beta/properties/'.$property.':batchRunReports',
        ['Content-Type: application/json','Authorization: Bearer '.$token],json_encode(['requests'=>$requests],JSON_THROW_ON_ERROR));
    $paths??=analytics_content_paths();$seen=[];
    $r=analytics_ga4_detail_parse($response,analytics_ai_detail_specs(),static function($name,$dims,$i) use ($paths,$from,$to,&$seen) {
        $a=$dims[0]['value']??null;$b=$dims[1]['value']??null;
        if (!is_string($a)||!is_string($b)||analytics_ai_provider($a)===null) return '(withheld '.($i+1).')';
        $label=$name==='landing'?analytics_content_path($b,$paths):analytics_ai_detail_date($b);
        if ($label===null||($name==='landing'&&!seo_page_path($label))||($name==='trend'&&($label<$from||$label>$to))) return '(withheld '.($i+1).')';
        $combined=strtolower($a).'|'.$label;
        if (strlen($combined)>160||isset($seen[$name][$combined])) return '(withheld '.($i+1).')';
        $seen[$name][$combined]=true;return $combined;
    });
    if ($r['metrics']!==null) {
        foreach ($r['metrics']['reports'] as &$report) {
            $report['providerOtherRow']=$report['otherRow'];
            foreach ($report['rows'] as $row) if (str_starts_with($row['dimension'],'(withheld ')) $report['otherRow']=true;
        }
        unset($report);
        $r['metrics']=analytics_ai_detail_metrics($r['metrics']);
    }
    return $r;
}
function analytics_ai_detail_group(?array $report): array {
    $out=[];
    foreach ($report['rows']??[] as $row) {
        $parts=explode('|',$row['dimension'],2);
        if (count($parts)!==2||($provider=analytics_ai_provider($parts[0]))===null) continue;
        foreach ($row['metrics'] as $metric=>$value) $out[$provider][$parts[1]][$metric]=($out[$provider][$parts[1]][$metric]??0)+(float)$value;
    }
    return $out;
}
function render_analytics_gsc_ai_details(PDO $pdo,array $sources,string $from,string $to,?array $compare,?DateTimeImmutable $now=null): void {
    $property=analytics_ai_period_property($sources,'gsc-ai-detail-period');
    $period=$property?analytics_period_ui_read($pdo,$property,$from,$to,'gsc-ai-detail-period'):null;
    $prior=$property&&$compare?analytics_period_ui_read($pdo,$property,$compare[0],$compare[1],'gsc-ai-detail-period'):null;
    if($from<ANALYTICS_GSC_AI_START||($compare&&$compare[0]<ANALYTICS_GSC_AI_START)||!analytics_period_pair_settled($period,$prior,$to,$compare,$now??new DateTimeImmutable('now'),'gsc-ai-detail-period'))$prior=null;
    ?><details class="panel job-fold"><summary><h2>Google AI search breakdowns</h2></summary><div class="job-fold-body">
    <p class="small-muted">Finalized data for the selected dates, from 18 May 2026. Page rows use page aggregation; country and device use property aggregation. Provider returns top rows, not guaranteed exhaustive; do not sum dimensions or add these to organic totals.</p>
    <?php if (!$property): ?><p class="report-no-data">Google AI collection is disabled.</p><?php elseif (!$period): ?><p class="report-no-data">Use Refresh Google AI breakdowns to collect this period.</p><?php elseif ($period['status']==='empty'): ?><p class="report-no-data">No rows reported; not a measured zero.</p><?php else: ?>
    <p class="small-muted">Updated: <?=escape(israel_time($period['collected_at']))?>.</p>
    <?php foreach (['pages'=>'Pages','countries'=>'Countries','devices'=>'Devices'] as $name=>$title):
        $report=$period['metrics']['reports'][$name];$old=$prior['metrics']['reports'][$name]??null;
        $oldRows=[];foreach ($old['rows']??[] as $row) $oldRows[$row['dimension']]=$row['metrics'];
        $rows=$report['rows'];usort($rows,static fn($a,$b)=>(float)$b['metrics']['impressions']<=>(float)$a['metrics']['impressions']);
        ?><details class="analytics-daily"><summary><?=escape($title)?> · <?=escape((string)count($rows))?> rows</summary>
        <?php if (!$rows): ?><p class="report-no-data">No reported rows.</p><?php else: ?><div class="table-scroll"><table><thead><tr><th><?=escape($title)?></th><th>Impressions</th><th>Clicks</th><th>CTR</th><?php if ($compare): ?><th>Prior impressions</th><th>Prior clicks</th><?php endif; ?></tr></thead><tbody>
        <?php foreach ($rows as $row): $d=$row['dimension'];$m=$row['metrics'];$p=$oldRows[$d]??null;
            if (str_starts_with($d,'(withheld ')) continue; ?>
            <tr><td><?php if ($name==='pages'&&isset(analytics_content_paths()[$d])): ?><a href="<?=escape(SEO_PUBLIC_ORIGIN.$d)?>" target="_blank" rel="noopener"><?=escape($d)?></a><?php else: ?><?=escape($d)?><?php endif; ?></td>
            <td><?=escape(analytics_dashboard_number($m['impressions']))?></td><td><?=escape(analytics_dashboard_number($m['clicks']))?></td><td><?=escape((float)$m['impressions']>0?number_format((float)$m['clicks']/(float)$m['impressions']*100,2).'%':'—')?></td>
            <?php if ($compare): ?><td><?=escape(analytics_dashboard_number($p['impressions']??null))?></td><td><?=escape(analytics_dashboard_number($p['clicks']??null))?></td><?php endif; ?></tr>
        <?php endforeach; ?></tbody></table></div><?php endif; ?>
        <?php if ($report['otherRow']): ?><p class="small-muted">Row cap reached or labels withheld.</p><?php endif; ?></details><?php
    endforeach; endif; ?></div></details><?php
}
function render_analytics_ai_referral_details(PDO $pdo,array $sources,string $from,string $to): void {
    $property=analytics_ai_period_property($sources,'ga4-ai-detail-period');
    $period=$property?analytics_period_ui_read($pdo,$property,$from,$to,'ga4-ai-detail-period'):null;
    ?><details class="panel job-fold"><summary><h2>AI referral detail</h2></summary><div class="job-fold-body">
    <p class="small-muted">Recognized sources only. Landing pages are limited to public sitemap paths; omitted dates or rows are not measured zeros.</p>
    <?php if (!$property): ?><p class="report-no-data">Expanded GA4 collection is disabled.</p><?php elseif (!$period): ?><p class="report-no-data">Use Refresh AI referral detail to collect this period.</p><?php elseif ($period['status']==='empty'): ?><p class="report-no-data">No rows reported; not a measured zero.</p><?php else:
        $reports=$period['metrics']['reports'];$landing=analytics_ai_detail_group($reports['landing']);$trend=analytics_ai_detail_group($reports['trend']);
        ?><p class="small-muted">Updated: <?=escape(israel_time($period['collected_at']))?>.<?php if (analytics_content_limited($reports['landing'])||analytics_content_limited($reports['trend'])): ?> Limited rows or provider data-quality flags; reported values only.<?php endif; ?></p>
        <?php if ($trend): $lines=[];$colors=['#1668c4','#16845b','#9843ae','#b36c16','#b13a47','#0e8195','#707070'];$i=0;
            foreach ($trend as $provider=>$values) { $lines[]=['label'=>$provider,'color'=>$colors[$i++%count($colors)],'values'=>[]]; $index=count($lines)-1;$lines[$index]['values']=[];foreach ($values as $date=>$m) $lines[$index]['values'][$date]=$m['sessions']; }
            render_reporting_chart('AI referral sessions by platform',analytics_chart_dates($from,$to),$lines);
        else: ?><p class="report-no-data">No reported daily referral rows.</p><?php endif; ?>
        <details class="analytics-daily"><summary>Landing pages by AI platform</summary>
        <?php if (!$landing): ?><p class="report-no-data">No recognized public landing-page rows.</p><?php else: ?><div class="table-scroll"><table><thead><tr><th>AI platform</th><th>Landing page</th><th>Sessions</th><th>Engagement rate</th></tr></thead><tbody>
        <?php foreach ($landing as $provider=>$pages): uasort($pages,static fn($a,$b)=>$b['sessions']<=>$a['sessions']);foreach ($pages as $path=>$m): ?>
            <tr><td><?=escape($provider)?></td><td><?php if (isset(analytics_content_paths()[$path])): ?><a href="<?=escape(SEO_PUBLIC_ORIGIN.$path)?>" target="_blank" rel="noopener"><?=escape($path)?></a><?php else: ?><?=escape($path)?><?php endif; ?></td><td><?=escape(number_format($m['sessions']))?></td><td><?=escape($m['sessions']>0?number_format($m['engagedSessions']/$m['sessions']*100,1).'%':'—')?></td></tr>
        <?php endforeach;endforeach; ?></tbody></table></div><?php endif; ?></details><?php
    endif; ?></div></details><?php
}
