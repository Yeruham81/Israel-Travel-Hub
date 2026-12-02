<?php
declare(strict_types=1);
namespace ITH\Admin;

use RuntimeException;

const SEO_PUBLIC_ORIGIN = 'https://www.israel-taxi.com';
const SEO_HTML_LIMIT = 4_000_000;
const SEO_SITEMAP_LIMIT = 1_000_000;

function seo_webroot(): string { return dirname(__DIR__,2).'/public_html'; }

function seo_page_path(string $path): bool {
    if (strlen($path)>500 || !preg_match('~^/(?:[A-Za-z0-9_-]+/)*$~D',$path)) return false;
    $first=strtolower(explode('/',trim($path,'/'))[0]);
    return !in_array($first,['admin','api','assets','images','fonts','data','maps','widgets','private-admin','wp-admin','wp-includes','wp-content'],true);
}

/** Read bounded regular files only, inside the exact public directory; reject symlink traversal. */
function seo_read_file(string $root,string $relative,int $limit): string {
    $realRoot=realpath($root);
    if ($realRoot===false || is_link($root) || !is_dir($root)) throw new RuntimeException('The published website directory is unavailable.');
    $file=$root.'/'.$relative;
    $real=realpath($file);
    if ($real===false || $real!==$realRoot.'/'.$relative || is_link($file) || !is_file($file) || !is_readable($file)) {
        throw new RuntimeException('The published file is missing or unreadable.');
    }
    $handle=@fopen($file,'rb');
    if (!$handle) throw new RuntimeException('The published file could not be opened.');
    try { $data=stream_get_contents($handle,$limit+1); }
    finally { fclose($handle); }
    if (!is_string($data) || $data==='' || strlen($data)>$limit || str_contains($data,"\0")) {
        throw new RuntimeException('The published file is empty or exceeds the safe reading limit.');
    }
    return $data;
}

/** Published sitemap, not the proposal registry or an assumed page count. */
function seo_sitemap_paths(string $root): array {
    if (!class_exists(\DOMDocument::class)) throw new RuntimeException('The PHP DOM extension is required for the SEO inventory.');
    $xml=seo_read_file($root,'sitemap.xml',SEO_SITEMAP_LIMIT);
    if (preg_match('/<!DOCTYPE|<!ENTITY/i',$xml)) throw new RuntimeException('Unsupported sitemap declaration.');
    $doc=new \DOMDocument();
    $old=libxml_use_internal_errors(true);
    try { $ok=$doc->loadXML($xml,LIBXML_NONET); }
    finally { libxml_clear_errors();libxml_use_internal_errors($old); }
    if (!$ok || $doc->documentElement?->localName!=='urlset' || $doc->documentElement?->namespaceURI!=='http://www.sitemaps.org/schemas/sitemap/0.9') {
        throw new RuntimeException('The published sitemap could not be parsed.');
    }
    $xp=new \DOMXPath($doc);
    $xp->registerNamespace('s','http://www.sitemaps.org/schemas/sitemap/0.9');
    $urls=$xp->query('/s:urlset/s:url');
    if ($urls===false || $urls->length<1 || $urls->length>5000) throw new RuntimeException('The published sitemap has an unsupported page count.');
    $paths=[];
    foreach ($urls as $url) {
        $nodes=$xp->query('./s:loc',$url);
        if ($nodes===false || $nodes->length!==1) throw new RuntimeException('A sitemap entry has an invalid location.');
        $loc=trim($nodes->item(0)->textContent);
        if (!str_starts_with($loc,SEO_PUBLIC_ORIGIN.'/')) throw new RuntimeException('The sitemap contains a noncanonical website URL.');
        $path=substr($loc,strlen(SEO_PUBLIC_ORIGIN));
        if (!seo_page_path($path) || isset($paths[$path])) throw new RuntimeException('The sitemap contains an unsupported or duplicate page path.');
        $paths[$path]=true;
    }
    $result=array_keys($paths);sort($result,SORT_STRING);
    return $result;
}

function seo_text(string $value): string {
    return trim(preg_replace('/\s+/u',' ',$value)??$value);
}
function seo_node_text(\DOMXPath $xp,string $query): array {
    $values=[];
    foreach ($xp->query($query) as $node) $values[]=seo_text($node->textContent);
    return $values;
}
function seo_attr_values(\DOMXPath $xp,string $query,string $attribute): array {
    $values=[];
    foreach ($xp->query($query) as $node) {
        if ($node instanceof \DOMElement && $node->hasAttribute($attribute)) $values[]=trim($node->getAttribute($attribute));
    }
    return $values;
}
function seo_schema_types(mixed $node,array &$types): void {
    if (!is_array($node)) return;
    if (isset($node['@type'])) {
        foreach (is_array($node['@type'])?$node['@type']:[$node['@type']] as $type) {
            if (is_string($type) && strlen($type)<=200 && trim($type)!=='') $types[$type]=true;
        }
    }
    foreach ($node as $value) if (is_array($value)) seo_schema_types($value,$types);
}

/** Extract actual static HTML metadata. Never execute or emit source markup. */
function seo_parse_html(string $html): array {
    if (!class_exists(\DOMDocument::class)) throw new RuntimeException('The PHP DOM extension is required for the SEO inventory.');
    $doc=new \DOMDocument('1.0','UTF-8');
    $old=libxml_use_internal_errors(true);
    try { $ok=$doc->loadHTML('<?xml encoding="UTF-8">'.$html,LIBXML_NONET|LIBXML_NOERROR|LIBXML_NOWARNING); }
    finally { libxml_clear_errors();libxml_use_internal_errors($old); }
    if (!$ok || !$doc->getElementsByTagName('html')->length || !$doc->getElementsByTagName('head')->length) {
        throw new RuntimeException('The published HTML could not be parsed.');
    }
    $xp=new \DOMXPath($doc);
    $lower=fn($attr)=>"translate(@".$attr.", 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz')";
    $meta=fn($attr,$key)=>seo_attr_values($xp,'/html/head/meta['.$lower($attr)."='".$key."']",'content');
    $canonical=seo_attr_values($xp,"/html/head/link[contains(concat(' ',normalize-space(".$lower('rel')."),' '),' canonical ')]",'href');
    $types=[];$schemaCount=0;$schemaInvalid=0;
    foreach ($xp->query("//script[".$lower('type')."='application/ld+json']") as $script) {
        $schemaCount++;
        try {
            $decoded=json_decode($script->textContent,true,128,JSON_THROW_ON_ERROR);
            if (!is_array($decoded)) { $schemaInvalid++;continue; }
            seo_schema_types($decoded,$types);
        } catch (\JsonException $e) { $schemaInvalid++; }
    }
    $schemaTypes=array_keys($types);sort($schemaTypes,SORT_STRING);
    return [
        'title'=>seo_node_text($xp,'/html/head/title'),
        'description'=>$meta('name','description'),
        'robots'=>$meta('name','robots'),
        'googlebot'=>$meta('name','googlebot'),
        'canonical'=>$canonical,
        'og_title'=>$meta('property','og:title'),
        'og_description'=>$meta('property','og:description'),
        'og_image'=>$meta('property','og:image'),
        'og_url'=>$meta('property','og:url'),
        'og_type'=>$meta('property','og:type'),
        'twitter_card'=>$meta('name','twitter:card'),
        'h1'=>seo_node_text($xp,'/html/body//h1'),
        'schema_types'=>$schemaTypes,'schema_count'=>$schemaCount,'schema_invalid'=>$schemaInvalid,
    ];
}

function seo_published_page(string $root,string $path,array $paths): array {
    if (!seo_page_path($path) || !in_array($path,$paths,true)) throw new RuntimeException('Select a page from the published sitemap.');
    $relative=ltrim($path,'/').'index.html';
    return seo_parse_html(seo_read_file($root,$relative,SEO_HTML_LIMIT));
}
