<?php
declare(strict_types=1);
namespace ITH\Admin;
require_once dirname(__DIR__).'/private/src/NotificationEngine.php';

$now=strtotime('2026-12-03T18:00:00Z');
$raw=['enabled'=>true,'enabled_at'=>$now-3600,'recipient'=>'owner@example.test','interval_hours'=>6,'critical'=>true,'recovery'=>true];
$settings=notification_settings($raw,$now);
verify($settings!==null&&notification_settings(array_replace($raw,['enabled'=>false]),$now)===null,'Explicit activation required');
verify(notification_settings(array_replace($raw,['recipient'=>"owner@example.test\nBcc:bad@example.test"]),$now)===null,'Reject invalid recipient');
verify(notification_settings(array_replace($raw,['interval_hours'=>0]),$now)===null,'Bound alert frequency');
$mail=['notification_brevo_api_key'=>'fixture-key','notification_sender_email'=>'sender@example.test'];
$payload=notification_mail_payload($mail,'owner@example.test','Test subject','Test message');
verify($payload!==null&&$payload['to'][0]['email']==='owner@example.test'&&!str_contains(json_encode($payload),'fixture-key'),'Private key not in message payload');
verify(notification_mail_payload($mail,'owner@example.test',"subject\r\nBcc: test",'body')===null,'Reject mail header injection');
verify(notification_mail_result(201,'{"messageId":"fixture-id"}')==='accepted','Brevo acceptance requires message ID');
verify(notification_mail_result(201,'{}')==='unconfirmed'&&notification_mail_result(429,'private')==='rate_limit'&&notification_mail_result(401,'private')==='authorization','Safe bounded delivery classification');
$state=notification_new_state($settings['enabled_at']);
$bad=['database'=>notification_observation('database','persistent','fault',$now,'Database check failed')];
$plan=notification_plan($state,$bad,$settings,$now);
verify(count($plan['actions'])===1,'First critical incident triggers alert');
$reserved=notification_reserve($plan['state'],$plan['actions'],$now);
verify(notification_plan($reserved,$bad,$settings,$now+60)['actions']===[],'Pending send reservation suppresses immediate duplicate');
$accepted=notification_complete($reserved,$plan['actions'],'accepted',$now);
verify($accepted['items']['database']['announced']===true,'Accepted alert recorded');
verify(notification_plan($accepted,$bad,$settings,$now+3599)['actions']===[],'Persistent fault throttled');
verify(count(notification_plan($accepted,$bad,$settings,$now+21600)['actions'])===1,'Persistent fault may repeat after six hours');
verify(notification_plan($accepted,[],$settings,$now+60)['actions']===[],'Unknown data cannot imply recovery');
$healthy=['database'=>notification_observation('database','persistent','healthy',$now+60,'Database connectivity restored')];
$recovery=notification_plan($accepted,$healthy,$settings,$now+60);
verify(($recovery['actions']['database']['type']??null)==='recovery','Positive evidence permits immediate recovery');
$closed=notification_complete(notification_reserve($recovery['state'],$recovery['actions'],$now+60),$recovery['actions'],'accepted',$now+60);
verify(!isset($closed['items']['database']),'Accepted recovery closes incident');
verify(notification_plan($closed,$healthy,$settings,$now+120)['actions']===[],'Recovery is not repeated');
$event=notification_application_observations([['code'=>'brevo_timeout','last'=>$now],['code'=>'brevo_timeout','last'=>$now-5],['code'=>'seo_report','last'=>$now],['code'=>'admin_controller','last'=>$now-7200]],$settings['enabled_at'],$now);
verify(count($event)===1&&$event['app:brevo_timeout']['evidence']===$now,'Only new critical application events included');
$eventPlan=notification_plan(notification_new_state($settings['enabled_at']),$event,$settings,$now);
$eventDone=notification_complete(notification_reserve($eventPlan['state'],$eventPlan['actions'],$now),$eventPlan['actions'],'accepted',$now);
verify(notification_plan($eventDone,$event,$settings,$now+21600)['actions']===[],'Old event not repeatedly alerted');
$event['app:brevo_timeout']['evidence']=$now+21601;
verify(count(notification_plan($eventDone,$event,$settings,$now+21601)['actions'])===1,'New event after throttle interval alerted');
verify(notification_plan($eventDone,[],$settings,$now+21601)['actions']===[],'Quiet event journal cannot prove recovery');
$job=['key'=>'fx-refresh','last'=>['outcome'=>'success','started'=>$now-60000,'finished'=>$now-59999],'last_success'=>$now-59999];
$jobs=notification_task_observations([$job],$now,$settings['enabled_at']);
verify($jobs['task:fx-refresh']['status']==='fault','Known overdue scheduled task identified');
$job['last']=null;
verify(notification_task_observations([$job],$now,$settings['enabled_at'])['task:fx-refresh']['status']==='unknown','No missing-run alert before first expected interval');
verify(notification_task_observations([$job],$now,$now-60000)['task:fx-refresh']['status']==='fault','Missing scheduled record after grace detected');
$job['last']=['outcome'=>'running','started'=>$now-10,'finished'=>null];
verify(notification_task_observations([$job],$now,$settings['enabled_at'])['task:fx-refresh']['status']==='unknown','In-progress run cannot clear fault');
$batch=['key'=>'analytics-batch','last'=>['outcome'=>'partial','started'=>$now-60,'finished'=>$now-30],
    'last_success'=>$now-90000,'last_completed'=>$now-30];
verify(notification_task_observations([$batch],$now,$settings['enabled_at'])['task:analytics-batch']['status']==='healthy','Partial collection proves scheduler completion, not provider health');
$batch['last']=['outcome'=>'busy','started'=>$now-10,'finished'=>$now-9];
verify(notification_task_observations([$batch],$now,$settings['enabled_at'])['task:analytics-batch']['status']==='unknown','Recent partial completion prevents false overdue alert after busy run');
$batch['last']=['outcome'=>'failure','started'=>$now-60,'finished'=>$now-30];
verify(notification_task_observations([$batch],$now,$settings['enabled_at'])['task:analytics-batch']['status']==='fault','Actual batch failure remains alertable');

$providerState=analytics_health_prepare(null,[['ga4','fixture-property'],['ga4-detail','fixture-property']],true,$now-120);
$gaKey='provider:'.analytics_health_id('ga4','fixture-property');
$detailKey='provider:'.analytics_health_id('ga4-detail','fixture-property');
$clarityKey='provider:'.analytics_health_id('clarity-overall','');
analytics_health_record($providerState,'ga4','fixture-property','empty',$now-60);
analytics_health_record($providerState,'ga4-detail','fixture-property','failed',$now-59,'http_429');
analytics_health_record($providerState,'clarity-overall','','failed',$now-58,'invalid_response');
$providerState['completed_at']=$now;
$providerObserved=analytics_health_observations($providerState,$now,$settings['enabled_at']);
verify($providerObserved[$gaKey]['status']==='healthy'&&$providerObserved[$detailKey]['status']==='fault'
    &&str_contains($providerObserved[$detailKey]['description'],'http_429')
    &&$providerObserved[$clarityKey]['status']==='fault','Separate reports include safe specific errors; EMPTY is success');
verify(count($providerObserved)===3,'Not-attempted Clarity scopes do not create immediate faults');
$providerPlan=notification_plan(notification_new_state($settings['enabled_at']),$providerObserved,$settings,$now);
verify(count($providerPlan['actions'])===2,'Only failed sources generate alerts');
$providerIncident=notification_complete(notification_reserve($providerPlan['state'],$providerPlan['actions'],$now),$providerPlan['actions'],'accepted',$now);
verify(notification_state_validate($providerIncident,$settings['enabled_at'],$now)!==null,'Provider keys survive persistent notification state validation');
analytics_health_record($providerState,'ga4','fixture-property','data',$now+60);
$providerState['completed_at']=$now+60;
verify(notification_plan($providerIncident,analytics_health_observations($providerState,$now+60,$settings['enabled_at']),$settings,$now+60)['actions']===[],
    'Success of a sibling report cannot recover either provider incident');
analytics_health_record($providerState,'clarity-overall','','empty',$now+61);
$providerState['completed_at']=$now+61;
$providerRecovered=notification_plan($providerIncident,analytics_health_observations($providerState,$now+61,$settings['enabled_at']),$settings,$now+61);
verify(count($providerRecovered['actions'])===1&&$providerRecovered['actions'][$clarityKey]['type']==='recovery','Only the actually recovered report receives recovery');
verify(analytics_health_observations($providerState,$now+ANALYTICS_PROVIDER_CADENCE+62,$settings['enabled_at'])===[],'Stale batch evidence cannot close incidents or flood alerts');
$late=analytics_health_prepare($providerState,[['ga4','fixture-property'],['ga4-detail','fixture-property']],true,$now+ANALYTICS_PROVIDER_CADENCE+120);
$late['completed_at']=$now+ANALYTICS_PROVIDER_CADENCE+120;
$lateObs=analytics_health_observations($late,$late['completed_at'],$settings['enabled_at']);
verify($lateObs[$gaKey]['status']==='fault'&&str_contains($lateObs[$gaKey]['description'],'No recent scheduled result'),'Deferred recent reports can become overdue without being recorded as failed requests');
$providerDir=sys_get_temp_dir().'/ith-provider-health-'.bin2hex(random_bytes(8));mkdir($providerDir,0700);
try {
    analytics_health_write($providerDir,$providerState,$now+61);
    verify(analytics_health_read($providerDir,$now+61)===$providerState,'Private provider state round trip');
    verify((fileperms($providerDir.'/'.ANALYTICS_PROVIDER_FILE)&0777)===0600
        &&!str_contains(file_get_contents($providerDir.'/'.ANALYTICS_PROVIDER_FILE),'fixture-property'),'No raw property IDs in private state');
    $changed=analytics_health_prepare($providerState,[['ga4','fixture-property']],false,$now+120);
    verify(!isset(analytics_health_observations($changed,$now+120,$settings['enabled_at'])[$detailKey]),'Disabled report cannot emit a false recovery');
} finally { unlink($providerDir.'/'.ANALYTICS_PROVIDER_FILE);rmdir($providerDir); }
$run=['id'=>10,'attempt'=>1,'file'=>'deploy-hostinger-premium.yml','name'=>'Static deployment','branch'=>'main','type'=>'deployment','event'=>'workflow_run',
    'created_at'=>'2026-12-03T17:50:00Z','updated_at'=>'2026-12-03T17:51:00Z','status'=>'failure'];
$snapshot=['connected'=>true,'stale'=>false,'groups'=>['deploy-hostinger-premium.yml'=>['available'=>true,'latest'=>$run,'confirmed'=>null]]];
verify(notification_github_observations($snapshot)['github:deploy-hostinger-premium.yml']['status']==='fault','Main deployment workflow failure alerts');
verify(notification_github_observations(array_replace($snapshot,['stale'=>true]))===[],'Stale GitHub snapshot cannot trigger alerts');
$snapshot['groups']['deploy-hostinger-premium.yml']['latest']['branch']='feature/test';
verify(notification_github_observations($snapshot)===[],'Development failures ignored');
$snapshot['groups']['deploy-hostinger-premium.yml']['latest']=array_replace($run,['status'=>'success']);
verify(notification_github_observations($snapshot)===[],'Unconfirmed deployment success not recovery');
$snapshot['groups']['deploy-hostinger-premium.yml']['confirmed']=$snapshot['groups']['deploy-hostinger-premium.yml']['latest'];
verify(notification_github_observations($snapshot)['github:deploy-hostinger-premium.yml']['status']==='healthy','Actual deployment evidence required');
$dir=sys_get_temp_dir().'/ith-notification-'.bin2hex(random_bytes(8));mkdir($dir,0700);
$calls=0;$result='accepted';
$collect=static fn()=> $bad;
$send=static function($cfg,$recipient,$subject,$body) use (&$calls,&$result,$dir): string {
    $calls++;
    $saved=json_decode(file_get_contents($dir.'/notification-state.json'),true,16,JSON_THROW_ON_ERROR);
    verify($saved['last_delivery']['result']==='pending','State reserved before transport');
    verify(!str_contains($body,'fixture-key')&&str_contains($body,'Database check failed'),'No key in notification body');
    return $result;
};
try {
    verify(notification_tick($dir,array_replace($raw,['enabled'=>false]),$mail,$now,$collect,$send)['status']==='disabled'&&$calls===0,'Disabled tick never sends');
    verify(notification_tick($dir,$raw,[],$now,$collect,$send)['status']==='configuration'&&$calls===0,'Missing mail credentials fail closed');
    verify(notification_tick($dir,$raw,$mail,$now,$collect,$send)['status']==='accepted'&&$calls===1,'Fixture delivery accepted');
    verify(notification_tick($dir,$raw,$mail,$now+300,$collect,$send)['status']==='idle'&&$calls===1,'Durable state prevents repeated mail across ticks');
    $path=$dir.'/notification-state.json';
    verify((fileperms($path)&0777)===0600&&!str_contains(file_get_contents($path),'owner@example.test')&&!str_contains(file_get_contents($path),'fixture-key'),'Private state contains no credentials or recipients');
    $result='unconfirmed';
    verify(notification_tick($dir,$raw,$mail,$now+21600,$collect,$send)['status']==='unconfirmed'&&$calls===2,'Uncertain provider acceptance retained');
    verify(notification_tick($dir,$raw,$mail,$now+21900,$collect,$send)['status']==='idle'&&$calls===2,'Uncertain send uses full suppression interval');
    $lock=fopen($dir.'/notification.lock','c');flock($lock,LOCK_EX);
    verify(notification_tick($dir,$raw,$mail,$now+43200,$collect,$send)['status']==='busy'&&$calls===2,'Concurrent tick cannot send');
    flock($lock,LOCK_UN);fclose($lock);
    file_put_contents($path,'broken');
    verify(notification_tick($dir,$raw,$mail,$now+43200,$collect,$send)['status']==='storage'&&$calls===2,'Corrupt state blocks mail instead of risking duplicates');
} finally {
    foreach(glob($dir.'/*')?:[] as $file) unlink($file);
    rmdir($dir);
}
fwrite(STDOUT,"PASS: notification detection, recovery evidence, disabled transport and durable deduplication\n");

