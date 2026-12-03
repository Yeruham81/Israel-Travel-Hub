<?php
declare(strict_types=1);
namespace ITH\Admin;
require_once __DIR__.'/NotificationReport.php';

function notification_runner_results(): array {
    return ['running','disabled','configuration','idle','accepted','warning','failed'];
}
function notification_runner_read(string $private): ?array {
    $path=$private.'/notification-runner.json';
    if(is_link($private)||is_link($path)||!is_file($path)||!is_readable($path)) return null;
    $raw=@file_get_contents($path,false,null,0,8193);
    if(!is_string($raw)||strlen($raw)>8192) return null;
    try {$r=json_decode($raw,true,8,JSON_THROW_ON_ERROR);} catch(\Throwable $e){return null;}
    if(!is_array($r)||($r['v']??null)!==1||!in_array($r['status']??null,notification_runner_results(),true)
        ||!is_int($r['started']??null)||$r['started']<1||$r['started']>time()+60
        ||!in_array($r['mode']??null,['scheduled','manual'],true)) return null;
    foreach(['finished','last_scheduled','last_scheduled_success'] as $key) {
        if(($r[$key]??null)!==null&&(!is_int($r[$key])||$r[$key]<1||$r[$key]>time()+60)) return null;
    }
    if(($r['scheduled_status']??null)!==null&&!in_array($r['scheduled_status'],notification_runner_results(),true)) return null;
    foreach(['critical','daily'] as $key) {
        if(!in_array($r[$key]??null,['not_run','disabled','idle','accepted','configuration','authorization','rate_limit','rejected','unconfirmed','storage','storage_after_attempt','busy','internal','not_due','skipped'],true)) return null;
    }
    return array_intersect_key($r,array_flip(['v','status','started','finished','mode','last_scheduled','last_scheduled_success','scheduled_status','critical','daily']));
}
function notification_runner_health(?array $r,?array $settings,int $now): array {
    if($settings===null) return ['status'=>'failed','note'=>'Notification settings unavailable'];
    if($r===null) return ['status'=>'unknown','note'=>'No readable scheduler record'];
    $last=$r['last_scheduled']??null;
    if($last===null) return ['status'=>'unknown','note'=>'No recorded scheduled check'];
    if($now-$last>900) return ['status'=>'warning','note'=>'No scheduled check recorded in the last 15 minutes'];
    $scheduled=$r['scheduled_status']??($r['mode']==='scheduled'?$r['status']:null);
    if($scheduled===null) return ['status'=>'unknown','note'=>'No recorded scheduled result'];
    if($scheduled==='running'&&$now-$last>180) return ['status'=>'warning','note'=>'Scheduler has no completion record'];
    if(in_array($scheduled,['configuration','failed','warning'],true)) return ['status'=>$scheduled==='failed'?'failed':'warning','note'=>'Latest check reported a configuration or execution issue'];
    if(!$settings['enabled']) return ['status'=>'not_configured','note'=>'Scheduled check recorded; automatic notifications disabled'];
    if($scheduled==='running') return ['status'=>'running','note'=>'Notification check in progress'];
    if($scheduled==='disabled') return ['status'=>'unknown','note'=>'Waiting for first enabled check'];
    return ['status'=>'healthy','note'=>'Recent check completed; inbox delivery not independently verified'];
}
function notification_runner_summary(string $critical,string $daily): string {
    $ok=['disabled','idle','accepted','not_due','skipped'];
    $failed=['storage','storage_after_attempt','internal'];
    if(in_array($critical,$failed,true)||in_array($daily,$failed,true)) return 'failed';
    if(!in_array($critical,$ok,true)||!in_array($daily,$ok,true)) return 'warning';
    return $critical==='accepted'||$daily==='accepted'?'accepted':'idle';
}
/** CLI only, called with server-owned config. State files are independent
 * of MySQL. No per-five-minute DB event growth or self-alert recursion. */
function notification_run(string $private,array $mail,int $now,string $mode='scheduled',?callable $collect=null,?callable $report=null,?callable $send=null): array {
    if(!in_array($mode,['scheduled','manual'],true)) return ['status'=>'failed','critical'=>'not_run','daily'=>'not_run'];
    try {
        return notification_control($private,static function(array $settings) use($private,$mail,$now,$mode,$collect,$report,$send): array {
            $path=$private.'/notification-runner.json';$previous=notification_runner_read($private);
            $r=['v'=>1,'status'=>'running','started'=>$now,'finished'=>null,'mode'=>$mode,
                'last_scheduled'=>$mode==='scheduled'?$now:($previous['last_scheduled']??null),
                'last_scheduled_success'=>$previous['last_scheduled_success']??null,'scheduled_status'=>$mode==='scheduled'?'running':($previous['scheduled_status']??null),'critical'=>'not_run','daily'=>'not_run'];
            if(!notification_state_write($path,$r)) return ['status'=>'failed','critical'=>'storage','daily'=>'not_run'];
            try {
                if(!$settings['enabled']) {
                    $r['status']='disabled';$r['critical']='disabled';$r['daily']='disabled';
                } elseif(notification_mail_config($mail)===null) {
                    $r['status']='configuration';$r['critical']='configuration';$r['daily']='configuration';
                } else {
                    // The persisted settings validator requires verified test receipt.
                    // Pass normalized action metadata, not the provider payload, to history.
                    $logged=static function($cfg,$recipient,$subject,$body,$actions) use($private,$now,$send): string {
                        $type='recovery';
                        foreach($actions as $a) if($a['type']==='alert') {$type='alert';break;}
                        return notification_send_logged($private,$type,count($actions),$cfg,$recipient,$subject,$body,$now,$send);
                    };
                    $critical=notification_tick($private,$settings,$mail,$now,$collect,$logged);
                    $r['critical']=$critical['status'];
                    // Independent daily schedule; a failed alert need not suppress a due report.
                    $daily=notification_daily_tick($private,$settings,$mail,$now,$report,$send);
                    $r['daily']=$daily['status'];
                    $r['status']=notification_runner_summary($r['critical'],$r['daily']);
                }
            } catch(\Throwable $e) {$r['status']='failed';}
            $r['finished']=max($now,time());
            if($mode==='scheduled') {
                $r['scheduled_status']=$r['status'];
                if(in_array($r['status'],['disabled','idle','accepted'],true)) $r['last_scheduled_success']=$r['finished'];
            }
            if(!notification_state_write($path,$r)) return ['status'=>'failed','critical'=>'storage_after_attempt','daily'=>$r['daily']];
            return ['status'=>$r['status'],'critical'=>$r['critical'],'daily'=>$r['daily']];
        });
    } catch(\RuntimeException $e) {
        return ['status'=>$e->getMessage()==='A notification operation is running. Try again shortly.'?'busy':'failed','critical'=>'not_run','daily'=>'not_run'];
    } catch(\Throwable $e) {return ['status'=>'failed','critical'=>'not_run','daily'=>'not_run'];}
}
/** Read-only diagnostic; never calls transport or updates scheduler evidence. */
function notification_check(string $private,array $mail,int $now): array {
    $s=notification_load_settings($private);
    $ready=notification_mail_config($mail)!==null;
    return ['settings'=>$s===null?'unavailable':($s['enabled']?'enabled':'disabled'),
        'transport'=>$ready?'configured':'not_configured',
        'scheduler'=>notification_runner_health(notification_runner_read($private),$s,$now)['status']];
}
