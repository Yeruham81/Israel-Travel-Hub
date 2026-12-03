<?php
declare(strict_types=1);
namespace ITH\Admin;
require_once dirname(__DIR__).'/private/src/NotificationReport.php';

$now=(new \DateTimeImmutable('today',new \DateTimeZone('Asia/Jerusalem')))->modify('-2 days')->setTime(12,0)->getTimestamp();
$defaults=notification_defaults();
verify(!$defaults['enabled']&&$defaults['only_errors']&&$defaults['report_time']==='08:00','Automatic notifications default off');
$input=['revision'=>'0','recipient'=>'owner@example.test','interval_hours'=>'6','report_time'=>'00:00','critical'=>'1','daily'=>'1','recovery'=>'1','only_errors'=>'1','enabled'=>'1'];
$s=notification_settings_update($defaults,$input,$now);
verify(!$s['enabled']&&!$s['verified']&&$s['recipient']==='owner@example.test','New recipient must be tested');
$input['revision']='1';
verify(rejects(fn()=>notification_settings_update($s,$input,$now)),'Cannot enable without receipt confirmation');
verify(rejects(fn()=>notification_settings_update($s,array_replace($input,['revision'=>'0']),$now)),'Stale settings form rejected');
verify(rejects(fn()=>notification_settings_update($s,array_replace($input,['report_time'=>'25:00']),$now)),'Invalid local time rejected');
$mail=['notification_brevo_api_key'=>'fixture-key','notification_sender_email'=>'sender@example.test'];
$dir=sys_get_temp_dir().'/ith-notification-settings-'.bin2hex(random_bytes(8));mkdir($dir,0700);
$calls=0;$result='accepted';
$send=static function($cfg,$recipient,$subject,$body) use (&$calls,&$result,$dir): string {
    $calls++;
    verify($recipient==='owner@example.test','Only configured recipient used');
    $history=notification_history_read($dir);
    verify($history[0]['result']==='pending','History reservation precedes send');
    verify(!str_contains($body,'fixture-key'),'No credentials in message');
    return $result;
};
try {
    verify(notification_load_settings($dir)===$defaults,'No settings file means disabled');
    notification_control($dir,static function($old)use($dir,$s){notification_save_private($dir,$s);});
    $test=notification_control($dir,static fn($old)=>notification_test($dir,$old,$mail,$now,$send));
    verify($calls===1&&$test['test_result']==='accepted'&&!$test['verified']&&!$test['enabled'],'Provider acceptance alone does not enable');
    verify(rejects(fn()=>notification_control($dir,static fn($old)=>notification_test($dir,$old,$mail,$now+60,$send))),'Test rate limit enforced');
    $input['revision']=(string)$test['revision'];$input['confirm_received']='1';
    $enabled=notification_settings_update($test,$input,$now+60);
    verify($enabled['enabled']&&$enabled['verified']&&$enabled['enabled_at']===$now+60,'Owner confirms receipt before enabling');
    $changed=notification_settings_update($enabled,array_replace($input,['revision'=>(string)$enabled['revision'],'recipient'=>'other@example.test']),$now+61);
    verify(!$changed['enabled']&&!$changed['verified']&&$changed['test_at']===null,'Changing recipient resets approval');
    notification_save_private($dir,$enabled);
    verify(notification_load_settings($dir)===$enabled,'Settings round trip');
    verify((fileperms($dir.'/notification-settings.json')&0777)===0600,'Settings private');
    $healthy=static fn($n)=>['health'=>[['Database','Healthy']],'issues'=>[],'incidents'=>[]];
    $fault=static fn($n)=>['health'=>[],'issues'=>['Task status unavailable'],'incidents'=>[]];
    verify(notification_daily_tick($dir,$enabled,$mail,$now+60,$healthy,$send)['status']==='skipped'&&$calls===1,'Issue-only report skips healthy day');
    verify(notification_daily_tick($dir,$enabled,$mail,$now+60,$fault,$send)['status']==='not_due'&&$calls===1,'No repeated same-day report');
    $tomorrow=$now+86400;
    verify(notification_daily_tick($dir,$enabled,$mail,$tomorrow,$fault,$send)['status']==='accepted'&&$calls===2,'Daily report sends next eligible date');
    verify(notification_daily_tick($dir,$enabled,$mail,$tomorrow,$fault,$send)['status']==='not_due'&&$calls===2,'Daily report deduplicated');
    $history=notification_history_read($dir);
    verify(count($history)===2&&$history[0]['type']==='daily'&&$history[1]['type']==='test','Test and daily history recorded');
    verify(!str_contains(file_get_contents($dir.'/notification-history.json'),'owner@example.test'),'History does not expose recipient');
    verify(notification_daily_slot(array_replace($enabled,['enabled'=>false]),$tomorrow)===null,'Disabled reports never due');
    $local=new \DateTimeImmutable('2026-07-01 07:59:00',new \DateTimeZone('Asia/Jerusalem'));
    verify(notification_daily_slot(array_replace($enabled,['report_time'=>'08:00']),$local->getTimestamp())===null,'Israel local summer time before report');
    verify(notification_daily_slot(array_replace($enabled,['report_time'=>'08:00']),$local->modify('+1 minute')->getTimestamp())==='2026-07-01','Israel local summer time at report');
    file_put_contents($dir.'/notification-settings.json','broken');
    verify(notification_load_settings($dir)===null,'Invalid settings fail closed');
} finally {
    foreach(glob($dir.'/*')?:[] as $file) unlink($file);
    rmdir($dir);
}
fwrite(STDOUT,"PASS: notification owner settings, receipt confirmation, test history, local report time and daily deduplication\n");
