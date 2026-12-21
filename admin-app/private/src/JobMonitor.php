<?php
declare(strict_types=1);
namespace ITH\Admin;

require_once __DIR__.'/Core.php';

function job_catalog(): array {
    // Expectations, not a claim that cron is installed or enabled.
    return [
        'analytics-batch'=>['label'=>'Analytics & affiliate collection','frequency'=>'Twice daily (expected)','interval'=>43200,'grace'=>7200,'runtime'=>900],
        'seo-index'=>['label'=>'SEO index inspection','frequency'=>'Twice daily (expected)','interval'=>43200,'grace'=>7200,'runtime'=>900],
        'seo-links'=>['label'=>'Internal link scan','frequency'=>'Daily (expected)','interval'=>86400,'grace'=>10800,'runtime'=>900],
        'fx-refresh'=>['label'=>'Bank of Israel exchange rates','frequency'=>'Twice daily (expected)','interval'=>43200,'grace'=>7200,'runtime'=>300],
        'database-backup'=>['label'=>'Database backups','frequency'=>'Daily (expected)','interval'=>86400,'grace'=>10800,'runtime'=>1800],
        'security-audit'=>['label'=>'Security audit execution','frequency'=>'Daily (expected)','interval'=>86400,'grace'=>10800,'runtime'=>600],
        'retention'=>['label'=>'Private retention maintenance','frequency'=>'Daily (expected)','interval'=>86400,'grace'=>10800,'runtime'=>900],
    ];
}
function job_safe_metrics(array $metrics): array {
    $out=[];
    foreach (['attempted','data','empty','failed','skipped','deferred','updated','remaining','sources','total_sources','targets','checked','pending','unverified','consent_receipts','rate_limit_hashes','login_attempt_hashes','technical_days','job_history','security_pass','security_fail','security_warning','security_unknown'] as $key) {
        if (isset($metrics[$key])&&is_int($metrics[$key])&&$metrics[$key]>=0&&$metrics[$key]<=1000000000) $out[$key]=$metrics[$key];
    }
    $reason=$metrics['reason']??null;
    if (is_string($reason)&&in_array($reason,['complete','recent','not_due_or_budget','remote_failure','time_budget','disabled','busy','configuration','internal','transport','unchanged','cached_fallback','new_publication'],true)) $out['reason']=$reason;
    return $out;
}
/** Monitoring failure must never change the actual task or its exit status. */
function job_begin(string $key,string $mode='scheduled'): ?array {
    if (!isset(job_catalog()[$key])||!in_array($mode,['scheduled','manual'],true)) return null;
    try {
        $id=bin2hex(random_bytes(16));$start=time();$clock=hrtime(true);
        $details=json_encode(['v'=>1,'mode'=>$mode,'outcome'=>'running'],JSON_THROW_ON_ERROR);
        db()->prepare("INSERT INTO admin_job_events (job_name,run_id,status,details) VALUES (?,?,'running',?)")->execute([$key,$id,$details]);
        return ['key'=>$key,'id'=>$id,'mode'=>$mode,'start'=>$start,'clock'=>$clock];
    } catch (\Throwable $e) { technical_event('job_record');error_log('ITH job monitor: start unavailable.');return null; }
}
function job_finish(?array $run,string $outcome,array $metrics=[]): void {
    if ($run===null) return;
    if (!in_array($outcome,['success','partial','failure','skipped','disabled','busy'],true)) $outcome='failure';
    try {
        $status=match($outcome){'success'=>'success','failure'=>'failure','skipped','disabled','busy'=>'cancelled',default=>'unknown'};
        $duration=max(0,(int)round((hrtime(true)-$run['clock'])/1000000000));
        $details=json_encode(['v'=>1,'mode'=>$run['mode'],'outcome'=>$outcome,'finished_at'=>time(),'duration_seconds'=>$duration,'metrics'=>job_safe_metrics($metrics)],JSON_THROW_ON_ERROR);
        // The legacy table permits 500 characters; the typed payload is bounded.
        if (strlen($details)>500) throw new \RuntimeException('Job summary exceeds limit.');
        // Long CLI tasks can outlive the server's idle connection timeout.
        // Never reuse or replace the task's shared PDO connection here.
        $connection=db_new_connection();
        $statement=$connection->prepare("UPDATE admin_job_events SET status=?,details=? WHERE job_name=? AND run_id=? AND status='running'");
        $statement->execute([$status,$details,$run['key'],$run['id']]);
        if ($statement->rowCount()!==1) throw new \RuntimeException('Job completion record not uniquely updated.');
    } catch (\Throwable $e) { technical_event('job_record');error_log('ITH job monitor: completion unavailable.'); }
}
function job_decode(array $row): ?array {
    $raw=$row['details']??null;
    if (!is_string($raw)||strlen($raw)>500) return null;
    try { $d=json_decode($raw,true,8,JSON_THROW_ON_ERROR); } catch (\Throwable $e) { return null; }
    if (!is_array($d)||($d['v']??null)!==1||!in_array($d['mode']??null,['scheduled','manual'],true)) return null;
    $outcome=$d['outcome']??null;
    if (!in_array($outcome,['running','success','partial','failure','skipped','disabled','busy'],true)) return null;
    $expected=match($outcome){'running'=>'running','success'=>'success','failure'=>'failure','partial'=>'unknown',default=>'cancelled'};
    if (($row['status']??null)!==$expected) return null;
    $started=job_stamp($row['observed_at']??null);
    if ($started===null) return null;
    $finish=$d['finished_at']??null;$duration=$d['duration_seconds']??null;
    if ($outcome!=='running'&&(!is_int($finish)||$finish<$started-2||$finish>time()+60||!is_int($duration)||$duration<0)) return null;
    return ['mode'=>$d['mode'],'outcome'=>$outcome,'started'=>$started,'finished'=>$outcome==='running'?null:$finish,'duration'=>$outcome==='running'?null:$duration,'metrics'=>job_safe_metrics(is_array($d['metrics']??null)?$d['metrics']:[])];
}
function job_stamp($value): ?int {
    if (!is_string($value)||!preg_match('/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/D',$value)) return null;
    try { $d=new \DateTimeImmutable($value,new \DateTimeZone('UTC'));return $d->format('Y-m-d H:i:s')===$value?$d->getTimestamp():null; }
    catch (\Throwable $e) { return null; }
}
function job_health(?array $last,?int $lastSuccess,array $spec,int $now): array {
    if ($last===null) return ['status'=>'unknown','note'=>'No recorded run'];
    $outcome=$last['outcome'];$age=max(0,$now-($last['finished']??$last['started']));
    if ($outcome==='running') return $age>$spec['runtime']?['status'=>'warning','note'=>'Run has no completion record']:['status'=>'running','note'=>'Run started'];
    if ($outcome==='disabled') return ['status'=>'not_configured','note'=>'Task reported disabled'];
    if ($outcome==='failure') return ['status'=>'failed','note'=>'Latest run failed'];
    if ($outcome==='partial') return ['status'=>'warning','note'=>'Latest run incomplete or partially successful'];
    if (in_array($outcome,['skipped','busy'],true)) return ['status'=>'warning','note'=>'Latest run skipped; previous success retained'];
    if ($spec['interval']!==null&&$age>$spec['interval']+$spec['grace']) return ['status'=>'warning','note'=>'No recent completion within expected cadence'];
    if ($spec['interval']===null) return ['status'=>'unknown','note'=>'Completion recorded; schedule not verified'];
    return ['status'=>'healthy','note'=>'Latest completion within expected cadence'];
}
function job_local_status(int $now): array {
    $latest=db()->prepare('SELECT status,details,observed_at FROM admin_job_events WHERE job_name=? ORDER BY observed_at DESC,id DESC LIMIT 100');
    $success=db()->prepare("SELECT status,details,observed_at FROM admin_job_events WHERE job_name=? AND status='success' ORDER BY observed_at DESC,id DESC LIMIT 100");
    $result=[];
    foreach(job_catalog() as $key=>$spec) {
        $latest->execute([$key]);$last=null;$lastCompleted=null;
        foreach($latest->fetchAll() as $row) {
            $decoded=job_decode($row);
            if (!$decoded||$decoded['mode']!=='scheduled') continue;
            $last??=$decoded;
            if (in_array($decoded['outcome'],['success','partial'],true)) {$lastCompleted=$decoded['finished'];break;}
        }
        $success->execute([$key]);$lastSuccess=null;
        foreach($success->fetchAll() as $row) { $decoded=job_decode($row);if ($decoded&&$decoded['mode']==='scheduled') {$lastSuccess=$decoded['finished'];break;} }
        if($key==='security-audit'){
            require_once __DIR__.'/SecurityAuditState.php';
            try{$activation=security_activation(dirname(__DIR__),$now);}
            catch(\Throwable $e){$activation=null;$invalid=true;}
            if($activation===null){
                $result[]=['key'=>$key,'label'=>$spec['label'],'frequency'=>$spec['frequency'],'last'=>$last,'last_success'=>$lastSuccess,'enabled_at'=>null,
                    'status'=>!empty($invalid)?'unknown':'not_configured','note'=>!empty($invalid)?'Security activation unavailable':'Not enabled'];
                continue;
            }
            if($last&&$last['started']<$activation)$last=null;
            if($lastSuccess!==null&&$lastSuccess<$activation)$lastSuccess=null;
            $result[]=['key'=>$key,'label'=>$spec['label'],'frequency'=>$spec['frequency'],'last'=>$last,'last_success'=>$lastSuccess,'enabled_at'=>$activation]+job_health($last,$lastSuccess,$spec,$now);
            continue;
        }
        $result[]=['key'=>$key,'label'=>$spec['label'],'frequency'=>$spec['frequency'],'last'=>$last,'last_success'=>$lastSuccess,
            'last_completed'=>$lastCompleted]+job_health($last,$lastSuccess,$spec,$now);
    }
    return $result;
}
function job_time(?int $stamp): string { return $stamp===null?'Not recorded':israel_time(gmdate('Y-m-d H:i:s',$stamp)); }
function job_status_label(string $status): string {
    return ['healthy'=>'Healthy','warning'=>'Warning','failed'=>'Failed','running'=>'Running','not_configured'=>'Not configured','unknown'=>'Unknown'][$status]??'Unknown';
}
function job_metrics_text(array $metrics): string {
    $parts=[];foreach(job_safe_metrics($metrics) as $key=>$value) $parts[]=ucfirst(str_replace('_',' ',$key)).': '.$value;
    return implode(' · ',$parts);
}

/** Show recent-date provider collection independently of historical imports. */
function job_provider_status(int $now,string $private): array {
    require_once __DIR__.'/AnalyticsScheduler.php';
    require_once __DIR__.'/AnalyticsDashboard.php';
    try { $sources=analytics_schedule_config($private.'/analytics-schedule.json'); }
    catch (\Throwable $e) { return ['state'=>'unknown','rows'=>[],'message'=>'Collection configuration unavailable.']; }
    if (!$sources) return ['state'=>'not_configured','rows'=>[],'message'=>'No enabled collection sources.'];
    try {
        $q=db()->prepare("SELECT status,started_at,finished_at,error_code FROM admin_analytics_runs WHERE source=? AND property_key=? AND report_date>=? ORDER BY id DESC LIMIT 1");
        $s=db()->prepare("SELECT MAX(finished_at) FROM admin_analytics_runs WHERE source=? AND property_key=? AND report_date>=? AND status IN ('data','empty')");
        $rows=[];
        foreach($sources as [$source,$property]) {
            $recent=(new \DateTimeImmutable('@'.$now))->setTimezone(analytics_zone($source))->modify('-1 day')->format('Y-m-d');
            $q->execute([$source,$property,$recent]);$attempt=$q->fetch()?:null;
            $s->execute([$source,$property,$recent]);$success=job_stamp($s->fetchColumn()?:null);
            $last=null;
            if ($attempt!==null&&($started=job_stamp($attempt['started_at']))!==null) {
                $finished=job_stamp($attempt['finished_at']);
                $last=['started'=>$started,'finished'=>$finished,'duration'=>$finished===null?null:max(0,$finished-$started),'outcome'=>match($attempt['status']){'data','empty'=>'success','failed'=>'failure',default=>'running'},'metrics'=>[]];
            }
            $rows[]=['label'=>analytics_dashboard_label($source,$property),'frequency'=>'Twice daily (recent reports)','last'=>$last,'last_success'=>$success]+job_health($last,$success,['interval'=>43200,'grace'=>7200,'runtime'=>7200],$now);
        }
        return ['state'=>'available','rows'=>$rows,'message'=>null];
    } catch (\Throwable $e) { return ['state'=>'unknown','rows'=>[],'message'=>'Collection history unavailable.']; }
}

