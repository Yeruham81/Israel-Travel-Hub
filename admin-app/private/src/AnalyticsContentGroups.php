<?php
declare(strict_types=1);
namespace ITH\Admin;
use PDO;
use DateTimeImmutable;

// Only additive page-level counts are grouped. Sessions are attributed to
// landing pages, leads to event pages, and search metrics to page aggregation.
function analytics_group_columns(): array {
    return ['pages'=>'Pages','views'=>'Views','sessions'=>'Landing sessions','engaged'=>'Engaged sessions','engagement'=>'Engagement rate','share'=>'Share of returned views',
        'impressions'=>'Google impressions','clicks'=>'Google clicks','ctr'=>'Google CTR','position'=>'Google avg. position',
        'aiImpressions'=>'Google AI impressions','aiClicks'=>'Google AI clicks','aiSessions'=>'AI referral sessions','leads'=>'GA4 lead events','enquiries'=>'Stored enquiries'];
}
function analytics_group_layout(): array {
    return ['Traffic & engagement'=>['pages','views','sessions','engaged','engagement','share'],
        'Search & AI visibility'=>['impressions','clicks','ctr','position','aiImpressions','aiClicks'],
        'Conversions & enquiries'=>['leads','enquiries','aiSessions']];
}
function analytics_group_inputs(?array $content,?array $search,?array $aiSearch,?array $aiReferral): array {
    $c=$content['metrics']['reports']??[];
    return [
        'views'=>[$c['pages']??null,'screenPageViews'],
        'sessions'=>[$c['landing']??null,'sessions'],
        'engaged'=>[$c['landing']??null,'engagedSessions'],
        'leads'=>[$c['leadPages']??null,'eventCount'],
        'impressions'=>[$search['metrics']['reports']['searchPages']??null,'impressions'],
        'clicks'=>[$search['metrics']['reports']['searchPages']??null,'clicks'],
        'aiImpressions'=>[$aiSearch['metrics']['reports']['pages']??null,'impressions'],
        'aiClicks'=>[$aiSearch['metrics']['reports']['pages']??null,'clicks'],
        'aiSessions'=>[$aiReferral['metrics']['reports']['landing']??null,'sessions'],
    ];
}
function analytics_group_report_complete(?array $report): bool {
    return $report!==null&&!analytics_content_limited($report);
}
function analytics_group_snapshot(array $paths,array $inputs,array $inbox): array {
    $groups=[];$pages=[];$quality=[];$totalViews=0.0;
    foreach ($paths as $path=>$_) {
        if (!seo_page_path($path)) continue;
        $group=seo_category($path);
        $groups[$group]['pages']=($groups[$group]['pages']??0)+1;
        $pages[$group][$path]=['enquiries'=>(float)($inbox['pages'][$path]??0)];
        $groups[$group]['enquiries']=($groups[$group]['enquiries']??0)+(float)($inbox['pages'][$path]??0);
    }
    $groups['other']=['enquiries'=>(float)$inbox['unattributed']];
    foreach ($inputs as $key=>[$report,$metric]) {
        $quality[$key]=analytics_group_report_complete($report);
        foreach ($report['rows']??[] as $row) {
            $p=$row['dimension'];
            if ($key==='aiSessions'&&is_string($p)) {
                $parts=explode('|',$p,2);
                $p=count($parts)===2&&analytics_ai_provider($parts[0])!==null?$parts[1]:null;
            }
            $known=is_string($p)&&isset($paths[$p])&&seo_page_path($p);
            $g=$known?seo_category($p):'other';
            if (!isset($row['metrics'][$metric])) continue;
            $v=(float)$row['metrics'][$metric];
            $groups[$g][$key]=($groups[$g][$key]??0)+$v;
            if ($known) $pages[$g][$p][$key]=($pages[$g][$p][$key]??0)+$v;
            if ($key==='views') $totalViews+=$v;
            if ($key==='impressions') {
                $w=$v*(float)$row['metrics']['position'];
                $groups[$g]['positionWeight']=($groups[$g]['positionWeight']??0)+$w;
                if ($known) $pages[$g][$p]['positionWeight']=($pages[$g][$p]['positionWeight']??0)+$w;
            }
        }
    }
    $derive=static function(array $m) use($totalViews): array {
        if (($m['sessions']??0)>0&&isset($m['engaged'])&&$m['engaged']<=$m['sessions']) $m['engagement']=100*$m['engaged']/$m['sessions'];
        if (($m['impressions']??0)>0) {
            if (isset($m['clicks'])) $m['ctr']=100*$m['clicks']/$m['impressions'];
            if (isset($m['positionWeight'])) $m['position']=$m['positionWeight']/$m['impressions'];
        }
        if ($totalViews>0&&isset($m['views'])) $m['share']=100*$m['views']/$totalViews;
        unset($m['positionWeight']);return $m;
    };
    foreach ($groups as &$m) $m=$derive($m);
    unset($m);
    foreach ($pages as &$items) foreach ($items as &$m) $m=$derive($m);
    unset($items,$m);
    foreach (['engagement'=>['sessions','engaged'],'ctr'=>['impressions','clicks'],'position'=>['impressions'],'share'=>['views']] as $key=>$deps)
        $quality[$key]=!in_array(false,array_map(static fn($k)=>$quality[$k]??false,$deps),true);
    $quality['pages']=false;$quality['enquiries']=true;
    return ['groups'=>$groups,'pages'=>$pages,'quality'=>$quality];
}
function analytics_group_label(string $g): string { return $g==='other'?'Other / outside current sitemap':seo_category_label($g); }
function analytics_group_sorted(array $rows,string $key,string $direction): array {
    uksort($rows,static function($a,$b) use($rows,$key,$direction) {
        $x=$rows[$a][$key]??null;$y=$rows[$b][$key]??null;
        if ($x===null||$y===null) return $x===$y?strcmp((string)$a,(string)$b):($x===null?1:-1);
        return (($x<=>$y)*($direction==='asc'?1:-1))?:strcmp((string)$a,(string)$b);
    });
    return $rows;
}
function analytics_group_format(string $key,mixed $value): string {
    if ($value===null) return '—';
    if (in_array($key,['engagement','share','ctr'],true)) return number_format((float)$value,2).'%';
    return number_format((float)$value,$key==='position'?1:0);
}
function analytics_group_delta(string $key,?float $a,?float $b,bool $comparable): ?string {
    if (!$comparable||$a===null||$b===null||$key==='pages') return null;
    if ($key==='position') {
        return analytics_position_delta((string)$a,(string)$b);
    }
    return analytics_overview_delta((string)$a,(string)$b,in_array($key,['engagement','share','ctr'],true));
}
function analytics_group_periods(PDO $pdo,array $sources,string $from,string $to,?array $content): array {
    $out=[$content];
    foreach (['gsc-page-period','gsc-ai-detail-period','ga4-ai-detail-period'] as $kind) {
        $property=analytics_ai_period_property($sources,$kind);
        $out[]=$property?analytics_period_ui_read($pdo,$property,$from,$to,$kind):null;
    }
    return $out;
}
function analytics_group_comparison_quality(array $quality,array $periods,array $previous,string $from,string $to,?array $compare,DateTimeImmutable $now,bool $page=false): array {
    $specs=[
        0=>['ga4-content-period',['views','sessions','engaged','engagement','share','leads']],
        1=>['gsc-page-period',['impressions','clicks','ctr','position']],
        2=>['gsc-ai-detail-period',['aiImpressions','aiClicks']],
        3=>['ga4-ai-detail-period',['aiSessions']],
    ];
    foreach($specs as $i=>[$kind,$keys]){
        $a=$periods[$i]??null;$b=$previous[$i]??null;
        $pair=analytics_period_pair_settled($a,$b,$to,$compare,$now,$kind);
        if($i===2&&($from<ANALYTICS_GSC_AI_START||($compare&&$compare[0]<ANALYTICS_GSC_AI_START)))$pair=false;
        foreach($keys as $key)$quality[$key]=($quality[$key]??false)&&$pair;
        // Page-only Google report rejects duplicate canonical matches and
        // retains all provider counts. Local withheld paths do not invalidate
        // a matched known page below the provider cap.
        if($page&&$i===1&&$pair&&analytics_opportunity_gsc_comparable($a['metrics']['reports']['searchPages']??null,1000)&&analytics_opportunity_gsc_comparable($b['metrics']['reports']['searchPages']??null,1000))
            foreach($keys as $key)$quality[$key]=true;
        if($i===1&&(($a['metrics']['reports']['searchPages']['rowCount']??0)>=1000||($b['metrics']['reports']['searchPages']['rowCount']??0)>=1000))
            foreach($keys as $key)$quality[$key]=false;
        if($i===2&&(($a['metrics']['reports']['pages']['rowCount']??0)>=500||($b['metrics']['reports']['pages']['rowCount']??0)>=500))
            foreach($keys as $key)$quality[$key]=false;
    }
    return $quality;
}
function analytics_group_cell(string $key,array $row,array $old,array $quality,array $oldQuality,bool $compare): void {
    $v=$row[$key]??null;
    $delta=analytics_group_delta($key,$v===null?null:(float)$v,isset($old[$key])?(float)$old[$key]:null,$compare&&($quality[$key]??false)&&($oldQuality[$key]??false));
    ?><td><?=escape(analytics_group_format($key,$v))?><?php if ($delta!==null): ?><br><small class="analytics-delta"><?=escape($delta)?></small><?php endif; ?></td><?php
}
function render_analytics_content_groups(PDO $pdo,array $sources,string $from,string $to,?array $compare,DateTimeImmutable $now,array $paths,?array $content,?array $previous,array $inbox): void {
    $periods=analytics_group_periods($pdo,$sources,$from,$to,$content);
    $current=analytics_group_snapshot($paths,analytics_group_inputs(...$periods),$inbox);
    $previousPeriods=$compare?analytics_group_periods($pdo,$sources,$compare[0],$compare[1],$previous):[];
    $prior=$compare?analytics_group_snapshot($paths,analytics_group_inputs(...$previousPeriods),analytics_content_inbox($pdo,$compare[0],$compare[1],$paths)):null;
    $both=[];foreach($current['quality'] as $key=>$ok)$both[$key]=$ok&&($prior['quality'][$key]??false);
    $groupQuality=analytics_group_comparison_quality($both,$periods,$previousPeriods,$from,$to,$compare,$now);
    $pageQuality=analytics_group_comparison_quality($both,$periods,$previousPeriods,$from,$to,$compare,$now,true);
    $settled=$to<$now->setTimezone(new \DateTimeZone('Asia/Jerusalem'))->modify('-3 days')->format('Y-m-d');
    $cols=analytics_group_columns();
    $sort=is_string($_GET['group_sort']??null)&&isset($cols[$_GET['group_sort']])?$_GET['group_sort']:'views';
    $dir=($_GET['group_dir']??null)==='asc'?'asc':'desc';
    $groups=analytics_group_sorted($current['groups'],$sort,$dir);
    $base=['page'=>'analytics','from'=>$from,'to'=>$to]+analytics_overview_options($_GET);
    ?><section class="panel analytics-breakdown"><div class="panel-heading"><h2>Content groups performance</h2><a href="/admin/?page=seo">SEO</a></div>
    <p class="small-muted">Current sitemap categories. Landing sessions and AI referrals use landing pages; lead events use event pages; stored enquiries use recorded source pages (retained records only). Page-level Google search includes Google AI where reported; never add the two. Share is of returned views, not necessarily all site views. Missing rows are not zero.</p>
    <?php if (!$paths): ?><p class="report-no-data">Current sitemap unavailable; no page attribution is possible.</p><?php endif; ?>
    <?php if ($compare): ?><p class="small-muted"><?=escape($settled?'Changes require matched values, compatible timezones and collection after settlement. Local filtering may permit matched Google page comparisons; group totals remain conservative. Rates in percentage points, position change in positions.':'Recent period: changes withheld until settled.')?> Comparison: <?=escape(admin_date($compare[0]).' – '.admin_date($compare[1]))?>.</p><?php endif; ?>
    <p class="small-muted"><?php foreach (['Content','Google search pages','Google AI breakdowns','AI referral detail'] as $i=>$label): ?><?=escape($label.': '.($periods[$i]?analytics_data_quality($periods[$i],['ga4-content-period','gsc-page-period','gsc-ai-detail-period','ga4-ai-detail-period'][$i]):'Not collected'))?><?= $i<3?' · ':''?><?php endforeach; ?>. Search provider may return top rows only; page aggregation differs from site totals. Report limitations apply to group totals.</p>
    <?php foreach (analytics_group_layout() as $heading=>$keys): ?><h3><?=escape($heading)?></h3><div class="table-scroll analytics-breakdown-table"><table><thead><tr><th>Content group</th><?php foreach ($keys as $key): ?><th><a href="/admin/?<?=escape(http_build_query($base+['group_sort'=>$key,'group_dir'=>$sort===$key&&$dir==='desc'?'asc':'desc']))?>"><?=escape($cols[$key].($sort===$key?($dir==='asc'?' ↑':' ↓'):''))?></a></th><?php endforeach; ?></tr></thead><tbody>
    <?php foreach ($groups as $g=>$row): ?><tr><td><a data-open-content-group href="#content-group-<?=escape($g)?>"><?=escape(analytics_group_label($g))?></a></td><?php foreach ($keys as $key) analytics_group_cell($key,$row,$prior['groups'][$g]??[],$groupQuality,$groupQuality,$settled&&$compare!==null); ?></tr><?php endforeach; ?></tbody></table></div><?php endforeach; ?>
    <?php foreach ($groups as $g=>$row): ?><details class="analytics-daily" id="content-group-<?=escape($g)?>"><summary><?=escape(analytics_group_label($g))?> · <?=escape((string)($row['pages']??0))?> sitemap pages</summary>
    <?php if ($g==='other'): ?><p class="small-muted">Unattributed or withheld rows are aggregated without exposing old, unknown or potentially private URLs.</p><?php else: ?><div class="table-scroll"><table><thead><tr><th>Page</th><?php foreach ($cols as $key=>$label) if ($key!=='pages'): ?><th><?=escape($label)?></th><?php endif; ?></tr></thead><tbody><?php foreach (analytics_group_sorted($current['pages'][$g]??[],$sort,$dir) as $path=>$m): ?><tr><td><a href="<?=escape(SEO_PUBLIC_ORIGIN.$path)?>" target="_blank" rel="noopener"><?=escape($path)?></a></td><?php foreach ($cols as $key=>$label) if ($key!=='pages') analytics_group_cell($key,$m,$prior['pages'][$g][$path]??[],$pageQuality,$pageQuality,$settled&&$compare!==null); ?></tr><?php endforeach; ?></tbody></table></div><?php endif; ?></details><?php endforeach; ?>
    </section><?php
}
