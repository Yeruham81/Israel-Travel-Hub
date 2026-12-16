<?php
declare(strict_types=1);
namespace ITH\Admin;
use PDO;
use DateTimeImmutable;
require_once __DIR__.'/SeoIndexInspection.php';
require_once __DIR__.'/ContentViews.php';

// Editorial triage heuristics, not predicted search ranking or causal diagnoses.
function analytics_opportunity_types(): array {
    return [
        'ctr'=>['Improve CTR','Review title, description and search intent. Compare the result with relevant competing results.'],
        'ranking'=>['Ranking potential','Review topical coverage, accuracy and relevant internal links.'],
        'decline'=>['Search traffic decline','Review query changes, seasonality, index status and recent content changes before editing.'],
        'coverage'=>['Review query coverage','Check whether the page answers the reported query; expand only if relevant information is missing.'],
        'overlap'=>['Possible page overlap','Compare the purposes of the listed pages and their internal links. Do not merge or redirect solely on this signal.'],
        'engagement'=>['Landing-page engagement','Review landing-page usefulness, navigation, mobile experience and calls to action.'],
        'index'=>['Index status','Inspect the latest Google result, canonical, robots and fetch status; confirm the issue before requesting indexing.'],
        'review'=>['Content review','Check facts, prices, links and practical advice; record the whole-page review after completion.'],
    ];
}
function analytics_opportunity_known(array $paths,mixed $path): bool {
    return is_string($path)&&isset($paths[$path])&&seo_page_path($path);
}
function analytics_opportunity_page_rows(?array $report,array $paths): array {
    $out=[];
    foreach ($report['rows']??[] as $row) if (analytics_opportunity_known($paths,$row['dimension']??null)) $out[$row['dimension']]=$row['metrics'];
    return $out;
}
function analytics_opportunity_gsc_comparable(?array $report,int $cap): bool {
    // Local page allowlisting does not invalidate matched current-sitemap rows.
    // A cap or missing provider rows does invalidate a trend comparison.
    return $report!==null&&!$report['sampled']&&!$report['thresholded']&&$report['rowCount']<$cap&&$report['rowCount']===count($report['rows'])&&!$report['otherRow'];
}
function analytics_opportunity_find(array $paths,?array $search,?array $previous,?array $queryPages,?array $landing,?array $index,?array $reviews,DateTimeImmutable $now,bool $settled): array {
    $out=[];$current=analytics_opportunity_page_rows($search,$paths);
    $old=analytics_opportunity_page_rows($previous,$paths);
    $add=static function(string $type,string $path,string $priority,string $evidence,float $volume=0.0,array $related=[],?string $query=null) use(&$out): void {
        $out[]=['type'=>$type,'path'=>$path,'category'=>seo_category($path),'priority'=>$priority,'evidence'=>$evidence,'volume'=>$volume,'related'=>$related,'query'=>$query];
    };
    $n=static fn(float $v): string=>number_format($v,0,'.',',');
    $pct=static fn(float $v): string=>number_format($v,1,'.',',').'%';
    $canTrend=$settled&&analytics_opportunity_gsc_comparable($search,1000)&&analytics_opportunity_gsc_comparable($previous,1000);
    foreach ($current as $path=>$m) {
        $imp=(float)$m['impressions'];$click=(float)$m['clicks'];$pos=(float)$m['position'];
        if ($imp<=0||$pos<=0) continue;
        $ctr=100*$click/$imp;
        // Conservative position-banded screening cutoffs, not market CTR benchmarks.
        $cutoff=$pos<=3?3.0:($pos<=10?1.0:0.0);
        if ($imp>=200&&$cutoff>0&&$ctr<$cutoff)
            $add('ctr',$path,$imp>=1000?'high':'medium',$n($imp).' impressions · CTR '.$pct($ctr).' · position '.number_format($pos,1).' · screening cutoff '.$pct($cutoff),$imp);
        if ($imp>=150&&$pos>=4&&$pos<=20)
            $add('ranking',$path,$imp>=1000&&$pos<=10?'high':'medium',$n($imp).' impressions · position '.number_format($pos,1),$imp);
        if ($canTrend&&isset($old[$path])) {
            $prior=(float)$old[$path]['clicks'];
            if ($prior>=20&&$prior-$click>=10&&$click<=$prior*0.75)
                $add('decline',$path,$prior-$click>=30?'high':'medium',$n($prior).' → '.$n($click).' clicks · '.$pct(100*($click-$prior)/$prior),$prior-$click);
        }
    }
    // Returned query-page pairs only; never infer missing queries or intent.
    $queries=[];$coverage=[];
    foreach ($queryPages['rows']??[] as $row) {
        $p=$row['page']??null;$q=$row['dimension']??null;$m=$row['metrics'];
        if (!analytics_opportunity_known($paths,$p)||!is_string($q)) continue;
        $imp=(float)$m['impressions'];$pos=(float)$m['position'];$click=(float)$m['clicks'];
        if ($imp>=50) $queries[$q][$p]=$imp;
        if ($imp>=100&&$pos>=8&&$pos<=30&&100*$click/$imp<2&&(!isset($coverage[$p])||$imp>$coverage[$p]['imp']))
            $coverage[$p]=['query'=>$q,'imp'=>$imp,'pos'=>$pos,'click'=>$click];
    }
    foreach ($coverage as $p=>$r) $add('coverage',$p,'medium',$n($r['imp']).' reported query impressions · position '.number_format($r['pos'],1).' · CTR '.$pct(100*$r['click']/$r['imp']),$r['imp'],[],$r['query']);
    foreach ($queries as $query=>$items) {
        if (count($items)<2) continue;
        arsort($items,SORT_NUMERIC);$total=array_sum($items);$top=array_key_first($items);
        if ($total<150) continue;
        $related=[];foreach ($items as $p=>$imp) if ($imp/$total>=0.20) $related[$p]=$imp;
        if (count($related)<2) continue;
        $add('overlap',$top,'medium',count($related).' pages with at least 20% of returned qualifying page impressions each · '.$n($total).' reported qualifying impressions',$total,$related,(string)$query);
    }
    // Compare landing-page engagement with the other reported pages in its
    // own category, weighted by sessions, only for an adequate peer sample.
    if ($landing!==null&&!$landing['sampled']&&!$landing['thresholded']&&!$landing['otherRow']&&$landing['rowCount']===count($landing['rows'])) {
        $land=analytics_opportunity_page_rows($landing,$paths);$peers=[];
        foreach ($land as $p=>$m) {
            $s=(float)$m['sessions'];$e=(float)$m['engagedSessions'];
            if ($s<=0||$e>$s) continue;
            $g=seo_category($p);$peers[$g]['sessions']=($peers[$g]['sessions']??0)+$s;$peers[$g]['engaged']=($peers[$g]['engaged']??0)+$e;$peers[$g]['count']=($peers[$g]['count']??0)+1;
        }
        foreach ($land as $p=>$m) {
            $s=(float)$m['sessions'];$e=(float)$m['engagedSessions'];$g=$peers[seo_category($p)]??[];
            if ($s<50||$e>$s||($g['count']??0)<3||$g['sessions']-$s<100) continue;
            $rate=100*$e/$s;$peer=100*($g['engaged']-$e)/($g['sessions']-$s);
            if ($peer-$rate>=15) $add('engagement',$p,$s>=200?'medium':'low',$n($s).' landing sessions · '.$pct($rate).' engagement vs '.$pct($peer).' weighted category peers',$s);
        }
    }
    foreach ($index??[] as $p=>$r) {
        if (!analytics_opportunity_known($paths,$p)||!isset($r['checked_at'])||$r['checked_at']>$now->getTimestamp()+60||$r['checked_at']<$now->getTimestamp()-7*86400) continue;
        $status=seo_index_status($r);
        if (in_array($status,['error','excluded'],true)) $add('index',$p,$status==='error'?'high':'medium',seo_index_labels()[$status].' · checked '.gmdate('d/m/Y',$r['checked_at']).' UTC',(float)($current[$p]['impressions']??0));
    }
    foreach ($reviews??[] as $r) {
        $p=$r['path'];$age=$r['reviewed_age'];
        if (!analytics_opportunity_known($paths,$p)||($age!==null&&$age<=180)) continue;
        $imp=(float)($current[$p]['impressions']??0);
        $add('review',$p,$imp>=1000?'high':($imp>=200?'medium':'low'),($age===null?'No recorded whole-page review':$age.' days since whole-page review').(isset($current[$p])?' · '.$n($imp).' reported impressions':''),$imp);
    }
    $rank=['high'=>0,'medium'=>1,'low'=>2];
    usort($out,static fn($a,$b)=>($rank[$a['priority']]<=>$rank[$b['priority']])?:($b['volume']<=>$a['volume'])?:strcmp($a['path'],$b['path'])?:strcmp($a['type'],$b['type'])?:strcmp($a['query']??'',$b['query']??''));
    return $out;
}
function analytics_opportunity_filter(array $rows,array $filters): array {
    return array_values(array_filter($rows,static function($r) use($filters) {
        foreach (['category','type','priority'] as $k) if (($filters[$k]??'')!==''&&$r[$k]!==$filters[$k]) return false;
        return true;
    }));
}
function analytics_opportunity_read(PDO $pdo,array $sources,string $kind,string $from,string $to): ?array {
    $property=analytics_ai_period_property($sources,$kind);
    if ($property===null) return null;
    try { return analytics_period_read($pdo,$property,$from,$to,$kind); }
    catch (\Throwable $e) { error_log('ITH opportunity report unavailable: '.$kind);return null; }
}

// Single evidence model used by both Analytics and the main Overview.
function analytics_opportunity_evaluate(array $paths,?array $search,?array $prior,?array $queries,?array $ga,?array $index,?array $reviews,string $to,?array $compare,DateTimeImmutable $now): array {
    $searchRows=$search['metrics']['reports']['searchPages']??null;$oldRows=$prior['metrics']['reports']['searchPages']??null;
    $queryRows=$queries['metrics']['reports']['queryPages']??null;$landing=$ga['metrics']['reports']['landing']??null;
    $settled=analytics_period_pair_settled($search,$prior,$to,$compare,$now,'gsc-page-period');
    $landingUsable=analytics_period_settled($ga,$to,$now,'ga4-content-period');
    $freshIndex=false;
    foreach($index['rows']??[] as $p=>$r)if(isset($paths[$p])&&($r['checked_at']??0)>=$now->getTimestamp()-7*86400&&$r['checked_at']<=$now->getTimestamp()+60&&in_array(seo_index_status($r),['indexed','error','excluded'],true)){$freshIndex=true;break;}
    $known=(bool)$paths&&(!empty($searchRows['rows'])||!empty($queryRows['rows'])||($landingUsable&&!empty($landing['rows']))||$freshIndex||!empty($reviews));
    $rows=analytics_opportunity_find($paths,$searchRows,$oldRows,$queryRows,$landingUsable?$landing:null,$index['rows']??null,$reviews,$now,$settled);
    $counts=$known?array_fill_keys(['high','medium','low'],0):null;
    foreach($rows as $r)if($counts!==null)$counts[$r['priority']]++;
    return compact('rows','counts','settled','landingUsable','searchRows','oldRows','known');
}

function analytics_opportunity_load(PDO $pdo,array $sources,string $from,string $to,?array $compare,DateTimeImmutable $now): array {
    $paths=analytics_content_paths();$private=dirname(__DIR__);
    $search=analytics_opportunity_read($pdo,$sources,'gsc-page-period',$from,$to);
    $prior=$compare?analytics_opportunity_read($pdo,$sources,'gsc-page-period',$compare[0],$compare[1]):null;
    $queries=analytics_opportunity_read($pdo,$sources,'gsc-query-pages-period',$from,$to);
    $ga=analytics_opportunity_read($pdo,$sources,'ga4-content-period',$from,$to);
    $index=seo_index_cache_read($private);$reviews=null;
    try { $reviews=content_load_rows($private,seo_webroot()); } catch (\Throwable $e) {}
    $assessment=analytics_opportunity_evaluate($paths,$search,$prior,$queries,$ga,$index,$reviews,$to,$compare,$now);
    return compact('paths','search','prior','queries','ga','index','reviews','assessment');
}
function analytics_opportunity_filters(array $paths,array $query): array {
    $filters=[];
    foreach(['category'=>seo_categories(array_keys($paths)),'type'=>analytics_opportunity_types(),'priority'=>['high'=>true,'medium'=>true,'low'=>true]] as $k=>$allowed){
        $v=$query['opp_'.$k]??'';$filters[$k]=is_string($v)&&isset($allowed[$v])?$v:'';
    }
    return $filters;
}
function analytics_opportunity_export_rows(array $assessment,array $filters,string $from,string $to): array {
    $rows=[];$types=analytics_opportunity_types();
    foreach(analytics_opportunity_filter($assessment['rows'],$filters) as $r){
        // Do not export search terms or linked page pairs; the owner can inspect
        // them in the protected UI. Retain the evidence and suggested action.
        $rows[]=['current',$from,$to,'opportunities',$r['type'],'',$r['path'],'priority',$r['priority'],'finding',$r['evidence'],''];
        $rows[]=['current',$from,$to,'opportunities',$r['type'],'',$r['path'],'next action',$types[$r['type']][1],'finding','',''];
    }
    if(!$rows)$rows[]=['current',$from,$to,'opportunities','','','','','',$assessment['counts']===null?'evidence unavailable':'no matching findings','',''];
    return $rows;
}
function render_analytics_opportunities(PDO $pdo,array $sources,string $from,string $to,?array $compare,DateTimeImmutable $now): void {
    extract(analytics_opportunity_load($pdo,$sources,$from,$to,$compare,$now),EXTR_SKIP);
    $rows=$assessment['rows'];$settled=$assessment['settled'];$landingUsable=$assessment['landingUsable'];$searchRows=$assessment['searchRows'];$oldRows=$assessment['oldRows'];
    $types=analytics_opportunity_types();$categories=seo_categories(array_keys($paths));$priority=['high'=>'High','medium'=>'Medium','low'=>'Low'];
    $filters=analytics_opportunity_filters($paths,$_GET);
    $matched=analytics_opportunity_filter($rows,$filters);$counts=$assessment['counts'];
    $base=['page'=>'analytics','from'=>$from,'to'=>$to]+analytics_overview_options($_GET);
    $page=is_string($_GET['opp_page']??null)&&preg_match('/^[1-9][0-9]{0,4}$/D',$_GET['opp_page'])?(int)$_GET['opp_page']:1;
    $last=max(1,(int)ceil(count($matched)/50));$page=min($page,$last);
    $nav=static fn(int $p): string=>'/admin/?'.http_build_query($base+['opp_category'=>$filters['category'],'opp_type'=>$filters['type'],'opp_priority'=>$filters['priority'],'opp_page'=>$p]);
    ?><section class="panel analytics-breakdown"><div class="panel-heading"><h2>Content &amp; SEO opportunities</h2><a href="/admin/?<?=escape(http_build_query(['page'=>'analytics','section'=>'data','from'=>$from,'to'=>$to,'compare'=>analytics_overview_options($_GET)['compare']]))?>">Data status</a></div>
    <p class="small-muted">Rule-based review suggestions, not confirmed faults or forecasts. Counts are findings, not unique pages. Google search uses returned page rows; query coverage and overlap use returned query-page pairs only. No automatic content changes.</p>
    <div class="report-kpis"><?php foreach (['Total opportunities'=>$counts===null?null:count($rows),'High priority'=>$counts['high']??null,'Medium priority'=>$counts['medium']??null,'Low priority'=>$counts['low']??null] as $label=>$n): ?><div class="report-kpi"><span class="kpi-label"><?=escape($label)?></span><strong class="kpi-number"><?=escape($n===null?'—':(string)$n)?></strong></div><?php endforeach; ?></div>
    <details class="analytics-daily"><summary>Data coverage &amp; screening rules</summary>
    <p class="small-muted">Search pages: <?=escape(analytics_data_quality($search,'gsc-page-period'))?> · Query pages: <?=escape(analytics_data_quality($queries,'gsc-query-pages-period'))?> · GA4 content: <?=escape(analytics_data_quality($ga,'ga4-content-period'))?> · Index cache: <?=$index===null?'Unavailable':'Available; checks older than 7 days excluded'?> · Content review dates: <?=$reviews===null?'Unavailable':'Available'?>.</p>
    <p class="small-muted">Decline comparison: <?=escape(!$settled?'Unavailable: choose a settled period and refresh both reports after settlement; matching timezones required.':(analytics_opportunity_gsc_comparable($searchRows,1000)&&analytics_opportunity_gsc_comparable($oldRows,1000)?'Matched rows only.':'Unavailable: incomplete, capped or missing report.'))?> GA4 engagement: <?=$landingUsable?'Settled dates; adequate category peer sample required.':'Choose a settled period and refresh content after settlement.'?> Search findings use available finalized rows even when the selected range includes recent dates; missing rows never mean zero.</p>
    <p class="small-muted">Initial cutoffs: CTR &lt;3% at positions 1–3 or &lt;1% at positions above 3–10, at least 200 impressions; ranking positions 4–20 and 150 impressions; decline at least 25%, 20 prior clicks and 10 lost clicks; query coverage at least 100 impressions, position 8–30 and CTR &lt;2%; overlap at least 150 reported qualifying impressions, two pages with at least 50 impressions and 20% each; engagement 50 sessions and 15 percentage points below other category pages with at least 100 sessions across two peers; review over 180 days or no recorded review. These are configurable-in-code editorial screening thresholds, not industry standards.</p></details>
    <?php if (!$paths): ?><p class="report-no-data">Current sitemap unavailable. Findings cannot be attributed to pages.</p><?php endif; ?>
    <form method="get" action="/admin/" class="analytics-filters"><?php foreach ($base as $k=>$v): ?><input type="hidden" name="<?=escape($k)?>" value="<?=escape($v)?>"><?php endforeach; ?>
    <label>Category<?php form_select('opp_category',[''=>'All categories']+$categories,$filters['category']); ?></label>
    <label>Opportunity type<?php form_select('opp_type',[''=>'All types']+array_map(static fn($r)=>$r[0],$types),$filters['type']); ?></label>
    <label>Priority<?php form_select('opp_priority',[''=>'All priorities']+$priority,$filters['priority']); ?></label><button type="submit" class="secondary">Apply</button><a href="/admin/?<?=escape(http_build_query($base))?>">Clear</a></form>
    <p class="small-muted"><?=count($matched)?> matching findings · Page <?=$page?> / <?=$last?> · <a href="/admin/?<?=escape(http_build_query($base+['export'=>'analytics-csv','opp_category'=>$filters['category'],'opp_type'=>$filters['type'],'opp_priority'=>$filters['priority']]))?>">Export matching findings (CSV)</a></p>
    <?php if (!$matched): ?><p class="report-no-data">No matching findings from available evidence. This does not establish that all pages are healthy.</p><?php else: ?>
    <div class="table-scroll"><table class="analytics-opportunity-table"><thead><tr><th>Priority</th><th>Page</th><th>Opportunity</th><th>Evidence &amp; next action</th></tr></thead><tbody>
    <?php foreach (array_slice($matched,($page-1)*50,50) as $r): ?><tr><td><span class="job-state job-state-<?= $r['priority']==='high'?'failed':($r['priority']==='medium'?'warning':'unknown')?>"><?=escape($priority[$r['priority']])?></span></td><td><a href="<?=escape(SEO_PUBLIC_ORIGIN.$r['path'])?>" target="_blank" rel="noopener"><?=escape($r['path'])?></a><small class="seo-category-label"><?=escape(seo_category_label($r['category']))?></small></td>
    <td><?=escape($types[$r['type']][0])?></td><td><details><summary><?=escape($r['evidence'])?></summary>
    <?php if ($r['query']!==null): ?><p>Reported query: <?=escape($r['query'])?></p><?php endif; ?>
    <?php foreach ($r['related'] as $p=>$imp): ?><p><a href="<?=escape(SEO_PUBLIC_ORIGIN.$p)?>" target="_blank" rel="noopener"><?=escape($p)?></a> · <?=escape(number_format($imp))?> impressions</p><?php endforeach; ?>
    <p><?=escape($types[$r['type']][1])?></p><p><a href="/admin/?<?=escape(http_build_query(['page'=>'seo','inspect'=>$r['path']]))?>">SEO details</a> · <a href="/admin/?<?=escape(http_build_query(['page'=>'content','q'=>$r['path']]))?>">Content</a></p></details></td></tr><?php endforeach; ?></tbody></table></div>
    <?php if ($page>1): ?><a href="<?=escape($nav($page-1))?>">Previous</a> · <?php endif; ?><?php if ($page<$last): ?><a href="<?=escape($nav($page+1))?>">Next</a><?php endif; endif; ?></section><?php
}
