<?php
declare(strict_types=1);
namespace ITH\Admin;
use PDO;
use DateTimeImmutable;
use DateTimeZone;

function affiliate_pages_totals(PDO $pdo,array $sources,string $from,string $to,array $inventory): array {
    $rows=$inventory['rows'];$index=affiliate_inventory_index($rows);
    $out=['pages'=>[],'links'=>[],'unknown'=>[],'data'=>0,'empty'=>0,'missing'=>count(analytics_chart_dates($from,$to)),'configured'=>false];
    $q=$pdo->prepare("SELECT report_date,status,metrics_json FROM admin_analytics_daily WHERE source='tp-detail' AND property_key=? AND report_date BETWEEN ? AND ? ORDER BY report_date");
    foreach ($sources as [$source,$property]) {
        if ($source!=='tp-detail') continue;
        $out['configured']=true;
        $q->execute([$property,$from,$to]);
        while ($r=$q->fetch(PDO::FETCH_ASSOC)) {
            if ($r['status']==='empty') {$out['empty']++;continue;}
            $m=analytics_metrics('tp-detail',json_decode($r['metrics_json'],true,32,JSON_THROW_ON_ERROR));
            $out['data']++;
            foreach ($m['rows'] as $item) {
                $match=affiliate_inventory_match($rows,$index,$item['tracking'],$item['partner_id']);
                $p=$match['page'];$i=$match['row'];$metrics=$item['metrics'];
                if ($p===null) {$out['unknown']=affiliate_partner_merge($out['unknown'],$metrics);continue;}
                $out['pages'][$p]=affiliate_partner_merge($out['pages'][$p]??[],$metrics);
                if ($i!==null) $out['links'][$i]=affiliate_partner_merge($out['links'][$i]??[],$metrics);
            }
        }
        $q->closeCursor();break; // scheduler config has one TP project
    }
    $out['missing']=max(0,$out['missing']-$out['data']-$out['empty']);
    return $out;
}
function affiliate_pages_views(PDO $pdo,array $sources,string $from,string $to): array {
    foreach ($sources as [$source,$property]) if ($source==='ga4-detail') {
        $saved=analytics_period_read($pdo,$property,$from,$to,'ga4-content-period');
        $report=$saved['metrics']['reports']['pages']??null;
        if (!$report) return ['views'=>[],'complete'=>false];
        $views=[];$paths=analytics_content_paths();$complete=!analytics_content_limited($report);
        foreach ($report['rows'] as $row) {
            $path=$row['dimension'];
            if (!is_string($path)||!isset($paths[$path])) {$complete=false;continue;}
            $views[$path]=analytics_cj_decimal_add($views[$path]??'0',(string)$row['metrics']['screenPageViews']);
        }
        return ['views'=>$views,'complete'=>$complete];
    }
    return ['views'=>[],'complete'=>false];
}
function affiliate_pages_group(array $pages,array $views): array {
    $out=[];
    foreach ($pages as $path=>$metrics) {
        $key=seo_category($path);
        $out[$key]['metrics']=affiliate_partner_merge($out[$key]['metrics']??[],$metrics);
    }
    foreach ($views as $path=>$v) {
        $key=seo_category($path);
        $out[$key]['views']=analytics_cj_decimal_add($out[$key]['views']??'0',$v);
    }
    return $out;
}
function affiliate_pages_rpm(array $metrics,?string $views,bool $complete): ?string {
    if (!$complete||!isset($metrics['paid_profit_usd_sum'])||$views===null||(float)$views<=0) return null;
    return number_format((float)$metrics['paid_profit_usd_sum']/(float)$views*1000,2,'.','');
}
function affiliate_pages_cells(array $metrics): void {
    foreach (['redirects_count','paid_actions_count','processing_actions_count','cancelled_actions_count','paid_profit_usd_sum','processing_profit_usd_sum'] as $key) echo '<td>'.escape(affiliate_partner_cell($metrics[$key]??null)).'</td>';
}
function affiliate_pages_headers(): void {
    echo '<th>Redirects</th><th>Paid actions</th><th>Processing</th><th>Cancelled</th><th>Paid profit · USD</th><th>Processing profit · USD</th>';
}
function render_affiliate_pages(PDO $pdo,array $sources,string $from,string $to,string $section,array $options,DateTimeImmutable $now,?array $inventory=null): void {
    try {$inventory??=affiliate_inventory_read();}catch(\Throwable $e){$inventory=null;}
    if (!$inventory) {echo '<section class="panel"><h2>Affiliate inventory</h2><p class="empty-state">No verified inventory snapshot. Run the private affiliate-inventory.php CLI after website deployment.</p></section>';return;}
    $report=affiliate_pages_totals($pdo,$sources,$from,$to,$inventory);
    $rows=$inventory['rows'];$index=affiliate_inventory_index($rows);
    $paths=analytics_content_paths();
    ?><p class="small-muted">Published HTML inventory: <?=escape(israel_time(gmdate('Y-m-d H:i:s',$inventory['created'])))?> · <?=$inventory['pages']?> pages. Local inspection only; no affiliate URLs requested. Lazy-only widgets and opaque short-link tracking may be unavailable. Current placements do not prove historical attribution.</p>
    <p class="report-coverage">Travelpayouts detail: <?=$report['data']?> days with data · <?=$report['empty']?> empty · <?=$report['missing']?> missing. Awin/CJ page attribution is not collected.</p>
    <?php if (!$report['configured']): ?><p class="small-muted">Expanded Travelpayouts collection is disabled; inventory remains available.</p><?php endif;
    if ($section==='pages') {
        $ga=affiliate_pages_views($pdo,$sources,$from,$to);$views=$ga['views'];
        $groups=affiliate_pages_group($report['pages'],$views);
        $rpmReady=$ga['complete']&&$report['missing']===0&&$report['empty']===0&&$report['data']>0&&$to<$now->setTimezone(new DateTimeZone('Asia/Jerusalem'))->modify('-1 day')->format('Y-m-d');
        ?><section class="panel analytics-breakdown-table"><h2>Category performance</h2><div class="table-scroll"><table><thead><tr><th>Category</th><th>GA4 views</th><?php affiliate_pages_headers(); ?><th>Attributed profit / 1k views · USD</th></tr></thead><tbody>
        <?php foreach ($groups as $group=>$data): ?><tr><td><?=escape(seo_category_label($group))?></td><td><?=escape(affiliate_partner_cell($data['views']??null))?></td><?php affiliate_pages_cells($data['metrics']??[]); ?><td><?=escape(affiliate_partner_cell(affiliate_pages_rpm($data['metrics']??[],$data['views']??null,$rpmReady)))?></td></tr><?php endforeach; ?>
        <tr><td>Unattributed</td><td>—</td><?php affiliate_pages_cells($report['unknown']); ?><td>—</td></tr></tbody></table></div></section>
        <section class="panel analytics-breakdown-table"><h2>Page performance</h2><p class="small-muted">Views use the saved GA4 Content report for the exact selected dates. <?php if (!$ga['complete']): ?>Unavailable or limited; refresh Content in Analytics for this range. <?php endif; ?>GA4 views are consent-dependent; attributed paid profit per 1,000 measured views excludes unattributed profit and requires complete, non-provisional saved reports. Not a click cohort.</p>
        <div class="table-scroll"><table><thead><tr><th>Page</th><th>GA4 views</th><?php affiliate_pages_headers(); ?><th>Attributed profit / 1k views · USD</th></tr></thead><tbody>
        <?php $pageKeys=array_unique(array_merge(array_keys($report['pages']),array_keys($views)));sort($pageKeys,SORT_STRING);foreach ($pageKeys as $p): ?><tr><td><?php if (isset($paths[$p])): ?><a href="<?=escape(SEO_PUBLIC_ORIGIN.$p)?>" target="_blank" rel="noopener"><?=escape($p)?></a><?php else: ?><?=escape($p)?> (not in current sitemap)<?php endif; ?></td><td><?=escape(affiliate_partner_cell($views[$p]??null))?></td><?php affiliate_pages_cells($report['pages'][$p]??[]); ?><td><?=escape(affiliate_partner_cell(affiliate_pages_rpm($report['pages'][$p]??[],$views[$p]??null,$rpmReady)))?></td></tr><?php endforeach; ?>
        </tbody></table></div></section><?php
    } else {
        $counts=['link'=>0,'widget'=>0,'opaque'=>0,'shared'=>0,'removed'=>0];
        foreach ($rows as $r) {
            $counts[$r['kind']]++;
            if ($r['tracking']===null) $counts['opaque']++;
            elseif (count($index['id:'.$r['tracking']]??[])>1) $counts['shared']++;
            if ($paths&&!isset($paths[$r['page']])) $counts['removed']++;
        }
        ?><div class="report-kpis"><?php foreach (['link'=>'Link targets','widget'=>'Widget placements','opaque'=>'No visible SubID','shared'=>'Shared SubID placements','removed'=>'Outside current sitemap'] as $key=>$label) affiliate_overview_card($label,(string)$counts[$key],'','Inventory snapshot'); ?></div>
        <section class="panel analytics-breakdown-table"><h2>Links &amp; widgets</h2>
        <form class="analytics-filters" method="get" action="/admin/"><?php foreach (['page'=>'affiliate','section'=>'links','from'=>$from,'to'=>$to,'compare'=>$options['compare'],'grain'=>$options['grain']] as $key=>$value): ?><input type="hidden" name="<?=escape($key)?>" value="<?=escape($value)?>"><?php endforeach; ?>
        <label>Search<input name="partner" maxlength="80" value="<?=escape($options['partner'])?>"></label><button class="secondary" type="submit">Apply</button></form>
        <p class="small-muted">No visible SubID may mean tracking is embedded in a short link, not missing. Shared labels are not necessarily errors. No external reachability or booking availability checks are performed. Only uniquely matched targets receive link-level totals.</p>
        <div class="table-scroll"><table><thead><tr><th>Page</th><th>Link / widget</th><th>Network / host</th><th>Visible tracking</th><th>Placements</th><?php affiliate_pages_headers(); ?></tr></thead><tbody>
        <?php $shown=0;$matches=0;foreach ($rows as $i=>$r):
            if ($options['partner']!==''&&stripos($r['page'].' '.$r['name'].' '.$r['host'].' '.($r['tracking']??''),$options['partner'])===false) continue;
            $matches++;if ($shown>=250) continue;$shown++; ?>
            <tr><td><?=escape($r['page'])?></td><td><?=escape(ucfirst($r['kind']).' · '.$r['name'])?></td><td><?=escape($r['network'].' · '.$r['host'])?></td><td><?=escape($r['tracking']??'Not visible')?><?php if ($r['tracking']!==null&&count($index['id:'.$r['tracking']]??[])>1): ?><br><small>Shared</small><?php endif; ?></td><td><?=$r['placements']?></td><?php affiliate_pages_cells($report['links'][$i]??[]); ?></tr>
        <?php endforeach; ?></tbody></table></div><p class="small-muted">Showing <?=$shown?> of <?=$matches?> matching targets. Search for other placements.</p></section><?php
    }
}
