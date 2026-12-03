<?php
declare(strict_types=1);
namespace ITH\Admin;

require_once __DIR__.'/NotificationEngine.php';

function notification_defaults(): array {
    return ['v'=>1,'recipient'=>'','enabled'=>false,'enabled_at'=>null,'critical'=>true,'recovery'=>true,
        'daily'=>true,'only_errors'=>true,'report_time'=>'08:00','interval_hours'=>6,'test_at'=>null,'test_result'=>null,
        'verified'=>false,'revision'=>0];
}
function notification_results(): array {
    return ['pending','accepted','configuration','authorization','rate_limit','rejected','unconfirmed'];
}
function notification_load_settings(string $private): ?array {
    $path=$private.'/notification-settings.json';
    if(is_link($private)||is_link($path)) return null;
    if(!file_exists($path)) return notification_defaults();
    if(!is_file($path)||!is_readable($path)) return null;
    $raw=@file_get_contents($path,false,null,0,16385);
    if(!is_string($raw)||strlen($raw)>16384) return null;
    try {$d=json_decode($raw,true,8,JSON_THROW_ON_ERROR);}catch(\Throwable $e){return null;}
    if(!is_array($d)||($d['v']??null)!==1) return null;
    foreach(['enabled','critical','recovery','daily','only_errors','verified'] as $k) if(!is_bool($d[$k]??null)) return null;
    $email=$d['recipient']??null;
    if(!is_string($email)||strlen($email)>254||($email!==''&&!filter_var($email,FILTER_VALIDATE_EMAIL))
        ||!in_array($d['interval_hours']??null,[1,6,12,24],true)
        ||!is_string($d['report_time']??null)||!preg_match('/^(?:[01]\d|2[0-3]):[0-5]\d$/D',$d['report_time'])
        ||!is_int($d['revision']??null)||$d['revision']<0) return null;
    foreach(['enabled_at','test_at'] as $k) if(($d[$k]??null)!==null&&(!is_int($d[$k])||$d[$k]<1||$d[$k]>time()+60)) return null;
    if(($d['test_result']??null)!==null&&!in_array($d['test_result'],notification_results(),true)) return null;
    if($d['verified']&&($email===''||($d['test_result']??null)!=='accepted'||!is_int($d['test_at']??null))) return null;
    if($d['enabled']&&(!$d['verified']||!is_int($d['enabled_at']??null)||(!$d['critical']&&!$d['daily']))) return null;
    return array_replace(notification_defaults(),array_intersect_key($d,notification_defaults()));
}
/** Shared control lock for settings, test email and future scheduled runner.
 * Runner must reload settings while holding this lock before any send. */
function notification_control(string $private,callable $operation): mixed {
    $path=$private.'/notification-control.lock';
    if(!is_dir($private)||is_link($private)||is_link($path)) throw new \RuntimeException('Notification storage unavailable.');
    $mask=umask(0077);try {$lock=@fopen($path,'c');}finally{umask($mask);}
    if(!$lock) throw new \RuntimeException('Notification storage unavailable.');
    try {
        if(!flock($lock,LOCK_EX|LOCK_NB)) throw new \RuntimeException('A notification operation is running. Try again shortly.');
        $settings=notification_load_settings($private);
        if($settings===null) throw new \RuntimeException('Notification settings unavailable.');
        return $operation($settings);
    } finally {flock($lock,LOCK_UN);fclose($lock);}
}
function notification_save_private(string $private,array $settings): void {
    if(!notification_state_write($private.'/notification-settings.json',$settings)) throw new \RuntimeException('Notification settings could not be saved.');
}
function notification_settings_update(array $old,array $input,int $now): array {
    $rev=filter_var($input['revision']??null,FILTER_VALIDATE_INT);
    if($rev===false||$rev===null||$rev!==$old['revision']) throw new \RuntimeException('Settings changed. Reload before saving.');
    $email=is_string($input['recipient']??null)?trim($input['recipient']):'';
    $hours=filter_var($input['interval_hours']??null,FILTER_VALIDATE_INT);
    $time=$input['report_time']??null;
    if(strlen($email)>254||($email!==''&&!filter_var($email,FILTER_VALIDATE_EMAIL))) throw new \RuntimeException('Enter a valid notification email.');
    if(!in_array($hours,[1,6,12,24],true)||!is_string($time)||!preg_match('/^(?:[01]\d|2[0-3]):[0-5]\d$/D',$time)) throw new \RuntimeException('Invalid notification schedule.');
    $next=$old;
    $next['recipient']=$email;$next['interval_hours']=$hours;$next['report_time']=$time;
    foreach(['critical','recovery','daily','only_errors'] as $key) $next[$key]=($input[$key]??null)==='1';
    if($email!==$old['recipient']) {
        $next['verified']=false;$next['test_at']=null;$next['test_result']=null;
    } elseif(($input['confirm_received']??null)==='1'&&$email!==''&&$old['test_result']==='accepted'&&is_int($old['test_at'])) {
        $next['verified']=true;
    }
    $enabled=($input['enabled']??null)==='1';
    // Changed recipient is saved disabled even if the old form was enabled.
    if($email!==$old['recipient']) $enabled=false;
    if($enabled&&(!$next['verified']||(!$next['critical']&&!$next['daily']))) throw new \RuntimeException('Confirm test-email receipt and choose at least one notification type before enabling.');
    $next['enabled']=$enabled;
    $next['enabled_at']=$enabled?($old['enabled']?$old['enabled_at']:$now):null;
    $next['revision']=$old['revision']+1;
    return $next;
}
function notification_require_owner(array $user): void {
    if(($user['role']??null)!=='owner') {
        audit_access_denied($user,'jobs');http_response_code(403);
        throw new \RuntimeException('Only the owner may manage notifications.');
    }
}
function notification_history_read(string $private): ?array {
    $path=$private.'/notification-history.json';
    if(is_link($private)||is_link($path)) return null;
    if(!file_exists($path)) return [];
    if(!is_file($path)||!is_readable($path)) return null;
    $raw=@file_get_contents($path,false,null,0,65537);
    if(!is_string($raw)||strlen($raw)>65536) return null;
    try {$d=json_decode($raw,true,10,JSON_THROW_ON_ERROR);}catch(\Throwable $e){return null;}
    if(!is_array($d)||($d['v']??null)!==1||!is_array($d['rows']??null)||count($d['rows'])>200) return null;
    $out=[];
    foreach($d['rows'] as $r) {
        if(!is_array($r)||!is_string($r['id']??null)||!preg_match('/^[a-f0-9]{32}$/D',$r['id'])
            ||!is_int($r['at']??null)||$r['at']<1||$r['at']>time()+60
            ||!in_array($r['type']??null,['test','alert','recovery','daily'],true)
            ||!in_array($r['result']??null,notification_results(),true)
            ||!is_int($r['count']??null)||$r['count']<0||$r['count']>10000) return null;
        $out[]=['id'=>$r['id'],'at'=>$r['at'],'type'=>$r['type'],'result'=>$r['result'],'count'=>$r['count']];
    }
    return $out;
}
/** Caller holds notification-control.lock; history contains no recipient,
 * mail body, raw provider output or credentials. Reserve before transport. */
function notification_history_reserve(string $private,string $type,int $count,int $now): string {
    if(!in_array($type,['test','alert','recovery','daily'],true)||$count<0||$count>10000) throw new \RuntimeException('Invalid notification event.');
    $rows=notification_history_read($private);
    if($rows===null) throw new \RuntimeException('Notification history unavailable.');
    $id=bin2hex(random_bytes(16));
    $rows=array_values(array_filter($rows,static fn($r)=>$r['at']>=$now-365*86400));
    array_unshift($rows,['id'=>$id,'at'=>$now,'type'=>$type,'result'=>'pending','count'=>$count]);
    if(!notification_state_write($private.'/notification-history.json',['v'=>1,'rows'=>array_slice($rows,0,200)])) throw new \RuntimeException('Notification history unavailable.');
    return $id;
}
function notification_history_finish(string $private,string $id,string $result): bool {
    $rows=notification_history_read($private);
    if($rows===null) return false;
    if(!in_array($result,notification_results(),true)||$result==='pending') $result='unconfirmed';
    foreach($rows as &$r) if($r['id']===$id&&$r['result']==='pending') {
        $r['result']=$result;unset($r);
        return notification_state_write($private.'/notification-history.json',['v'=>1,'rows'=>$rows]);
    }
    unset($r);return false;
}
function notification_send_logged(string $private,string $type,int $count,array $mail,string $recipient,string $subject,string $body,int $now,?callable $send=null): string {
    $id=notification_history_reserve($private,$type,$count,$now);
    $send??=__NAMESPACE__.'\\notification_mail_send';
    try {$result=$send($mail,$recipient,$subject,$body);}
    catch(\Throwable $e){$result='unconfirmed';}
    if(!is_string($result)||!in_array($result,notification_results(),true)||$result==='pending') $result='unconfirmed';
    // Preserve pending reservation if final status cannot be written.
    if(!notification_history_finish($private,$id,$result)) return 'unconfirmed';
    return $result;
}
function notification_test(string $private,array $old,array $mail,int $now,?callable $send=null): array {
    if($old['recipient']===''||!filter_var($old['recipient'],FILTER_VALIDATE_EMAIL)) throw new \RuntimeException('Save a valid recipient before sending a test.');
    if(notification_mail_config($mail)===null) throw new \RuntimeException('Brevo notification credentials are not configured.');
    $history=notification_history_read($private);
    if($history===null) throw new \RuntimeException('Notification history unavailable.');
    foreach($history as $r) if($r['type']==='test'&&$now-$r['at']<300) throw new \RuntimeException('A test was attempted recently. Try again after five minutes.');
    $next=$old;$next['enabled']=false;$next['enabled_at']=null;$next['verified']=false;$next['test_at']=$now;$next['test_result']='pending';$next['revision']++;
    notification_save_private($private,$next);
    $next['test_result']=notification_send_logged($private,'test',0,$mail,$old['recipient'],'Israel Taxi & Travel – Test notification',
        "This is a test notification from Automation & Logs.\nConfirm receipt in the administration settings before enabling automatic notifications.\nhttps://www.israel-taxi.com/admin/?page=jobs",$now,$send);
    notification_save_private($private,$next);
    return $next;
}
function notification_settings_action(array $user,string $action): never {
    notification_require_owner($user);assert_post_csrf();
    $private=dirname(__DIR__);
    try {
        $next=notification_control($private,static function($old) use($private,$action) {
            if($action==='notification_test') {
                $rev=filter_var($_POST['revision']??null,FILTER_VALIDATE_INT);
                if($rev!==$old['revision']) throw new \RuntimeException('Settings changed. Reload before testing.');
                return notification_test($private,$old,config(),time());
            }
            $next=notification_settings_update($old,$_POST,time());
            if($next['enabled']&&notification_mail_config(config())===null) throw new \RuntimeException('Brevo notification credentials are not configured.');
            notification_save_private($private,$next);return $next;
        });
        audit_best_effort((int)$user['id'],$action==='notification_test'?'notification_test':'notification_settings','jobs',null);
        if($action==='notification_test') notice($next['test_result']==='accepted'?'Test accepted by Brevo. Check your inbox, then confirm receipt and enable.':'Test delivery not confirmed. Automatic notifications remain disabled.',$next['test_result']==='accepted'?'success':'error');
        else notice($next['enabled']?'Notification settings saved. Automatic delivery requires the scheduled runner.':'Notification settings saved. Automatic notifications are disabled.');
    } catch(\RuntimeException $e) {
        // Errors above are fixed application messages, never provider responses.
        notice($e->getMessage(),'error');
    } catch(\Throwable $e) {
        notice('Notification operation could not be completed.','error');
    }
    redirect('jobs');
}
