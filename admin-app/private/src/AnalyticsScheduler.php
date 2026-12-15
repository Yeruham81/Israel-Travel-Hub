<?php
declare(strict_types=1);
namespace ITH\Admin;

use DateTimeImmutable;
use DateTimeZone;
use PDO;

require_once __DIR__.'/AnalyticsCollector.php';

const ANALYTICS_BATCH_LIMIT=48;
const ANALYTICS_BATCH_SECONDS=300;
const ANALYTICS_MANUAL_COOLDOWN=300;
const ANALYTICS_RECENT_INTERVAL=43200;
const ANALYTICS_SLOT_OFFSET=14400;
// Initial automatic historical import; older ranges can be requested explicitly.
const ANALYTICS_TRAFFIC_HISTORY_DAYS=366;
const ANALYTICS_GSC_HISTORY_DAYS=480;

// The deployment does not create this private file. No implicit activation.
function analytics_schedule_sources(array $config,?callable $cjConfig=null): array {
    if (($config['enabled'] ?? null)===false) return [];
    if (($config['enabled'] ?? null)!==true) throw new AnalyticsRemoteError('configuration');
    $sources=[];
    foreach (['ga4','gsc','bing','tp-stats'] as $source) {
        $property=$config[$source] ?? null;
        if (!is_string($property)) throw new AnalyticsRemoteError('configuration');
        analytics_identity($source,$property,ANALYTICS_START);
        $sources[]=[$source,$property];
    }
    $gscAi=$config['gsc-ai']??false;
    if (!is_bool($gscAi)) throw new AnalyticsRemoteError('configuration');
    if ($gscAi) $sources[]=['gsc-ai',$config['gsc']];
    $sources[]=['tp-finance','account'];
    $sources[]=['tp-payouts','account'];
    $publisher=$config['awin-publisher'] ?? null;
    $regions=$config['awin-regions'] ?? null;
    if (!is_string($publisher) || !is_array($regions) || !array_is_list($regions)
        || count($regions)<1 || count($regions)>5) throw new AnalyticsRemoteError('configuration');
    analytics_identity('awin-transactions',$publisher,ANALYTICS_START);
    foreach ($regions as $region) {
        if (!is_string($region)) throw new AnalyticsRemoteError('configuration');
        $property=$publisher.':'.$region;
        analytics_identity('awin-performance',$property,ANALYTICS_START);
        $sources[]=['awin-performance',$property];
    }
    $sources[]=['awin-transactions',$publisher];
    $include=$config['include-cj'] ?? false;
    if (!is_bool($include)) throw new AnalyticsRemoteError('configuration');
    if ($include) {
        $cjConfig ??= __NAMESPACE__.'\analytics_cj_config';
        $property=$cjConfig();
        if (!is_string($property)) throw new AnalyticsRemoteError('configuration');
        analytics_identity('cj',$property,ANALYTICS_START);
        $sources[]=['cj',$property];
    }
    $expanded=$config['ga4-expanded']??false;
    if (!is_bool($expanded)) throw new AnalyticsRemoteError('configuration');
    if ($expanded) $sources[]=['ga4-detail',$config['ga4']];
    $tpDetail=$config['affiliate-tp-expanded']??false;
    $awinDetail=$config['affiliate-awin-expanded']??false;
    if (!is_bool($tpDetail)||!is_bool($awinDetail)) throw new AnalyticsRemoteError('configuration');
    if ($tpDetail) $sources[]=['tp-detail',$config['tp-stats']];
    if ($awinDetail) {
        foreach ($regions as $region) $sources[]=['awin-partner-detail',$publisher.':'.$region];
        $sources[]=['awin-sales-detail',$publisher];
    }
    $keys=array_map(static fn(array $item): string=>implode('|',$item),$sources);
    if (count($keys)!==count(array_unique($keys))) throw new AnalyticsRemoteError('configuration');
    return $sources;
}

function analytics_schedule_config(string $file): array {
    if (!file_exists($file) && !is_link($file)) return [];
    if (!is_file($file) || !is_readable($file)) throw new AnalyticsRemoteError('configuration');
    $raw=@file_get_contents($file,false,null,0,8193);
    if ($raw===false || strlen($raw)>8192) throw new AnalyticsRemoteError('configuration');
    try { $config=json_decode($raw,true,16,JSON_THROW_ON_ERROR); }
    catch (\JsonException $error) { throw new AnalyticsRemoteError('configuration'); }
    if (!is_array($config)) throw new AnalyticsRemoteError('configuration');
    try { return analytics_schedule_sources($config); }
    catch (\Throwable $error) { throw new AnalyticsRemoteError('configuration'); }
}

function analytics_schedule_jobs(array $sources,DateTimeImmutable $now): array {
    $jobs=[];
    foreach ($sources as [$source,$property]) {
        $today=$now->setTimezone(analytics_zone($source))->setTime(0,0);
        $days=match ($source) {
            'tp-finance'=>1,
            'tp-stats','tp-detail','awin-transactions','awin-sales-detail','awin-partner-detail','cj'=>90,
            'tp-payouts'=>30,
            default=>8,
        };
        for ($age=0;$age<$days;$age++) {
            $date=$today->modify('-'.$age.' days')->format('Y-m-d');
            if ($date<analytics_source_start($source)) break;
            analytics_identity($source,$property,$date);
            $interval=$age<=1?ANALYTICS_RECENT_INTERVAL:($age<=7?604800:2592000);
            $jobs[]=['source'=>$source,'property'=>$property,'day'=>$date,'age'=>$age,'interval'=>$interval];
        }
        if (analytics_is_traffic($source)) {
            $historyDays=in_array($source,['gsc','gsc-ai'],true)?ANALYTICS_GSC_HISTORY_DAYS:ANALYTICS_TRAFFIC_HISTORY_DAYS;
            for ($age=$days;$age<$historyDays;$age++) {
                $date=$today->modify('-'.$age.' days')->format('Y-m-d');
                if ($date<analytics_source_start($source)) break;
                $jobs[]=['source'=>$source,'property'=>$property,'day'=>$date,'age'=>$age,'interval'=>2592000,'history'=>true];
            }
        }
    }
    return $jobs;
}


/** Recheck older unsettled transaction-date snapshots for up to one year.
 * Use only existing configured sources and a small bounded list per source.
 * Never use validation-date events as transaction counts. */
function affiliate_pending_jobs(PDO $pdo,array $sources,DateTimeImmutable $now): array {
    $out=[];$keys=[];
    foreach ($sources as [$source,$property]) $keys[$source.'|'.$property]=true;
    $q=$pdo->prepare("SELECT report_date FROM admin_analytics_daily WHERE source=? AND property_key=? AND status='data' AND report_date BETWEEN ? AND ? AND CAST(JSON_UNQUOTE(JSON_EXTRACT(metrics_json,?)) AS DECIMAL(24,0))>0 ORDER BY report_date LIMIT 366");
    foreach ($sources as [$source,$property]) {
        $field=match($source){'tp-stats'=>'processing_actions_count','awin-transactions'=>'pending_count','cj'=>'new_count',default=>null};
        if ($field===null) continue;
        $today=$now->setTimezone(analytics_zone($source))->setTime(0,0);
        $from=max(ANALYTICS_START,$today->modify('-365 days')->format('Y-m-d'));
        $to=$today->modify('-90 days')->format('Y-m-d');
        if ($from>$to) continue;
        $q->execute([$source,$property,$from,$to,'$.'.$field]);
        foreach ($q->fetchAll(PDO::FETCH_COLUMN) as $day) {
            $age=(int)$today->diff(new DateTimeImmutable($day,analytics_zone($source)))->days;
            $out[]=['source'=>$source,'property'=>$property,'day'=>$day,'age'=>$age,'interval'=>2592000];
            $detail=match($source){'tp-stats'=>'tp-detail','awin-transactions'=>'awin-sales-detail',default=>null};
            if ($detail!==null&&isset($keys[$detail.'|'.$property])) $out[]=['source'=>$detail,'property'=>$property,'day'=>$day,'age'=>$age,'interval'=>2592000];
        }
    }
    return $out;
}
function affiliate_recheck_jobs(array $sources,DateTimeImmutable $now,string $from,string $to): array {
    if ($from<ANALYTICS_START||$from>$to) throw new RuntimeException('invalid_reporting_date');
    $start=new DateTimeImmutable($from,new DateTimeZone('UTC'));$end=new DateTimeImmutable($to,new DateTimeZone('UTC'));
    if ($start->format('Y-m-d')!==$from||$end->format('Y-m-d')!==$to||$start->diff($end)->days>365) throw new RuntimeException('invalid_reporting_date');
    $out=[];
    foreach ($sources as [$source,$property]) {
        if (!in_array($source,['tp-stats','tp-detail','awin-transactions','awin-sales-detail','cj'],true)) continue;
        analytics_identity($source,$property,$from);analytics_identity($source,$property,$to);
        $today=$now->setTimezone(analytics_zone($source))->format('Y-m-d');
        $clock=new DateTimeImmutable($today,new DateTimeZone('UTC'));
        foreach(analytics_chart_dates_for_recheck($start,min($today,$to)) as $day) {
            $age=(int)$clock->diff(new DateTimeImmutable($day,new DateTimeZone('UTC')))->days;
            $out[]=['source'=>$source,'property'=>$property,'day'=>$day,'age'=>$age,'interval'=>2592000,'recheck'=>true];
        }
    }
    return $out;
}
function analytics_chart_dates_for_recheck(DateTimeImmutable $start,string $end): array {
    $dates=[];
    for($d=$start;count($dates)<366&&$d->format('Y-m-d')<=$end;$d=$d->modify('+1 day'))$dates[]=$d->format('Y-m-d');
    return $dates;
}

/** Explicit affiliate missing-date import. Historical balances cannot be recreated. */
function affiliate_history_jobs(array $sources,DateTimeImmutable $now,string $from,string $to): array {
    if ($from<ANALYTICS_START||$from>$to) throw new \RuntimeException('invalid_reporting_date');
    $start=new DateTimeImmutable($from,new DateTimeZone('UTC'));$end=new DateTimeImmutable($to,new DateTimeZone('UTC'));
    if($start->format('Y-m-d')!==$from||$end->format('Y-m-d')!==$to||$start->diff($end)->days>365) throw new \RuntimeException('invalid_reporting_date');
    $jobs=[];
    foreach($sources as [$source,$property]) {
        if(!in_array($source,array_merge(['tp-stats','tp-payouts','awin-performance','awin-transactions','cj'],affiliate_detail_sources()),true))continue;
        analytics_identity($source,$property,$from);analytics_identity($source,$property,$to);
        $today=$now->setTimezone(analytics_zone($source))->format('Y-m-d');$localToday=new DateTimeImmutable($today,new DateTimeZone('UTC'));
        foreach(analytics_chart_dates_for_recheck($start,min($today,$to)) as $day) {
            $jobs[]=['source'=>$source,'property'=>$property,'day'=>$day,'age'=>(int)$localToday->diff(new DateTimeImmutable($day,new DateTimeZone('UTC')))->days,'interval'=>2592000,'history'=>true];
        }
    }
    return $jobs;
}
/** Explicit historical traffic import for the selected dashboard dates only. */
function analytics_history_jobs(array $sources,DateTimeImmutable $now,string $from,string $to): array {
    if ($from>$to) throw new RuntimeException('invalid_reporting_date');
    $start=new DateTimeImmutable($from,new DateTimeZone('UTC'));
    $end=new DateTimeImmutable($to,new DateTimeZone('UTC'));
    if ($start->diff($end)->days>365) throw new RuntimeException('invalid_reporting_date');
    $jobs=[];
    foreach ($sources as [$source,$property]) {
        if (!analytics_is_traffic($source)) continue;
        $eligibleFrom=max($from,analytics_source_start($source));
        if ($eligibleFrom>$to) continue;
        analytics_identity($source,$property,$eligibleFrom);analytics_identity($source,$property,$to);
        $today=$now->setTimezone(analytics_zone($source))->format('Y-m-d');
        $localToday=new DateTimeImmutable($today,new DateTimeZone('UTC'));
        $last=min($today,$to);
        for ($day=new DateTimeImmutable($eligibleFrom,new DateTimeZone('UTC'));$day->format('Y-m-d')<=$last;$day=$day->modify('+1 day')) {
            $age=(int)$day->diff($localToday)->days;
            $jobs[]=['source'=>$source,'property'=>$property,'day'=>$day->format('Y-m-d'),'age'=>$age,'interval'=>2592000,'history'=>true];
        }
    }
    return $jobs;
}

/** Bing traffic already returns all available dates; reuse one response per run. */
function analytics_batch_http(callable $http): callable {
    $cachedUrl=null;$cachedResponse=null;
    return static function(string $url,array $headers,?string $body) use ($http,&$cachedUrl,&$cachedResponse): array {
        $bing=$body===null&&str_starts_with($url,'https://ssl.bing.com/webmaster/api.svc/json/GetRankAndTrafficStats?');
        if ($bing&&$cachedUrl===$url&&$cachedResponse!==null) return $cachedResponse;
        $result=$http($url,$headers,$body);
        if ($bing) { $cachedUrl=$url;$cachedResponse=$result; }
        return $result;
    };
}

// Only the latest attempt for a source/property/day determines retry time;
// a failed refresh does not erase the older valid daily snapshot.
function analytics_schedule_attempts(PDO $pdo,array $sources): array {
    $q=$pdo->prepare("SELECT r.report_date,r.status,r.started_at,r.finished_at
        FROM admin_analytics_runs r INNER JOIN
        (SELECT report_date,MAX(id) AS id FROM admin_analytics_runs
        WHERE source=? AND property_key=? GROUP BY report_date) x ON r.id=x.id");
    $attempts=[];
    foreach ($sources as [$source,$property]) {
        $q->execute([$source,$property]);
        foreach ($q->fetchAll(PDO::FETCH_ASSOC) as $row) {
            $attempts[$source.'|'.$property.'|'.$row['report_date']]=$row;
        }
    }
    return $attempts;
}

// Fixed UTC windows begin at 04:00 and 16:00. Comparing window IDs
// avoids cadence drift when a successful report finishes a few seconds
// after cron starts. Unix timestamps in the supported period are positive.
function analytics_schedule_slot(int $stamp): int {
    return intdiv($stamp-ANALYTICS_SLOT_OFFSET,ANALYTICS_RECENT_INTERVAL);
}

function analytics_schedule_due(array $jobs,array $attempts,DateTimeImmutable $now,bool $manual=false): array {
    $due=[];
    $utc=new DateTimeZone('UTC');
    $local=new DateTimeZone('Asia/Jerusalem');
    $today=$now->setTimezone($local)->setTime(0,0);
    foreach ($jobs as $job) {
        // On-demand refresh targets today and yesterday, not the entire history.
        $history=($job['history']??false)===true;
        if ($manual && !$history && !($job['recheck']??false) && $job['age']>1) continue;
        // Ordinary refresh still only requests today/yesterday. Explicit history
        // imports skip successfully collected days, including provider-empty days.
        $last=$attempts[$job['source'].'|'.$job['property'].'|'.$job['day']] ?? null;
        if ($history&&in_array($last['status']??null,['data','empty'],true)) continue;
        $stamp=0;
        if ($last!==null) {
            $stamp=(new DateTimeImmutable($last['finished_at'] ?? $last['started_at'],$utc))->getTimestamp();
            if ($last['status']==='running') {
                if ($now->getTimestamp()-$stamp<7200) continue;
            } elseif ($manual) {
                // Bypass normal cadence on request, not an active run or
                // rapid repeat. A recent failure also has a short backoff.
                if ($now->getTimestamp()-$stamp<($last['status']==='failed'?900:ANALYTICS_MANUAL_COOLDOWN)) continue;
            } elseif ($last['status']==='failed' || $job['age']<=1) {
                // Recent reports and failed attempts are eligible in the
                // next UTC window, but never twice within the same window.
                if (analytics_schedule_slot($stamp)>=analytics_schedule_slot($now->getTimestamp())) continue;
            } else {
                // Keep the weekly and 30-day Israel-calendar cadence for
                // successful/empty historical reports unchanged.
                $days=intdiv($job['interval'],86400);
                $threshold=$today->modify('-'.$days.' days')->format('Y-m-d');
                $lastDay=(new DateTimeImmutable('@'.$stamp))->setTimezone($local)->format('Y-m-d');
                if ($lastDay>$threshold) continue;
            }
        }
        $job['last_attempt']=$stamp;
        $due[]=$job;
    }
    // Recent dates first, then least recently attempted historical dates.
    // The stable final keys make repeated dry-runs and tests deterministic.
    usort($due,static function(array $a,array $b): int {
        return [(int)($a['history']??false),($a['recheck']??false)?0:min($a['age'],2),$a['last_attempt'],$a['age'],$a['source'],$a['property']]
            <=> [(int)($b['history']??false),($b['recheck']??false)?0:min($b['age'],2),$b['last_attempt'],$b['age'],$b['source'],$b['property']];
    });
    return $due;
}

function analytics_schedule_group(string $source): string {
    if (in_array($source,affiliate_detail_sources(),true)) return $source;
    if (str_starts_with($source,'tp-')) return 'travelpayouts';
    if (str_starts_with($source,'awin-')) return 'awin';
    return $source;
}

// File lock is held until the process exits, never unlinked (avoids inode races).
function analytics_schedule_lock(string $path) {
    $handle=@fopen($path,'c');
    if ($handle===false) throw new AnalyticsRemoteError('configuration');
    if (!flock($handle,LOCK_EX|LOCK_NB)) { fclose($handle); return null; }
    return $handle;
}

function analytics_schedule_run(array $jobs,callable $collect,callable $canStart,callable $log,int $limit=ANALYTICS_BATCH_LIMIT): array {
    $result=['attempted'=>0,'data'=>0,'empty'=>0,'failed'=>0,'skipped'=>0,'deferred'=>0];
    $blocked=[];
    foreach ($jobs as $job) {
        $group=analytics_schedule_group($job['source']);
        if (isset($blocked[$group]) || $result['attempted']>=$limit || !$canStart()) {
            $result['deferred']++;
            continue;
        }
        $result['attempted']++;
        $label=$job['source'].' '.$job['day'];
        try {
            $status=$collect($job);
            if (!in_array($status,['data','empty','skipped'],true)) throw new AnalyticsRemoteError('internal');
            $result[$status]++;
            $log($label.': '.strtoupper($status));
        } catch (\Throwable $error) {
            $result['failed']++;
            $blocked[$group]=true;
            $log($label.': FAILED ('.analytics_error_code($error).')');
        }
    }
    return $result;
}
