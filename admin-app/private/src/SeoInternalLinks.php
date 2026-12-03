<?php
declare(strict_types=1);
namespace ITH\Admin;

use RuntimeException;

require_once __DIR__.'/SeoInventory.php';
require_once __DIR__.'/SeoPublish.php';
require_once __DIR__.'/Redirects.php';

const SEO_LINK_CACHE_LIMIT=8_388_608;
const SEO_LINK_EDGE_LIMIT=30000;
const SEO_LINK_PAGE_LIMIT=500;
const SEO_LINK_TARGET_LIMIT=5000;

/** Page paths only; no dynamic endpoints, files, arbitrary hosts or query strings. */
function seo_link_path(string $path): bool {
    if (strlen($path)>500 || !preg_match('~^/(?:[A-Za-z0-9_-]+(?:/[A-Za-z0-9_-]+)*/?)?$~D',$path)) return false;
    if (!seo_page_path(rtrim($path,'/').'/')) return false;
    $first=strtolower(explode('/',trim($path,'/'))[0]);
    return !in_array($first,['cgi-bin','login','logout','signin','signout','wp-login','private','server-status'],true);
}
/** Resolve normal relative and root-relative links; inspect canonical HTTPS paths only. */
function seo_link_resolve(string $href,string $source): ?string {
    $href=trim($href);
    if ($href===''||strlen($href)>2048||preg_match('/[\x00-\x20\x7f\\\\]/',$href)||$href[0]==='#'||$href[0]==='?') return null;
    $u=parse_url(str_starts_with($href,'//')?'https:'.$href:$href);
    if (!is_array($u)||isset($u['user'],$u['pass'])||isset($u['user'])||isset($u['port'])) return null;
    if (isset($u['scheme'])&&!in_array(strtolower($u['scheme']),['http','https'],true)) return null;
    if (isset($u['host'])&&!in_array(strtolower($u['host']),['www.israel-taxi.com','israel-taxi.com'],true)) return null;
    if (isset($u['scheme'])&&!isset($u['host'])) return null;
    $p=$u['path']??(isset($u['host'])?'/':'');
    if ($p==='') return null;
    if (!str_starts_with($p,'/')) $p=$source.$p;
    if (str_contains($p,'//')) return null;
    $trailing=str_ends_with($p,'/')||str_ends_with($p,'/.')||str_ends_with($p,'/..');
    $parts=[];
    foreach (explode('/',trim($p,'/')) as $segment) {
        if ($segment===''||$segment==='.') continue;
        if ($segment==='..') { if ($parts) array_pop($parts); continue; }
        if (!preg_match('/^[A-Za-z0-9_-]+$/D',$segment)) return null;
        $parts[]=$segment;
    }
    $target='/'.implode('/',$parts).($parts&&$trailing?'/':'');
    return seo_link_path($target)?$target:null;
}
function seo_link_extract(string $html,string $source): array {
    $html=seo_html_parser_copy($html);
    $doc=new \DOMDocument('1.0','UTF-8');
    $old=libxml_use_internal_errors(true);
    try { $ok=$doc->loadHTML('<?xml encoding="UTF-8">'.$html,LIBXML_NONET|LIBXML_NOERROR|LIBXML_NOWARNING); }
    finally { libxml_clear_errors();libxml_use_internal_errors($old); }
    if (!$ok||!$doc->getElementsByTagName('html')->length||!$doc->getElementsByTagName('body')->length) throw new RuntimeException('Link source unreadable.');
    $xp=new \DOMXPath($doc);
    // A base element changes resolution; do not invent targets.
    if ($xp->query('/html/head/base[@href]')->length) throw new RuntimeException('Link source uses a base URL.');
    $targets=[];
    foreach ($xp->query('/html/body//a[@href]') as $node) {
        $target=seo_link_resolve($node->getAttribute('href'),$source);
        if ($target===null||$target===$source) continue;
        $targets[$target]=true;
        if (count($targets)>SEO_LINK_PAGE_LIMIT) throw new RuntimeException('Link source exceeds target limit.');
    }
    $out=array_keys($targets);sort($out,SORT_STRING);
    return $out;
}
function seo_link_identity(array $paths,?string $commit): string {
    return hash('sha256',json_encode([$paths,$commit],JSON_THROW_ON_ERROR));
}
/** Reusable graph of observed HTML links; incomplete sources are never assumed empty. */
function seo_link_graph(string $root,array $paths): array {
    $sources=[];$targets=[];$bytes=0;$edges=0;$deadline=microtime(true)+20;
    foreach ($paths as $source) {
        if (!seo_page_path($source)||$bytes>=96_000_000||microtime(true)>$deadline) continue;
        try {
            $html=seo_read_file($root,ltrim($source,'/').'index.html',min(SEO_HTML_LIMIT,96_000_000-$bytes),true);
            $bytes+=strlen($html);
            $links=seo_link_extract($html,$source);unset($html);
            if ($edges+count($links)>SEO_LINK_EDGE_LIMIT) continue;
            $new=array_diff_key(array_fill_keys($links,true),$targets);
            if (count($targets)+count($new)>SEO_LINK_TARGET_LIMIT) continue;
            $sources[$source]=$links;$targets+=$new;$edges+=count($links);
        } catch (RuntimeException $e) { continue; }
    }
    return ['sources'=>$sources,'targets'=>array_fill_keys(array_keys($targets),null)];
}
function seo_link_cache_read(string $private,array $paths,?string $commit): ?array {
    $file=$private.'/seo-internal-links.json';
    if (is_link($file)||!is_file($file)||!is_readable($file)) return null;
    $raw=@file_get_contents($file,false,null,0,SEO_LINK_CACHE_LIMIT+1);
    if (!is_string($raw)||strlen($raw)>SEO_LINK_CACHE_LIMIT) return null;
    try {
        $s=json_decode($raw,true,32,JSON_THROW_ON_ERROR);
        if (!is_array($s)||($s['identity']??null)!==seo_link_identity($paths,$commit)
            ||!is_int($s['scanned_at']??null)||$s['scanned_at']<1||$s['scanned_at']>time()+60
            ||!is_array($s['sources']??null)||!is_array($s['targets']??null)||count($s['targets'])>SEO_LINK_TARGET_LIMIT) return null;
        $known=array_fill_keys($paths,true);$edges=0;$referenced=[];
        foreach ($s['sources'] as $source=>$links) {
            if (!isset($known[$source])||!is_array($links)||!array_is_list($links)||count($links)>SEO_LINK_PAGE_LIMIT) return null;
            $edges+=count($links);if ($edges>SEO_LINK_EDGE_LIMIT) return null;
            foreach ($links as $target) {
                if (!is_string($target)||!seo_link_path($target)||!array_key_exists($target,$s['targets'])) return null;
                $referenced[$target]=true;
            }
        }
        foreach ($s['targets'] as $path=>$result) {
            if (!isset($referenced[$path])||!seo_link_path($path)) return null;
            if ($result===null) continue;
            if (!is_array($result)||!is_int($result['code']??null)||($result['code']!==0&&($result['code']<100||$result['code']>599))
                ||!is_int($result['checked_at']??null)||$result['checked_at']<1||$result['checked_at']>time()+60) return null;
        }
        return $s;
    } catch (\Throwable $e) { return null; }
}
function seo_link_cache_write(string $private,array $snapshot): void {
    $file=$private.'/seo-internal-links.json';
    if (is_link($file)) throw new RuntimeException('Private link cache unavailable.');
    $json=json_encode($snapshot,JSON_THROW_ON_ERROR|JSON_UNESCAPED_SLASHES);
    if (strlen($json)>SEO_LINK_CACHE_LIMIT) throw new RuntimeException('Link cache exceeds limit.');
    $mask=umask(0077);
    try { $temp=tempnam($private,'.seo-links-'); }
    finally { umask($mask); }
    if ($temp===false) throw new RuntimeException('Private link cache unavailable.');
    try {
        if (dirname($temp)!==rtrim($private,'/')||!chmod($temp,0600)||file_put_contents($temp,$json)!==strlen($json)||!rename($temp,$file)) throw new RuntimeException('Private link cache unavailable.');
    } finally { if (is_file($temp)) @unlink($temp); }
}
function seo_link_state(?array $result): string {
    if ($result===null) return 'unchecked';
    $code=$result['code'];
    if (in_array($code,[404,410],true)) return 'broken';
    if (in_array($code,[301,302,303,307,308],true)) return 'redirect';
    if ($code>=200&&$code<300) return 'available';
    return 'unverified';
}
/** CLI only in production. Reuse fixed-host probe; no query strings or redirects followed. */
function seo_link_refresh(string $private,string $root,?callable $probe=null,?int $now=null): array {
    $now??=time();$paths=seo_sitemap_paths($root);$commit=seo_published_commit($private);
    $lockPath=$private.'/seo-internal-links.lock';
    if (is_link($lockPath)) throw new RuntimeException('Private link lock unavailable.');
    $mask=umask(0077);
    try { $lock=@fopen($lockPath,'c+'); }
    finally { umask($mask); }
    if (!$lock) throw new RuntimeException('Private link lock unavailable.');
    try {
        if (!flock($lock,LOCK_EX|LOCK_NB)) throw new RuntimeException('Link refresh already running.');
        $saved=seo_link_cache_read($private,$paths,$commit);
        if ($saved===null||$saved['scanned_at']<$now-82800) {
            $graph=seo_link_graph($root,$paths);
            // Rebuild graph, retaining only matching recent target results for same deployment.
            foreach ($graph['targets'] as $target=>&$value) $value=$saved['targets'][$target]??null;
            unset($value);
            $saved=['identity'=>seo_link_identity($paths,$commit),'scanned_at'=>time()]+$graph;
            seo_link_cache_write($private,$saved);
        }
        $probe??=static fn(string $url): array=>redirect_probe_request($url);
        $due=[];
        foreach ($saved['targets'] as $target=>$result) {
            if ($result===null||$result['checked_at']<$now-(seo_link_state($result)==='unverified'?3600:82800)) $due[]=$target;
        }
        usort($due,static fn($a,$b)=>(($saved['targets'][$a]['checked_at']??0)<=>($saved['targets'][$b]['checked_at']??0))?:strcmp($a,$b));
        $deadline=microtime(true)+220;$checked=0;
        foreach (array_slice($due,0,250) as $target) {
            if (microtime(true)>$deadline) break;
            try {
                $response=$probe(SEO_PUBLIC_ORIGIN.$target);
                $code=$response['code']??0;
                if (!is_int($code)||($code!==0&&($code<100||$code>599))) $code=0;
            } catch (\Throwable $e) { $code=0; }
            $saved['targets'][$target]=['code'=>$code,'checked_at'=>time()];
            $checked++;
            // Commit progress periodically; interrupted runs resume from the previous checkpoint.
            if ($checked%10===0) seo_link_cache_write($private,$saved);
        }
        seo_link_cache_write($private,$saved);
        return ['sources'=>count($saved['sources']),'total_sources'=>count($paths),'targets'=>count($saved['targets']),'checked'=>$checked,'pending'=>count(array_filter($saved['targets'],static fn($r)=>$r===null))];
    } finally { flock($lock,LOCK_UN);fclose($lock); }
}
function seo_link_page_results(?array $snapshot,string $path): ?array {
    if ($snapshot===null||!array_key_exists($path,$snapshot['sources'])) return null;
    $out=['broken'=>[],'redirect'=>[],'unverified'=>[],'unchecked'=>[],'available'=>[]];
    foreach ($snapshot['sources'][$path] as $target) {
        $result=$snapshot['targets'][$target]??null;
        $state=seo_link_state($result);
        $out[$state][]=['path'=>$target,'code'=>$result['code']??null,'checked_at'=>$result['checked_at']??null];
    }
    return $out;
}
function seo_link_notes(?array $results): array {
    if ($results===null) return [];
    $notes=[];
    foreach (['broken'=>['error','Broken links'],'redirect'=>['warning','Redirected links'],'unverified'=>['warning','Unverified links'],'unchecked'=>['warning','Links pending']] as $key=>[$severity,$label]) {
        $count=count($results[$key]);
        if (!$count) continue;
        $notes[]=['code'=>'link_'.$key,'severity'=>$severity,'label'=>$label.' ('.$count.')','message'=>$count.' unique internal page target(s): '.implode(', ',array_column(array_slice($results[$key],0,5),'path')).($count>5?' …':'')];
    }
    return $notes;
}


/** Reverse the existing graph once. Count distinct other sitemap sources,
 * including slash variants, without claiming redirect destinations were verified.
 * Zero incoming links is meaningful only for a fresh complete source scan. */
function seo_link_incoming(?array $snapshot,array $paths,?int $now=null): array {
    $now??=time();
    $incoming=array_fill_keys($paths,[]);
    $complete=$snapshot!==null && count($snapshot['sources'])===count($incoming)
        && !array_diff_key($incoming,$snapshot['sources'])
        && $snapshot['scanned_at']>=$now-172800;
    if ($snapshot!==null) {
        foreach ($snapshot['sources'] as $source=>$targets) {
            if (!isset($incoming[$source])) continue;
            foreach ($targets as $target) {
                $normalized=rtrim($target,'/').'/';
                if ($normalized!==$source&&isset($incoming[$normalized])) $incoming[$normalized][$source]=true;
            }
        }
    }
    $out=[];
    foreach ($incoming as $path=>$sources) {
        $sources=array_keys($sources);sort($sources,SORT_STRING);
        $out[$path]=['sources'=>$sources,'count'=>count($sources),'complete'=>$complete,
            'orphan'=>$complete&&$path!=='/'&&!$sources];
    }
    return $out;
}
function seo_link_incoming_notes(?array $incoming): array {
    if ($incoming===null||!$incoming['orphan']) return [];
    return [['code'=>'link_orphan','severity'=>'warning','label'=>'No incoming links',
        'message'=>'No links from other sitemap pages were found in the complete static HTML scan.']];
}
