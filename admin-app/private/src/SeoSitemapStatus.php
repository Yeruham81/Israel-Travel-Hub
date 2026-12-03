<?php
declare(strict_types=1);
namespace ITH\Admin;

use RuntimeException;

require_once __DIR__.'/SeoInventory.php';

const SEO_SITEMAP_PROPERTY='sc-domain:israel-taxi.com';
const SEO_SITEMAP_URL=SEO_PUBLIC_ORIGIN.'/sitemap.xml';
const SEO_SITEMAP_STATUS_LIMIT=32768;

function seo_sitemap_count(mixed $value): int {
    if (is_int($value)) {
        if ($value<0||$value>1_000_000_000) throw new RuntimeException('Invalid sitemap count.');
        return $value;
    }
    if (!is_string($value)||!preg_match('/^(?:0|[1-9][0-9]{0,9})$/D',$value)||(float)$value>1_000_000_000) throw new RuntimeException('Invalid sitemap count.');
    return (int)$value;
}
function seo_sitemap_time(mixed $value): ?string {
    if ($value===null||$value==='') return null;
    if (!is_string($value)||strlen($value)>40||!preg_match('/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?(?:Z|[+-]\d{2}:\d{2})$/D',$value)) throw new RuntimeException('Invalid sitemap time.');
    $date=new \DateTimeImmutable($value);
    $errors=\DateTimeImmutable::getLastErrors();
    if ($errors!==false&&($errors['warning_count']||$errors['error_count'])) throw new RuntimeException('Invalid sitemap time.');
    return $date->setTimezone(new \DateTimeZone('UTC'))->format('Y-m-d\TH:i:s\Z');
}
function seo_sitemap_status_parse(array $response): array {
    if (($response['path']??null)!==SEO_SITEMAP_URL
        ||!is_bool($response['isPending']??null)||!is_bool($response['isSitemapsIndex']??null)
        ||$response['isSitemapsIndex']!==false) throw new RuntimeException('Invalid sitemap response.');
    $contents=$response['contents']??[];
    if (!is_array($contents)||!array_is_list($contents)||count($contents)>20) throw new RuntimeException('Invalid sitemap contents.');
    $submitted=null;
    foreach ($contents as $entry) {
        if (!is_array($entry)||!is_string($entry['type']??null)) throw new RuntimeException('Invalid sitemap content.');
        if ($entry['type']!=='web') continue;
        if ($submitted!==null) throw new RuntimeException('Duplicate web content count.');
        $submitted=seo_sitemap_count($entry['submitted']??null);
    }
    return ['pending'=>$response['isPending'],'last_downloaded'=>seo_sitemap_time($response['lastDownloaded']??null),
        'errors'=>seo_sitemap_count($response['errors']??null),'warnings'=>seo_sitemap_count($response['warnings']??null),'submitted'=>$submitted];
}
function seo_sitemap_status_report(string $property,string $token,callable $http): array {
    if ($property!==SEO_SITEMAP_PROPERTY) throw new RuntimeException('Invalid sitemap property.');
    $url='https://www.googleapis.com/webmasters/v3/sites/'.rawurlencode($property).'/sitemaps/'.rawurlencode(SEO_SITEMAP_URL);
    return seo_sitemap_status_parse($http($url,['Authorization: Bearer '.$token,'Accept: application/json'],null));
}
function seo_sitemap_status_cache_read(string $private,string $property): ?array {
    if ($property!==SEO_SITEMAP_PROPERTY) return null;
    $file=$private.'/seo-sitemap-status.json';
    if (is_link($file)||!is_file($file)||!is_readable($file)) return null;
    $raw=@file_get_contents($file,false,null,0,SEO_SITEMAP_STATUS_LIMIT+1);
    if (!is_string($raw)||strlen($raw)>SEO_SITEMAP_STATUS_LIMIT) return null;
    try {
        $s=json_decode($raw,true,16,JSON_THROW_ON_ERROR);
        if (!is_array($s)||($s['property']??null)!==$property||($s['path']??null)!==SEO_SITEMAP_URL
            ||!is_int($s['fetched_at']??null)||$s['fetched_at']<1||$s['fetched_at']>time()+60
            ||!is_bool($s['pending']??null)||!array_key_exists('submitted',$s)||!array_key_exists('last_downloaded',$s)) return null;
        $s['last_downloaded']=seo_sitemap_time($s['last_downloaded']);
        $s['errors']=seo_sitemap_count($s['errors']??null);
        $s['warnings']=seo_sitemap_count($s['warnings']??null);
        $s['submitted']=$s['submitted']===null?null:seo_sitemap_count($s['submitted']);
        return $s;
    } catch (\Throwable $e) { return null; }
}
function seo_sitemap_status_cache_write(string $private,array $snapshot): void {
    $file=$private.'/seo-sitemap-status.json';
    if (is_link($file)) throw new RuntimeException('Private sitemap status unavailable.');
    $json=json_encode($snapshot,JSON_THROW_ON_ERROR|JSON_UNESCAPED_SLASHES);
    if (strlen($json)>SEO_SITEMAP_STATUS_LIMIT) throw new RuntimeException('Sitemap status too large.');
    $mask=umask(0077);
    try { $temp=tempnam($private,'.seo-sitemap-'); }
    finally { umask($mask); }
    if ($temp===false) throw new RuntimeException('Private sitemap status unavailable.');
    try {
        if (dirname($temp)!==rtrim($private,'/')||!chmod($temp,0600)||file_put_contents($temp,$json)!==strlen($json)||!rename($temp,$file)) throw new RuntimeException('Private sitemap status unavailable.');
    } finally { if (is_file($temp)) @unlink($temp); }
}
/** Independently refresh the one sitemap. Never replace a valid snapshot on failure. */
function seo_sitemap_status_refresh(string $private,string $property,string $token,callable $http): bool {
    try {
        $status=seo_sitemap_status_report($property,$token,$http);
        seo_sitemap_status_cache_write($private,['property'=>$property,'path'=>SEO_SITEMAP_URL,'fetched_at'=>time()]+$status);
        return true;
    } catch (\Throwable $e) { return false; }
}
function seo_sitemap_status_label(?array $snapshot): array {
    if ($snapshot===null) return ['label'=>'Not checked','state'=>'unknown'];
    if ($snapshot['errors']>0) return ['label'=>'Errors','state'=>'error'];
    if ($snapshot['pending']) return ['label'=>'Pending','state'=>'warning'];
    if ($snapshot['warnings']>0) return ['label'=>'Warnings','state'=>'warning'];
    if ($snapshot['last_downloaded']===null) return ['label'=>'Not read','state'=>'unknown'];
    return ['label'=>'Success','state'=>'ok'];
}
