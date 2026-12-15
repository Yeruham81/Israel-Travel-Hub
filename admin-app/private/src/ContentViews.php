<?php
declare(strict_types=1);
namespace ITH\Admin;

use RuntimeException;

require_once __DIR__.'/SeoInventory.php';
require_once __DIR__.'/SeoPublish.php';
require_once __DIR__.'/ContentSourceViews.php';

function content_valid_date(mixed $value): bool {
    return is_string($value) && preg_match('/^\d{4}-\d{2}-\d{2}$/D',$value)===1 &&
        checkdate((int)substr($value,5,2),(int)substr($value,8,2),(int)substr($value,0,4));
}

function content_date_age(?string $date,string $today): ?int {
    if ($date===null) return null;
    $utc=new \DateTimeZone('UTC');
    return (int)(new \DateTimeImmutable($date,$utc))->diff(new \DateTimeImmutable($today,$utc))->days;
}

function content_age_band(?int $days): string {
    if ($days===null) return 'unknown';
    if ($days<=90) return 'recent';
    return $days<=180?'approaching':'overdue';
}

/** Ascending status order prioritizes unrecorded reviews, then the oldest review bands. */
function content_status_rank(?int $days): int {
    return match(content_age_band($days)) {
        'unknown'=>0,
        'overdue'=>1,
        'approaching'=>2,
        'recent'=>3,
    };
}

function content_age_label(int $days): string {
    return $days===0?'Today':($days===1?'1 day ago':$days.' days ago');
}

/** A page's indicator always uses the whole-page review, not its last update. */
function content_review_indicator(?int $days): array {
    $band=content_age_band($days);
    $label=match($band) {
        'recent'=>'Recently reviewed',
        'approaching'=>'Review approaching',
        'overdue'=>'Review overdue',
        default=>'No recorded review',
    };
    return ['band'=>$band,'label'=>$days===null?$label:$label.' · '.content_age_label($days)];
}

/** A release snapshot is read-only; the repository registry remains authoritative. */
function content_snapshot_rows(array $snapshot,string $commit,array $paths,string $today): array {
    if (($snapshot['version']??null)!==1 || ($snapshot['commit']??null)!==$commit ||
        !preg_match('/^[a-f0-9]{40}$/D',$commit) || !is_array($snapshot['pages']??null) ||
        !content_valid_date($today)) throw new RuntimeException('Content dates are not synchronized with the published release.');
    $pages=$snapshot['pages'];
    $expected=$paths;sort($expected,SORT_STRING);
    $actual=array_keys($pages);sort($actual,SORT_STRING);
    if ($actual!==$expected) throw new RuntimeException('Content dates do not match the published sitemap.');
    $rows=[];
    foreach ($pages as $path=>$entry) {
        if (!is_string($path)||!seo_page_path($path)||!is_array($entry)||
            !content_valid_date($entry['publishedAt']??null)||!content_valid_date($entry['updatedAt']??null)||
            !array_key_exists('lastReviewedAt',$entry)||$entry['publishedAt']>$entry['updatedAt']||
            $entry['updatedAt']>$today) throw new RuntimeException('Invalid editorial date record.');
        $review=$entry['lastReviewedAt'];
        if ($review!==null&&(!content_valid_date($review)||$review>$today)) throw new RuntimeException('Invalid whole-page review date.');
        $rows[]=['path'=>$path,'category'=>seo_category($path),'published'=>$entry['publishedAt'],
            'updated'=>$entry['updatedAt'],'reviewed'=>$review,
            'updated_age'=>content_date_age($entry['updatedAt'],$today),'reviewed_age'=>content_date_age($review,$today)];
    }
    return $rows;
}

function content_load_rows(string $private,string $root): array {
    $commit=seo_published_commit($private);
    if ($commit===null) throw new RuntimeException('Content dates are unavailable until a verified website deployment completes.');
    try {
        $snapshot=json_decode(seo_read_file($private,'content-dates-snapshot.json',1_000_000),true,32,JSON_THROW_ON_ERROR);
        if (!is_array($snapshot)) throw new RuntimeException('Invalid content snapshot.');
        $today=(new \DateTimeImmutable('now',new \DateTimeZone('Asia/Jerusalem')))->format('Y-m-d');
        $rows=content_snapshot_rows($snapshot,$commit,seo_sitemap_paths($root),$today);
        if (seo_published_commit($private)!==$commit) throw new RuntimeException('Website deployment changed during the request.');
        return $rows;
    } catch (\JsonException|RuntimeException $e) {
        throw new RuntimeException('Content dates are unavailable or not synchronized with the published website. Complete a verified website deployment.');
    }
}

function content_filters(array $query,array $categories): array {
    $q=is_string($query['q']??null)?substr(trim($query['q']),0,200):'';
    $category=is_string($query['category']??null)&&isset($categories[$query['category']])?$query['category']:'';
    $date_type=($query['date_type']??null)==='updated'?'updated':'reviewed';
    // Preserve links from the previous review-status filter.
    $requested_age=$query['age']??($date_type==='reviewed'?($query['review']??''):'');
    $age=is_string($requested_age)&&in_array($requested_age,['recent','approaching','overdue','unknown','recorded'],true)?$requested_age:'';
    if ($date_type==='updated'&&in_array($age,['unknown','recorded'],true)) $age='';
    $sort=is_string($query['sort']??null)&&in_array($query['sort'],['status','path','category','published','updated','reviewed'],true)?$query['sort']:$date_type;
    $dir=($query['dir']??null)==='desc'?'desc':'asc';
    return compact('q','category','date_type','age','sort','dir');
}

function content_matching_rows(array $rows,array $filters): array {
    $rows=array_values(array_filter($rows,static function(array $row) use ($filters): bool {
        if ($filters['category']!==''&&$row['category']!==$filters['category']) return false;
        $days=$row[$filters['date_type'].'_age'];
        if ($filters['age']==='recorded'&&$days===null) return false;
        if ($filters['age']!==''&&$filters['age']!=='recorded'&&content_age_band($days)!==$filters['age']) return false;
        return $filters['q']===''||stripos($row['path'].' '.seo_category_label($row['category']),$filters['q'])!==false;
    }));
    $key=$filters['sort'];$direction=$filters['dir']==='desc'?-1:1;
    usort($rows,static function(array $a,array $b) use ($key,$direction): int {
        if ($key==='status') {
            $rank=content_status_rank($a['reviewed_age'])<=>content_status_rank($b['reviewed_age']);
            return $direction*$rank?:($direction*strcmp((string)$a['reviewed'],(string)$b['reviewed'])?:strcmp($a['path'],$b['path']));
        }
        if ($key==='reviewed'&&($a[$key]===null)!==($b[$key]===null)) return $a[$key]===null?-1:1;
        return $direction*strcmp((string)$a[$key],(string)$b[$key])?:strcmp($a['path'],$b['path']);
    });
    return $rows;
}

function content_review_counts(array $rows,array $filters): array {
    $counts=array_fill_keys(['recent','approaching','overdue','unknown'],0);
    // Cards count all review bands within the current search/category, independently of the age filter.
    foreach (content_matching_rows($rows,array_replace($filters,['date_type'=>'reviewed','age'=>''])) as $row) {
        $counts[content_age_band($row['reviewed_age'])]++;
    }
    return $counts;
}

function content_write_csv($stream,array $rows): void {
    fwrite($stream,"\xEF\xBB\xBF");
    fputcsv($stream,['Page URL','Category','Published','Updated','Last reviewed'],',','"','');
    foreach ($rows as $row) fputcsv($stream,[SEO_PUBLIC_ORIGIN.$row['path'],seo_category_label($row['category']),
        $row['published'],$row['updated'],$row['reviewed']??''],',','"','');
}

function render_content(array $user): void {
    require_permission($user,'content');
    try { $all=content_load_rows(dirname(__DIR__),seo_webroot()); }
    catch (RuntimeException $e) {
        ?><section class="panel"><h2>Content dates</h2><p class="empty-state"><?=escape($e->getMessage())?></p></section><?php
        return;
    }
    $categories=seo_categories(array_column($all,'path'));$filters=content_filters($_GET,$categories);
    if (array_key_exists('edit',$_GET)) {
        render_content_source($user,$all,$_GET,dirname(__DIR__),seo_webroot());
        return;
    }
    $rows=content_matching_rows($all,$filters);
    $counts=content_review_counts($all,$filters);
    $cards=[
        'recent'=>['Recently reviewed','0–90 days'],
        'approaching'=>['Review approaching','91–180 days'],
        'overdue'=>['Review overdue','Over 180 days'],
        'unknown'=>['Not recorded','No recorded review'],
    ];
    $nav=static fn(array $changes=[]): string=>'/admin/?'.http_build_query(['page'=>'content']+array_replace($filters,$changes));
    $labels=['status'=>'Status','path'=>'Page','category'=>'Category','published'=>'Published','updated'=>'Updated','reviewed'=>'Last reviewed'];
    ?>
    <section class="panel">
      <div class="panel-heading"><h2>Website pages</h2><a href="<?=escape($nav(['export'=>'content-csv']))?>">Export CSV</a></div>
      <div class="content-review-cards" role="group" aria-label="Review status">
        <?php foreach ($cards as $band=>[$label,$detail]):
          $selected=$filters['date_type']==='reviewed'&&$filters['age']===$band; ?>
          <a class="content-review-card" data-review-band="<?=escape($band)?>" href="<?=escape($nav(['date_type'=>'reviewed','age'=>$selected?'':$band,'sort'=>'reviewed','dir'=>'asc']))?>"<?=$selected?' aria-current="true"':''?>>
            <span class="content-review-label"><?=escape($label)?></span>
            <strong class="content-review-count"><?=$counts[$band]?></strong>
            <small><?=escape($detail)?></small>
          </a>
        <?php endforeach; ?>
      </div>
      <form method="get" action="/admin/" class="analytics-filters content-filters">
        <input type="hidden" name="page" value="content">
        <label>Search pages<input name="q" type="search" maxlength="200" value="<?=escape($filters['q'])?>"></label>
        <label>Category<?php form_select('category',[''=>'All categories']+$categories,$filters['category']); ?></label>
        <label>Date type<?php form_select('date_type',['reviewed'=>'Last reviewed','updated'=>'Last updated'],$filters['date_type']); ?></label>
        <label>Age<?php form_select('age',[''=>'All pages','recent'=>'Last 90 days','approaching'=>'91–180 days','overdue'=>'Over 180 days','unknown'=>'Not recorded']+($filters['age']==='recorded'?['recorded'=>'Any recorded date']:[]),$filters['age']); ?></label>
        <button type="submit" class="primary">Filter</button><a href="/admin/?page=content">Reset</a>
      </form>
      <p class="small-muted content-page-count"><?php if(count($rows)!==count($all)): ?><?=count($rows)?> matching pages · <?=count($all)?> total<?php else: ?><?=count($all)?> <?=count($all)===1?'page':'pages'?><?php endif; ?></p>
      <div class="table-scroll"><table class="content-dates-table"><thead><tr>
        <?php foreach ($labels as $key=>$label):
          $active=$filters['sort']===$key;$next=$active&&$filters['dir']==='asc'?'desc':'asc'; ?>
          <th scope="col"<?=$key==='status'?' class="content-status-cell"':''?> aria-sort="<?=$active?($filters['dir']==='asc'?'ascending':'descending'):'none'?>">
            <a href="<?=escape($nav(['sort'=>$key,'dir'=>$next]))?>"><?=escape($label)?><?=$active?($filters['dir']==='asc'?' ↑':' ↓'):''?></a>
          </th>
        <?php endforeach; ?>
        <th scope="col">Actions</th>
      </tr></thead><tbody>
        <?php foreach ($rows as $row): $indicator=content_review_indicator($row['reviewed_age']); ?>
          <tr><td class="content-status-cell">
            <span class="content-review-dot" data-review-band="<?=escape($indicator['band'])?>" role="img" aria-label="<?=escape($indicator['label'])?>" title="<?=escape($indicator['label'])?>"></span>
          </td><td class="content-page-name"><a href="<?=escape(SEO_PUBLIC_ORIGIN.$row['path'])?>" target="_blank" rel="noopener noreferrer"><?=escape($row['path']==='/'?'Homepage':$row['path'])?></a></td>
          <td><?=escape(seo_category_label($row['category']))?></td>
          <?php foreach (['published','updated','reviewed'] as $key): ?>
            <td<?php if ($key!=='published'): ?> data-date-band="<?=escape(content_age_band($row[$key.'_age']))?>"<?php endif; ?>>
              <?php if ($row[$key]===null): ?><span class="content-date-value">Not recorded</span>
              <?php else: ?><time class="content-date-value" datetime="<?=escape($row[$key])?>"><?=escape(admin_date($row[$key]))?></time>
                <?php if ($key!=='published'): ?><small class="content-date-age"><?=escape(content_age_label($row[$key.'_age']))?></small><?php endif; ?>
              <?php endif; ?>
            </td>
          <?php endforeach; ?><td><a href="<?=escape($nav(['edit'=>$row['path']]))?>">Edit</a></td></tr>
        <?php endforeach; ?>
        <?php if (!$rows): ?><tr><td colspan="7" class="empty-state">No matching pages.</td></tr><?php endif; ?>
      </tbody></table></div>
    </section><?php
}

function export_content_csv(array $user,array $query): never {
    require_permission($user,'content');
    try { $all=content_load_rows(dirname(__DIR__),seo_webroot()); }
    catch (RuntimeException $e) { http_response_code(503);header('Content-Type: text/plain; charset=utf-8');echo $e->getMessage();exit; }
    $rows=content_matching_rows($all,content_filters($query,seo_categories(array_column($all,'path'))));
    audit_best_effort((int)$user['id'],'export','content',null,['records'=>count($rows)]);
    session_write_close();
    header('Content-Type: text/csv; charset=utf-8');
    header('Content-Disposition: attachment; filename="content-dates-'.gmdate('Y-m-d').'.csv"');
    header('Cache-Control: private, no-store, max-age=0');
    $stream=fopen('php://output','wb');
    if ($stream===false) throw new RuntimeException('CSV export unavailable.');
    content_write_csv($stream,$rows);fclose($stream);exit;
}
