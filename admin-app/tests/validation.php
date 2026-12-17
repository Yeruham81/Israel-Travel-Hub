<?php
declare(strict_types=1);
namespace ITH\Admin;

require dirname(__DIR__) . '/private/src/Core.php';
require dirname(__DIR__) . '/private/src/Auth.php';
require dirname(__DIR__) . '/private/src/Redirects.php';
require dirname(__DIR__) . '/private/src/SeoInventory.php';
require dirname(__DIR__) . '/private/src/SeoAudit.php';
require dirname(__DIR__) . '/private/src/SeoPublish.php';
require dirname(__DIR__) . '/private/src/SeoSearchConsole.php';

function verify(bool $condition, string $message): void {
    if (!$condition) { fwrite(STDERR, "FAIL: $message\n"); exit(1); }
}
function rejects(callable $callback): bool {
    try { $callback(); return false; }
    catch (\RuntimeException $error) { return true; }
}
verify(admin_date('2026-05-18')==='18/05/2026','Date display uses day/month/year');
verify(admin_date('2026-12-15 04:00:00')==='15/12/2026 04:00:00','Display retains time and calendar day');
verify(admin_date('2024-02-29')==='29/02/2024' && admin_date(null)==='—','Leap day and missing date display');
verify(admin_date('2026-02-30')==='2026-02-30','Invalid input is not silently normalized');
verify(role_allows('owner', 'users'), 'Only owners may manage users');
foreach (['analytics','affiliate'] as $module) {
    verify(role_allows('owner',$module),'Owner can view reporting module');
    foreach (['admin','editor','viewer'] as $role) verify(!role_allows($role,$module),'Reporting module restricted to owner');
}
verify(!role_allows('admin', 'users'), 'Administrators cannot add owner accounts');
verify(role_allows('editor', 'seo'), 'Editors can prepare SEO');
verify(!role_allows('viewer', 'redirects'), 'Viewers cannot modify redirects');
verify(role_allows('viewer', 'inbox'), 'Viewers may read inbox details');
verify(!can_delete_enquiry(['role'=>'viewer']), 'Viewers cannot delete messages');
verify(!can_delete_enquiry(['role'=>'editor']), 'Editors cannot delete messages');
verify(can_delete_enquiry(['role'=>'owner']), 'Owners may delete messages');
verify(can_delete_enquiry(['role'=>'admin']), 'Administrators may delete messages');
verify(!role_allows('editor', 'backups'), 'Editors cannot access backups');

verify(assert_path('/travel-blog/uber-in-israel/') === '/travel-blog/uber-in-israel/', 'Standard guide URL');
verify(rejects(fn() => assert_path('//external/')), 'Protocol-relative URLs blocked');
verify(rejects(fn() => assert_path('/../../secret')), 'Traversal URLs blocked');
verify(rejects(fn() => assert_path('/path?query=1')), 'Queries blocked in redirect paths');
verify(rejects(fn() => assert_redirect_destination('/foo/', '/foo/')), 'Self-redirect blocked');
verify(rejects(fn() => assert_redirect_destination('/admin/', '/foo/')), 'Admin redirect blocked');
verify(rejects(fn() => assert_redirect_destination('/foo/', '/api/secret/')), 'API redirect blocked');
verify(rejects(fn() => allowed('super_admin', ['admin','editor','viewer'])), 'Unsupported role blocked');
verify(rejects(fn() => validate_new_user('bad name', 'a-long-test-password', 'editor')), 'Invalid user handle blocked');
verify(rejects(fn() => validate_new_user('validname', 'short', 'editor')), 'Weak account password blocked');
validate_new_user('secondowner',str_repeat('x',72),'owner');
verify(rejects(fn()=>validate_new_user('secondowner',str_repeat('x',73),'owner')),'bcrypt byte limit enforced before hashing');
verify(rejects(fn()=>validate_account_password(str_repeat('a',14)."\0")),'NUL password rejected');
verify(account_profile('','')===[null,null]&&account_profile('Example Name','name@example.com')===['Example Name','name@example.com'],'Optional account profile');
verify(rejects(fn()=>account_profile('Name','invalid')),'Invalid account email rejected');
$onlyOwner=['id'=>1,'role'=>'owner','active'=>1,'deleted_at'=>null];
verify(rejects(fn()=>account_protect_owner([1=>$onlyOwner],$onlyOwner,'admin',true)),'Last active owner cannot be demoted');
verify(rejects(fn()=>account_protect_owner([1=>$onlyOwner],$onlyOwner,'owner',false)),'Last active owner cannot be disabled');
account_protect_owner([1=>$onlyOwner,2=>array_replace($onlyOwner,['id'=>2])],$onlyOwner,'owner',false);


$htaccess = file_get_contents(dirname(__DIR__) . '/web/.htaccess');
verify(strpos($htaccess, 'DirectoryIndex index.php') !== false, 'PHP entrypoint configured');
verify(ADMIN_REFERRER_POLICY === 'same-origin', 'Browser POST retains same-origin Origin');
verify(str_contains($htaccess, 'Header always set Referrer-Policy "' . ADMIN_REFERRER_POLICY . '"'), 'Apache and PHP referrer policies agree');
verify(str_contains($htaccess, 'Header onsuccess unset Content-Security-Policy'), 'Admin clears inherited CSP in normal response table');
verify(str_contains($htaccess, 'Header always set Content-Security-Policy "' . ADMIN_CONTENT_SECURITY_POLICY . '"'), 'Apache and PHP admin CSP agree');
verify(str_contains($htaccess, 'Header always set Permissions-Policy "' . ADMIN_PERMISSIONS_POLICY . '"'), 'Apache and PHP permissions policies agree');
verify(str_contains(ADMIN_CONTENT_SECURITY_POLICY, "default-src 'none'") && str_contains(ADMIN_CONTENT_SECURITY_POLICY, "frame-ancestors 'none'"), 'Strict admin policy preserved');
$_SESSION = ['csrf' => str_repeat('a', 64)];
$_SERVER['REQUEST_METHOD'] = 'POST';
$_SERVER['HTTP_HOST'] = 'www.israel-taxi.com';
$_POST = ['csrf' => $_SESSION['csrf']];
$_SERVER['HTTP_ORIGIN'] = 'https://www.israel-taxi.com';
assert_post_csrf();
foreach (['null', 'https://foreign.example', 'http://www.israel-taxi.com', 'https://www.israel-taxi.com:444'] as $origin) {
    $_SERVER['HTTP_ORIGIN'] = $origin;
    try {
        assert_post_csrf();
        verify(false, 'Untrusted Origin must be rejected');
    } catch (CsrfRejected $error) {
        verify(true, 'Untrusted Origin rejected');
    }
}
$_SERVER['HTTP_ORIGIN'] = 'https://www.israel-taxi.com';
$_POST['csrf'] = str_repeat('b', 64);
try {
    assert_post_csrf();
    verify(false, 'Mismatched CSRF must be rejected');
} catch (CsrfRejected $error) {
    verify(true, 'Mismatched CSRF rejected');
}
unset($_SERVER['HTTP_ORIGIN']);
$_POST['csrf'] = $_SESSION['csrf'];
assert_post_csrf(); // Non-browser clients still require the session token.
$_SERVER['REQUEST_METHOD'] = 'GET';
verify(rejects(fn() => assert_post_csrf()), 'Non-POST request rejected');
$_POST = [];
$_SESSION = [];
// Live redirect tests use a disposable webroot; never the real site.
$dir=sys_get_temp_dir().'/ith-redirect-'.bin2hex(random_bytes(8));
$root=$dir.'/public_html';$private=$dir.'/private-admin';
mkdir($dir,0700);mkdir($root);mkdir($private,0700);mkdir($root.'/destination');
file_put_contents($root.'/destination/index.html','<html></html>');
file_put_contents($root.'/sitemap.xml','<urlset><url><loc>https://www.israel-taxi.com/destination/</loc></url></urlset>');
$original="# Preserve this header\n<IfModule mod_rewrite.c>\n  RewriteEngine On\n  RewriteRule ^old/?$ /destination/ [R=301,L]\n  RewriteCond %{HTTP_HOST} ^israel-taxi\\.com$ [NC]\n  RewriteRule ^(.*)$ https://www.israel-taxi.com/$1 [R=301,L]\n".REDIRECT_BEGIN."\n".REDIRECT_END."\n</IfModule>\n# Preserve this footer\n";
file_put_contents($root.'/.htaccess',$original);chmod($root.'/.htaccess',0644);
verify(count(redirect_inventory($original))===2,'Live inventory includes exact and conditional 301');
verify(redirect_inventory($original)[1]['canonical'],'Canonical host redirect retained');
$inventory=redirect_inventory($original);
$display=redirect_display_row($inventory[1]);
verify($display['source']==='israel-taxi.com/*' && $display['target']==='www.israel-taxi.com/*','Friendly canonical domain labels');
verify($inventory[1]['source']==='^(.*)$' && $inventory[1]['target']==='https://www.israel-taxi.com/$1','Raw canonical rule remains unchanged');
verify(redirect_display_row($inventory[0])===$inventory[0],'Other redirect labels remain unchanged');
verify(redirect_write_ready($original,$root,$private),'Valid block writable without a persistent layout signature');
file_put_contents($private.'/redirects-layout.sha256',str_repeat('0',64));
verify(redirect_write_ready($original,$root,$private),'Obsolete signature does not block writes');
unlink($private.'/redirects-layout.sha256');
verify(!redirect_write_ready(str_replace(REDIRECT_BEGIN,'# Missing marker',$original),$root,$private),'Missing managed block still rejected');
verify(!redirect_write_ready(str_replace(REDIRECT_END,"  RewriteEngine Off\n".REDIRECT_END,$original),$root,$private),'Unexpected managed directive still rejected');
$owner=['role'=>'owner','id'=>1];
foreach ([['/old/','/destination/'],['/new/','/old/'],['/destination/','/destination/'],['/admin/','/destination/'],['/new/','https://foreign.example/'],['/new/','/missing/'],["/bad\nRewriteRule",'/destination/'],['/','/destination/']] as [$source,$target]) {
    verify(rejects(fn()=>redirect_add_live($owner,$source,$target,$root,$private)),'Unsafe redirect rejected');
}
verify(rejects(fn()=>redirect_add_live(['role'=>'editor'],'/new/','/destination/',$root,$private)),'Editor cannot add live redirect');
verify(file_get_contents($root.'/.htaccess')===$original,'Rejected changes preserve bytes');
redirect_add_live($owner,'https://www.israel-taxi.com/new','/destination/',$root,$private);
$updated=file_get_contents($root.'/.htaccess');
verify(count(redirect_inventory($updated))===3 && str_contains($updated,'  RewriteRule ^new/?$ /destination/ [R=301,L]'),'New exact 301 written');
verify(redirect_layout_hash($updated)===redirect_layout_hash($original),'Outside block unchanged');
verify((fileperms($root.'/.htaccess')&0777)===0644,'Original permissions retained');
$backups=glob($private.'/redirects-backups/*.bak');
verify(count($backups)===1 && file_get_contents($backups[0])===$original,'Exact private backup retained');
$layout=redirect_layout($updated);
$managed=redirect_managed_ids($layout);
$newId=array_key_first($managed);
verify(redirect_edit_id(redirect_inventory($updated)[1],$managed)===null,'Canonical rule protected');
verify(redirect_edit_id(redirect_inventory($updated)[0],$managed)===null,'Legacy rule outside block protected');
verify(redirect_edit_id(redirect_inventory($updated)[2],$managed)===$newId,'Managed rule editable');
verify(rejects(fn()=>redirect_change_live($owner,str_repeat('a',64),null,null,$root,$private)),'Unknown rule cannot be deleted');
verify(rejects(fn()=>redirect_change_live(['role'=>'editor'],$newId,null,null,$root,$private)),'Editor cannot delete');
redirect_change_live($owner,$newId,'/renamed/','/destination/',$root,$private);
$edited=file_get_contents($root.'/.htaccess');
verify(str_contains($edited,'^renamed/?$') && !str_contains($edited,'^new/?$'),'Edit replaces exact managed line');
verify(rejects(fn()=>redirect_change_live($owner,$newId,null,null,$root,$private)),'Stale edit token cannot delete replacement');
$editId=array_key_first(redirect_managed_ids(redirect_layout($edited)));
redirect_change_live($owner,$editId,null,null,$root,$private);
verify(file_get_contents($root.'/.htaccess')===$original,'Delete restores exact original bytes');
$legacy="# unchanged\n".REDIRECT_BEGIN."\n  # preserved comment\n  RewriteRule ^old/?$ https://www.israel-taxi.com/destination/ [R=301,L]\n".REDIRECT_END."\n";
// Fixture for block with absolute target and comments (not a production migration).
$legacyLayout=redirect_layout($legacy);
verify(count(redirect_managed_ids($legacyLayout))===1,'Absolute canonical targets and comments supported');
$row=redirect_inventory($original)[0];
$valid=redirect_check_row($row,fn($url)=>str_contains($url,'/old/')?['code'=>301,'location'=>'/destination/']:['code'=>200]);
verify($valid['status']==='valid','Health check confirms expected 301 and 200');
$chain=redirect_check_row($row,fn($url)=>str_contains($url,'/old/')?['code'=>301,'location'=>'/destination/']:(str_contains($url,'/destination/')?['code'=>301,'location'=>'/final/']:['code'=>200]));
verify($chain['status']==='chain','Health check detects chain');
$broken=redirect_check_row($row,fn($url)=>str_contains($url,'/old/')?['code'=>301,'location'=>'/destination/']:['code'=>404]);
verify($broken['status']==='broken','Health check detects broken target');
$unsafe=redirect_check_row($row,fn($url)=>['code'=>301,'location'=>'https://foreign.example/']);
verify($unsafe['status']==='broken' && redirect_probe_url('https://www.israel-taxi.com/api/')===null,'Check never follows foreign or protected URLs');
verify(redirect_check_row($row,fn($url)=>['code'=>0])['status']==='unchecked','Network failure is not broken redirect');
$external=$updated."# external change\n";
file_put_contents($root.'/.htaccess',$external);
verify(redirect_write_ready($external,$root,$private),'External configuration edit no longer locks writer');
redirect_add_live($owner,'/later/','/destination/',$root,$private);
$afterExternal=file_get_contents($root.'/.htaccess');
verify(str_contains($afterExternal,'^later/?$') && redirect_layout_hash($afterExternal)===redirect_layout_hash($external),'Write preserves latest external configuration');
verify(rejects(fn()=>redirect_mutate_live($owner,fn($old,$layout,$root)=>$old."# forbidden outside edit\n",$root,$private)),'Mutation outside managed block rejected');
verify(file_get_contents($root.'/.htaccess')===$afterExternal,'Rejected outside mutation leaves file untouched');
$backups=glob($private.'/redirects-backups/*.bak');
foreach ($backups as $backup) unlink($backup);
rmdir($private.'/redirects-backups');unlink($private.'/redirects.lock');unlink($root.'/.htaccess');unlink($root.'/sitemap.xml');unlink($root.'/destination/index.html');rmdir($root.'/destination');rmdir($root);rmdir($private);rmdir($dir);
fwrite(STDOUT, "PASS: live redirect inventory, permissions, safe atomic writes, backup and managed-block boundary guard\n");
fwrite(STDOUT, "PASS: PHP admin roles, path safety, passwords and entrypoint security\n");


// The SEO inventory reads disposable static files only; never real website or database proposals.
$seoDir=sys_get_temp_dir().'/ith-seo-'.bin2hex(random_bytes(8));
mkdir($seoDir,0700);mkdir($seoDir.'/guide');mkdir($seoDir.'/missing');mkdir($seoDir.'/linked');
$seoMap='<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>https://www.israel-taxi.com/</loc></url><url><loc>https://www.israel-taxi.com/guide/</loc></url><url><loc>https://www.israel-taxi.com/missing/</loc></url><url><loc>https://www.israel-taxi.com/linked/</loc></url></urlset>';
file_put_contents($seoDir.'/sitemap.xml',$seoMap);
$html='<!doctype html><html><head><meta charset="utf-8"><title>Israel &amp; Travel — café</title><meta name="description" content="Actual description"><meta name="ROBOTS" content="index,follow"><meta name="googlebot" content="noindex"><link rel="CANONICAL" href="https://www.israel-taxi.com/"><meta property="og:title" content="Social title"><meta property="og:description" content="Social description"><meta property="og:image" content="https://www.israel-taxi.com/images/share.webp"><script type="application/ld+json">{"@graph":[{"@type":["WebPage","AboutPage"]},{"@type":"Person"}]}</script><script type="application/ld+json">{bad}</script></head><body><h1>Actual &amp; heading</h1><h1>Another heading</h1></body></html>';
// Hostinger's actual prerendered HTML contains three literal NUL bytes in router match IDs.
$hydration='<script>($R["tsr"]);matches:$R[10]=[$R[11]={i:"__root__'."\0".'",s:"success"},$R[12]={i:"'."\0\0".'",s:"success"}];$_TSR.e();</script>';
$hydratedHtml=str_replace('</body>',$hydration.'</body>',$html);
verify(substr_count($hydratedHtml,"\0")===3,'Production-shaped hydration fixture');
file_put_contents($seoDir.'/index.html',$hydratedHtml);
verify(seo_parse_html($hydratedHtml)===seo_parse_html($html),'Hydration NUL bytes do not affect metadata, H1 or schema');
verify(seo_parse_html($hydratedHtml,true)===seo_parse_html($html,true),'Hydration NUL bytes do not affect summary');
verify(rejects(fn()=>seo_parse_html(str_replace('Actual description',"Actual\0 description",$hydratedHtml))),'Unexpected NUL in metadata remains rejected');
verify(rejects(fn()=>seo_parse_html(str_replace('{bad}',"{\0bad}",$hydratedHtml))),'Unexpected NUL in JSON-LD remains rejected');
verify(rejects(fn()=>seo_read_file($seoDir,'index.html',SEO_HTML_LIMIT)),'Strict non-HTML reader rejects NUL');
verify(rejects(fn()=>seo_read_file($seoDir,'index.html',100,true)),'HTML byte limit remains enforced');
file_put_contents($seoDir.'/sitemap.xml',$seoMap."\0");
verify(rejects(fn()=>seo_sitemap_paths($seoDir)),'Sitemap XML with NUL rejected');
file_put_contents($seoDir.'/sitemap.xml',$seoMap);
file_put_contents($seoDir.'/guide/index.html','<!doctype html><html><head><title>Guide</title><meta name="description" content="First"><meta name="description" content="Second"></head><body><h1>Guide</h1></body></html>');
symlink($seoDir.'/index.html',$seoDir.'/linked/index.html');
$seoPaths=seo_sitemap_paths($seoDir);
verify($seoPaths===['/','/guide/','/linked/','/missing/'],'Actual sitemap page list');
$seo=seo_published_page($seoDir,'/',$seoPaths);
verify($seo['title']===['Israel & Travel — café'] && $seo['description']===['Actual description'],'UTF-8 and HTML entities preserved');
verify($seo['robots']===['index,follow'] && $seo['googlebot']===['noindex'] && $seo['canonical']===[SEO_PUBLIC_ORIGIN.'/'],'Actual robots and canonical');
verify($seo['og_title']===['Social title'] && $seo['og_description']===['Social description'] && $seo['og_image']===['https://www.israel-taxi.com/images/share.webp'],'Social metadata read from HTML');
verify($seo['h1']===['Actual & heading','Another heading'] && $seo['schema_types']===['AboutPage','Person','WebPage'] && $seo['schema_count']===2 && $seo['schema_invalid']===1,'H1 and nested JSON-LD inventory');
$seoRows=seo_inventory($seoDir,$seoPaths);
$seoCounts=seo_inventory_counts($seoRows);
verify($seoCounts===['total'=>4,'read'=>2,'missing'=>0,'noindex'=>1,'unread'=>2],'Counts distinguish unread pages and explicit noindex');
verify(seo_list_length_state('title',str_repeat('é',50))==='within' && seo_list_length_state('title',str_repeat('a',61))==='long','Unicode title counts and upper guidance');
verify(seo_list_length_state('description',str_repeat('a',119))==='short' && seo_list_length_state('description',str_repeat('a',160))==='within' && seo_list_length_state('description','')==='missing','Description guidance and empty values');
verify(in_array('Noindex',array_column(seo_list_notes($seoRows[0]),'label'),true),'Noindex exception shown inline');
verify(in_array('Description duplicate',array_column(seo_list_notes($seoRows[1]),'label'),true),'Duplicate description noted inline');
verify(seo_list_notes($seoRows[2])[0]['label']==='Unread','Unread page not treated as missing metadata');
verify(seo_list_notes(array_replace($seoRows[0],['title'=>[str_repeat('a',55)],'description'=>[str_repeat('a',145)],'robots'=>['index,follow'],'googlebot'=>[]]))===[],'Normal SEO row has no warning');
verify(seo_list_filters(['sort'=>'robots'],seo_categories($seoPaths))['sort']==='path','Obsolete Robots sort safely falls back');
verify(file_get_contents($seoDir.'/index.html')===$hydratedHtml,'SEO inventory preserves exact published HTML bytes');
$cats=seo_categories($seoPaths);
verify($cats['home']==='Homepage' && $cats['guide']==='Guide' && seo_category('/terms-of-use/')==='legal','Categories derive from actual paths');
verify($seoRows[0]['canonical']===[SEO_PUBLIC_ORIGIN.'/'],'Summary extracts canonical without a second HTML read');
verify(in_array('canonical_missing',array_column(seo_list_notes($seoRows[1]),'code'),true),'Missing canonical flagged inline');
verify(in_array('canonical_mismatch',array_column(seo_list_notes(array_replace($seoRows[0],['canonical'=>[SEO_PUBLIC_ORIGIN.'/guide/']])),'code'),true),'Mismatched canonical flagged inline');
$shared=seo_list_cross_page_notes([
    $seoRows[0],
    array_replace($seoRows[1],['title'=>['ISRAEL & TRAVEL — CAFÉ'],'description'=>['Actual   description'],'canonical'=>[SEO_PUBLIC_ORIGIN.'/guide/']]),
    $seoRows[2],
    array_replace($seoRows[1],['path'=>'/ambiguous/','title'=>['ISRAEL & TRAVEL — CAFÉ','Other'],'description'=>[''],'canonical'=>[SEO_PUBLIC_ORIGIN.'/ambiguous/']]),
]);
verify(array_column($shared[0]['cross_page_notes'],'code')===['title_shared','description_shared'] && $shared[0]['cross_page_notes'][0]['related_paths']===['/guide/'],'Case and whitespace normalized across readable pages only');
verify($shared[2]['cross_page_notes']===[] && $shared[3]['cross_page_notes']===[],'Unread and ambiguous values do not generate cross-page duplicates');
$duplicateFiltered=seo_list_results($shared,seo_list_filters(['status'=>'duplicate','category'=>'guide'],$cats));
verify($duplicateFiltered['total']===2,'Duplicate filter combines with category and covers shared and multiple tags');
$unreadFiltered=seo_list_results($seoRows,seo_list_filters(['status'=>'unread'],$cats));
verify($unreadFiltered['total']===2,'Unread status excludes readable pages');
$noindexFiltered=seo_list_results($seoRows,seo_list_filters(['status'=>'noindex'],$cats));
verify($noindexFiltered['total']===1 && $noindexFiltered['rows'][0]['path']==='/','Noindex status uses HTML directives only');
verify(seo_list_filters(['status'=>['invalid']],$cats)['status']==='','Malformed status safely normalized');
verify(seo_list_filters(['status'=>'invented'],$cats)['status']==='','Unknown status safely normalized');
$filtered=seo_list_results($seoRows,seo_list_filters(['q'=>'CAFÉ'],$cats));
verify($filtered['total']===1 && $filtered['rows'][0]['path']==='/','Case-insensitive metadata search');
$filtered=seo_list_results($seoRows,seo_list_filters(['category'=>'guide'],$cats));
verify($filtered['total']===1 && $filtered['rows'][0]['path']==='/guide/','Category filter');
$filtered=seo_list_results($seoRows,seo_list_filters(['sort'=>'title','dir'=>'desc'],$cats));
verify(array_column($filtered['rows'],'path')===['/','/guide/','/linked/','/missing/'],'Title sorting keeps unavailable rows last');
$many=[];
for ($i=1;$i<=60;$i++) $many[]=array_replace($seoRows[0],['path'=>'/page-'.$i.'/']);
$paged=seo_list_results($many,seo_list_filters(['p'=>2,'size'=>25],$cats));
verify($paged['total']===60 && $paged['from']===26 && $paged['to']===50 && count($paged['rows'])===25 && $paged['rows'][0]['path']==='/page-26/','Pagination and natural URL sorting');
$paged=seo_list_results($many,seo_list_filters(['p'=>99,'size'=>25],$cats));
verify($paged['p']===3 && $paged['to']===60 && count($paged['rows'])===10,'Out-of-range page clamped');
$bad=seo_list_filters(['q'=>[],'category'=>[],'sort'=>'invalid','dir'=>[],'size'=>999,'p'=>-1],$cats);
verify($bad===['q'=>'','category'=>'','sort'=>'path','dir'=>'asc','size'=>25,'p'=>1,'status'=>''],'Malformed filters safely normalized');
$preview=seo_preview_fields($seo);
verify($preview===['title'=>'Israel & Travel — café','description'=>'Actual description','og_title'=>'Social title','og_description'=>'Social description'],'Preview starts from published values');
verify(seo_preview_length('café')===4,'Preview counter handles Unicode');
verify(count(seo_preview_robot_options(['role'=>'editor']))===1 && isset(seo_preview_robot_options(['role'=>'owner'])['noindex,follow']),'Robots preview restricted to administrator');
mkdir($seoDir.'/images');file_put_contents($seoDir.'/images/share.webp','fixture');
verify(seo_existing_image_url($seoDir,'/images/share.webp')===SEO_PUBLIC_ORIGIN.'/images/share.webp','Existing same-site share image accepted');
verify(seo_image_choices($seoDir,$seoRows,$seo['og_image'])===[SEO_PUBLIC_ORIGIN.'/images/share.webp'=>'share.webp'],'Published image candidates deduplicated');
symlink($seoDir.'/images/share.webp',$seoDir.'/images/linked.webp');
foreach (['https://foreign.example/images/share.webp','//foreign.example/share.webp','/images/../share.webp','/images/share.webp?x=1','/images/linked.webp','/images/missing.webp','/admin/test.webp'] as $badImage) verify(seo_existing_image_url($seoDir,$badImage)===null,'Unsafe or absent image not previewed');
unlink($seoDir.'/images/linked.webp');unlink($seoDir.'/images/share.webp');rmdir($seoDir.'/images');
$cleanMeta=array_replace($seo,['googlebot'=>[],'robots'=>['index,follow']]);
$input=['title'=>'New search title','description'=>'Actual description','og_title'=>'Social title','og_description'=>'Social description','og_image'=>'','robots'=>''];
$changes=seo_publish_plan($seoDir,$cleanMeta,$input);
verify($changes===['title'=>'New search title','og_title'=>'Social title'],'Only changed search title and explicit OG preservation planned');
verify(rejects(fn()=>seo_publish_plan($seoDir,$cleanMeta,array_replace($input,['robots'=>'noindex,follow']))),'Robots publication protected');
verify(rejects(fn()=>seo_publish_plan($seoDir,$cleanMeta,array_replace($input,['description'=>str_repeat('a',161)]))),'Existing production description cap enforced');
verify(!seo_publish_allowed(['role'=>'editor'])&&seo_publish_allowed(['role'=>'owner']),'Publishing permission');
$head=str_repeat('a',40);$tree=str_repeat('b',40);$newTree=str_repeat('c',40);$newCommit=str_repeat('d',40);$calls=[];
$request=function($method,$endpoint,$body=null) use (&$calls,$head,$tree,$newTree,$newCommit) {
    $calls[]=[$method,$endpoint,$body];
    return match($endpoint) {
        '/git/ref/heads/main'=>['object'=>['sha'=>$head]],
        '/git/commits/'.$head=>['tree'=>['sha'=>$tree]],
        '/contents/'.SEO_REGISTRY_PATH.'?ref='.$head=>['encoding'=>'base64','content'=>base64_encode("{}\n")],
        '/git/trees'=>['sha'=>$newTree],
        '/git/commits'=>['sha'=>$newCommit],
        '/git/refs/heads/main'=>['object'=>['sha'=>$newCommit]],
        default=>throw new \LogicException('Unexpected mock request'),
    };
};
verify(seo_commit_changes($head,'/',$changes,$request)===$newCommit,'Mock GitHub commit successful');
verify(count($calls)===6 && $calls[3][2]['tree'][0]['path']===SEO_REGISTRY_PATH && $calls[4][2]['parents']===[$head] && $calls[5][2]===['sha'=>$newCommit,'force'=>false],'Only registry written and non-force ref update');
verify(rejects(fn()=>seo_commit_changes(str_repeat('e',40),'/',$changes,$request)),'Stale deployed version rejected');
verify(seo_gsc_allowed(['role'=>'owner'])&&!seo_gsc_allowed(['role'=>'admin'])&&!seo_gsc_allowed(['role'=>'editor']),'Search performance preserves owner-only analytics permission');
verify(seo_gsc_days('7')===7&&seo_gsc_days('365')===365&&seo_gsc_days([])===28&&seo_gsc_days('1000')===28,'Allowed reporting periods');
verify(seo_gsc_range(28,new \DateTimeImmutable('2026-12-03T02:00:00Z'))===['2026-11-05','2026-12-02'],'Search Console dates use Pacific Time without affiliate cutoff');
$report=seo_gsc_report('sc-domain:israel-taxi.com','2026-12-01','2026-12-02',$seoPaths,'fixture',static function($url,$headers,$body) {
    $q=json_decode($body,true,32,JSON_THROW_ON_ERROR);
    verify(str_contains($url,'sc-domain%3Aisrael-taxi.com/searchAnalytics/query')&&in_array('Authorization: Bearer fixture',$headers,true),'Read-only GSC request');
    verify($q['dimensions']===['page']&&$q['aggregationType']==='auto'&&$q['type']==='web'&&$q['dataState']==='all'&&$q['rowLimit']===SEO_GSC_LIMIT,'One bounded page-aggregated query');
    return ['responseAggregationType'=>'byPage','rows'=>[
        ['keys'=>[SEO_PUBLIC_ORIGIN.'/'],'clicks'=>10,'impressions'=>100,'ctr'=>0.1,'position'=>5.25],
        ['keys'=>[SEO_PUBLIC_ORIGIN.'/guide/'],'clicks'=>0,'impressions'=>4,'ctr'=>0,'position'=>12],
        ['keys'=>['https://israel-taxi.com/'],'clicks'=>3,'impressions'=>4,'ctr'=>0.75,'position'=>1],
        ['keys'=>[SEO_PUBLIC_ORIGIN.'/unlisted/'],'clicks'=>3,'impressions'=>4,'ctr'=>0.75,'position'=>1],
    ]];
});
verify(array_keys($report['rows'])===['/','/guide/']&&!$report['limited'],'Exact sitemap URLs only');
verify(seo_gsc_format($report['rows']['/'],'ctr')==='10.00%'&&seo_gsc_format($report['rows']['/guide/'],'clicks')==='0'&&seo_gsc_format(null,'clicks')==='—','CTR and missing/zero distinction');
verify(seo_gsc_format(['impressions'=>'0','position'=>0],'position')==='—','Position undefined without impressions');
verify(rejects(fn()=>seo_gsc_parse(['responseAggregationType'=>'byProperty'],$seoPaths)),'Wrong GSC aggregation rejected');
verify(rejects(fn()=>seo_gsc_parse(['responseAggregationType'=>'byPage','rows'=>[['keys'=>[SEO_PUBLIC_ORIGIN.'/'],'clicks'=>-1,'impressions'=>5,'ctr'=>0,'position'=>1]]],$seoPaths)),'Invalid provider metrics rejected');
$snapshot=['property'=>'sc-domain:israel-taxi.com','days'=>28,'from'=>'2026-12-01','to'=>'2026-12-02','fetched_at'=>time()]+$report;
seo_gsc_cache_write($seoDir,28,$snapshot);
verify(seo_gsc_cache_read($seoDir,28,'sc-domain:israel-taxi.com')===$snapshot&&seo_gsc_cache_read($seoDir,7,'sc-domain:israel-taxi.com')===null,'Private period cache round trip');
verify(seo_gsc_cache_read($seoDir,28,'sc-domain:foreign.example')===null,'Cache isolated by property');
verify(seo_gsc_previous_range('2026-11-05','2026-12-02')===['2026-10-08','2026-11-04'],'Adjacent equal-length 28 day comparison');
verify(seo_gsc_previous_range('2024-02-29','2024-03-06')===['2024-02-22','2024-02-28'],'Leap day and calendar comparison');
$periodCalls=[];
$paired=seo_gsc_paired_report('sc-domain:israel-taxi.com','2026-12-01','2026-12-02',$seoPaths,'fixture',static function($url,$headers,$body) use (&$periodCalls) {
    $q=json_decode($body,true,32,JSON_THROW_ON_ERROR);
    $periodCalls[]=[$q['startDate'],$q['endDate']];
    $previous=$q['startDate']==='2026-11-29';
    return ['responseAggregationType'=>'byPage','rows'=>[
        ['keys'=>[SEO_PUBLIC_ORIGIN.'/'],'clicks'=>$previous?8:10,'impressions'=>$previous?80:100,'ctr'=>0.1,'position'=>$previous?7.25:5.25],
    ]];
});
verify($periodCalls===[['2026-12-01','2026-12-02'],['2026-11-29','2026-11-30']],'Two bounded queries use adjacent non-overlapping periods');
$pairedSnapshot=['property'=>'sc-domain:israel-taxi.com','days'=>28,'from'=>'2026-12-01','to'=>'2026-12-02','fetched_at'=>time()]+$paired;
seo_gsc_cache_write($seoDir,28,$pairedSnapshot);
verify(seo_gsc_cache_read($seoDir,28,'sc-domain:israel-taxi.com')===$pairedSnapshot,'Paired cache round trip');
$badComparison=$pairedSnapshot;$badComparison['previous']['from']='2026-11-28';
seo_gsc_cache_write($seoDir,28,$badComparison);
$readComparison=seo_gsc_cache_read($seoDir,28,'sc-domain:israel-taxi.com');
verify($readComparison['rows']===$pairedSnapshot['rows']&&!isset($readComparison['previous']),'Invalid comparison cannot hide current data');
$current=$paired['rows']['/'];$previous=$paired['previous']['rows']['/'];
verify(seo_gsc_delta($current,$previous,'clicks')===['label'=>'+25.0%','state'=>'positive','previous'=>'8'],'Relative click change');
verify(seo_gsc_delta($current,$previous,'position')['label']==='−2.0'&&seo_gsc_delta($current,$previous,'position')['state']==='positive','Lower position is an improvement');
verify(seo_gsc_delta(['ctr'=>0.125,'impressions'=>100],['ctr'=>0.1,'impressions'=>100],'ctr')['label']==='+2.50 pp','CTR uses percentage points');
verify(seo_gsc_delta(['clicks'=>10],['clicks'=>0],'clicks')['label']==='New'&&seo_gsc_delta(['clicks'=>0],['clicks'=>0],'clicks')['label']==='0%','Explicit zero baseline handled without division by zero');
verify(seo_gsc_delta(['clicks'=>0],['clicks'=>10],'clicks')['label']==='−100.0%'&&seo_gsc_delta(['clicks'=>0],['clicks'=>10],'clicks')['state']==='negative','Explicit decline');
verify(seo_gsc_delta($current,null,'clicks')===null&&seo_gsc_delta(null,$previous,'impressions')===null&&seo_gsc_delta(['ctr'=>0,'impressions'=>0],$previous,'ctr')===null,'Missing rows and undefined CTR never fabricate deltas');
$partial=seo_gsc_paired_report('sc-domain:israel-taxi.com','2026-12-01','2026-12-02',$seoPaths,'fixture',static function($url,$headers,$body) {
    $q=json_decode($body,true,32,JSON_THROW_ON_ERROR);
    if ($q['startDate']==='2026-11-29') throw new AnalyticsRemoteError('http_400');
    return ['responseAggregationType'=>'byPage','rows'=>[['keys'=>[SEO_PUBLIC_ORIGIN.'/'],'clicks'=>10,'impressions'=>100,'ctr'=>0.1,'position'=>5.25]]];
});
verify($partial['comparison_unavailable']===true&&!isset($partial['previous'])&&$partial['rows']===$paired['rows'],'Previous period failure preserves valid current report');
verify(seo_gsc_previous_range('2025-12-03','2026-12-02')===['2024-12-03','2025-12-02'],'365-day previous period remains adjacent');
verify(seo_gsc_delta(['position'=>12,'impressions'=>100],['position'=>10,'impressions'=>100],'position')['state']==='negative','Higher numeric position is a decline');
unlink(seo_gsc_cache_path($seoDir,28));
require_once dirname(__DIR__).'/private/src/SeoIndexInspection.php';
$indexFixture=['inspectionResult'=>['indexStatusResult'=>['verdict'=>'PASS','coverageState'=>'Submitted and indexed','googleCanonical'=>SEO_PUBLIC_ORIGIN.'/','indexingState'=>'INDEXING_ALLOWED','lastCrawlTime'=>'2026-12-02T10:00:00Z']]];
$indexParsed=seo_index_parse($indexFixture);
verify(seo_index_status($indexParsed)==='indexed' && seo_index_status(['verdict'=>'NEUTRAL'])==='excluded' && seo_index_status(['verdict'=>'NEUTRAL','robotsTxtState'=>'DISALLOWED'])==='error' && seo_index_status(['verdict'=>'FAIL'])==='error' && seo_index_status(['verdict'=>'VERDICT_UNSPECIFIED'])==='unknown' && seo_index_status(null)==='unchecked','Google index verdict distinct from HTML indexability and missing results');
verify(rejects(fn()=>seo_index_parse([])) && rejects(fn()=>seo_index_parse(['inspectionResult'=>['indexStatusResult'=>['verdict'=>[]]]])),'Malformed inspection result rejected');
$indexMock=static function($url,$headers,$body) use ($indexFixture) {
    $request=json_decode($body,true,16,JSON_THROW_ON_ERROR);
    verify($url===SEO_INDEX_ENDPOINT && $request['siteUrl']===SEO_INDEX_PROPERTY && str_starts_with($request['inspectionUrl'],SEO_PUBLIC_ORIGIN.'/') && in_array('Authorization: Bearer fixture',$headers,true),'Fixed inspection endpoint, property and OAuth scope');
    return $indexFixture;
};
verify(seo_index_inspect(SEO_INDEX_PROPERTY,'/',$seoPaths,'fixture',$indexMock)===$indexParsed,'Inspection request parsed');
verify(rejects(fn()=>seo_index_inspect(SEO_INDEX_PROPERTY,'/admin/',$seoPaths,'fixture',static fn()=>throw new \LogicException('Unexpected remote request'))),'Invalid page rejected before network');
verify(rejects(fn()=>seo_index_inspect('sc-domain:foreign.example','/',$seoPaths,'fixture',static fn()=>throw new \LogicException('Unexpected remote request'))),'Foreign property rejected before network');
file_put_contents($seoDir.'/analytics-schedule.json',json_encode(['enabled'=>true,'ga4'=>'123','gsc'=>SEO_INDEX_PROPERTY,'bing'=>'https://israel-taxi.com/','tp-stats'=>'12345','awin-publisher'=>'123456','awin-regions'=>['GB']],JSON_THROW_ON_ERROR));
$indexNow=new \DateTimeImmutable('now');
$indexRefresh=seo_index_refresh($seoDir,$seoDir,null,$indexMock,static fn($http)=>'fixture',$indexNow);
$indexCache=seo_index_cache_read($seoDir);
verify($indexRefresh['updated']===4 && $indexCache['attempts']===4 && count($indexCache['rows'])===4,'Daily batch stores only current sitemap snapshots and persists attempt budget');
verify((fileperms($seoDir.'/seo-index-inspection.json')&0777)===0600,'Index cache private file permissions');
$indexRecent=seo_index_refresh($seoDir,$seoDir,'/',static fn()=>throw new \LogicException('Unexpected refresh'),static fn()=>throw new \LogicException('Unexpected token'),$indexNow);
verify($indexRecent['reason']==='recent','Manual refresh cooldown');
$oldIndex=$indexCache['rows']['/'];
$future=$indexNow->modify('+10 minutes');
$indexFailure=seo_index_refresh($seoDir,$seoDir,'/',static fn()=>throw new AnalyticsRemoteError('http_429'),static fn()=> 'fixture',$future);
$indexAfter=seo_index_cache_read($seoDir);
verify($indexFailure['failed']===1 && $indexAfter['rows']['/']===$oldIndex,'Remote failure preserves last known index result');
$indexAfter['day']=seo_index_budget_day($future);$indexAfter['attempts']=SEO_INDEX_DAILY_LIMIT;seo_index_cache_write($seoDir,$indexAfter);
$budget=seo_index_refresh($seoDir,$seoDir,'/',static fn()=>throw new \LogicException('Unexpected request'),static fn()=>throw new \LogicException('Unexpected token'),$future);
verify($budget['updated']===0,'Exhausted daily budget stops refresh');
$indexRows=$seoRows;$indexRows[0]['index_status']='indexed';
$indexFilters=seo_list_filters([],$cats);$indexFilters['index_status']='indexed';
verify(seo_list_results($indexRows,$indexFilters)['total']===1 && seo_index_filter(['indexed'])==='','Index filter applied before pagination');
require_once dirname(__DIR__).'/private/src/SeoSearchQueries.php';
$queryFixture=['responseAggregationType'=>'byPage','rows'=>[
    ['keys'=>['airport taxi'], 'clicks'=>4,'impressions'=>80,'ctr'=>0.05,'position'=>12.3],
    ['keys'=>['<example> café'], 'clicks'=>12,'impressions'=>120,'ctr'=>0.1,'position'=>6.4],
    ['keys'=>['ben gurion transfer'], 'clicks'=>4,'impressions'=>90,'ctr'=>4/90,'position'=>9],
]];
$queryParsed=seo_query_parse($queryFixture);
verify(array_column($queryParsed['rows'],'query')===['<example> café','ben gurion transfer','airport taxi']&&!$queryParsed['limited'],'Queries sorted by clicks then impressions, Unicode and literal markup retained as text');
verify(seo_query_parse(['responseAggregationType'=>'byPage'])===['rows'=>[],'limited'=>false],'Empty query report distinct from failure');
verify(rejects(fn()=>seo_query_parse(['responseAggregationType'=>'byProperty','rows'=>[]])),'Wrong query aggregation rejected');
verify(rejects(fn()=>seo_query_parse(['responseAggregationType'=>'byPage','rows'=>[$queryFixture['rows'][0],$queryFixture['rows'][0]]])),'Duplicate query rejected');
$badQuery=$queryFixture;$badQuery['rows'][0]['clicks']=81;
verify(rejects(fn()=>seo_query_parse($badQuery)),'Impossible query metrics rejected');
$queryMock=static function($url,$headers,$body) use ($queryFixture) {
    $q=json_decode($body,true,16,JSON_THROW_ON_ERROR);
    verify(str_contains($url,'sc-domain%3Aisrael-taxi.com/searchAnalytics/query')&&in_array('Authorization: Bearer fixture',$headers,true),'Existing fixed property and token');
    verify($q['dimensions']===['query']&&$q['type']==='web'&&$q['aggregationType']==='auto'&&$q['dataState']==='all'&&$q['rowLimit']===50,'Bounded query request');
    verify($q['dimensionFilterGroups']===[['groupType'=>'and','filters'=>[['dimension'=>'page','operator'=>'equals','expression'=>SEO_PUBLIC_ORIGIN.'/']]]],'Exact sitemap page filter');
    verify($q['startDate']==='2026-12-01'&&$q['endDate']==='2026-12-02','Query dates match saved performance report');
    return $queryFixture;
};
verify(rejects(fn()=>seo_query_report(SEO_INDEX_PROPERTY,'/admin/',$seoPaths,'2026-12-01','2026-12-02','fixture',static fn()=>throw new \LogicException('Unexpected network'))),'Unlisted query page rejected before network');
verify(rejects(fn()=>seo_query_report('sc-domain:foreign.example','/',$seoPaths,'2026-12-01','2026-12-02','fixture',static fn()=>throw new \LogicException('Unexpected network'))),'Foreign query property rejected before network');
seo_gsc_cache_write($seoDir,28,$pairedSnapshot);
$queryNow=new \DateTimeImmutable('now');
$querySnapshot=seo_query_refresh($seoDir,$seoDir,28,'/',$queryMock,static fn()=> 'fixture',$queryNow);
verify($querySnapshot['rows']===$queryParsed['rows']&&seo_query_cache_read($seoDir,28,'/',SEO_INDEX_PROPERTY)===$querySnapshot,'Query snapshot round trip');
verify(seo_query_cache_read($seoDir,7,'/',SEO_INDEX_PROPERTY)===null&&seo_query_cache_read($seoDir,28,'/guide/',SEO_INDEX_PROPERTY)===null,'Cache isolated by period and path');
verify((fileperms(seo_query_cache_path($seoDir,28,'/'))&0777)===0600,'Query cache is private');
verify(seo_query_display($querySnapshot)['rows'][0]===['query'=>'<example> café','clicks'=>'12','impressions'=>'120','ctr'=>'10.00%','position'=>'6.40'],'Query display metrics and literal text');
verify(seo_query_refresh($seoDir,$seoDir,28,'/',static fn()=>throw new \LogicException('Unexpected request'),static fn()=>throw new \LogicException('Unexpected token'),$queryNow)===$querySnapshot,'Fresh query cache reused without network');
verify(rejects(fn()=>seo_query_refresh($seoDir,$seoDir,28,'/',static fn()=>throw new AnalyticsRemoteError('http_429'),static fn()=> 'fixture',$queryNow->modify('+10 minutes'))),'Remote query refresh failure reported');
verify(seo_query_cache_read($seoDir,28,'/',SEO_INDEX_PROPERTY)===$querySnapshot,'Remote failure preserves previous query snapshot');
unlink(seo_query_cache_path($seoDir,28,'/'));unlink($seoDir.'/seo-query-refresh.lock');unlink(seo_gsc_cache_path($seoDir,28));
unlink($seoDir.'/seo-index-inspection.json');unlink($seoDir.'/seo-index-inspection.lock');unlink($seoDir.'/analytics-schedule.json');

require_once dirname(__DIR__).'/private/src/SeoInternalLinks.php';
foreach ([
    ['/guide/','/','/guide/'],
    ['../guide/?utm_source=fixture#top','/other/','/guide/'],
    ['child','/guide/','/guide/child'],
    ['https://www.israel-taxi.com/guide/','/','/guide/'],
    ['//israel-taxi.com/guide/','/','/guide/'],
    ['https://foreign.example/guide/','/',null],
    ['https://www.israel-taxi.com@foreign.example/guide/','/',null],
    ['https://foreign.example@www.israel-taxi.com/guide/','/',null],
    ['https://www.israel-taxi.com:8443/guide/','/',null],
    ['//foreign.example/guide/','/',null],
    ['/admin/','/',null],['/api/submit/','/',null],['/logout/','/',null],
    ['/images/map.webp','/',null],['/%2e%2e/admin/','/',null],['/private-admin/','/',null],
    ['#top','/',null],['?x=1','/',null],['mailto:info@example.com','/',null],
    ['javascript:alert(1)','/',null],['/guide\\other/','/',null],
] as [$href,$source,$expected]) verify(seo_link_resolve($href,$source)===$expected,'Safe link resolution: '.$href);
$linkHtml='<!doctype html><html><head><title>Links</title></head><body>'.
    '<a href="/guide/">Guide</a><a href="/guide/?utm_source=x#top">Duplicate</a>'.
    '<a href="/missing/">Missing</a><a href="/old">Old</a><a href="/blocked/">Blocked</a><a href="/slow/">Slow</a>'.
    '<a href="https://foreign.example/">External</a><a href="/admin/">Protected</a><a href="/">Self</a></body></html>';
verify(seo_link_extract($linkHtml,'/')===['/blocked/','/guide/','/missing/','/old','/slow/'],'Unique observed local targets only');
verify(rejects(fn()=>seo_link_extract(str_replace('</head>','<base href="https://foreign.example/"></head>',$linkHtml),'/')),'Unsupported base URL cannot invent targets');
$linkOriginal=file_get_contents($seoDir.'/index.html');$guideOriginal=file_get_contents($seoDir.'/guide/index.html');
file_put_contents($seoDir.'/index.html',$linkHtml);
file_put_contents($seoDir.'/guide/index.html','<!doctype html><html><head><title>Guide</title></head><body><a href="../missing/">Missing</a><a href="/">Home</a></body></html>');
$linkGraph=seo_link_graph($seoDir,$seoPaths);
verify(count($linkGraph['sources'])===2&&!array_key_exists('/missing/',$linkGraph['sources'])&&count($linkGraph['targets'])===6,'Unread sources omitted; shared targets deduplicated');
$linkCalls=[];
$linkNow=time();
$linkResult=seo_link_refresh($seoDir,$seoDir,static function($url) use (&$linkCalls) {
    verify(str_starts_with($url,SEO_PUBLIC_ORIGIN.'/'),'Probe fixed canonical host');
    $path=substr($url,strlen(SEO_PUBLIC_ORIGIN));$linkCalls[]=$path;
    return ['code'=>match($path){'/missing/'=>404,'/old'=>301,'/blocked/'=>403,'/slow/'=>0,default=>200}];
},$linkNow);
verify($linkResult['checked']===6&&count(array_unique($linkCalls))===6&&$linkResult['pending']===0,'One probe per unique target');
$linkSnapshot=seo_link_cache_read($seoDir,$seoPaths,null);
verify($linkSnapshot!==null&&(fileperms($seoDir.'/seo-internal-links.json')&0777)===0600,'Private link cache round trip');
$linkHome=seo_link_page_results($linkSnapshot,'/');
verify(array_column($linkHome['broken'],'path')===['/missing/']&&array_column($linkHome['redirect'],'path')===['/old']&&count($linkHome['unverified'])===2&&count($linkHome['available'])===1,'404, redirects, temporary and access errors remain distinct');
verify(seo_link_state(['code'=>410])==='broken'&&seo_link_state(['code'=>500])==='unverified'&&seo_link_state(null)==='unchecked','HTTP status classification');
verify(seo_link_page_results($linkSnapshot,'/missing/')===null,'Unscanned source is not a clean source');
verify(seo_link_cache_read($seoDir,$seoPaths,str_repeat('a',40))===null,'New deployment invalidates old results');
$linkRows=$seoRows;$linkRows[0]['link_notes']=seo_link_notes($linkHome);
verify(seo_list_results($linkRows,seo_list_filters(['status'=>'link_broken'],$cats))['total']===1,'Broken links filter matches affected source');
verify(seo_link_refresh($seoDir,$seoDir,static fn()=>throw new \LogicException('Unexpected probe'),$linkNow)['checked']===0,'Fresh link results reused');
$partialIncoming=seo_link_incoming($linkSnapshot,$seoPaths,$linkNow);
verify($partialIncoming['/missing/']['count']===2&&!$partialIncoming['/linked/']['complete']&&!$partialIncoming['/linked/']['orphan'],'Partial scan shows observed referring pages but never asserts orphans');
$incomingPaths=['/','/guide/','/other/','/orphan/'];
$incomingFixture=['scanned_at'=>$linkNow,'sources'=>[
    '/'=>['/guide/','/guide','/'],
    '/guide/'=>['/other/','/other','/guide'],
    '/other/'=>['/guide'],
    '/orphan/'=>['/orphan/'],
]];
$incoming=seo_link_incoming($incomingFixture,$incomingPaths,$linkNow);
verify($incoming['/guide/']['sources']===['/','/other/']&&$incoming['/guide/']['count']===2,'Incoming counts distinct referring pages; slash variants and self-links do not inflate counts');
verify($incoming['/other/']['sources']===['/guide/']&&$incoming['/orphan/']['orphan']&&!$incoming['/']['orphan'],'Complete scan detects orphan candidates and exempts homepage');
verify(seo_link_incoming_notes($incoming['/orphan/'])[0]['code']==='link_orphan'&&seo_link_incoming_notes($incoming['/guide/'])===[],'Only orphan candidates produce incoming-link warning');
$stale=seo_link_incoming($incomingFixture,$incomingPaths,$linkNow+172801);
verify(!$stale['/orphan/']['orphan']&&!$stale['/orphan/']['complete'],'Stale scan cannot assert orphan status');
$absent=seo_link_incoming(null,$incomingPaths,$linkNow);
verify(!$absent['/orphan/']['orphan']&&!$absent['/orphan/']['complete'],'Missing scan cannot assert orphan status');
$orphanRows=$seoRows;$orphanRows[1]['link_notes']=seo_link_incoming_notes($incoming['/orphan/']);
verify(seo_list_results($orphanRows,seo_list_filters(['status'=>'link_orphan'],$cats))['total']===1,'Incoming link warning filter selects candidate sources');

unlink($seoDir.'/seo-internal-links.json');unlink($seoDir.'/seo-internal-links.lock');
file_put_contents($seoDir.'/index.html',$linkOriginal);file_put_contents($seoDir.'/guide/index.html',$guideOriginal);

require_once dirname(__DIR__).'/private/src/SeoSitemapStatus.php';
require_once dirname(__DIR__).'/private/src/SeoPageExport.php';
$sitemapFixture=['path'=>SEO_SITEMAP_URL,'isPending'=>false,'isSitemapsIndex'=>false,'lastDownloaded'=>'2026-12-02T11:22:33.123Z','errors'=>'0','warnings'=>'0','contents'=>[['type'=>'web','submitted'=>'120','indexed'=>'999'],['type'=>'image','submitted'=>'30']]];
$sitemapParsed=seo_sitemap_status_parse($sitemapFixture);
verify($sitemapParsed===['pending'=>false,'last_downloaded'=>'2026-12-02T11:22:33Z','errors'=>0,'warnings'=>0,'submitted'=>120]&&seo_sitemap_status_label($sitemapParsed)['label']==='Success','Sitemap reports web submissions, not deprecated indexed count');
verify(seo_sitemap_status_label(array_replace($sitemapParsed,['pending'=>true]))['label']==='Pending'&&seo_sitemap_status_label(array_replace($sitemapParsed,['errors'=>1]))['label']==='Errors'&&seo_sitemap_status_label(array_replace($sitemapParsed,['warnings'=>1]))['label']==='Warnings'&&seo_sitemap_status_label(null)['label']==='Not checked','Sitemap status distinctions');
verify(rejects(fn()=>seo_sitemap_status_parse(array_replace($sitemapFixture,['path'=>'https://foreign.example/sitemap.xml'])))&&rejects(fn()=>seo_sitemap_status_parse(array_replace($sitemapFixture,['errors'=>'-1']))),'Foreign sitemap and invalid counts rejected');
verify(seo_sitemap_status_parse(array_replace($sitemapFixture,['contents'=>[]]))['submitted']===null,'Missing web count not zero');
$sitemapMock=static function($url,$headers,$body) use ($sitemapFixture) {
    verify($url==='https://www.googleapis.com/webmasters/v3/sites/sc-domain%3Aisrael-taxi.com/sitemaps/'.rawurlencode(SEO_SITEMAP_URL)&&$body===null&&in_array('Authorization: Bearer fixture',$headers,true),'Read-only exact sitemap GET');
    return $sitemapFixture;
};
verify(seo_sitemap_status_refresh($seoDir,SEO_SITEMAP_PROPERTY,'fixture',$sitemapMock),'Sitemap status refresh');
$sitemapSaved=seo_sitemap_status_cache_read($seoDir,SEO_SITEMAP_PROPERTY);
verify($sitemapSaved['submitted']===120&&(fileperms($seoDir.'/seo-sitemap-status.json')&0777)===0600,'Private sitemap cache');
verify(!seo_sitemap_status_refresh($seoDir,SEO_SITEMAP_PROPERTY,'fixture',static fn()=>throw new AnalyticsRemoteError('http_503'))&&seo_sitemap_status_cache_read($seoDir,SEO_SITEMAP_PROPERTY)===$sitemapSaved,'Failed sitemap refresh preserves previous status');
unlink($seoDir.'/seo-sitemap-status.json');
$exportRows=seo_list_enrich($seoRows,null,seo_link_incoming(null,$seoPaths),true,$pairedSnapshot,null);
$csvRows=seo_list_matches($exportRows,seo_list_filters(['sort'=>'path','dir'=>'asc'],$cats,true));
verify(count($csvRows)===count($seoRows),'CSV matching uses full filtered inventory');
verify(count(seo_list_matches($exportRows,seo_list_filters(['q'=>'no-such-test-page'],$cats,true)))===0,'CSV respects text filters');
$csvRows[0]['title']=['=HYPERLINK("https://example.com")'];$csvRows[0]['description']=['café, quoted "text"'];
$csv= fopen('php://temp','w+b');write_seo_pages_csv($csv,$csvRows,true,$pairedSnapshot);rewind($csv);
verify(fread($csv,3)==="\xEF\xBB\xBF",'CSV UTF-8 BOM');
$csvHeader=fgetcsv($csv,0,',','"','');$csvFirst=fgetcsv($csv,0,',','"','');
verify(count($csvHeader)===count($csvFirst)&&$csvFirst[2]==="'".'=HYPERLINK("https://example.com")'&&$csvFirst[4]==='café, quoted "text"','CSV formula protection and quoting');
$csvMap=array_combine($csvHeader,$csvFirst);
verify($csvMap['Clicks']==='10'&&$csvMap['Previous Clicks']==='8'&&$csvMap['CTR (%)']==='10'&&$csvMap['Google index status']==='Not checked','CSV numeric values and previous period');
fclose($csv);
$restricted=fopen('php://temp','w+b');write_seo_pages_csv($restricted,$csvRows,false,null);rewind($restricted);fread($restricted,3);$restrictedHeader=fgetcsv($restricted,0,',','"','');verify(!in_array('Clicks',$restrictedHeader,true)&&!in_array('Google index status',$restrictedHeader,true),'CSV excludes owner-only data for other SEO roles');fclose($restricted);
verify(seo_csv_metric(null,'clicks')===''&&seo_csv_metric(['clicks'=>0],'clicks')==='0','Missing and zero CSV metrics distinct');

$gscRows=$seoRows;
foreach ($gscRows as &$gscRow) $gscRow['gsc']=$report['rows'][$gscRow['path']]??null;
unset($gscRow);
$sorted=seo_list_results($gscRows,seo_list_filters(['sort'=>'gsc_clicks','dir'=>'asc'],$cats,true));
verify(array_column($sorted['rows'],'path')===['/guide/','/','/linked/','/missing/'],'Numeric search performance sort and missing values last');
verify(seo_list_filters(['sort'=>'gsc_clicks'],$cats)['sort']==='path','Restricted sorting without analytics permission');
$guide=seo_published_page($seoDir,'/guide/',$seoPaths);
verify($guide['description']===['First','Second'] && $guide['robots']===[] && $guide['canonical']===[],'Duplicate and missing tags remain visible');
foreach (['/missing/','/linked/','/admin/','/../','/unlisted/','//foreign/'] as $path) verify(rejects(fn()=>seo_published_page($seoDir,$path,$seoPaths)),'Unsafe or absent HTML rejected');
$audit=seo_audit_page($seoDir,'/',$seoPaths,fn($path)=>['code'=>200,'robots'=>['noindex']]);
$auditCodes=array_column($audit['issues'],'code');
verify($audit['metadata_read'] && $audit['http_code']===200 && in_array('noindex',$auditCodes,true) && in_array('header_noindex',$auditCodes,true) && in_array('schema_json',$auditCodes,true) && in_array('h1_multiple',$auditCodes,true),'Audit detects observed metadata and header findings');
verify(in_array('title_length',$auditCodes,true) && !in_array('title_missing',$auditCodes,true),'Length is recommendation, populated title not missing');
verify($audit['title_key']===seo_audit_key(['ISRAEL & TRAVEL — CAFÉ']),'Duplicate keys normalize case');
$guideAudit=seo_audit_page($seoDir,'/guide/',$seoPaths,fn($path)=>['code'=>301,'robots'=>[]]);
$guideCodes=array_column($guideAudit['issues'],'code');
verify(in_array('description_multiple',$guideCodes,true) && in_array('canonical_missing',$guideCodes,true) && in_array('http_status',$guideCodes,true) && $guideAudit['description_key']===null,'Multiple tags, missing canonical and non-200 detected');
$missingAudit=seo_audit_page($seoDir,'/missing/',$seoPaths,fn($path)=>['code'=>0]);
verify(!$missingAudit['metadata_read'] && array_column($missingAudit['issues'],'severity')===['unchecked','unchecked'],'Unavailable metadata and HTTP reported as incomplete, not fabricated errors');
verify(rejects(fn()=>seo_audit_page($seoDir,'/admin/',$seoPaths,fn($path)=>throw new \LogicException('Unsafe HTTP call'))),'Protected path rejected before HTTP');
$goodData=array_replace($seo,['canonical'=>[SEO_PUBLIC_ORIGIN.'/guide/'],'robots'=>['index,follow'],'googlebot'=>[],'schema_invalid'=>0]);
verify(in_array('canonical_mismatch',array_column(seo_audit_metadata('/',$goodData),'code'),true),'Wrong canonical detected');
foreach (['<urlset/>',str_replace('www.israel-taxi.com','foreign.example',$seoMap),'<!DOCTYPE urlset [<!ENTITY x SYSTEM "file:///etc/passwd">]>'.$seoMap,str_replace('/guide/','/admin/',$seoMap)] as $badMap) {
    file_put_contents($seoDir.'/sitemap.xml',$badMap);
    verify(rejects(fn()=>seo_sitemap_paths($seoDir)),'Malformed or unsafe sitemap rejected');
}
verify(file_get_contents($seoDir.'/index.html')===$hydratedHtml,'SEO reading leaves published HTML unchanged');
unlink($seoDir.'/linked/index.html');unlink($seoDir.'/guide/index.html');unlink($seoDir.'/index.html');unlink($seoDir.'/sitemap.xml');
rmdir($seoDir.'/linked');rmdir($seoDir.'/missing');rmdir($seoDir.'/guide');rmdir($seoDir);
fwrite(STDOUT,"PASS: read-only published sitemap and HTML SEO inventory\n");

require __DIR__.'/job-monitor-validation.php';

require __DIR__.'/github-monitor-validation.php';

require __DIR__.'/technical-log-validation.php';

require __DIR__.'/log-history-validation.php';

require __DIR__.'/notification-engine-validation.php';

require __DIR__.'/notification-settings-validation.php';

require __DIR__.'/notification-runner-validation.php';

require __DIR__.'/fare-publish-validation.php';


// Automation disclosures: native closed state, explicit navigation and visible summaries.
require_once dirname(__DIR__).'/private/src/Views.php';
require_once dirname(__DIR__).'/private/src/JobMonitor.php';
require_once dirname(__DIR__).'/private/src/GithubMonitor.php';
verify(!job_section_open([],'technical-logs'),'Automation section closed by default');
verify(job_section_open(['jobs_open'=>'technical-logs'],'technical-logs')&&!job_section_open(['jobs_open'=>'technical-logs'],'task-history'),'Only explicitly selected section opens');
verify(!job_section_open(['jobs_open'=>['technical-logs']],'technical-logs'),'Malformed section selector ignored');
verify(job_section_summary([])==='No data','Empty data not reported healthy');
verify(job_section_summary([['status'=>'healthy'],['status'=>'failed'],['status'=>'unknown']])==='3 tasks · 1 failed · 1 unknown','Collapsed summary preserves failed and unknown counts');
$ghFixture=['connected'=>true,'stale'=>false,'message'=>null,'fetched_at'=>time(),'groups'=>[],'runs'=>[]];
ob_start();render_github_monitor($ghFixture,[]);$collapsed=ob_get_clean();
verify(preg_match('/<details[^>]*id="github-actions"\s*>/',$collapsed)===1,'GitHub section closed by default');
verify(preg_match('/<details[^>]*id="github-recent-runs"\s*>/',$collapsed)===1,'Recent runs independently closed');
verify(str_contains($collapsed,'7 unknown'),'Unavailable workflow results remain visible');
ob_start();render_github_monitor($ghFixture,['jobs_open'=>'github-actions']);$expanded=ob_get_clean();
verify(preg_match('/<details[^>]*id="github-actions"\s+open>/',$expanded)===1&&preg_match('/<details[^>]*id="github-recent-runs"\s+open>/',$expanded)===1,'GitHub filter navigation reopens parent and child');
verify(str_contains($expanded,'name="jobs_open" value="github-actions"'),'GitHub filter preserves open target');
echo "PASS: compact automation sections and filter navigation\n";

require_once dirname(__DIR__).'/private/src/MessageDelivery.php';
verify(message_delivery_can_edit(['role'=>'owner'])&&!message_delivery_can_edit(['role'=>'admin'])&&!message_delivery_can_edit(['role'=>'viewer']),'Only owners may change message recipients');
$deliveryInitial=['owner@example.com','backup@example.com'];
verify(message_delivery_validate('owner@example.com, backup@example.com')===$deliveryInitial,'Multiple recipients accepted');
verify(message_delivery_validate('a@example.com,A@example.com')===['a@example.com'],'Duplicate recipients removed');
foreach (['','not-an-email',"a@example.com\r\nBcc:b@example.com",array_fill(0,11,'a@example.com'),['a@example.com',false]] as $invalid)
    verify(rejects(fn()=>message_delivery_validate($invalid)),'Invalid or excessive recipients rejected');
$deliveryDir=sys_get_temp_dir().'/ith-message-delivery-'.bin2hex(random_bytes(8));
mkdir($deliveryDir,0700);$deliveryFile=$deliveryDir.'/recipients.json';
try {
    verify(message_delivery_brevo_recipients($deliveryFile)===[['email'=>MESSAGE_DELIVERY_FALLBACK]],'Missing settings use original recipient');
    message_delivery_write_state($deliveryInitial,$deliveryFile);
    verify(message_delivery_read($deliveryFile)['configured'],'Initial recipients saved');
    verify(message_delivery_brevo_recipients($deliveryFile)===[['email'=>$deliveryInitial[0]],['email'=>$deliveryInitial[1]]],'Both recipients populate Brevo to array');
    verify((fileperms($deliveryFile)&0777)===0600,'Recipient configuration is private');
    message_delivery_write_state(['test@example.com'],$deliveryFile);
    verify(message_delivery_brevo_recipients($deliveryFile)===[['email'=>'test@example.com']],'Saved recipient list takes effect');
    file_put_contents($deliveryFile,'bad json');
    verify(message_delivery_brevo_recipients($deliveryFile)===[['email'=>MESSAGE_DELIVERY_FALLBACK]],'Corrupt state preserves original recipient');
} finally { @unlink($deliveryFile);@rmdir($deliveryDir); }
$quoteFixture=file_get_contents(dirname(__DIR__).'/quote-bridge/fixtures/quote.php');
$quotePatched=message_delivery_patch_quote($quoteFixture);
verify($quotePatched!==$quoteFixture&&str_contains($quotePatched,'ITH_MESSAGE_DELIVERY_RECIPIENTS_V1'),'Reviewed quote block patched');
verify(message_delivery_patch_quote($quotePatched)===$quotePatched,'Quote activation is idempotent');
verify(rejects(fn()=>message_delivery_patch_quote('<?php // unexpected code')),'Unknown delivery source not patched');
verify(str_contains($quotePatched,"'sender' => ['email'=>\$email, 'name'=>\$draft['senderName']]")&&str_contains($quotePatched,"'replyTo' => ['email'=>\$draft['replyTo']]"),'Verified sender and visitor reply-to preserved');
echo "PASS: message delivery recipient settings\n";
