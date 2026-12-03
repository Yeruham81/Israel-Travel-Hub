<?php
declare(strict_types=1);
namespace ITH\Admin;

use DateTimeImmutable;
use DateTimeZone;
use RuntimeException;

require_once __DIR__.'/SeoInventory.php';
require_once __DIR__.'/SeoSitemapStatus.php';

const SEO_GSC_LIMIT=2500;
const SEO_GSC_CACHE_LIMIT=2_097_152;

function seo_gsc_allowed(array $user): bool {
    // Preserve the existing owner-only analytics access policy.
    return role_allows((string)($user['role']??''),'analytics');
}
function seo_gsc_days(mixed $value): int {
    return in_array($value,[7,28,90,365,'7','28','90','365'],true)?(int)$value:28;
}
function seo_gsc_range(int $days,DateTimeImmutable $now): array {
    require_once __DIR__.'/AnalyticsStorage.php';
    $today=$now->setTimezone(new DateTimeZone('America/Los_Angeles'))->setTime(0,0);
    $to=$today->format('Y-m-d');
    $from=$today->modify('-'.(seo_gsc_days($days)-1).' days')->format('Y-m-d');
    return [$from,$to];
}
/** Compare adjacent inclusive calendar ranges in the provider timezone. */
function seo_gsc_previous_range(string $from,string $to): array {
    $zone=new DateTimeZone('America/Los_Angeles');
    $start=new DateTimeImmutable($from,$zone);$end=new DateTimeImmutable($to,$zone);
    if ($start>$end) throw new RuntimeException('Invalid comparison range.');
    $days=(int)$start->diff($end)->days+1;
    return [$start->modify('-'.$days.' days')->format('Y-m-d'),$start->modify('-1 day')->format('Y-m-d')];
}
function seo_gsc_property(string $private): ?string {
    require_once __DIR__.'/AnalyticsScheduler.php';
    foreach (analytics_schedule_config($private.'/analytics-schedule.json') as [$source,$property]) {
        if ($source==='gsc'&&$property==='sc-domain:israel-taxi.com') return $property;
    }
    return null;
}
function seo_gsc_parse(array $response,array $paths): array {
    require_once __DIR__.'/AnalyticsStorage.php';
    require_once __DIR__.'/AnalyticsGoogle.php';
    if (($response['responseAggregationType']??null)!=='byPage') throw new AnalyticsRemoteError('invalid_response');
    $rows=$response['rows']??[];
    if (!is_array($rows)||!array_is_list($rows)||count($rows)>SEO_GSC_LIMIT) throw new AnalyticsRemoteError('invalid_response');
    $known=array_fill_keys($paths,true);$seen=[];$out=[];
    foreach ($rows as $row) {
        if (!is_array($row)||!is_array($row['keys']??null)||!array_is_list($row['keys'])||count($row['keys'])!==1
            ||!is_string($row['keys'][0])||strlen($row['keys'][0])>2048) throw new AnalyticsRemoteError('invalid_response');
        $url=$row['keys'][0];
        if (isset($seen[$url])) throw new AnalyticsRemoteError('invalid_response');
        $seen[$url]=true;
        if (!str_starts_with($url,SEO_PUBLIC_ORIGIN.'/')) continue;
        $path=substr($url,strlen(SEO_PUBLIC_ORIGIN));
        if (!isset($known[$path])) continue;
        try { $m=analytics_metrics('gsc',array_intersect_key($row,array_flip(analytics_source('gsc')))); }
        catch (RuntimeException $e) { throw new AnalyticsRemoteError('invalid_response'); }
        if ((float)$m['clicks']>(float)$m['impressions']) throw new AnalyticsRemoteError('invalid_response');
        $out[$path]=$m;
    }
    return ['rows'=>$out,'limited'=>count($rows)===SEO_GSC_LIMIT];
}
function seo_gsc_report(string $property,string $from,string $to,array $paths,string $token,callable $http): array {
    require_once __DIR__.'/AnalyticsStorage.php';
    if ($property!=='sc-domain:israel-taxi.com'||$from>$to) throw new RuntimeException('Invalid GSC scope.');
    analytics_identity('gsc',$property,$from);analytics_identity('gsc',$property,$to);
    $url='https://www.googleapis.com/webmasters/v3/sites/'.rawurlencode($property).'/searchAnalytics/query';
    $body=['startDate'=>$from,'endDate'=>$to,'dimensions'=>['page'],'type'=>'web',
        'aggregationType'=>'auto','dataState'=>'all','rowLimit'=>SEO_GSC_LIMIT,'startRow'=>0,
        'dimensionFilterGroups'=>[['groupType'=>'and','filters'=>[['dimension'=>'page','operator'=>'includingRegex','expression'=>'^https://www\.israel-taxi\.com/']]]]];
    $response=$http($url,['Content-Type: application/json','Authorization: Bearer '.$token],json_encode($body,JSON_THROW_ON_ERROR));
    return seo_gsc_parse($response,$paths);
}
function seo_gsc_cache_path(string $private,int $days): string {
    return $private.'/seo-gsc-'.seo_gsc_days($days).'.json';
}
function seo_gsc_cache_read(string $private,int $days,string $property): ?array {
    require_once __DIR__.'/AnalyticsStorage.php';
    $file=seo_gsc_cache_path($private,$days);
    if (is_link($file)||!is_file($file)||!is_readable($file)) return null;
    $raw=@file_get_contents($file,false,null,0,SEO_GSC_CACHE_LIMIT+1);
    if (!is_string($raw)||strlen($raw)>SEO_GSC_CACHE_LIMIT) return null;
    try {
        $s=json_decode($raw,true,32,JSON_THROW_ON_ERROR);
        if (!is_array($s)||($s['property']??null)!==$property||($s['days']??null)!==seo_gsc_days($days)
            ||!is_string($s['from']??null)||!is_string($s['to']??null)||$s['from']>$s['to']
            ||!is_int($s['fetched_at']??null)||$s['fetched_at']<1||$s['fetched_at']>time()+60
            ||!is_bool($s['limited']??null)||!is_array($s['rows']??null)||count($s['rows'])>SEO_GSC_LIMIT) return null;
        analytics_identity('gsc',$property,$s['from']);analytics_identity('gsc',$property,$s['to']);
        foreach ($s['rows'] as $path=>$m) {
            if (!is_string($path)||!seo_page_path($path)||!is_array($m)) return null;
            $s['rows'][$path]=analytics_metrics('gsc',$m);
        }
        // Old snapshots remain usable; a malformed comparison must never hide current data.
        if (array_key_exists('previous',$s)) {
            try {
                $p=$s['previous'];[$expectedFrom,$expectedTo]=seo_gsc_previous_range($s['from'],$s['to']);
                if (!is_array($p)||($p['from']??null)!==$expectedFrom||($p['to']??null)!==$expectedTo
                    ||!is_bool($p['limited']??null)||!is_array($p['rows']??null)||count($p['rows'])>SEO_GSC_LIMIT) throw new RuntimeException('Invalid comparison.');
                foreach ($p['rows'] as $path=>$m) {
                    if (!is_string($path)||!seo_page_path($path)||!is_array($m)) throw new RuntimeException('Invalid comparison row.');
                    $p['rows'][$path]=analytics_metrics('gsc',$m);
                    if ((float)$p['rows'][$path]['clicks']>(float)$p['rows'][$path]['impressions']) throw new RuntimeException('Invalid comparison metrics.');
                }
                $s['previous']=$p;
            } catch (\Throwable $e) { unset($s['previous']); }
        }
        return $s;
    } catch (\Throwable $e) { return null; }
}
function seo_gsc_cache_write(string $private,int $days,array $snapshot): void {
    $file=seo_gsc_cache_path($private,$days);
    if (is_link($file)) throw new RuntimeException('Private GSC cache unavailable.');
    $json=json_encode($snapshot,JSON_THROW_ON_ERROR|JSON_UNESCAPED_SLASHES);
    if (strlen($json)>SEO_GSC_CACHE_LIMIT) throw new RuntimeException('GSC snapshot too large.');
    $mask=umask(0077);
    try { $temp=tempnam($private,'.seo-gsc-'); }
    finally { umask($mask); }
    if ($temp===false) throw new RuntimeException('Private GSC cache unavailable.');
    try {
        if (dirname($temp)!==rtrim($private,'/')||!chmod($temp,0600)||file_put_contents($temp,$json)!==strlen($json)||!rename($temp,$file)) {
            throw new RuntimeException('Private GSC cache unavailable.');
        }
    } finally { if (is_file($temp)) @unlink($temp); }
}
/** One current and one adjacent previous query with a shared token. If the
 * comparison fails, publish only the valid current report, never unrelated deltas. */
function seo_gsc_paired_report(string $property,string $from,string $to,array $paths,string $token,callable $http): array {
    $report=seo_gsc_report($property,$from,$to,$paths,$token,$http);
    [$prevFrom,$prevTo]=seo_gsc_previous_range($from,$to);
    try {
        $report['previous']=['from'=>$prevFrom,'to'=>$prevTo]+seo_gsc_report($property,$prevFrom,$prevTo,$paths,$token,$http);
    } catch (\Throwable $e) {
        // A provider may not have history for the earlier interval.
        $report['comparison_unavailable']=true;
    }
    return $report;
}
function seo_gsc_refresh(string $private,string $root,int $days,DateTimeImmutable $now): array {
    require_once __DIR__.'/AnalyticsScheduler.php';
    $property=seo_gsc_property($private);
    if ($property===null) throw new RuntimeException('Search Console is not enabled for the site.');
    [$from,$to]=seo_gsc_range($days,$now);
    if ($from>$to) throw new RuntimeException('Reporting period has not started.');
    $paths=seo_sitemap_paths($root);
    $lockPath=$private.'/seo-gsc-refresh.lock';
    if (is_link($lockPath)) throw new RuntimeException('Private GSC lock unavailable.');
    $mask=umask(0077);
    try { $lock=@fopen($lockPath,'c+'); }
    finally { umask($mask); }
    if (!$lock) throw new RuntimeException('Private GSC lock unavailable.');
    try {
        if (!flock($lock,LOCK_EX|LOCK_NB)) throw new RuntimeException('Search Console refresh is already running.');
        $last=trim((string)stream_get_contents($lock,32));
        if (ctype_digit($last)&&$now->getTimestamp()-(int)$last<300) throw new RuntimeException('Wait five minutes between Search Console refresh attempts.');
        rewind($lock);ftruncate($lock,0);fwrite($lock,(string)$now->getTimestamp());fflush($lock);
        $http=static fn(string $url,array $headers,?string $body): array=>analytics_http($url,$headers,$body,8);
        $token=analytics_google_token('gsc',$http);
        $report=seo_gsc_paired_report($property,$from,$to,$paths,$token,$http);
        $snapshot=['property'=>$property,'days'=>seo_gsc_days($days),'from'=>$from,'to'=>$to,'fetched_at'=>time()]+$report;
        seo_gsc_cache_write($private,$days,$snapshot);
        // Sitemap status has its own cache and is not tied to the reporting period.
        $snapshot['sitemap_refreshed']=seo_sitemap_status_refresh($private,$property,$token,
            static fn(string $url,array $headers,?string $body): array=>analytics_http($url,$headers,$body,5));
        return $snapshot;
    } finally { flock($lock,LOCK_UN);fclose($lock); }
}
function seo_gsc_format(?array $metrics,string $key): string {
    if ($metrics===null||!isset($metrics[$key])) return '—';
    if (in_array($key,['ctr','position'],true)) {
        if ((float)$metrics['impressions']===0.0) return '—';
        return number_format((float)$metrics[$key]*($key==='ctr'?100:1),2,'.',',').($key==='ctr'?'%':'');
    }
    return preg_replace('/\B(?=(\d{3})+(?!\d))/D',',',(string)$metrics[$key]);
}


/** Changes are relative for counts, percentage points for CTR, and raw position
 * difference (lower is better). No reported row is not a measured zero. */
function seo_gsc_delta(?array $current,?array $previous,string $key): ?array {
    if ($current===null||$previous===null||!isset($current[$key],$previous[$key])) return null;
    $a=(float)$current[$key];$b=(float)$previous[$key];
    if (in_array($key,['ctr','position'],true)) {
        if ((float)($current['impressions']??0)<=0||(float)($previous['impressions']??0)<=0) return null;
        $delta=($a-$b)*($key==='ctr'?100:1);
        $precision=$key==='ctr'?2:1;$unit=$key==='ctr'?' pp':'';
    } elseif (in_array($key,['clicks','impressions'],true)) {
        if ($b===0.0) {
            if ($a===0.0) return ['label'=>'0%','state'=>'neutral','previous'=>seo_gsc_format($previous,$key)];
            return ['label'=>'New','state'=>'positive','previous'=>seo_gsc_format($previous,$key)];
        }
        $delta=100*($a-$b)/$b;$precision=1;$unit='%';
    } else return null;
    $rounded=round($delta,$precision);
    $label=($rounded>0?'+':($rounded<0?'−':'')).number_format(abs($rounded),$precision,'.',',').$unit;
    $state=$rounded==0?'neutral':(($key==='position'?$rounded<0:$rounded>0)?'positive':'negative');
    return ['label'=>$label,'state'=>$state,'previous'=>seo_gsc_format($previous,$key)];
}
