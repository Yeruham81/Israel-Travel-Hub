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

function analytics_refresh_sources(array $sources,string $module): array {
    $visible=analytics_dashboard_sources($sources,$module);
    if ($module==='analytics') foreach ($sources as $source) if (in_array($source[0],['ga4-detail','gsc-ai'],true)) $visible[]=$source;
    if ($module==='affiliate') foreach ($sources as $source) if (in_array($source[0],affiliate_detail_sources(),true)) $visible[]=$source;
    return $visible;
}

function analytics_web_refresh(PDO $pdo,array $sources,string $module,DateTimeImmutable $now,string $lockPath,
    ?callable $collect=null,?callable $canStart=null,?array $historyRange=null,?array $recheckRange=null): array {
    if ($historyRange!==null&&!in_array($module,['analytics','affiliate'],true)) throw new RuntimeException('Invalid historical import scope.');
    if ($recheckRange!==null&&($module!=='affiliate'||$historyRange!==null)) throw new RuntimeException('Invalid recheck scope.');
    $sources=analytics_refresh_sources($sources,$module);
    if ($recheckRange!==null) $sources=array_values(array_filter($sources,static fn($s)=>in_array($s[0],affiliate_transaction_sources(),true)));
    if (!$sources) return ['status'=>'disabled'];
    $oldMask=umask(0077);
    try { $lock=analytics_schedule_lock($lockPath); }
    finally { umask($oldMask); }
    if ($lock===null) return ['status'=>'busy'];
    try {
        $deadline=hrtime(true)+ANALYTICS_WEB_REFRESH_SECONDS*1000000000;
        $jobs=$recheckRange!==null?affiliate_recheck_jobs($sources,$now,$recheckRange[0],$recheckRange[1]):($historyRange===null
            ?array_values(array_filter(analytics_schedule_jobs($sources,$now),static fn($j)=>$j['age']<=1))
            :($module==='affiliate'?affiliate_history_jobs($sources,$now,$historyRange[0],$historyRange[1]):analytics_history_jobs($sources,$now,$historyRange[0],$historyRange[1])));
        $due=analytics_schedule_due($jobs,analytics_schedule_attempts($pdo,$sources),$now,true);
        $canStart ??= static fn(): bool=>hrtime(true)+9000000000<$deadline;
        $http=analytics_batch_http(static function(string $url,array $headers,?string $body) use ($deadline): array {
            $remaining=(int)floor(($deadline-hrtime(true))/1000000000)-2;
            if ($remaining<1) throw new AnalyticsRemoteError('transport');
            return analytics_http($url,$headers,$body,min(ANALYTICS_WEB_HTTP_SECONDS,$remaining));
        });
        $collect ??= static fn(array $job): string=>analytics_collect($pdo,$job['source'],$job['property'],$job['day'],$http)['status'];
        $failures=[];
        $result=analytics_schedule_run($due,$collect,$canStart,static function(string $line) use (&$failures): void {
            if (preg_match('/^([a-z-0-9]+ \d{4}-\d{2}-\d{2}): FAILED \((http_[1-5][0-9]{2}|transport(?:_timeout|_size)?|invalid_response(?:_rate|_conversion)?|bing_query_(?:json|envelope|row_limit|date|label|metrics|duplicate|no_valid_rows|storage|older)|configuration|internal)\)$/D',$line,$m) && count($failures)<6) {
                $failures[]=$m[1].' ('.$m[2].')';
            }
        });
        return ['status'=>'completed','recent'=>count($jobs),'eligible'=>count($due),'failures'=>$failures]+$result;
    } finally {
        flock($lock,LOCK_UN);
        fclose($lock);
    }
}

function analytics_refresh_message(array $result): array {
    if ($result['status']==='disabled') return ['No enabled data sources for this module.','error'];
    if ($result['status']==='busy') return ['Another collection is running. Try again after it completes.','error'];
    if ($result['eligible']===0) return ['Reports are up to date or already being refreshed.','success'];
    $text=sprintf('Refreshed: %d reports (%d with data, %d empty).',$result['data']+$result['empty'],$result['data'],$result['empty']);
    if ($result['failed'] || $result['deferred'] || $result['skipped']) {
        $text.=sprintf(' %d failed, %d deferred, %d skipped.',$result['failed'],$result['deferred'],$result['skipped']);
        if (!empty($result['failures'])) $text.=' '.implode('; ',$result['failures']).'.';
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
        audit_access_denied($user,$module);
        http_response_code(403);
        render_header('Access denied',$user);
        echo '<p class="empty-state">Only the account owner may refresh reports.</p>';
        render_footer($user);
        exit;
    }
    $params=[];
    try {
        $now=new DateTimeImmutable('now',new DateTimeZone('UTC'));
        [$from,$to]=analytics_dashboard_range($_POST,$now,$module);
        $params=['from'=>$from,'to'=>$to]+($module==='analytics'?analytics_overview_options($_POST):affiliate_overview_options($_POST));
    } catch (RuntimeException $error) {
        notice('Choose a valid reporting period before refreshing.','error');
        redirect($module);
    }
    try {
        if ($module==='analytics'&&$params['section']==='clarity'&&($_POST['refresh_clarity']??null)==='1') {
            $root=dirname(__DIR__);
            $lock=analytics_schedule_lock($root.'/analytics-batch.lock');
            if ($lock===null) { notice('Another collection is running.','error');redirect($module,$params); }
            try {
                $deadline=hrtime(true)+25000000000;
                $result=clarity_collect($root,time(),
                    static fn($url,$headers,$body)=>analytics_http($url,$headers,$body,7),
                    static fn()=>hrtime(true)+8000000000<$deadline);
            } finally { flock($lock,LOCK_UN);fclose($lock); }
            audit_best_effort((int)$user['id'],'refresh_result',$module,null,$result);
            if ($result['status']==='disabled') notice('Clarity is not configured.','error');
            elseif (!$result['data']&&!$result['empty']&&!$result['failed']&&!$result['deferred']) notice('Clarity was already attempted in this collection window.','success');
            else notice(sprintf('Clarity: %d data, %d empty, %d failed, %d deferred.',$result['data'],$result['empty'],$result['failed'],$result['deferred']),$result['failed']||$result['deferred']?'error':'success');
            redirect($module,$params);
        }
        $sources=analytics_schedule_config(dirname(__DIR__).'/analytics-schedule.json');
        audit((int)$user['id'],'refresh_requested',$module);
        if ($module==='analytics'&&(($_POST['refresh_period']??null)==='1'||($_POST['refresh_acquisition']??null)==='1'||($_POST['refresh_content']??null)==='1'||($_POST['refresh_ai']??null)==='1'||isset($_POST['period_kind']))) {
            $ranges=[[$from,$to]];
            $compare=analytics_overview_compare($from,$to,$params['compare']);
            if ($compare) $ranges[]=$compare;
            $kind=($_POST['refresh_ai']??null)==='1'?'ga4-ai-period':(($_POST['refresh_acquisition']??null)==='1'?'ga4-acq-period':(($_POST['refresh_content']??null)==='1'?($params['section']==='conversions'?'ga4-conv-period':'ga4-content-period'):'ga4-period'));
            if (isset($_POST['period_kind'])) {
                if (!is_string($_POST['period_kind'])||!array_key_exists($_POST['period_kind'],analytics_period_kinds())) throw new RuntimeException('Invalid report kind.');
                $kind=$_POST['period_kind'];
                if ($kind==='bing-query-period') $ranges=[[$from,$to]];
            }
            [$status,$done,$pending]=analytics_period_refresh(db(),$sources,$ranges,$now,dirname(__DIR__).'/analytics-batch.lock',null,$kind);
            audit_best_effort((int)$user['id'],'refresh_result',$module,null,['status'=>$status,'periods'=>$done,'deferred'=>$pending]);
            if ($status==='disabled') notice('The selected report source is disabled.','error');
            elseif ($status==='busy') notice('Another collection is running.','error');
            else notice("Period reports updated: $done; unavailable or deferred: $pending. Recent requests may be on cooldown.",$pending?'error':'success');
            redirect($module,$params);
        }
        if ($module==='affiliate'&&($_POST['refresh_affiliate_views']??null)==='1'&&$params['section']==='pages') {
            [$status,$done,$pending]=analytics_period_refresh(db(),$sources,[[$from,$to]],$now,dirname(__DIR__).'/analytics-batch.lock',null,'ga4-content-period');
            audit_best_effort((int)$user['id'],'refresh_result',$module,null,['status'=>$status,'periods'=>$done,'deferred'=>$pending]);
            notice($status==='disabled'?'Expanded GA4 collection is disabled.':($status==='busy'?'Another collection is running.':"Page reports updated: $done; unavailable or deferred: $pending."),$status==='completed'&&!$pending?'success':'error');
            redirect($module,$params);
        }
        if ($module==='analytics') $sources=analytics_data_filter(analytics_data_sources($sources),$_POST['refresh_source']??null);
        if ($module==='affiliate') $sources=affiliate_data_filter($sources,$_POST['refresh_source']??null);
        $history=($_POST['import_history']??null)==='1'?[$from,$to]:null;
        $recheck=$module==='affiliate'&&($_POST['recheck_transactions']??null)==='1'?[$from,$to]:null;
        $result=analytics_web_refresh(db(),$sources,$module,$now,dirname(__DIR__).'/analytics-batch.lock',null,null,$history,$recheck);
        audit_best_effort((int)$user['id'],'refresh_result',$module,null,$result);
        [$message,$type]=analytics_refresh_message($result);
        notice($message,$type);
    } catch (\Throwable $error) {
        audit_best_effort((int)$user['id'],'refresh_result',$module,null,['status'=>'failed']);
        technical_event('analytics_refresh');
        error_log('ITH reporting refresh failed: '.analytics_error_code($error));
        notice('Refresh could not be completed or confirmed. Existing saved reports remain available. Check synchronization status.','error');
    }
    redirect($module,$params);
}
