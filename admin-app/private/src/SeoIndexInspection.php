<?php
declare(strict_types=1);
namespace ITH\Admin;

use RuntimeException;
use DateTimeImmutable;
use DateTimeZone;

require_once __DIR__.'/SeoSearchConsole.php';
require_once __DIR__.'/AnalyticsGoogle.php';

const SEO_INDEX_PROPERTY='sc-domain:israel-taxi.com';
const SEO_INDEX_ENDPOINT='https://searchconsole.googleapis.com/v1/urlInspection/index:inspect';
const SEO_INDEX_DAILY_LIMIT=500;
const SEO_INDEX_BATCH_LIMIT=250;
const SEO_INDEX_CACHE_LIMIT=4_194_304;

function seo_index_fields(): array {
    return ['verdict','coverageState','robotsTxtState','indexingState','pageFetchState','lastCrawlTime','googleCanonical','userCanonical','crawledAs'];
}
function seo_index_normalize(array $data): array {
    if (!is_string($data['verdict']??null) || !preg_match('/^[A-Z_]{1,64}$/D',$data['verdict'])) throw new RuntimeException('Invalid inspection verdict.');
    $out=[];
    foreach (seo_index_fields() as $key) {
        $value=$data[$key]??null;
        if ($value===null) continue;
        if (!is_string($value)||strlen($value)>2048||preg_match('/[\x00-\x1f\x7f]/',$value)) throw new RuntimeException('Invalid inspection field.');
        $out[$key]=$value;
    }
    return $out;
}
function seo_index_parse(array $response): array {
    $data=$response['inspectionResult']['indexStatusResult']??null;
    if (!is_array($data)) throw new RuntimeException('Missing inspection result.');
    return seo_index_normalize($data);
}
function seo_index_status(?array $row): string {
    if ($row===null) return 'unchecked';
    // Verdict is the high-level index result. Do not confuse allowed crawling with indexing.
    $verdict=$row['verdict']??'';
    if ($verdict==='PASS') return 'indexed';
    if ($verdict==='FAIL') return 'error';
    if ($verdict==='NEUTRAL') {
        if (in_array($row['indexingState']??'', ['BLOCKED_BY_META_TAG','BLOCKED_BY_HTTP_HEADER','BLOCKED_BY_ROBOTS_TXT'],true)
            || ($row['robotsTxtState']??'')==='DISALLOWED'
            || in_array($row['pageFetchState']??'', ['SOFT_404','NOT_FOUND','ACCESS_DENIED','SERVER_ERROR','REDIRECT_ERROR','ACCESS_FORBIDDEN','BLOCKED_4XX','BLOCKED_ROBOTS_TXT','INTERNAL_CRAWL_ERROR','INVALID_URL'],true)) return 'error';
        return 'excluded';
    }
    return 'unknown';
}
function seo_index_labels(): array {
    return ['indexed'=>'Indexed','excluded'=>'Not indexed','error'=>'Blocked / error','unknown'=>'Unknown','unchecked'=>'Not checked'];
}
function seo_index_filter(mixed $value): string {
    return is_string($value)&&isset(seo_index_labels()[$value])?$value:'';
}
function seo_index_inspect(string $property,string $path,array $paths,string $token,callable $http): array {
    if ($property!==SEO_INDEX_PROPERTY||!seo_page_path($path)||!in_array($path,$paths,true)) throw new RuntimeException('Invalid inspection scope.');
    $response=$http(SEO_INDEX_ENDPOINT,['Content-Type: application/json','Authorization: Bearer '.$token],json_encode([
        'inspectionUrl'=>SEO_PUBLIC_ORIGIN.$path,'siteUrl'=>$property,'languageCode'=>'en-US',
    ],JSON_THROW_ON_ERROR));
    return seo_index_parse($response);
}
function seo_index_empty(): array {
    return ['property'=>SEO_INDEX_PROPERTY,'day'=>'','attempts'=>0,'rows'=>[]];
}
function seo_index_cache_read(string $private): ?array {
    $file=$private.'/seo-index-inspection.json';
    if (is_link($file)||!is_file($file)||!is_readable($file)) return null;
    $raw=@file_get_contents($file,false,null,0,SEO_INDEX_CACHE_LIMIT+1);
    if (!is_string($raw)||strlen($raw)>SEO_INDEX_CACHE_LIMIT) return null;
    try {
        $data=json_decode($raw,true,32,JSON_THROW_ON_ERROR);
        if (!is_array($data)||($data['property']??null)!==SEO_INDEX_PROPERTY
            ||!is_string($data['day']??null)||!preg_match('/^(?:\d{4}-\d{2}-\d{2})?$/D',$data['day'])
            ||!is_int($data['attempts']??null)||$data['attempts']<0||$data['attempts']>SEO_INDEX_DAILY_LIMIT
            ||!is_array($data['rows']??null)||count($data['rows'])>5000) return null;
        foreach ($data['rows'] as $path=>$row) {
            if (!is_string($path)||!seo_page_path($path)||!is_array($row)||!is_int($row['checked_at']??null)||$row['checked_at']<1||$row['checked_at']>time()+60) return null;
            $data['rows'][$path]=['checked_at'=>$row['checked_at']]+seo_index_normalize($row);
        }
        return $data;
    } catch (\Throwable $e) { return null; }
}
function seo_index_cache_write(string $private,array $data): void {
    $file=$private.'/seo-index-inspection.json';
    if (is_link($file)) throw new RuntimeException('Private inspection cache unavailable.');
    $json=json_encode($data,JSON_THROW_ON_ERROR|JSON_UNESCAPED_SLASHES);
    if (strlen($json)>SEO_INDEX_CACHE_LIMIT) throw new RuntimeException('Inspection cache too large.');
    $mask=umask(0077);
    try { $temp=tempnam($private,'.seo-index-'); }
    finally { umask($mask); }
    if ($temp===false) throw new RuntimeException('Private inspection cache unavailable.');
    try {
        if (dirname($temp)!==rtrim($private,'/')||!chmod($temp,0600)||file_put_contents($temp,$json)!==strlen($json)||!rename($temp,$file)) throw new RuntimeException('Private inspection cache unavailable.');
    } finally { if (is_file($temp)) @unlink($temp); }
}
function seo_index_budget_day(DateTimeImmutable $now): string {
    return $now->setTimezone(new DateTimeZone('America/Los_Angeles'))->format('Y-m-d');
}
/** CLI refreshes oldest snapshots first. Single-page web refresh shares the same lock and quota. */
function seo_index_refresh(string $private,string $root,?string $only=null,?callable $http=null,?callable $tokenProvider=null,?DateTimeImmutable $now=null): array {
    $now??=new DateTimeImmutable('now');
    $property=seo_gsc_property($private);
    if ($property!==SEO_INDEX_PROPERTY) throw new RuntimeException('Search Console is not enabled.');
    $paths=seo_sitemap_paths($root);
    if ($only!==null&&(!seo_page_path($only)||!in_array($only,$paths,true))) throw new RuntimeException('Invalid inspection page.');
    $lockPath=$private.'/seo-index-inspection.lock';
    if (is_link($lockPath)) throw new RuntimeException('Private inspection lock unavailable.');
    $mask=umask(0077);
    try { $lock=@fopen($lockPath,'c+'); }
    finally { umask($mask); }
    if (!$lock) throw new RuntimeException('Private inspection lock unavailable.');
    try {
        if (!flock($lock,LOCK_EX|LOCK_NB)) throw new RuntimeException('Inspection refresh is already running.');
        $saved=seo_index_cache_read($private);
        // Fail closed if an existing budget/cache is corrupt rather than resetting quota.
        if ($saved===null&&(file_exists($private.'/seo-index-inspection.json')||is_link($private.'/seo-index-inspection.json'))) throw new RuntimeException('Inspection cache is invalid.');
        $saved??=seo_index_empty();
        $day=seo_index_budget_day($now);
        if ($saved['day']!==$day) { $saved['day']=$day;$saved['attempts']=0; }
        $saved['rows']=array_intersect_key($saved['rows'],array_fill_keys($paths,true));
        $targets=$only!==null?[$only]:array_values(array_filter($paths,static fn($path)=>($saved['rows'][$path]['checked_at']??0)<$now->getTimestamp()-82800));
        usort($targets,static fn($a,$b)=>(($saved['rows'][$a]['checked_at']??0)<=>($saved['rows'][$b]['checked_at']??0))?:strcmp($a,$b));
        if ($only!==null&&($saved['rows'][$only]['checked_at']??0)>$now->getTimestamp()-300) return ['updated'=>0,'failed'=>0,'remaining'=>0,'reason'=>'recent'];
        $targets=array_slice($targets,0,min(SEO_INDEX_BATCH_LIMIT,SEO_INDEX_DAILY_LIMIT-$saved['attempts']));
        if (!$targets) return ['updated'=>0,'failed'=>0,'remaining'=>count($paths)-count($saved['rows']),'reason'=>'not_due_or_budget'];
        $http??=static fn(string $url,array $headers,?string $body): array=>analytics_http($url,$headers,$body,8);
        $token=$tokenProvider!==null?$tokenProvider($http):analytics_google_token('gsc',$http);
        $updated=0;$failed=0;$deadline=microtime(true)+240.0;
        foreach ($targets as $path) {
            if (microtime(true)>$deadline) break;
            // Persist the attempted request before contacting Google, even if the process crashes.
            $saved['attempts']++;
            seo_index_cache_write($private,$saved);
            try {
                $result=seo_index_inspect($property,$path,$paths,$token,$http);
            } catch (\Throwable $e) {
                $failed++;
                // Stop on the first failure. Never replace a valid prior result or log remote content.
                break;
            }
            $saved['rows'][$path]=['checked_at'=>time()]+$result;
            seo_index_cache_write($private,$saved);
            $updated++;
        }
        return ['updated'=>$updated,'failed'=>$failed,'remaining'=>count($paths)-count($saved['rows']),'reason'=>$failed?'remote_failure':($updated<count($targets)?'time_budget':'complete')];
    } finally { flock($lock,LOCK_UN);fclose($lock); }
}
