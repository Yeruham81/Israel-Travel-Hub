<?php
declare(strict_types=1);
require_once __DIR__.'/../private/src/Core.php';
require_once __DIR__.'/../private/src/ContentViews.php';
use function ITH\Admin\{content_snapshot_rows,content_filters,content_matching_rows,content_write_csv,role_allows,seo_categories};

function check(bool $condition,string $message): void {
    if (!$condition) throw new RuntimeException($message);
}
$pages=json_decode(file_get_contents(__DIR__.'/../../src/data/content-dates.json'),true,32,JSON_THROW_ON_ERROR);
$sha=str_repeat('a',40);$snapshot=['version'=>1,'commit'=>$sha,'pages'=>$pages];
$paths=array_keys($pages);$today=(new DateTimeImmutable('now',new DateTimeZone('Asia/Jerusalem')))->format('Y-m-d');
$rows=content_snapshot_rows($snapshot,$sha,$paths,$today);
check(count($rows)===count($pages),'All canonical records loaded');
$filters=content_filters([],seo_categories($paths));
$sorted=content_matching_rows($rows,$filters);
check(count($sorted)===count($rows),'Default filter includes all rows');
$unknown=content_matching_rows($rows,content_filters(['review'=>'unknown'],seo_categories($paths)));
check(count($unknown)===count(array_filter($pages,static fn($p)=>$p['lastReviewedAt']===null)),'Unknown reviews remain unknown');
foreach ($unknown as $row) check($row['reviewed']===null,'Unknown review filter');
$filtered=content_matching_rows($rows,content_filters(['q'=>'masada','category'=>'attractions'],seo_categories($paths)));
check(count($filtered)===1&&$filtered[0]['path']==='/attractions/masada/','Search and category filter');
$stream=fopen('php://temp','w+');content_write_csv($stream,$filtered);rewind($stream);$csv=stream_get_contents($stream);fclose($stream);
check(str_contains($csv,'Last reviewed')&&str_contains($csv,$pages['/attractions/masada/']['publishedAt']),'CSV includes canonical dates');
foreach ([
    array_replace($snapshot,['commit'=>str_repeat('b',40)]),
    array_replace($snapshot,['pages'=>array_diff_key($pages,['/'=>true])]),
    array_replace($snapshot,['pages'=>array_replace($pages,['/'=>array_replace($pages['/'],['lastReviewedAt'=>'2026-02-30'])])]),
] as $bad) {
    $rejected=false;
    try { content_snapshot_rows($bad,$sha,$paths,$today); } catch (RuntimeException $e) { $rejected=true; }
    check($rejected,'Invalid or unsynchronized snapshot rejected');
}
check(role_allows('owner','content')&&role_allows('admin','content')&&!role_allows('viewer','content')&&!role_allows('editor','content'),'Content permissions');
echo "Content date validation passed\n";
