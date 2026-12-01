<?php
declare(strict_types=1);
namespace ITH\Admin;

use DateTimeImmutable;
use DateTimeZone;
use PDO;
use RuntimeException;

require_once __DIR__.'/AnalyticsDashboard.php';

// Browser requests have a smaller cooperative network budget than cron.
// No process spawning, background queue, GitHub call, or new public endpoint.
const ANALYTICS_WEB_REFRESH_SECONDS=25;
const ANALYTICS_WEB_HTTP_SECONDS=8;

function analytics_web_refresh(PDO $pdo,array $sources,string $module,DateTimeImmutable $now,string $lockPath,
    ?callable $collect=null,?callable $canStart=null): array {
    $sources=analytics_dashboard_sources($sources,$module);
    if (!$sources) return ['status'=>'disabled'];
    $oldMask=umask(0077);
    try { $lock=analytics_schedule_lock($lockPath); }
    finally { umask($oldMask); }
    if ($lock===null) return ['status'=>'busy'];
    try {
        $deadline=hrtime(true)+ANALYTICS_WEB_REFRESH_SECONDS*1000000000;
        $jobs=array_values(array_filter(analytics_schedule_jobs($sources,$now),static fn($j)=>$j['age']<=1));
        $due=analytics_schedule_due($jobs,analytics_schedule_attempts($pdo,$sources),$now,true);
        $canStart ??= static fn(): bool=>hrtime(true)+9000000000<$deadline;
        $http=static function(string $url,array $headers,?string $body) use ($deadline): array {
            $remaining=(int)floor(($deadline-hrtime(true))/1000000000)-2;
            if ($remaining<1) throw new AnalyticsRemoteError('transport');
            return analytics_http($url,$headers,$body,min(ANALYTICS_WEB_HTTP_SECONDS,$remaining));
        };
        $collect ??= static fn(array $job): string=>analytics_collect($pdo,$job['source'],$job['property'],$job['day'],$http)['status'];
        $result=analytics_schedule_run($due,$collect,$canStart,static function(string $line): void {});
        return ['status'=>'completed','recent'=>count($jobs),'eligible'=>count($due)]+$result;
    } finally {
        flock($lock,LOCK_UN);
        fclose($lock);
    }
}

function analytics_refresh_message(array $result): array {
    if ($result['status']==='disabled') return ['No enabled data sources for this module.','error'];
    if ($result['status']==='busy') return ['Another collection is running. Try again after it completes.','error'];
    if ($result['eligible']===0) return ['No eligible recent reports. They were recently attempted or are still running.','success'];
    $text=sprintf('Refresh finished: %d data, %d empty, %d failed, %d skipped, %d deferred. %d recent reports not eligible.',
        $result['data'],$result['empty'],$result['failed'],$result['skipped'],$result['deferred'],$result['recent']-$result['eligible']);
    if ($result['failed'] || $result['deferred'] || $result['skipped']) {
        $text.=' Saved reports remain available. Retry eligible reports later; failures have a short cooldown.';
        return [$text,'error'];
    }
    return [$text,'success'];
}

function analytics_refresh_action(array $user): never {
    assert_post_csrf();
    $module=$_POST['module'] ?? null;
    if (!is_string($module) || !in_array($module,['analytics','affiliate'],true)) {
        http_response_code(400);
        echo 'Invalid reporting module.';
        exit;
    }
    if (!role_allows((string)$user['role'],$module)) {
        http_response_code(403);
        render_header('Access denied',$user);
        echo '<p class="empty-state">Only the account owner may refresh reports.</p>';
        render_footer($user);
        exit;
    }
    $params=[];
    try {
        $now=new DateTimeImmutable('now',new DateTimeZone('UTC'));
        [$from,$to]=analytics_dashboard_range($_POST,$now);
        $params=['from'=>$from,'to'=>$to];
    } catch (RuntimeException $error) {
        notice('Choose a valid reporting period before refreshing.','error');
        redirect($module);
    }
    try {
        $sources=analytics_schedule_config(dirname(__DIR__).'/analytics-schedule.json');
        audit((int)$user['id'],'refresh_requested',$module);
        $result=analytics_web_refresh(db(),$sources,$module,$now,dirname(__DIR__).'/analytics-batch.lock');
        audit((int)$user['id'],'refresh_result',$module,null,$result);
        [$message,$type]=analytics_refresh_message($result);
        notice($message,$type);
    } catch (\Throwable $error) {
        error_log('ITH reporting refresh failed: '.analytics_error_code($error));
        notice('Refresh could not be completed or confirmed. Existing saved reports remain available. Check synchronization status.','error');
    }
    redirect($module,$params);
}
