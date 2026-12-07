<?php
declare(strict_types=1);
namespace ITH\Admin;

use RuntimeException;

require_once __DIR__.'/SeoInventory.php';
require_once __DIR__.'/SeoPublish.php';

function content_valid_date(mixed $value): bool {
    return is_string($value) && preg_match('/^\d{4}-\d{2}-\d{2}$/D',$value)===1 &&
        checkdate((int)substr($value,5,2),(int)substr($value,8,2),(int)substr($value,0,4));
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
            'updated'=>$entry['updatedAt'],'reviewed'=>$review];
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
    $review=is_string($query['review']??null)&&in_array($query['review'],['recorded','unknown'],true)?$query['review']:'';
    $sort=is_string($query['sort']??null)&&in_array($query['sort'],['path','category','published','updated','reviewed'],true)?$query['sort']:'reviewed';
    $dir=($query['dir']??null)==='desc'?'desc':'asc';
    return compact('q','category','review','sort','dir');
}

function content_matching_rows(array $rows,array $filters): array {
    $rows=array_values(array_filter($rows,static function(array $row) use ($filters): bool {
        if ($filters['category']!==''&&$row['category']!==$filters['category']) return false;
        if ($filters['review']==='unknown'&&$row['reviewed']!==null) return false;
        if ($filters['review']==='recorded'&&$row['reviewed']===null) return false;
        return $filters['q']===''||stripos($row['path'].' '.seo_category_label($row['category']),$filters['q'])!==false;
    }));
    $key=$filters['sort'];$direction=$filters['dir']==='desc'?-1:1;
    usort($rows,static function(array $a,array $b) use ($key,$direction): int {
        if ($key==='reviewed'&&($a[$key]===null)!==($b[$key]===null)) return $a[$key]===null?-1:1;
        return $direction*strcmp((string)$a[$key],(string)$b[$key])?:strcmp($a['path'],$b['path']);
    });
    return $rows;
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
    $rows=content_matching_rows($all,$filters);
    $unknown=count(array_filter($all,static fn($r)=>$r['reviewed']===null));
    $nav=static fn(array $changes=[]): string=>'/admin/?'.http_build_query(['page'=>'content']+array_replace($filters,$changes));
    $labels=['path'=>'Page','category'=>'Category','published'=>'Published','updated'=>'Updated','reviewed'=>'Last reviewed'];
    ?>
    <section class="panel">
      <div class="panel-heading"><h2>Website pages</h2><a href="<?=escape($nav(['export'=>'content-csv']))?>">Export CSV</a></div>
      <p class="small-muted"><?=count($all)?> pages · <?=count($all)-$unknown?> with a recorded review · <?=$unknown?> without a recorded review</p>
      <form method="get" action="/admin/" class="analytics-filters">
        <input type="hidden" name="page" value="content">
        <input type="hidden" name="sort" value="<?=escape($filters['sort'])?>">
        <input type="hidden" name="dir" value="<?=escape($filters['dir'])?>">
        <label>Search pages<input name="q" type="search" maxlength="200" value="<?=escape($filters['q'])?>"></label>
        <label>Category<?php form_select('category',[''=>'All categories']+$categories,$filters['category']); ?></label>
        <label>Review status<?php form_select('review',[''=>'All pages','recorded'=>'Recorded','unknown'=>'Not recorded'],$filters['review']); ?></label>
        <button type="submit" class="primary">Filter</button><a href="/admin/?page=content">Reset</a>
      </form>
      <p class="small-muted"><?=count($rows)?> matching pages</p>
      <div class="table-scroll"><table><thead><tr>
        <?php foreach ($labels as $key=>$label):
          $active=$filters['sort']===$key;$next=$active&&$filters['dir']==='asc'?'desc':'asc'; ?>
          <th scope="col" aria-sort="<?=$active?($filters['dir']==='asc'?'ascending':'descending'):'none'?>">
            <a href="<?=escape($nav(['sort'=>$key,'dir'=>$next]))?>"><?=escape($label)?><?=$active?($filters['dir']==='asc'?' ↑':' ↓'):''?></a>
          </th>
        <?php endforeach; ?>
      </tr></thead><tbody>
        <?php foreach ($rows as $row): ?>
          <tr><td><a href="<?=escape(SEO_PUBLIC_ORIGIN.$row['path'])?>" target="_blank" rel="noopener noreferrer"><?=escape($row['path']==='/'?'Homepage':$row['path'])?></a></td>
          <td><?=escape(seo_category_label($row['category']))?></td>
          <?php foreach (['published','updated','reviewed'] as $key): ?>
            <td><?php if ($row[$key]===null): ?><span class="small-muted">Not recorded</span><?php else: ?><time datetime="<?=escape($row[$key])?>"><?=escape($row[$key])?></time><?php endif; ?></td>
          <?php endforeach; ?></tr>
        <?php endforeach; ?>
        <?php if (!$rows): ?><tr><td colspan="5" class="empty-state">No matching pages.</td></tr><?php endif; ?>
      </tbody></table></div>
      <p class="small-muted">Dates reflect the deployed GitHub registry. A review covers the whole page and may leave the content unchanged.</p>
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
