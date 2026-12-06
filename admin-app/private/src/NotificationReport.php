<?php
declare(strict_types=1);
namespace ITH\Admin;
require_once __DIR__.'/NotificationSettings.php';

/** Report summarizes recorded incident groups intersecting the preceding
 * 24 hours, plus the currently observed task/provider/deployment status.
 * Daily journal counts can include occurrences before the rolling boundary. */
function notification_report_data(int $now): array {
    $issues=[];$health=[];$incidents=[];
    try {
        if((string)db()->query('SELECT 1')->fetchColumn()!=='1') throw new \RuntimeException('Unavailable');
        $health[]=['Database','Healthy'];
        foreach(job_local_status($now) as $r) {
            $status=$r['status'];
            $health[]=[$r['label'],job_status_label($status)];
            if(in_array($status,['failed','warning','unknown'],true)) $issues[]=$r['label'].' — '.$r['note'];
        }
        $providers=job_provider_status($now,dirname(__DIR__));
        foreach($providers['rows'] as $r) {
            $health[]=[$r['label'],job_status_label($r['status'])];
            if(in_array($r['status'],['failed','warning','unknown'],true)) $issues[]=$r['label'].' — '.$r['note'];
        }
        if($providers['state']==='unknown') $issues[]='Provider collection status unavailable.';
    } catch(\Throwable $e) {$issues[]='Database or scheduled-task status unavailable.';}
    try {
        $report=technical_log_rows(['role'=>'owner'],$now,2);
        foreach($report['warnings'] as $warning) $issues[]=$warning;
        foreach($report['rows'] as $r) {
            if($r['last']<$now-86400||$r['last']>$now) continue;
            $incidents[]=['component'=>$r['component'],'severity'=>$r['severity'],'message'=>$r['message'],'last'=>$r['last'],'count'=>$r['count'],'boundary'=>$r['first']<$now-86400];
        }
    } catch(\Throwable $e) {$issues[]='Technical incident history unavailable.';}
    try {
        require_once __DIR__.'/BackupHealth.php';
        $backup=backup_health(dirname(__DIR__,2),config(),$now);
        foreach($backup['checks'] as $name=>$check) {
            $health[]=['Backup '.ucfirst($name),match($check['status']){'healthy'=>'Healthy','fault'=>'Warning',default=>'Unknown'}];
            if($check['status']==='fault') $issues[]='Backups — '.$check['note'];
        }
    } catch(\Throwable $e) {$issues[]='Backup health unavailable.';}
    try{
        require_once __DIR__.'/SecurityAuditState.php';
        $security=security_current(dirname(__DIR__),$now);
        $health[]=['Security audit findings',job_status_label($security['status'])];
        if($security['status']!=='not_configured'&&$security['status']!=='healthy'){
            $issues[]='Security audit — '.$security['note'];
            if($security['report']&&$security['note']==='Latest recorded security observations'){
                $labels=security_check_labels();
                foreach($security['report']['checks'] as $key=>$check)if(in_array($check['status'],['fail','warning','unknown'],true))
                    $issues[]='Security audit — '.$labels[$key].' ('.$check['status'].')';
            }
        }
    }catch(\Throwable $e){$issues[]='Security audit state unavailable.';}
    try {
        $snapshot=github_recent_runs();
        require_once __DIR__.'/FareMonitor.php';
        $fare=fare_monitor_summary($snapshot,$now);
        $health[]=['Fare publication',job_status_label($fare['status'])];
        if(in_array($fare['status'],['failed','warning','unknown'],true)) $issues[]='Fare publication — '.$fare['note'];
        if(!$snapshot['connected']||$snapshot['stale']) $issues[]='Current GitHub metadata unavailable.';
        else foreach(['deploy-hostinger-premium.yml','admin-hostinger-deploy.yml','full-project-validation.yml','dependency-security-audit.yml','published-security-headers.yml'] as $file) {
            $g=$snapshot['groups'][$file]??[];$r=$g['latest']??null;$label=github_monitor_catalog()[$file]['name'];
            if(!is_array($r)||empty($g['available'])) {$issues[]=$label.' — No current workflow result.';continue;}
            $health[]=[$label,github_monitor_result_label($r['status'])];
            if(in_array($r['status'],['failure','timed_out','startup_failure','action_required'],true)) $issues[]=$label.' — Latest workflow failed or requires action.';
        }
    } catch(\Throwable $e) {$issues[]='GitHub monitoring unavailable.';}
    return ['health'=>$health,'issues'=>array_values(array_unique($issues)),'incidents'=>$incidents];
}
function notification_daily_message(array $report,int $now): array {
    $subject='Israel Taxi & Travel – Daily System Report';
    $lines=['Daily system report',job_time($now),'Period: previous 24 hours; current status at report time.','',
        'Current observed status:'];
    foreach($report['health'] as [$label,$status]) $lines[]=$label.' — '.$status;
    $lines[]='';$lines[]='Warnings and current issues: '.count($report['issues']);
    foreach(array_slice($report['issues'],0,50) as $issue) $lines[]='- '.$issue;
    $lines[]='';$lines[]='Recorded incident groups: '.count($report['incidents']);
    foreach(array_slice($report['incidents'],0,75) as $r) {
        $lines[]='- '.ucfirst($r['severity']).': '.$r['component'].' — '.$r['message'].' ('.($r['boundary']?'daily group count: ':'occurrences: ').$r['count'].', last: '.job_time($r['last']).')';
    }
    if(count($report['issues'])>50||count($report['incidents'])>75) $lines[]='Additional entries are available in Automation & Logs.';
    $lines[]='Counts are grouped by source and UTC date; a group crossing the 24-hour boundary can include earlier events. Different sources can describe the same fault.';
    $lines[]='A missing or unavailable result is not evidence of health. Workflow success does not necessarily confirm an upload.';
    $lines[]='https://www.israel-taxi.com/admin/?page=jobs';
    return [$subject,implode("\n",$lines)];
}
function notification_daily_slot(array $settings,int $now): ?string {
    if(!$settings['enabled']||!$settings['daily']) return null;
    $local=(new \DateTimeImmutable('@'.$now))->setTimezone(new \DateTimeZone('Asia/Jerusalem'));
    return $local->format('H:i')>=$settings['report_time']?$local->format('Y-m-d'):null;
}
function notification_daily_read(string $private): ?array {
    $path=$private.'/notification-daily.json';
    if(is_link($path)) return null;
    if(!file_exists($path)) return ['v'=>1,'day'=>'','at'=>0,'result'=>'skipped'];
    if(!is_file($path)||!is_readable($path)) return null;
    $raw=@file_get_contents($path,false,null,0,4097);
    if(!is_string($raw)||strlen($raw)>4096) return null;
    try {$d=json_decode($raw,true,8,JSON_THROW_ON_ERROR);}catch(\Throwable $e){return null;}
    if(!is_array($d)||($d['v']??null)!==1||!is_string($d['day']??null)||!preg_match('/^\d{4}-\d{2}-\d{2}$/D',$d['day'])
        ||!is_int($d['at']??null)||$d['at']<1||$d['at']>time()+60||!in_array($d['result']??null,[...notification_results(),'skipped'],true)) return null;
    return ['v'=>1,'day'=>$d['day'],'at'=>$d['at'],'result'=>$d['result']];
}
/** Called under notification-control.lock. At most one accepted or uncertain
 * report per Israel calendar date; definitive rejection may retry after 15m. */
function notification_daily_tick(string $private,array $settings,array $mail,int $now,?callable $collect=null,?callable $send=null): array {
    $day=notification_daily_slot($settings,$now);
    if($day===null) return ['status'=>'not_due','count'=>0];
    if(notification_mail_config($mail)===null) return ['status'=>'configuration','count'=>0];
    $old=notification_daily_read($private);
    if($old===null) return ['status'=>'storage','count'=>0];
    if($old['day']>$day||($old['day']===$day&&(in_array($old['result'],['pending','accepted','unconfirmed','skipped'],true)||$now-$old['at']<900))) return ['status'=>'not_due','count'=>0];
    $collect??=__NAMESPACE__.'\\notification_report_data';
    $report=$collect($now);$count=count($report['issues'])+count($report['incidents']);
    $state=['v'=>1,'day'=>$day,'at'=>$now,'result'=>$settings['only_errors']&&$count===0?'skipped':'pending'];
    $path=$private.'/notification-daily.json';
    if(!notification_state_write($path,$state)) return ['status'=>'storage','count'=>0];
    if($state['result']==='skipped') return ['status'=>'skipped','count'=>0];
    [$subject,$body]=notification_daily_message($report,$now);
    $state['result']=notification_send_logged($private,'daily',$count,$mail,$settings['recipient'],$subject,$body,$now,$send);
    if(!notification_state_write($path,$state)) return ['status'=>'storage_after_attempt','count'=>$count];
    return ['status'=>$state['result'],'count'=>$count];
}
