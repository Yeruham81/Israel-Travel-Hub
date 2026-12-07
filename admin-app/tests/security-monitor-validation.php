<?php
declare(strict_types=1);
namespace ITH\Admin;
require_once dirname(__DIR__).'/private/src/SecurityAuditState.php';
require_once dirname(__DIR__).'/private/src/NotificationEngine.php';
function monitor_check(bool $ok,string $label):void {if(!$ok)throw new \RuntimeException($label);}
$private=sys_get_temp_dir().'/ith-sec-monitor-'.bin2hex(random_bytes(8));mkdir($private,0700);
$now=time();$checks=array_fill_keys(array_keys(security_check_labels()),security_audit_check('pass'));
$events=[];$record=static function($event,$mode,$run,$metrics=[])use(&$events){$events[]=[$event,$mode,$metrics];return null;};
$scan=static fn($domain)=>['checks'=>$checks];
try{
    monitor_check(security_tick($private,$now,$scan,$record)==='disabled','Explicit activation required');
    monitor_check(security_current($private,$now)['status']==='not_configured','No false healthy initial status');
    security_set_enabled($private,true,$now);
    monitor_check(security_current($private,$now)['status']==='unknown','Activation is not evidence');
    $r=security_request($private,1,$now);
    monitor_check($r['status']==='queued','Owner request stored');
    // Mark daily attempt if after 05:00 UTC; exercise the manual queue independently.
    security_state_write($private,'scheduled',['at'=>$now]);
    monitor_check(security_tick($private,$now,$scan,$record)==='completed','Manual worker executes');
    monitor_check(security_tick($private,$now+1,$scan,$record)==='idle','No repeated scan');
    $s=security_current($private,$now+2);
    monitor_check($s['status']==='healthy'&&$s['report']['mode']==='manual','Validated current report');
    monitor_check($events[1][0]==='success'&&$events[1][2]['checked']===count($checks),'Execution recorded separately from findings');
    // Previous integrity-dependent report schema is superseded, never healthy.
    $old=$checks;unset($old['public_unexpected_php']);
    foreach(['integrity_static','integrity_admin','integrity_legacy','integrity_unexpected_executables','integrity_unmanaged_public_files'] as $key)
        $old[$key]=security_audit_check('pass');
    security_state_write($private,'latest',['v'=>1,'at'=>$now,'mode'=>'scheduled','checks'=>$old]);
    monitor_check(security_current($private,$now+2)['status']==='unknown','Old integrity-dependent result is not current evidence');
    monitor_check(notification_security_observations(security_current($private,$now+2))===[],'Old schema cannot clear incidents');
    $checks['http_home_headers']=security_audit_check('fail',1);
    $r=['v'=>1,'at'=>$now,'mode'=>'scheduled','checks'=>$checks];
    security_state_write($private,'latest',$r);
    $s=security_current($private,$now+2);
    monitor_check(notification_security_observations($s)['security:findings']['status']==='fault','Failed control triggers existing alert');
    $checks['http_home_headers']=security_audit_check('unknown');$r['checks']=$checks;
    security_state_write($private,'latest',$r);
    monitor_check(notification_security_observations(security_current($private,$now+2))===[],'Incomplete scan cannot clear fault');
    $checks['http_home_headers']=security_audit_check('pass');$r['checks']=$checks;
    security_state_write($private,'latest',$r);
    monitor_check(notification_security_observations(security_current($private,$now+2))['security:findings']['status']==='healthy','Complete recovery evidence');
    monitor_check(notification_security_observations(security_current($private,$now+97201))===[],'Stale evidence cannot clear fault');
    monitor_check(security_report_validate(array_replace($r,['checks'=>[]]),$now)===null,'Incomplete schema rejected');
    $r['checks']['http_home_headers']['secret']='hidden';
    monitor_check(!str_contains(json_encode(security_report_validate($r,$now)),'hidden'),'Only fixed fields retained');
    $run=['branch'=>'main','event'=>'schedule','status'=>'failure','created_at'=>gmdate('c',$now),'updated_at'=>gmdate('c',$now)];
    $snapshot=['connected'=>true,'stale'=>false,'groups'=>['dependency-security-audit.yml'=>['available'=>true,'latest'=>$run]]];
    monitor_check(notification_github_observations($snapshot)['github:dependency-security-audit.yml']['status']==='fault','Main dependency workflow failure alerts');
    $snapshot['groups']['dependency-security-audit.yml']['latest']['branch']='feature/test';
    monitor_check(notification_github_observations($snapshot)===[],'Development failures excluded');
    security_set_enabled($private,false,$now+2);
    monitor_check(security_tick($private,$now+3,$scan,$record)==='disabled','Disable stops scan');
}finally{foreach(glob($private.'/*')?:[] as $p)unlink($p);rmdir($private);}
echo "PASS: security audit activation, manual queue, bounded result validation, alert and recovery evidence\n";
