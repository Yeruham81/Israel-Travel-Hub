<?php
declare(strict_types=1);
namespace ITH\Admin;

use RuntimeException;

require_once __DIR__.'/SeoInventory.php';
require_once __DIR__.'/Redirects.php';

function seo_audit_issue(string $code,string $severity,string $message): array {
    return ['code'=>$code,'severity'=>$severity,'message'=>$message];
}
function seo_audit_key(array $values): ?string {
    if (count($values)!==1 || trim($values[0])==='') return null;
    $text=seo_text($values[0]);
    $text=function_exists('mb_strtolower')?mb_strtolower($text,'UTF-8'):strtolower($text);
    return hash('sha256',$text);
}

/** The HTML audit reports observed facts and separates recommendations from errors. */
function seo_audit_metadata(string $path,array $data): array {
    $issues=[];
    foreach (['title'=>'Meta title','description'=>'Meta description'] as $key=>$label) {
        $values=$data[$key];
        if (!seo_has_value($values)) $issues[]=seo_audit_issue($key.'_missing','error',$label.' is absent or empty.');
        if (count($values)>1) $issues[]=seo_audit_issue($key.'_multiple','error','Multiple '.$label.' tags.');
        if (count($values)===1 && trim($values[0])!=='') {
            $length=seo_preview_length($values[0]);[$min,$max]=$key==='title'?[50,60]:[120,160];
            if ($length<$min || $length>$max) $issues[]=seo_audit_issue($key.'_length','warning',$label.': '.$length.' characters (suggested '.$min.'–'.$max.').');
        }
    }
    $canonical=$data['canonical'];
    if (!seo_has_value($canonical)) $issues[]=seo_audit_issue('canonical_missing','error','Canonical URL is absent or empty.');
    if (count($canonical)>1) $issues[]=seo_audit_issue('canonical_multiple','error','Multiple canonical links.');
    if (count($canonical)===1 && trim($canonical[0])!=='' && $canonical[0]!==SEO_PUBLIC_ORIGIN.$path) {
        $issues[]=seo_audit_issue('canonical_mismatch','error','Canonical does not match this sitemap URL.');
    }
    if (seo_has_noindex(array_merge($data['robots'],$data['googlebot']))) {
        $issues[]=seo_audit_issue('noindex','error','Sitemap page contains a noindex directive in HTML.');
    }
    if ($data['schema_invalid']>0) $issues[]=seo_audit_issue('schema_json','error',$data['schema_invalid'].' invalid JSON-LD script(s).');
    if ($data['schema_count']===0 || !$data['schema_types']) $issues[]=seo_audit_issue('schema_missing','warning','No identifiable JSON-LD schema type found.');
    foreach (['og_title'=>'Open Graph title','og_description'=>'Open Graph description','og_image'=>'Open Graph image','og_url'=>'Open Graph URL','og_type'=>'Open Graph type'] as $key=>$label) {
        if (!seo_has_value($data[$key])) $issues[]=seo_audit_issue($key.'_missing','warning',$label.' is absent or empty.');
    }
    if (!seo_has_value($data['h1'])) $issues[]=seo_audit_issue('h1_missing','warning','H1 is absent or empty.');
    if (count($data['h1'])>1) $issues[]=seo_audit_issue('h1_multiple','warning',count($data['h1']).' H1 headings found.');
    return $issues;
}

/** Fixed canonical origin, no redirects, no caller-provided host. Return actual HTTP status. */
function seo_audit_http(string $path): array {
    if (!seo_page_path($path) || !function_exists('curl_init')) return ['code'=>0,'robots'=>[]];
    $url=SEO_PUBLIC_ORIGIN.$path;$ch=curl_init($url);
    if (!$ch) return ['code'=>0,'robots'=>[]];
    $headers=[];$bytes=0;$capped=false;
    curl_setopt_array($ch,[
        CURLOPT_FOLLOWLOCATION=>false,CURLOPT_PROTOCOLS=>CURLPROTO_HTTPS,
        CURLOPT_CONNECTTIMEOUT=>3,CURLOPT_TIMEOUT=>7,CURLOPT_SSL_VERIFYPEER=>true,CURLOPT_SSL_VERIFYHOST=>2,
        CURLOPT_PROXY=>'',CURLOPT_HTTPHEADER=>['Accept: text/html','Cache-Control: no-cache'],
        CURLOPT_USERAGENT=>'Israel Taxi & Travel SEO check',
        CURLOPT_HEADERFUNCTION=>static function($ch,string $line) use (&$headers): int {
            if (str_starts_with($line,'HTTP/')) $headers=[];
            if (stripos($line,'X-Robots-Tag:')===0) $headers[]=trim(substr($line,13));
            return strlen($line);
        },
        CURLOPT_WRITEFUNCTION=>static function($ch,string $chunk) use (&$bytes,&$capped): int {
            $bytes+=strlen($chunk);
            if ($bytes>131072) { $capped=true;return 0; }
            return strlen($chunk);
        },
    ]);
    $ok=curl_exec($ch);$code=(int)curl_getinfo($ch,CURLINFO_RESPONSE_CODE);curl_close($ch);
    return ['code'=>($ok===false&&!$capped)?0:$code,'robots'=>$headers];
}

/** Each check validates the sitemap membership again, independently of browser-supplied data. */
function seo_audit_page(string $root,string $path,array $paths,?callable $http=null): array {
    if (!seo_page_path($path) || !in_array($path,$paths,true)) throw new RuntimeException('Select a page from the published sitemap.');
    $out=['path'=>$path,'metadata_read'=>false,'http_code'=>0,'title_key'=>null,'description_key'=>null,'issues'=>[]];
    try {
        $data=seo_published_page($root,$path,$paths);
        $out['metadata_read']=true;
        $out['title_key']=seo_audit_key($data['title']);$out['description_key']=seo_audit_key($data['description']);
        $out['issues']=seo_audit_metadata($path,$data);
    } catch (RuntimeException $e) {
        $out['issues'][]=seo_audit_issue('html_unread','unchecked',$e->getMessage());
    }
    $response=($http??'ITH\\Admin\\seo_audit_http')($path);
    $code=(int)($response['code']??0);$out['http_code']=$code;
    if ($code===0) $out['issues'][]=seo_audit_issue('http_unchecked','unchecked','HTTP request unavailable or timed out.');
    elseif ($code!==200) $out['issues'][]=seo_audit_issue('http_status','error','Sitemap URL returned HTTP '.$code.' instead of 200.');
    // Only report observed directives for successful page responses.
    if ($code===200 && seo_has_noindex($response['robots']??[])) {
        $out['issues'][]=seo_audit_issue('header_noindex','error','HTTP X-Robots-Tag contains a noindex directive (review agent scope).');
    }
    return $out;
}
