<?php
declare(strict_types=1);
namespace ITH\Admin;
if (PHP_SAPI!=='cli') { http_response_code(404); exit; }
require dirname(__DIR__).'/src/Core.php';
require dirname(__DIR__).'/src/AnalyticsScheduler.php';
require_once dirname(__DIR__).'/src/JobMonitor.php';
require_once dirname(__DIR__).'/src/AnalyticsClarity.php';
require_once dirname(__DIR__).'/src/AnalyticsProviderHealth.php';
ini_set('display_errors','0');
umask(0077);
$lock=null;
$exitCode=0;
$run=null;
try {
    $dryRun=$argc===2 && $argv[1]==='--dry-run';
    $manual=$argc===2 && $argv[1]==='--refresh';
    if (!$dryRun && !$manual && $argc!==1) throw new AnalyticsRemoteError('configuration');
    if (!$dryRun) $run=job_begin('analytics-batch',$manual?'manual':'scheduled');
    $sources=analytics_schedule_config(dirname(__DIR__).'/analytics-schedule.json');
    if (!$sources) { job_finish($run,'disabled',['reason'=>'disabled']);fwrite(STDOUT,"Analytics batch: SKIPPED (disabled)\n"); exit(0); }
    $now=new \DateTimeImmutable('now',new \DateTimeZone('UTC'));
    $jobs=analytics_schedule_jobs($sources,$now);
    if ($dryRun) {
        fwrite(STDOUT,"Analytics dry run (no database or API requests)\n");
        foreach ($sources as [$source,$property]) {
            $dates=array_column(array_filter($jobs,static fn($j)=>$j['source']===$source && $j['property']===$property),'day');
            fwrite(STDOUT,$source.' '.$property.': '.count($dates).' candidate dates'.($dates?' '.min($dates).' to '.max($dates):'')."\n");
        }
        fwrite(STDOUT,"Candidates: ".count($jobs)."; at most ".ANALYTICS_BATCH_LIMIT." attempts per live run.\n");
        exit(0);
    }
    $lock=analytics_schedule_lock(dirname(__DIR__).'/analytics-batch.lock');
    if ($lock===null) { job_finish($run,'busy',['reason'=>'busy']);fwrite(STDOUT,"Analytics batch: SKIPPED (already running)\n"); exit(0); }
    $root=dirname(__DIR__);
    $health=null;$healthUnavailable=false;
    if (!$manual) {
        try { $health=analytics_health_prepare(analytics_health_read($root,time()),$sources,clarity_enabled($root),time()); }
        catch (\Throwable $e) { $healthUnavailable=true; }
    }
    $pdo=db();
    if (!$manual) $jobs=array_merge($jobs,affiliate_pending_jobs($pdo,$sources,$now));
    $due=analytics_schedule_due($jobs,analytics_schedule_attempts($pdo,$sources),$now,$manual);
    $deadline=hrtime(true)+ANALYTICS_BATCH_SECONDS*1000000000;
    // Reserve 45 seconds before starting any HTTP request (shared transport
    // has a 40-second timeout); never publish a partial paginated report.
    $canStart=static fn(): bool=>hrtime(true)+45000000000<$deadline;
    $http=analytics_batch_http(static function(string $url,array $headers,?string $body) use ($canStart): array {
        if (!$canStart()) throw new AnalyticsRemoteError('transport');
        return analytics_http($url,$headers,$body);
    });
    $log=static function(string $line): void { fwrite(STDOUT,gmdate('c').' '.$line."\n"); };
    $clarity=['status'=>'disabled','data'=>0,'empty'=>0,'failed'=>0,'deferred'=>0];
    try {
        $clarity=clarity_collect($root,time(),
            static fn($url,$headers,$body)=>analytics_http($url,$headers,$body,8),$canStart,
            static function(string $scope,string $status,?string $error) use (&$health): void {
                if ($health!==null) analytics_health_record($health,'clarity-'.$scope,'',$status,time(),$error);
            });
    } catch (\Throwable $e) {
        $clarity=['status'=>'failed','data'=>0,'empty'=>0,'failed'=>1,'deferred'=>0];
        if ($health!==null) foreach (array_keys(CLARITY_SCOPES) as $scope)
            analytics_health_record($health,'clarity-'.$scope,'','failed',time(),analytics_error_code($e));
    }
    $log('Clarity: '.json_encode($clarity,JSON_THROW_ON_ERROR));
    $result=analytics_schedule_run($due,
        static function(array $j) use ($pdo,$http,&$health): string {
            $recent=$health!==null&&($j['age']??PHP_INT_MAX)<=1;
            try {
                $status=analytics_collect($pdo,$j['source'],$j['property'],$j['day'],$http)['status'];
                if ($recent) analytics_health_record($health,$j['source'],$j['property'],$status,time());
                return $status;
            } catch (\Throwable $e) {
                if ($recent) analytics_health_record($health,$j['source'],$j['property'],'failed',time(),analytics_error_code($e));
                throw $e;
            }
        },
        $canStart,$log);
    $log('Analytics '.($manual?'manual refresh':'scheduled batch').': '.json_encode($result,JSON_THROW_ON_ERROR));
    foreach (['data','empty','failed','deferred'] as $key) $result[$key]+=$clarity[$key];
    if ($health!==null) {
        try { analytics_health_write($root,$health,time()); }
        catch (\Throwable $e) { $healthUnavailable=true; }
    }
    if ($healthUnavailable) {
        job_finish($run,'failure',['reason'=>'internal']+$result);
        fwrite(STDERR,"Analytics provider monitoring unavailable. Collection attempts completed.\n");
        exit(1);
    }
    // The scheduler completed its work even if every provider request failed.
    // Keep the nonzero exit status and partial telemetry for diagnostics.
    job_finish($run,$result['failed']?'partial':'success',$result);
    if ($result['failed']) $exitCode=1;
} catch (\Throwable $error) {
    job_finish($run,'failure',['reason'=>'internal']);
    fwrite(STDERR,'Analytics batch failed ('.analytics_error_code($error)."). No credentials or response bodies printed.\n");
    $exitCode=1;
} finally {
    if (is_resource($lock)) { flock($lock,LOCK_UN); fclose($lock); }
}
exit($exitCode);

