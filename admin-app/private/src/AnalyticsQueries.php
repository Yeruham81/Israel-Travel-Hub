<?php
declare(strict_types=1);
namespace ITH\Admin;
use PDO;
use DateTimeImmutable;
use DateTimeZone;
use RuntimeException;

function analytics_query_kinds(): array {
    return ['gsc-query-period'=>'Google queries','gsc-query-pages-period'=>'Google query pages','gsc-brand-period'=>'Google brand classification','bing-query-period'=>'Bing queries'];
}
function analytics_page_search_kind(): string { return 'gsc-page-period'; }
function analytics_period_supported(string $kind): bool {
    return $kind===analytics_page_search_kind()||isset(analytics_query_kinds()[$kind])||in_array($kind,['ga4-period','ga4-acq-period','ga4-content-period','ga4-conv-period','ga4-ai-period','ga4-ai-detail-period','gsc-ai-detail-period'],true);
}
function analytics_period_provider(string $kind): string {
    return $kind==='bing-query-period'?'bing':(($kind==='gsc-ai-detail-period'||$kind===analytics_page_search_kind()||isset(analytics_query_kinds()[$kind]))?'gsc':'ga4');
}
function analytics_query_spec(string $kind): array {
    return match($kind) {
        'gsc-page-period'=>['searchPages',['page'],1000],
        'gsc-query-period'=>['queries',['query'],500],
        'gsc-query-pages-period'=>['queryPages',['query','page'],1000],
        'gsc-brand-period'=>['brand',['brandedClassification'],2],
        'bing-query-period'=>['bingQueries',['query'],500],
        default=>throw new RuntimeException('unsupported_source'),
    };
}
function analytics_query_valid_label(mixed $value): bool {
    return is_string($value)&&trim($value)!==''&&strlen($value)<=2048&&!preg_match('/[\x00-\x1f\x7f]/',$value)&&preg_match('//u',$value)===1;
}
function analytics_query_metrics(string $kind,array $payload): array {
    [$name,,$limit]=analytics_query_spec($kind);
    $r=$payload['reports'][$name]??null;
    if (($payload['version']??null)!==1||!is_array($payload['reports']??null)||count($payload['reports'])!==1||!is_array($r)
        ||!is_array($r['rows']??null)||!array_is_list($r['rows'])||count($r['rows'])>$limit
        ||!is_int($r['rowCount']??null)||$r['rowCount']<count($r['rows'])||$r['rowCount']>100000
        ||!is_bool($r['otherRow']??null)||($r['thresholded']??null)!==false||($r['sampled']??null)!==false) throw new RuntimeException('invalid_metrics');
    if ($kind==='bing-query-period') {
        $day=$r['providerDate']??null;
        if (!is_string($day)||!preg_match('/^\d{4}-\d{2}-\d{2}$/D',$day)||!checkdate((int)substr($day,5,2),(int)substr($day,8,2),(int)substr($day,0,4))) throw new RuntimeException('invalid_metrics');
        foreach (['excludedRows','duplicateRows'] as $flag) if (isset($r[$flag])&&(!is_int($r[$flag])||$r[$flag]<0||$r[$flag]>$r['rowCount'])) throw new RuntimeException('invalid_metrics');
        if (isset($r['rowCap'])&&!is_bool($r['rowCap'])) throw new RuntimeException('invalid_metrics');
        if (($r['excludedRows']??0)+($r['duplicateRows']??0)+count($r['rows'])>$r['rowCount']) throw new RuntimeException('invalid_metrics');
    } elseif (isset($r['providerDate'])) throw new RuntimeException('invalid_metrics');
    $rows=[];$seen=[];
    foreach ($r['rows'] as $row) {
        $d=$row['dimension']??null;$page=$row['page']??null;
        if (!analytics_query_valid_label($d)||($kind==='gsc-page-period'&&!seo_page_path($d)&&!preg_match('/^\(withheld [1-9][0-9]{0,3}\)$/D',$d))||($kind==='gsc-brand-period'&&!in_array($d,['BRANDED','NON_BRANDED'],true))
            ||($kind==='gsc-query-pages-period'?(!is_string($page)||strlen($page)>160||!seo_page_path($page)):$page!==null)) throw new RuntimeException('invalid_metrics');
        $key=hash('sha256',json_encode([$d,$page],JSON_THROW_ON_ERROR));
        if (isset($seen[$key])) throw new RuntimeException('invalid_metrics');
        $seen[$key]=true;
        $m=analytics_metrics('gsc',$row['metrics']??[]);
        if ((float)$m['clicks']>(float)$m['impressions']) throw new RuntimeException('invalid_metrics');
        $rows[]=['dimension'=>$d,'metrics'=>$m]+($page!==null?['page'=>$page]:[]);
    }
    $r['rows']=$rows;
    return ['version'=>1,'reports'=>[$name=>$r]];
}
function analytics_query_payload(string $kind,array $rows,int $count,bool $limited,?string $day=null): array {
    [$name]=analytics_query_spec($kind);
    $r=['rowCount'=>$count,'otherRow'=>$limited,'thresholded'=>false,'sampled'=>false,'rows'=>$rows];
    if ($day!==null) $r['providerDate']=$day;
    return analytics_query_metrics($kind,['version'=>1,'reports'=>[$name=>$r]]);
}
function analytics_google_query_report(string $kind,string $property,string $from,string $to,string $token,callable $http,?array $paths=null): array {
    analytics_period_key($property,$from,$to,$kind);
    [$name,$dimensions,$limit]=analytics_query_spec($kind);
    $zone='America/Los_Angeles';
    if ($kind==='gsc-brand-period'&&$from<'2026-02-21') return ['timezone'=>$zone,'metrics'=>null];
    $pageOnly=$kind==='gsc-page-period';
    $pages=$kind==='gsc-query-pages-period'||$pageOnly;
    $body=['startDate'=>$from,'endDate'=>$to,'dimensions'=>$dimensions,'type'=>'web','scope'=>'overall',
        'aggregationType'=>$pages?'auto':'byProperty','dataState'=>'final','rowLimit'=>$limit];
    $response=$http('https://www.googleapis.com/webmasters/v3/sites/'.rawurlencode($property).'/searchAnalytics/query',
        ['Content-Type: application/json','Authorization: Bearer '.$token],json_encode($body,JSON_THROW_ON_ERROR));
    try {
        $raw=$response['rows']??[];
        if (($response['responseAggregationType']??null)!==($pages?'byPage':'byProperty')||!is_array($raw)||!array_is_list($raw)||count($raw)>$limit||isset($response['error'])) throw new RuntimeException('invalid_metrics');
        if ($pages) $paths??=analytics_content_paths();
        $rows=[];
        $seenPages=[];
        foreach ($raw as $i=>$row) {
            $keys=$row['keys']??null;
            if (!is_array($keys)||!array_is_list($keys)||count($keys)!==count($dimensions)||!analytics_query_valid_label($keys[0])) throw new RuntimeException('invalid_metrics');
            $m=analytics_metrics('gsc',array_intersect_key($row,array_flip(analytics_source('gsc'))));
            $item=['dimension'=>$keys[0],'metrics'=>$m];
            if ($pageOnly) {
                $path=analytics_gsc_ai_detail_label('pages',$keys[0],$paths);
                if ($path!==null&&isset($seenPages[$path])) throw new RuntimeException('invalid_metrics');
                if ($path!==null) $seenPages[$path]=true;
                $item['dimension']=$path??'(withheld '.($i+1).')';
            } elseif ($pages) {
                if (!is_string($keys[1])) throw new RuntimeException('invalid_metrics');
                $path=analytics_gsc_ai_detail_label('pages',$keys[1],$paths);
                if ($path===null) continue;
                $item['page']=$path;
            }
            $rows[]=$item;
        }
        return ['timezone'=>$zone,'metrics'=>$raw?analytics_query_payload($kind,$rows,count($raw),($kind!=='gsc-brand-period'&&count($raw)===$limit)||count($rows)!==count($raw)):null];
    } catch (\Throwable $e) { throw new AnalyticsRemoteError('invalid_response'); }
}
// Bing returns weekly dated rows without a range parameter. Validate dates
// first, then validate only the latest dated bucket. Never replace a failed
// latest bucket with older data or sum conflicting duplicate query rows.
function analytics_bing_query_report(string $property,string $from,string $to,string $key,callable $http): array {
    analytics_period_key($property,$from,$to,'bing-query-period');
    if (!preg_match('/^[\x21-\x7e]{1,4096}$/D',$key)) throw new AnalyticsRemoteError('configuration');
    $url='https://ssl.bing.com/webmaster/api.svc/json/GetQueryStats?'.http_build_query(['siteUrl'=>$property,'apikey'=>$key],'','&',PHP_QUERY_RFC3986);
    $response=$http($url,['Accept: application/json'],null);
    $raw=$response['d']??null;
    if (!is_array($raw)||!array_is_list($raw)) throw new AnalyticsRemoteError('bing_query_envelope');
    if (count($raw)>50000) throw new AnalyticsRemoteError('bing_query_row_limit');
    if (!$raw) return ['timezone'=>'provider-defined','metrics'=>null];
    $latest=null;$dated=[];$undated=0;$zones=[];
    foreach ($raw as $r) {
        if (!is_array($r)||!is_string($r['Date']??null)) {$undated++;continue;}
        try {$date=analytics_bing_date($r['Date']);}
        catch (\Throwable $e) {$undated++;continue;}
        if ($latest===null||$date['day']>$latest) {$latest=$date['day'];$dated=[];$zones=[];}
        if ($date['day']===$latest) {$dated[]=$r;$zones[$date['timezone']]=true;}
    }
    // An undated row might belong to a newer period. Do not claim latest
    // provider coverage when the date of any row cannot be established.
    if ($undated||$latest===null) throw new AnalyticsRemoteError('bing_query_date');
    $zone=count($zones)===1?array_key_first($zones):'provider-defined';
    $rows=[];$conflicts=[];$excluded=0;$duplicate=0;$errors=[];
    foreach ($dated as $r) {
        $query=$r['Query']??null;
        if (!analytics_query_valid_label($query)) {$excluded++;$errors['label']=true;continue;}
        try {
            $m=analytics_metrics('bing',['clicks'=>$r['Clicks']??null,'impressions'=>$r['Impressions']??null]);
            $impressions=(float)$m['impressions'];$clicks=(float)$m['clicks'];
            if ($clicks>$impressions) throw new RuntimeException('invalid_metrics');
            $m['ctr']=$impressions>0?$clicks/$impressions:0.0;
            $position=$r['AvgImpressionPosition']??null;
            // Accept numeric strings as well as JSON numeric values; a missing
            // or negative ranking is not a measured position.
            if (is_string($position)&&preg_match('/^(?:0|[1-9][0-9]*)(?:\.[0-9]+)?$/D',$position)) $position=(float)$position;
            if ((!is_int($position)&&!is_float($position))||!is_finite((float)$position)||$position<0) throw new RuntimeException('invalid_metrics');
            $m['position']=$position;
            $m=analytics_metrics('gsc',$m);
        } catch (\Throwable $e) {$excluded++;$errors['metrics']=true;continue;}
        $id=hash('sha256',$query);
        $item=['dimension'=>$query,'metrics'=>$m];
        if (isset($conflicts[$id])) {$excluded++;continue;}
        if (isset($rows[$id])) {
            if ($rows[$id]['metrics']===$item['metrics']) {$duplicate++;continue;}
            // Different values for an identical query/date cannot safely be
            // aggregated without a documented additional dimension.
            unset($rows[$id]);$conflicts[$id]=true;$excluded+=2;$errors['duplicate']=true;continue;
        }
        $rows[$id]=$item;
    }
    if (!$rows) {
        $code=count($errors)===1?'bing_query_'.array_key_first($errors):'bing_query_no_valid_rows';
        throw new AnalyticsRemoteError($code);
    }
    $rows=array_values($rows);
    usort($rows,static fn($a,$b)=>((float)$b['metrics']['clicks']<=>(float)$a['metrics']['clicks'])?:((float)$b['metrics']['impressions']<=>(float)$a['metrics']['impressions'])?:strcmp($a['dimension'],$b['dimension']));
    try {
        $payload=analytics_query_payload('bing-query-period',array_slice($rows,0,500),count($dated),count($rows)>500||$excluded>0||$duplicate>0,$latest);
        $payload['reports']['bingQueries']['excludedRows']=$excluded;
        $payload['reports']['bingQueries']['duplicateRows']=$duplicate;
        $payload['reports']['bingQueries']['rowCap']=count($rows)>500;
        return ['timezone'=>$zone,'metrics'=>analytics_query_metrics('bing-query-period',$payload)];
    } catch (\Throwable $e) {throw new AnalyticsRemoteError('bing_query_storage');}
}
function analytics_query_period(PDO $pdo,array $sources,string $kind,string $from,string $to): ?array {
    $property=analytics_ai_period_property($sources,$kind);
    return $property===null?null:analytics_period_ui_read($pdo,$property,$from,$to,$kind);
}
function analytics_query_rows(?array $period,string $kind): array {
    [$name]=analytics_query_spec($kind);
    return $period['metrics']['reports'][$name]['rows']??[];
}
function analytics_query_filter(array $rows,array $options,array $old=[]): array {
    $q=is_string($options['query_filter']??null)?mb_substr($options['query_filter'],0,200):'';
    $sort=in_array($options['query_sort']??null,['clicks','impressions','ctr','position','change','query'],true)?$options['query_sort']:'clicks';
    $dir=($options['query_dir']??null)==='asc'?1:-1;
    $rows=array_values(array_filter($rows,static fn($r)=>$q===''||mb_stripos($r['dimension'],$q)!==false));
    usort($rows,static function($a,$b) use ($sort,$dir,$old) {
        if ($sort==='query') return $dir*strcasecmp($a['dimension'],$b['dimension']);
        if ($sort==='change') {
            $x=isset($old[$a['dimension']])?(float)$a['metrics']['clicks']-(float)$old[$a['dimension']]['clicks']:null;
            $y=isset($old[$b['dimension']])?(float)$b['metrics']['clicks']-(float)$old[$b['dimension']]['clicks']:null;
            if ($x===null||$y===null) return ($x===null)<=>($y===null);
        } else { $x=(float)$a['metrics'][$sort];$y=(float)$b['metrics'][$sort]; }
        return ($dir*($x<=>$y))?:($sort==='clicks'?((float)$b['metrics']['impressions']<=>(float)$a['metrics']['impressions']):0)?:strcmp($a['dimension'],$b['dimension']);
    });
    return $rows;
}
function analytics_query_value(array $m,string $key): string {
    return match($key){'ctr'=>(float)$m['impressions']>0?number_format((float)$m['clicks']/(float)$m['impressions']*100,2).'%':'—',
        'position'=>(float)$m['impressions']>0?number_format((float)$m['position'],1):'—',
        default=>analytics_dashboard_number((string)$m[$key])};
}
function analytics_query_change(array $current,?array $previous): string {
    if ($previous===null) return '—';
    $delta=(float)$current['clicks']-(float)$previous['clicks'];
    return $delta==0?'0':sprintf('%+.0f',$delta);
}
function analytics_query_comparison_status(?array $current,?array $prior,?array $compare,bool $settled): string {
    if (!$compare) return 'Comparison disabled.';
    if (!$settled) return 'Comparison withheld: dates or saved collection timestamps are not settled, or timezones differ. Refresh Google queries after settlement.';
    if (!$prior) return 'Comparison not collected. Refresh Google queries.';
    if ($prior['status']==='empty') return 'Comparison returned no rows; missing values are not zero.';
    $old=[];foreach (analytics_query_rows($prior,'gsc-query-period') as $r) $old[$r['dimension']]=true;
    $rows=analytics_query_rows($current,'gsc-query-period');$matched=0;foreach ($rows as $r) if (isset($old[$r['dimension']])) $matched++;
    return 'Comparison available: '.$matched.' / '.count($rows).' current reported queries match the prior period. Unmatched rows are shown as —.';
}
function render_analytics_query_table(array $rows,array $old,array $pages,bool $compare): void {
    ?><div class="table-scroll analytics-breakdown-table"><table><thead><tr><th>Query</th><th>Clicks</th><th>Impressions</th><th>CTR</th><th>Avg. position</th><?php if ($compare): ?><th>Previous clicks</th><th>Click change</th><?php endif; ?></tr></thead><tbody>
    <?php foreach ($rows as $r): $q=$r['dimension'];$m=$r['metrics'];$p=$old[$q]??null; ?>
    <tr><td><?php if (isset($pages[$q])): ?><details><summary><?=escape($q)?></summary><small>Reported page matches (not exhaustive)</small><?php foreach ($pages[$q] as $page): ?><div><a href="<?=escape(SEO_PUBLIC_ORIGIN.$page['page'])?>" target="_blank" rel="noopener noreferrer"><?=escape($page['page'])?></a> · <?=escape(analytics_query_value($page['metrics'],'clicks'))?> clicks · <?=escape(analytics_query_value($page['metrics'],'impressions'))?> impressions</div><?php endforeach; ?></details><?php else: ?><?=escape($q)?><?php endif; ?></td>
    <?php foreach (['clicks','impressions','ctr','position'] as $key): ?><td><?=escape(analytics_query_value($m,$key))?></td><?php endforeach; ?>
    <?php if ($compare): ?><td><?=escape($p?analytics_query_value($p,'clicks'):'—')?></td><td><?=escape(analytics_query_change($m,$p))?></td><?php endif; ?></tr>
    <?php endforeach; ?></tbody></table></div><?php
}
function render_analytics_queries(PDO $pdo,array $sources,string $from,string $to,?array $compare,DateTimeImmutable $now): void {
    $google=analytics_query_period($pdo,$sources,'gsc-query-period',$from,$to);
    $prior=$compare?analytics_query_period($pdo,$sources,'gsc-query-period',$compare[0],$compare[1]):null;
    $pageReport=analytics_query_period($pdo,$sources,'gsc-query-pages-period',$from,$to);
    $brand=analytics_query_period($pdo,$sources,'gsc-brand-period',$from,$to);
    $bing=analytics_query_period($pdo,$sources,'bing-query-period',$from,$to);
    $old=[];$pages=[];
    $lastSettled=$now->setTimezone(new DateTimeZone('America/Los_Angeles'))->modify('-2 days')->format('Y-m-d');
    $settled=$to<$lastSettled&&(!$compare||$compare[1]<$lastSettled)&&(!$compare||!$prior||!$google||$prior['status']!=='data'||$google['status']!=='data'||analytics_period_pair_settled($google,$prior,$to,$compare,$now,'gsc-query-period'));
    if ($compare&&$settled) foreach (analytics_query_rows($prior,'gsc-query-period') as $r) $old[$r['dimension']]=$r['metrics'];
    foreach (analytics_query_rows($pageReport,'gsc-query-pages-period') as $r) $pages[$r['dimension']][]=$r;
    $all=analytics_query_rows($google,'gsc-query-period');
    $filtered=analytics_query_filter($all,$_GET,$old);
    $page=max(1,min((int)ceil(count($filtered)/50),is_string($_GET['query_page']??null)?(int)$_GET['query_page']:1));
    $options=analytics_overview_options($_GET);
    $filter=is_string($_GET['query_filter']??null)?mb_substr($_GET['query_filter'],0,200):'';
    $sort=in_array($_GET['query_sort']??null,['clicks','impressions','ctr','position','change','query'],true)?$_GET['query_sort']:'clicks';
    $dir=($_GET['query_dir']??null)==='asc'?'asc':'desc';
    $url=static fn($n)=>'/admin/?'.http_build_query(['page'=>'analytics','section'=>'queries','from'=>$from,'to'=>$to,'compare'=>$options['compare'],'query_filter'=>$filter,'query_sort'=>$sort,'query_dir'=>$dir,'query_page'=>$n]);
    ?><section class="panel analytics-breakdown"><div class="panel-heading"><h2>Google Search Queries</h2><a href="/admin/?page=seo">Page SEO</a></div>
    <p class="small-muted">Selected period: <?=escape(admin_date($from).' – '.admin_date($to))?><?php if ($compare): ?> · Comparison: <?=escape(admin_date($compare[0]).' – '.admin_date($compare[1]))?><?php endif; ?>. Finalized Google web search, including AI features. Top 500 reported queries only; withheld or missing rows are not zero. Google can omit rows even below the cap. Comparison uses matching reported queries only.</p>
    <?php if (!analytics_ai_period_property($sources,'gsc-query-period')): ?><p class="report-no-data">Google Search Console is disabled.</p><?php elseif (!$google): ?><p class="report-no-data">No saved query report for this period. Use Refresh Google queries.</p><?php elseif (!$all): ?><p class="report-no-data">Google returned no query rows for this period; not a measured zero.</p><?php else: ?>
    <p class="small-muted">Updated <?=escape(israel_time($google['collected_at']))?>. <?=$google['metrics']['reports']['queries']['otherRow']?'Row cap reached. ':''?> Page details use separate page-level aggregation. <?=escape(analytics_query_comparison_status($google,$prior,$compare,$settled))?></p>
    <form method="get" action="/admin/" class="analytics-filters"><input type="hidden" name="page" value="analytics"><input type="hidden" name="section" value="queries"><input type="hidden" name="from" value="<?=escape($from)?>"><input type="hidden" name="to" value="<?=escape($to)?>"><input type="hidden" name="compare" value="<?=escape($options['compare'])?>">
    <label>Search<input name="query_filter" maxlength="200" value="<?=escape($filter)?>"></label>
    <label>Sort<select name="query_sort"><?php foreach (['clicks'=>'Clicks','impressions'=>'Impressions','ctr'=>'CTR','position'=>'Position','change'=>'Click change','query'=>'Query'] as $key=>$label): ?><option value="<?=escape($key)?>" <?=$sort===$key?'selected':''?>><?=escape($label)?></option><?php endforeach; ?></select></label>
    <label>Direction<select name="query_dir"><option value="desc" <?=$dir==='desc'?'selected':''?>>Descending</option><option value="asc" <?=$dir==='asc'?'selected':''?>>Ascending</option></select></label><button class="secondary" type="submit">Apply</button></form>
    <?php render_analytics_query_table(array_slice($filtered,($page-1)*50,50),$old,$pages,$compare!==null); ?>
    <p class="small-muted"><?=count($filtered)?> matching / <?=count($all)?> reported queries · Page <?=$page?> of <?=max(1,(int)ceil(count($filtered)/50))?> <?php if ($page>1): ?><a href="<?=escape($url($page-1))?>">Previous</a><?php endif; ?> <?php if ($page*50<count($filtered)): ?><a href="<?=escape($url($page+1))?>">Next</a><?php endif; ?></p>
    <?php endif; ?></section>
    <section class="panel analytics-breakdown"><h2>Branded vs. non-branded</h2><p class="small-muted">Google classification, available from 21/02/2026 for eligible properties only. Not inferred from keywords; missing data is not zero.</p>
    <?php $b=analytics_query_rows($brand,'gsc-brand-period'); if ($from<'2026-02-21'): ?><p class="report-no-data">Select a period starting on or after 21/02/2026.</p><?php elseif (!analytics_ai_period_property($sources,'gsc-brand-period')): ?><p class="report-no-data">Google Search Console is disabled.</p><?php elseif (!$brand): ?><p class="report-no-data">No classification report saved. Use Refresh Google brand classification; see Data status for the latest attempt.</p><?php elseif (!$b): ?><p class="report-no-data">Google returned an empty classification report on <?=escape(israel_time($brand['collected_at']))?>. Classification may not be available for this property or period. No values are inferred.</p><?php else: ?>
    <div class="table-scroll"><table><thead><tr><th>Classification</th><th>Clicks</th><th>Impressions</th><th>CTR</th><th>Avg. position</th></tr></thead><tbody><?php foreach ($b as $r): ?><tr><td><?=escape($r['dimension']==='BRANDED'?'Branded':'Non-branded')?></td><?php foreach (['clicks','impressions','ctr','position'] as $key): ?><td><?=escape(analytics_query_value($r['metrics'],$key))?></td><?php endforeach; ?></tr><?php endforeach; ?></tbody></table></div><?php endif; ?></section>
    <section class="panel analytics-breakdown"><h2>Bing Search Queries</h2><p class="small-muted">Latest provider reporting date, independent of the selected Google dates. Bing does not accept a date range for GetQueryStats. Average impression position; not directly comparable to Google.</p>
    <?php $rows=analytics_query_rows($bing,'bing-query-period');if (!analytics_ai_period_property($sources,'bing-query-period')): ?><p class="report-no-data">Bing Webmaster Tools is disabled.</p><?php elseif (!$rows): ?><p class="report-no-data"><?=escape($bing?'Bing returned no query rows; not a measured zero.':'No saved Bing query rows. Use Refresh Bing queries.')?> Latest attempt: <?=escape(analytics_data_attempt_text(analytics_data_period_attempt($pdo,'bing-query-period',analytics_ai_period_property($sources,'bing-query-period'),$from,$to)))?>.</p><?php else: ?>
    <p class="small-muted">Provider date: <?=escape(admin_date($bing['metrics']['reports']['bingQueries']['providerDate']))?> · Updated <?=escape(israel_time($bing['collected_at']))?> · <?=count($rows)?> reported queries (top 500 maximum).<?php $bingQuality=$bing['metrics']['reports']['bingQueries'];if (!empty($bingQuality['excludedRows'])): ?> <?=escape((string)$bingQuality['excludedRows'])?> invalid or conflicting rows excluded.<?php endif; ?><?php if (!empty($bingQuality['duplicateRows'])): ?> <?=escape((string)$bingQuality['duplicateRows'])?> identical duplicates removed.<?php endif; ?></p><?php render_analytics_query_table($rows,[],[],false); endif; ?></section><?php
}
