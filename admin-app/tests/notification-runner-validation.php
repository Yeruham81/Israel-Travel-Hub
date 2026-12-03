<?php
declare(strict_types=1);
namespace ITH\Admin;
require_once dirname(__DIR__).'/private/src/NotificationRunner.php';

$base=(new \DateTimeImmutable('today',new \DateTimeZone('Asia/Jerusalem')))->modify('-2 days')->setTime(12,0)->getTimestamp();
$private=sys_get_temp_dir().'/ith-notification-runner-'.bin2hex(random_bytes(8));mkdir($private,0700);
$mail=['notification_brevo_api_key'=>'fixture-key','notification_sender_email'=>'sender@example.test'];
$calls=0;$result='accepted';
$send=static function($cfg,$recipient,$subject,$body) use(&$calls,&$result,$private): string {
    $calls++;
    verify($recipient==='owner@example.test','Runner uses saved recipient');
    verify(notification_history_read($private)[0]['result']==='pending','Every scheduled message is reserved in history');
    verify(!str_contains($body,'fixture-key'),'Runner message excludes credentials');
    return $result;
};
$fault=static fn($s,$n)=>['database'=>notification_observation('database','persistent','fault',$n,'Database connectivity check failed')];
$healthy=static fn($s,$n)=>['database'=>notification_observation('database','persistent','healthy',$n,'Database connectivity restored')];
$report=static fn($n)=>['health'=>[['Database','Healthy']],'issues'=>[],'incidents'=>[]];
$badReport=static fn($n)=>['health'=>[],'issues'=>['Source unavailable'],'incidents'=>[]];
try {
    verify(notification_check($private,$mail,$base)===['settings'=>'disabled','transport'=>'configured','scheduler'=>'unknown'],'Read-only check reports no Cron evidence');
    verify(!is_file($private.'/notification-runner.json'),'Diagnostic does not create heartbeat');
    verify(notification_run($private,$mail,$base,'manual',$fault,$report,$send)['status']==='disabled'&&$calls===0,'Manual check never sends while disabled');
    verify(notification_runner_health(notification_runner_read($private),notification_defaults(),$base)['status']==='unknown','Manual check cannot establish scheduled cadence');
    verify(notification_run($private,$mail,$base,'scheduled',$fault,$report,$send)['status']==='disabled'&&$calls===0,'Disabled scheduled check recorded without sending');
    verify(notification_runner_health(notification_runner_read($private),notification_defaults(),$base)['status']==='not_configured','Disabled setting distinct from missing cron');
    $settings=array_replace(notification_defaults(),['recipient'=>'owner@example.test','test_at'=>$base-600,'test_result'=>'accepted','verified'=>true,'enabled'=>true,'enabled_at'=>$base-60,'report_time'=>'08:00']);
    notification_save_private($private,$settings);
    $r=notification_run($private,$mail,$base+5,'scheduled',$fault,$report,$send);
    verify($r===['status'=>'accepted','critical'=>'accepted','daily'=>'skipped']&&$calls===1,'Integrated critical alert and issue-only report');
    verify(notification_history_read($private)[0]['type']==='alert','Alert recorded in shared delivery history');
    verify(notification_run($private,$mail,$base+300,'scheduled',$fault,$report,$send)['status']==='idle'&&$calls===1,'No duplicate within cooldown');
    $r=notification_run($private,$mail,$base+600,'scheduled',$healthy,$report,$send);
    verify($r['critical']==='accepted'&&$calls===2&&notification_history_read($private)[0]['type']==='recovery','Verified recovery recorded and sent');
    $tomorrow=$base+86400;
    $r=notification_run($private,$mail,$tomorrow,'scheduled',$healthy,$badReport,$send);
    verify($r['daily']==='accepted'&&$calls===3&&notification_history_read($private)[0]['type']==='daily','Next due report integrated');
    verify(notification_run($private,$mail,$tomorrow+300,'scheduled',$healthy,$badReport,$send)['status']==='idle'&&$calls===3,'Daily reservation prevents duplicate');
    $result='rejected';
    $r=notification_run($private,$mail,$tomorrow+600,'scheduled',$fault,$badReport,$send);
    verify($r['status']==='warning'&&$calls===4,'Transport rejection visible in scheduler');
    $beat=notification_runner_read($private);
    verify($beat['scheduled_status']==='warning'&&$beat['last_scheduled']===$tomorrow+600,'Scheduled failure category preserved');
    verify(notification_run($private,$mail,$tomorrow+660,'manual',$fault,$badReport,$send)['status']==='idle'&&$calls===4,'Manual run respects cooldown');
    verify(notification_runner_health(notification_runner_read($private),$settings,$tomorrow+660)['status']==='warning','Manual idle check cannot mask scheduled warning');
    verify(notification_runner_health(notification_runner_read($private),$settings,$tomorrow+1600)['status']==='warning','Stopped scheduler detected');
    $lock=fopen($private.'/notification-control.lock','c');flock($lock,LOCK_EX);
    verify(notification_run($private,$mail,$tomorrow+900,'scheduled',$fault,$badReport,$send)['status']==='busy'&&$calls===4,'Concurrent settings or test operation prevents scheduled delivery');
    flock($lock,LOCK_UN);fclose($lock);
    $settings['enabled']=false;$settings['enabled_at']=null;notification_save_private($private,$settings);
    verify(notification_run($private,$mail,$tomorrow+1200,'scheduled',$fault,$badReport,$send)['status']==='disabled'&&$calls===4,'Runner reloads disabled settings');
    verify(count(notification_history_read($private))===4,'All real attempts, not skipped checks, retained');
    verify((fileperms($private.'/notification-runner.json')&0777)===0600&&!str_contains(file_get_contents($private.'/notification-runner.json'),'owner@example.test'),'Private heartbeat contains no recipient');
    file_put_contents($private.'/notification-settings.json','invalid');
    verify(notification_run($private,$mail,$tomorrow+1300,'scheduled',$fault,$badReport,$send)['status']==='failed'&&$calls===4,'Invalid persisted settings block transport');
} finally {
    foreach(glob($private.'/*')?:[] as $file) unlink($file);
    rmdir($private);
}
fwrite(STDOUT,"PASS: private notification scheduler, critical/recovery/daily history, cadence and disabled checks\n");
