<?php
declare(strict_types=1);
namespace ITH\Admin;
use PDO;
use DateTimeImmutable;
use DateTimeZone;

// Read-only period selection. Respect a saved empty exact report rather than
// substituting older non-empty activity; never select dates beyond the preset.
function overview_insight_saved(PDO $pdo,array $sources,string $kind,string $from,string $to,bool $fallback=true): ?array {
    $property=analytics_ai_period_property($sources,$kind);
    if($property===null)return null;
    try {
        $exact=analytics_period_read($pdo,$property,$from,$to,$kind);
        if($exact!==null)return ['from'=>$from,'to'=>$to,'period'=>$exact,'fallback'=>false];
        if(!$fallback)return null;
        // Configured property identities are validated and contain no LIKE wildcards.
        analytics_period_key($property,$from,$to,$kind);
        $q=$pdo->prepare('SELECT property_key,report_date FROM admin_analytics_daily WHERE source=? AND property_key LIKE ? AND report_date<=? ORDER BY report_date DESC,collected_at DESC,property_key DESC LIMIT 25');
        $q->execute([$kind,$property.':%',$to]);
        $candidates=$q->fetchAll(PDO::FETCH_ASSOC);
        $requestedDays=(new DateTimeImmutable($from))->diff(new DateTimeImmutable($to))->days;
        $latest=$candidates[0]['report_date']??null;
        if($latest!==null){
            $floor=(new DateTimeImmutable($latest))->modify('-14 days')->format('Y-m-d');
            usort($candidates,static function($a,$b)use($floor,$requestedDays){
                $recentA=$a['report_date']>=$floor;$recentB=$b['report_date']>=$floor;
                if($recentA!==$recentB)return $recentB<=>$recentA;
                if($recentA){try{$da=abs((new DateTimeImmutable(substr($a['property_key'],-10)))->diff(new DateTimeImmutable($a['report_date']))->days-$requestedDays);$db=abs((new DateTimeImmutable(substr($b['property_key'],-10)))->diff(new DateTimeImmutable($b['report_date']))->days-$requestedDays);if($da!==$db)return $da<=>$db;}catch(\Throwable $e){}}
                return strcmp($b['report_date'],$a['report_date']);
            });
        }
        foreach($candidates as $r) {
            $a=substr($r['property_key'],-10);$b=$r['report_date'];
            try {
                if(analytics_period_key($property,$a,$b,$kind)!==$r['property_key'])continue;
                $saved=analytics_period_read($pdo,$property,$a,$b,$kind);
                if($saved!==null)return ['from'=>$a,'to'=>$b,'period'=>$saved,'fallback'=>true];
            } catch(\Throwable $e) {}
        }
    } catch(\Throwable $e) { error_log('ITH overview saved period unavailable: '.$kind); }
    return null;
}
function overview_insight_report(?array $saved,string $name): ?array {
    return $saved['period']['metrics']['reports'][$name]??null;
}
function overview_insight_dates(?array $saved): string {
    if($saved===null)return 'No saved report';
    return admin_date($saved['from']).' – '.admin_date($saved['to']).($saved['fallback']?' · saved fallback range':' · selected range');
}
function overview_insight_link(string $section,array $range,?array $saved=null,array $extra=[]): string {
    return '/admin/?'.http_build_query(['page'=>'analytics','section'=>$section,'from'=>$saved['from']??$range['from'],'to'=>$saved['to']??$range['to'],'compare'=>'previous']+$extra);
}
// Select one shared period for opportunity rules. Prefer the selected range
// if ANY relevant report exists; otherwise the latest saved ending date.
function overview_insight_anchor(array $saved,array $range): array {
    $candidates=array_values(array_filter($saved,static fn($s)=>$s!==null));
    foreach($candidates as $s)if(!$s['fallback'])return ['from'=>$range['from'],'to'=>$range['to'],'fallback'=>false];
    usort($candidates,static fn($a,$b)=>strcmp($b['to'],$a['to'])?:strcmp($b['period']['collected_at']??'',$a['period']['collected_at']??'')?:strcmp($b['from'],$a['from']));
    $s=$candidates[0]??null;
    return $s?['from'=>$s['from'],'to'=>$s['to'],'fallback'=>true]:['from'=>$range['from'],'to'=>$range['to'],'fallback'=>false];
}
function overview_insight_group_views(?array $report,array $paths): array {
    if($report===null)return [];
    $groups=analytics_content_groups($report,$paths);unset($groups['other']);
    return array_filter($groups,static fn($v)=>$v>0);
}
function overview_insight_group_declines(?array $current,?array $prior,array $paths): array {
    if(!$current||!$prior||analytics_content_limited($current)||analytics_content_limited($prior)||($current['timezone']??null)!==($prior['timezone']??null))return [];
    $a=overview_insight_group_views($current,$paths);$b=overview_insight_group_views($prior,$paths);
    $out=[];
    foreach($a as $g=>$v)if(isset($b[$g])&&$b[$g]>=100&&$b[$g]-$v>=30&&$v<=0.75*$b[$g])$out[$g]=['loss'=>$b[$g]-$v,'change'=>100*($v-$b[$g])/$b[$g]];
    uasort($out,static fn($x,$y)=>$y['loss']<=>$x['loss']);
    return $out;
}
function overview_insights_collect(array $user,array $range,DateTimeImmutable $now,?PDO $pdo=null,?array $sources=null,?array $paths=null): array {
    $role=(string)($user['role']??'');
    if(!role_allows($role,'analytics')||!empty($user['must_change_password']))return overview_result('not_applicable');
    $pdo??=db();$sources??=analytics_schedule_config(dirname(__DIR__).'/analytics-schedule.json');$paths??=analytics_content_paths();
    $from=$range['from'];$to=$range['to'];
    $saved=[];$readCache=[];
    $read=static function(string $kind,string $a,string $b,bool $fallback=true)use($pdo,$sources,&$readCache):?array{
        $key=$kind.'|'.$a.'|'.$b.'|'.(int)$fallback;
        if(!array_key_exists($key,$readCache))$readCache[$key]=overview_insight_saved($pdo,$sources,$kind,$a,$b,$fallback);
        return $readCache[$key];
    };
    foreach(['ga4-content-period','gsc-page-period','gsc-query-pages-period','ga4-ai-period'] as $kind)$saved[$kind]=$read($kind,$from,$to);
    $content=$saved['ga4-content-period'];$viewReport=overview_insight_report($content,'pages');
    $groups=overview_insight_group_views($viewReport,$paths);
    $declines=[];
    if($content!==null&&$content['to']<=$now->setTimezone(new DateTimeZone('Asia/Jerusalem'))->modify('-3 days')->format('Y-m-d')){
        $compare=analytics_overview_compare($content['from'],$content['to'],'previous');
        if($compare){
            $old=$read('ga4-content-period',$compare[0],$compare[1],false);
            if(analytics_period_pair_settled($content['period'],$old['period']??null,$content['to'],$compare,$now,'ga4-content-period'))$declines=overview_insight_group_declines($viewReport,overview_insight_report($old,'pages'),$paths);
        }
    }
    $aiSaved=$saved['ga4-ai-period'];$traffic=overview_insight_report($aiSaved,'aiTraffic');
    $ai=analytics_ai_summary($traffic,overview_insight_report($aiSaved,'aiConversions'));
    // A provider-empty response or withheld-only traffic is not measured zero.
    $aiSessions=$traffic!==null&&$ai['groups']?$ai['sessions']:null;
    $anchor=overview_insight_anchor(array_intersect_key($saved,array_flip(['ga4-content-period','gsc-page-period','gsc-query-pages-period'])),$range);
    $opp=[];
    foreach(['ga4-content-period','gsc-page-period','gsc-query-pages-period'] as $kind){
        $candidate=$saved[$kind];
        $opp[$kind]=$candidate!==null&&$candidate['from']===$anchor['from']&&$candidate['to']===$anchor['to']?$candidate:$read($kind,$anchor['from'],$anchor['to'],false);
    }
    $search=overview_insight_report($opp['gsc-page-period'],'searchPages');
    $query=overview_insight_report($opp['gsc-query-pages-period'],'queryPages');
    $landing=overview_insight_report($opp['ga4-content-period'],'landing');
    $compare=analytics_overview_compare($anchor['from'],$anchor['to'],'previous');
    $settled=$compare!==null&&$anchor['to']<=$now->setTimezone(new DateTimeZone('America/Los_Angeles'))->modify('-4 days')->format('Y-m-d');
    $old=$settled?$read('gsc-page-period',$compare[0],$compare[1],false):null;
    $landingUsable=$anchor['to']<=$now->setTimezone(new DateTimeZone('Asia/Jerusalem'))->modify('-3 days')->format('Y-m-d');
    $index=null;$reviews=null;$private=dirname(__DIR__);
    if(role_allows($role,'seo'))$index=seo_index_cache_read($private);
    if(role_allows($role,'content'))try{$reviews=content_load_rows($private,seo_webroot());}catch(\Throwable $e){}
    $assessment=analytics_opportunity_evaluate($paths,$opp['gsc-page-period']['period']??null,$old['period']??null,$opp['gsc-query-pages-period']['period']??null,$opp['ga4-content-period']['period']??null,$index,$reviews,$anchor['to'],$compare,$now);
    $counts=$assessment['counts'];$settled=$assessment['settled'];$landingUsable=$assessment['landingUsable'];
    $missing=[];
    if(!$paths)$missing[]='Current sitemap';
    foreach(['ga4-content-period'=>'Content pages','gsc-page-period'=>'Google search pages','gsc-query-pages-period'=>'Google query pages'] as $kind=>$label){
        if(!isset($opp[$kind]['period'])||$opp[$kind]['period']['status']!=='data')$missing[]=$label;
        elseif(analytics_data_quality($opp[$kind]['period'],$kind)!=='No flagged limitation')$missing[]=$label.' (limited)';
    }
    if(!$landingUsable)$missing[]='Settled landing-page engagement';
    if(!$settled)$missing[]='Settled Google page comparison';
    if($index===null)$missing[]='Index inspection cache';
    elseif($paths){
        foreach($paths as $p=>$_)if(($index['rows'][$p]['checked_at']??0)<$now->getTimestamp()-7*86400){$missing[]='Fresh index coverage';break;}
    }
    if($reviews===null)$missing[]='Content review dates';
    if($aiSessions===null)$missing[]='AI referral sessions';
    elseif($ai['limited'])$missing[]='AI referral sessions (limited)';
    if(!$viewReport)$missing[]='Content group views';
    elseif(analytics_content_limited($viewReport))$missing[]='Content group views (limited)';
    $known=$assessment['known'];
    return overview_result($missing?'partial':'available',['content'=>$content===null?null:array_intersect_key($content,array_flip(['from','to','fallback'])),
        'groups'=>array_slice($groups,0,3,true),'group_declines'=>array_slice($declines,0,1,true),'group_limited'=>$viewReport===null||analytics_content_limited($viewReport),
        'ai'=>$aiSaved===null?null:array_intersect_key($aiSaved,array_flip(['from','to','fallback'])),'ai_sessions'=>$aiSessions,'ai_limited'=>$ai['limited'],
        'opportunity_range'=>$anchor,'opportunities'=>$known?$counts:null,'missing'=>array_values(array_unique($missing))]);
}
// Use exactly the same settled pairs as the performance KPI, and weight CTR
// by impressions instead of averaging daily rates.
function overview_insight_pairs(?array $section,?array $report,array $range,string $metric): ?array {
    if(empty($section['data']['comparison_eligible'])||!$report||empty($report['previous'])||empty($report['settled_through']))return null;
    $dates=analytics_chart_dates($range['from'],$range['to']);$old=analytics_chart_dates($range['prior_from'],$range['prior_to']);
    if(count($dates)!==count($old))return null;
    $a=0.0;$b=0.0;$n=0;
    foreach($dates as $i=>$d){
        if($d>$report['settled_through'])break;
        $x=$report['summary']['daily'][$d][$metric]??null;$y=$report['previous']['daily'][$old[$i]][$metric]??null;
        if(!is_numeric($x)||!is_numeric($y))return null;
        $a+=(float)$x;$b+=(float)$y;$n++;
    }
    if(!$n||!isset($report['comparison_as_of'])||!analytics_daily_pair_quality($report['summary'],$report['previous'],$report['source'],array_slice($dates,0,$n),array_slice($old,0,$n),new DateTimeImmutable('@'.$report['comparison_as_of'])))return null;
    return ['current'=>$a,'previous'=>$b,'days'=>$n];
}
function overview_insight_change(?array $pairs,float $minimum=0): ?string {
    if(!$pairs||$pairs['previous']<$minimum)return null;
    return analytics_overview_delta((string)$pairs['current'],(string)$pairs['previous']);
}
function overview_insight_ctr_change(?array $clicks,?array $impressions): ?string {
    if(!$clicks||!$impressions||$clicks['days']!==$impressions['days']||$impressions['current']<=0||$impressions['previous']<=0)return null;
    return analytics_overview_delta((string)(100*$clicks['current']/$impressions['current']),(string)(100*$clicks['previous']/$impressions['previous']),true);
}
function overview_insight_text(?string $v): string{return $v??'—';}
function overview_insight_row(string $label,?string $value,?string $note=null): void {
    ?><div class="overview-summary-row"><dt><?=escape($label)?><?php if($note!==null): ?><small class="small-muted"> · <?=escape($note)?></small><?php endif; ?></dt><dd><?=escape(overview_insight_text($value))?></dd></div><?php
}
function render_overview_insights(array $overview): void {
    if(!isset($overview['sections']['analytics']))return;
    $s=$overview['sections']['analytics'];$range=$overview['range'];$data=$s['data']['insights']['data']??[];
    $gsc=overview_report($s,'gsc');$googleAi=overview_report($s,'gsc-ai');
    $clicks=overview_insight_pairs($s,$gsc,$range,'clicks');$imp=overview_insight_pairs($s,$gsc,$range,'impressions');
    $searchLink=overview_insight_link('search',$range);$aiLink=$searchLink;
    $counts=$data['opportunities']??null;$anchor=$data['opportunity_range']??null;$content=$data['content']??null;$ai=$data['ai']??null;
    $coverage=$data['missing']??['Saved insight reports unavailable'];
    if(!$gsc||($gsc['summary']['data']??0)<($gsc['summary']['days']??$range['days']))$coverage[]='Google daily coverage incomplete';
    if(!$googleAi||($googleAi['summary']['data']??0)<($googleAi['summary']['days']??$range['days']))$coverage[]='Google AI daily coverage incomplete or disabled';
    if(!$clicks||!$imp)$coverage[]='Settled search comparison unavailable (refresh dates if collected too early)';
    $findings=[];
    if(($counts['high']??0)>0)$findings[]=['text'=>$counts['high'].' high-priority opportunities · '.overview_insight_dates($anchor),'href'=>overview_insight_link('opportunities',$range,$anchor,['opp_priority'=>'high'])];
    foreach([['Sessions','ga4','sessions',100,'overview'],['Google clicks','gsc','clicks',20,'search'],['Google impressions','gsc','impressions',200,'search']] as [$label,$source,$metric,$min,$section]){
        $p=overview_insight_pairs($s,overview_report($s,$source),$range,$metric);
        if($p&&$p['previous']>=$min&&abs($p['current']-$p['previous'])>=max(10,$min*.2)&&abs(($p['current']-$p['previous'])/$p['previous'])>=.25){
            $findings[]=['text'=>$label.' '.overview_insight_change($p).' · '.$p['days'].' settled days','href'=>overview_insight_link($section,$range)];
        }
    }
    foreach($data['group_declines']??[] as $g=>$d)$findings[]=['text'=>seo_category_label($g).' views '.number_format($d['change'],1).'% · '.overview_insight_dates($content),'href'=>overview_insight_link('content',$range,$content)];
    $inbox=$overview['sections']['inbox']['data']['comparison']??null;
    if($inbox&&($inbox['previous']??0)>=10&&abs(($inbox['current']??0)-$inbox['previous'])>=5&&abs($inbox['current']-$inbox['previous'])/$inbox['previous']>=.25)
        $findings[]=['text'=>'Recorded enquiries '.$inbox['value'].' · '.$inbox['days'].' completed days','href'=>overview_period_link('inbox',$range)];
    ?><section class="panel overview-insights" id="overview-insights"><div class="panel-heading"><h2>Performance Insights</h2><a href="<?=escape(overview_insight_link('data',$range))?>">Data status</a></div>
    <?php if($findings): ?><ul class="overview-attention-list overview-insight-findings"><?php foreach(array_slice($findings,0,3) as $f): ?><li><a href="<?=escape($f['href'])?>"><?=escape($f['text'])?></a></li><?php endforeach; ?></ul><?php endif; ?>
    <div class="overview-insight-grid">
      <div class="overview-insight-card"><h3>Search Performance</h3><dl class="overview-summary-list"><?php
      // Click and impression changes already appear on the Performance cards.
      overview_insight_row('CTR change',overview_insight_ctr_change($clicks,$imp)); ?></dl><p class="small-muted"><?=escape($clicks&&$imp?$clicks['days'].' matched settled days':'No complete settled comparison')?></p><a href="<?=escape($searchLink)?>">Search &amp; AI ↗</a></div>
      <div class="overview-insight-card"><h3>Content Opportunities</h3><dl class="overview-summary-list"><?php foreach(['high'=>'High priority','medium'=>'Medium priority','low'=>'Low priority'] as $k=>$label)overview_insight_row($label,isset($counts[$k])?(string)$counts[$k]:null); ?></dl>
      <p class="small-muted"><?=escape(overview_insight_dates($anchor))?> · current index and review status. Counts are detected findings, not unique pages; missing evidence can hide other findings.</p><a href="<?=escape(overview_insight_link('opportunities',$range,$anchor))?>">Opportunities ↗</a></div>
      <div class="overview-insight-card"><h3>Top Content Groups</h3><dl class="overview-summary-list"><?php foreach($data['groups']??[] as $g=>$v)overview_insight_row(seo_category_label($g),number_format($v),'views'); ?></dl>
      <?php if(empty($data['groups'])): ?><p class="small-muted">No attributed page-view rows available.</p><?php endif; ?><p class="small-muted"><?=escape(overview_insight_dates($content))?> · returned sitemap page views<?=!empty($data['group_limited'])?' (limited)':''?>.</p><a href="<?=escape(overview_insight_link('content',$range,$content))?>">Content performance ↗</a></div>
      <div class="overview-insight-card"><h3>AI Visibility</h3><dl class="overview-summary-list"><?php
      foreach(['impressions'=>'Google AI impressions','clicks'=>'Google AI clicks'] as $key=>$label){$v=$googleAi['summary']['totals'][$key]??null;overview_insight_row($label,$v===null?null:analytics_dashboard_number((string)$v),overview_display_state($s,$googleAi));}
      $v=$data['ai_sessions']??null;overview_insight_row('AI referral sessions',$v===null?null:number_format($v)); ?></dl>
      <p class="small-muted">Google AI: selected period, subset of overall Google search. Referrals: <?=escape(overview_insight_dates($ai))?><?=!empty($data['ai_limited'])?' · limited':''?>.</p><a href="<?=escape($aiLink)?>">Search &amp; AI ↗</a><?php if($ai&&$ai['fallback']): ?> · <a href="<?=escape(overview_insight_link('search',$range,$ai))?>">Saved referral period ↗</a><?php endif; ?></div>
    </div>
    <?php if($coverage): ?><details class="analytics-daily"><summary>Data coverage · <?=count(array_unique($coverage))?> limitations</summary><p class="small-muted"><?=escape(implode(' · ',array_unique($coverage)))?>. Missing reports are not zero; no external refresh runs from Overview. <a href="<?=escape(overview_insight_link('data',$range))?>">View data status</a>.</p></details><?php endif; ?></section><?php
}
