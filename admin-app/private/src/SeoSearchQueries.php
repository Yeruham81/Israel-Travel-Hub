<?php
declare(strict_types=1);
namespace ITH\Admin;

use DateTimeImmutable;
use RuntimeException;

require_once __DIR__.'/SeoSearchConsole.php';

const SEO_QUERY_LIMIT=50;
const SEO_QUERY_CACHE_LIMIT=262144;

function seo_query_rows(array $rows): array {
    require_once __DIR__.'/AnalyticsStorage.php';
    if (!array_is_list($rows)||count($rows)>SEO_QUERY_LIMIT) throw new RuntimeException('Invalid query rows.');
    $seen=[];$out=[];
    foreach ($rows as $row) {
        if (!is_array($row)||!is_string($row['query']??null)||trim($row['query'])===''||strlen($row['query'])>2048
            ||preg_match('/[\x00-\x1f\x7f]/',$row['query'])) throw new RuntimeException('Invalid search query.');
        $query=$row['query'];
        if (isset($seen[$query])) throw new RuntimeException('Duplicate search query.');
        $seen[$query]=true;
        $m=analytics_metrics('gsc',array_intersect_key($row,array_flip(analytics_source('gsc'))));
        if ((float)$m['clicks']>(float)$m['impressions']) throw new RuntimeException('Invalid query metrics.');
        $out[]=['query'=>$query]+$m;
    }
    usort($out,static fn($a,$b)=>((float)$b['clicks']<=>(float)$a['clicks'])?:((float)$b['impressions']<=>(float)$a['impressions'])?:strcmp($a['query'],$b['query']));
    return $out;
}
function seo_query_parse(array $response): array {
    if (($response['responseAggregationType']??null)!=='byPage') throw new RuntimeException('Invalid query aggregation.');
    $rows=$response['rows']??[];
    if (!is_array($rows)||!array_is_list($rows)||count($rows)>SEO_QUERY_LIMIT) throw new RuntimeException('Invalid query response.');
    $mapped=[];
    foreach ($rows as $r) {
        if (!is_array($r)||!is_array($r['keys']??null)||!array_is_list($r['keys'])||count($r['keys'])!==1||!is_string($r['keys'][0])) throw new RuntimeException('Invalid query dimension.');
        $mapped[]=['query'=>$r['keys'][0]]+array_intersect_key($r,array_flip(['clicks','impressions','ctr','position']));
    }
    return ['rows'=>seo_query_rows($mapped),'limited'=>count($rows)===SEO_QUERY_LIMIT];
}
function seo_query_report(string $property,string $path,array $paths,string $from,string $to,string $token,callable $http): array {
    require_once __DIR__.'/AnalyticsStorage.php';
    if ($property!=='sc-domain:israel-taxi.com'||!seo_page_path($path)||!in_array($path,$paths,true)||$from>$to) throw new RuntimeException('Invalid page query scope.');
    analytics_identity('gsc',$property,$from);analytics_identity('gsc',$property,$to);
    $url='https://www.googleapis.com/webmasters/v3/sites/'.rawurlencode($property).'/searchAnalytics/query';
    $body=['startDate'=>$from,'endDate'=>$to,'dimensions'=>['query'],'type'=>'web','aggregationType'=>'auto','dataState'=>'all',
        'rowLimit'=>SEO_QUERY_LIMIT,'startRow'=>0,'dimensionFilterGroups'=>[['groupType'=>'and','filters'=>[
            ['dimension'=>'page','operator'=>'equals','expression'=>SEO_PUBLIC_ORIGIN.$path],
        ]]]];
    return seo_query_parse($http($url,['Content-Type: application/json','Authorization: Bearer '.$token],json_encode($body,JSON_THROW_ON_ERROR)));
}
function seo_query_range(string $private,int $days,string $property,DateTimeImmutable $now): array {
    $gsc=seo_gsc_cache_read($private,$days,$property);
    return $gsc!==null?[$gsc['from'],$gsc['to']]:seo_gsc_range($days,$now);
}
function seo_query_cache_path(string $private,int $days,string $path): string {
    return $private.'/seo-query-'.seo_gsc_days($days).'-'.hash('sha256',$path).'.json';
}
function seo_query_cache_read(string $private,int $days,string $path,string $property): ?array {
    require_once __DIR__.'/AnalyticsStorage.php';
    if (!seo_page_path($path)||$property!=='sc-domain:israel-taxi.com') return null;
    $file=seo_query_cache_path($private,$days,$path);
    if (is_link($file)||!is_file($file)||!is_readable($file)) return null;
    $raw=@file_get_contents($file,false,null,0,SEO_QUERY_CACHE_LIMIT+1);
    if (!is_string($raw)||strlen($raw)>SEO_QUERY_CACHE_LIMIT) return null;
    try {
        $s=json_decode($raw,true,32,JSON_THROW_ON_ERROR);
        if (!is_array($s)||($s['property']??null)!==$property||($s['days']??null)!==seo_gsc_days($days)||($s['path']??null)!==$path
            ||!is_string($s['from']??null)||!is_string($s['to']??null)||$s['from']>$s['to']
            ||!is_int($s['fetched_at']??null)||$s['fetched_at']<1||$s['fetched_at']>time()+60
            ||!is_bool($s['limited']??null)||!is_array($s['rows']??null)) return null;
        analytics_identity('gsc',$property,$s['from']);analytics_identity('gsc',$property,$s['to']);
        $s['rows']=seo_query_rows($s['rows']);
        return $s;
    } catch (\Throwable $e) { return null; }
}
function seo_query_cache_write(string $private,int $days,string $path,array $snapshot): void {
    $file=seo_query_cache_path($private,$days,$path);
    if (is_link($file)) throw new RuntimeException('Private query cache unavailable.');
    $json=json_encode($snapshot,JSON_THROW_ON_ERROR|JSON_UNESCAPED_SLASHES);
    if (strlen($json)>SEO_QUERY_CACHE_LIMIT) throw new RuntimeException('Query snapshot too large.');
    $mask=umask(0077);
    try { $temp=tempnam($private,'.seo-query-'); }
    finally { umask($mask); }
    if ($temp===false) throw new RuntimeException('Private query cache unavailable.');
    try {
        if (dirname($temp)!==rtrim($private,'/')||!chmod($temp,0600)||file_put_contents($temp,$json)!==strlen($json)||!rename($temp,$file)) throw new RuntimeException('Private query cache unavailable.');
    } finally { if (is_file($temp)) @unlink($temp); }
}
function seo_query_refresh(string $private,string $root,int $days,string $path,?callable $http=null,?callable $tokenProvider=null,?DateTimeImmutable $now=null): array {
    require_once __DIR__.'/AnalyticsScheduler.php';
    $now??=new DateTimeImmutable('now');$days=seo_gsc_days($days);
    $property=seo_gsc_property($private);
    if ($property===null) throw new RuntimeException('Search Console is not enabled.');
    $paths=seo_sitemap_paths($root);
    if (!seo_page_path($path)||!in_array($path,$paths,true)) throw new RuntimeException('Invalid query page.');
    $lockPath=$private.'/seo-query-refresh.lock';
    if (is_link($lockPath)) throw new RuntimeException('Private query lock unavailable.');
    $mask=umask(0077);
    try { $lock=@fopen($lockPath,'c+'); }
    finally { umask($mask); }
    if (!$lock) throw new RuntimeException('Private query lock unavailable.');
    try {
        if (!flock($lock,LOCK_EX|LOCK_NB)) throw new RuntimeException('Another search query refresh is running.');
        [$from,$to]=seo_query_range($private,$days,$property,$now);
        $cached=seo_query_cache_read($private,$days,$path,$property);
        if ($cached!==null&&$cached['from']===$from&&$cached['to']===$to&&$cached['fetched_at']>$now->getTimestamp()-300) return $cached;
        $last=trim((string)stream_get_contents($lock,32));
        if (ctype_digit($last)&&$now->getTimestamp()-(int)$last<5) throw new RuntimeException('Please retry the search query refresh shortly.');
        rewind($lock);ftruncate($lock,0);fwrite($lock,(string)$now->getTimestamp());fflush($lock);
        $http??=static fn(string $url,array $headers,?string $body): array=>analytics_http($url,$headers,$body,8);
        $token=$tokenProvider!==null?$tokenProvider($http):analytics_google_token('gsc',$http);
        $report=seo_query_report($property,$path,$paths,$from,$to,$token,$http);
        $snapshot=['property'=>$property,'days'=>$days,'path'=>$path,'from'=>$from,'to'=>$to,'fetched_at'=>time()]+$report;
        seo_query_cache_write($private,$days,$path,$snapshot);
        return $snapshot;
    } finally { flock($lock,LOCK_UN);fclose($lock); }
}
function seo_query_display(array $snapshot): array {
    $rows=[];
    foreach ($snapshot['rows'] as $r) {
        $rows[]=['query'=>$r['query'],'clicks'=>seo_gsc_format($r,'clicks'),'impressions'=>seo_gsc_format($r,'impressions'),'ctr'=>seo_gsc_format($r,'ctr'),'position'=>seo_gsc_format($r,'position')];
    }
    return ['path'=>$snapshot['path'],'days'=>$snapshot['days'],'from'=>$snapshot['from'],'to'=>$snapshot['to'],'updated'=>gmdate('Y-m-d H:i',$snapshot['fetched_at']).' UTC','limited'=>$snapshot['limited'],'rows'=>$rows];
}
