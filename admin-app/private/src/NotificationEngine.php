<?php
declare(strict_types=1);
namespace ITH\Admin;

require_once __DIR__.'/JobMonitor.php';
require_once __DIR__.'/TechnicalLog.php';
require_once __DIR__.'/Operations.php';
require_once __DIR__.'/NotificationMail.php';
require_once __DIR__.'/AnalyticsProviderHealth.php';

const NOTIFICATION_KEYS_LIMIT=100;
const NOTIFICATION_STATE_BYTES=65536;
const NOTIFICATION_RETRY_SECONDS=900;

/** Stage 6a is a library only. No scheduled or public entrypoint, no implicit
 * recipient, no automatic activation. Stage 6b will own settings persistence. */
function notification_settings(array $raw,int $now): ?array {
    $email=$raw['recipient']??null;$enabledAt=$raw['enabled_at']??null;
    $hours=$raw['interval_hours']??6;
    if (($raw['enabled']??false)!==true||!is_string($email)||strlen($email)>254||!filter_var($email,FILTER_VALIDATE_EMAIL)
        ||!is_int($enabledAt)||$enabledAt<1||$enabledAt>$now||!in_array($hours,[1,6,12,24],true)) return null;
    return ['recipient'=>$email,'enabled_at'=>$enabledAt,'interval_hours'=>$hours,
        'critical'=>($raw['critical']??true)===true,'recovery'=>($raw['recovery']??true)===true];
}
function notification_critical_codes(): array {
    return ['admin_controller','inbox_storage','inbox_delivery_update','brevo_timeout','brevo_network',
        'brevo_auth','brevo_provider','brevo_unconfirmed','consent_storage','fare_publication_request'];
}
function notification_key_allowed(string $key): bool {
    if (preg_match('/^provider:([a-z0-9-]+):[a-f0-9]{64}$/D',$key,$m)) return isset(ANALYTICS_PROVIDER_STREAMS[$m[1]]);
    if (in_array($key,['database','security:findings'],true)) return true;
    if (in_array($key,['backup:storage','backup:integrity','backup:manual'],true)) return true;
    if (str_starts_with($key,'task:')) return isset(job_catalog()[substr($key,5)]);
    if (str_starts_with($key,'app:')) return in_array(substr($key,4),notification_critical_codes(),true);
    return in_array($key,['github:deploy-hostinger-premium.yml','github:admin-hostinger-deploy.yml','github:dependency-security-audit.yml','github:published-security-headers.yml'],true);
}
function notification_observation(string $key,string $kind,string $status,int $evidence,string $description): array {
    return ['key'=>$key,'kind'=>$kind,'status'=>$status,'evidence'=>$evidence,'description'=>$description];
}
/** Historical event aggregates are evidence of a fault, not current health.
 * Never infer recovery from a quiet journal. Only post-activation events. */
function notification_application_observations(array $rows,int $enabledAt,int $now): array {
    $out=[];$catalog=technical_catalog();
    foreach($rows as $r) {
        $code=$r['code']??null;$stamp=$r['last']??null;
        if (!is_string($code)||!in_array($code,notification_critical_codes(),true)||!is_int($stamp)||$stamp<=$enabledAt||$stamp>$now) continue;
        $key='app:'.$code;
        if (isset($out[$key])&&$out[$key]['evidence']>=$stamp) continue;
        $out[$key]=notification_observation($key,'event','fault',$stamp,$catalog[$code][0].' — '.$catalog[$code][2]);
    }
    return $out;
}
function notification_task_observations(array $rows,int $now,int $enabledAt): array {
    $out=[];$catalog=job_catalog();
    foreach($rows as $r) {
        $name=$r['key']??null;
        if (!is_string($name)||!isset($catalog[$name])) continue;
        $spec=$catalog[$name];$key='task:'.$name;$last=$r['last']??null;
        // Retention cron was explicitly configured daily; no assumption about
        // its exact clock or a successful execution.
        if ($name==='retention') {$spec['interval']=86400;$spec['grace']=10800;}
        $taskEnabledAt=$enabledAt;
        if($name==='security-audit'){
            if(!is_int($r['enabled_at']??null))continue;
            $taskEnabledAt=max($enabledAt,$r['enabled_at']);
        }
        $state='unknown';$evidence=$now;$reason='No current verified result';
        $completion=$name==='analytics-batch'?($r['last_completed']??$r['last_success']??null):($r['last_success']??null);
        if ($last===null) {
            // New backup Cron must first be installed and observed.
            if ($name==='database-backup') continue;
            if ($spec['interval']!==null&&$now>$taskEnabledAt+$spec['interval']+$spec['grace']) {
                $state='fault';$evidence=$taskEnabledAt+$spec['interval']+$spec['grace'];$reason='No recorded scheduled run within expected cadence';
            }
        } else {
            $end=$last['finished']??$last['started'];$age=max(0,$now-$end);
            if ($last['outcome']==='failure') {$state='fault';$evidence=$end;$reason='Latest scheduled run failed';}
            elseif ($last['outcome']==='running'&&$age>$spec['runtime']) {$state='fault';$evidence=$last['started']+$spec['runtime'];$reason='No completion recorded';}
            elseif ($last['outcome']==='running') {
                // In-progress runs do not clear an existing alert.
                $reason='Scheduled run in progress';
            } elseif ($last['outcome']!=='disabled'&&$spec['interval']!==null&&$age>$spec['interval']+$spec['grace']) {
                $state='fault';$evidence=$end+$spec['interval']+$spec['grace'];$reason='Scheduled task overdue';
            } elseif ($last['outcome']==='success'||($name==='analytics-batch'&&$last['outcome']==='partial')) {
                $state='healthy';$evidence=$end;$reason=$last['outcome']==='partial'
                    ?'Scheduled collection completed with provider errors'
                    :'Successful scheduled completion recorded';
            } elseif ($last['outcome']!=='disabled'&&$spec['interval']!==null&&is_int($completion)
                &&$now-$completion>$spec['interval']+$spec['grace']) {
                $state='fault';$evidence=$completion+$spec['interval']+$spec['grace'];$reason=$name==='analytics-batch'?'No recent scheduled completion':'No recent successful scheduled completion';
            }
            elseif (in_array($last['outcome'],['partial','busy','skipped'],true)&&$spec['interval']!==null
                &&$completion===null&&$now>$taskEnabledAt+$spec['interval']+$spec['grace']) {
                $state='fault';$evidence=$taskEnabledAt+$spec['interval']+$spec['grace'];$reason='No successful scheduled completion recorded since activation';
            }
            // Partial, busy, skipped, disabled: daily report unless overdue.
        }
        $out[$key]=notification_observation($key,'persistent',$state,$evidence,$spec['label'].' — '.$reason);
    }
    return $out;
}
function notification_github_observations(array $snapshot): array {
    $out=[];
    if (($snapshot['connected']??false)!==true||($snapshot['stale']??false)===true) return $out;
    foreach(['deploy-hostinger-premium.yml','admin-hostinger-deploy.yml'] as $file) {
        $group=$snapshot['groups'][$file]??null;$latest=$group['latest']??null;
        if (!is_array($group)||($group['available']??false)!==true||!is_array($latest)||github_monitor_scope($latest)!=='deployment') continue;
        $stamp=strtotime($latest['updated_at']??$latest['created_at']);if ($stamp===false) continue;
        $label=github_monitor_catalog()[$file]['name'];$key='github:'.$file;
        if (in_array($latest['status'],['failure','timed_out','startup_failure'],true)) {
            $out[$key]=notification_observation($key,'persistent','fault',$stamp,$label.' — Deployment workflow failed; production upload not confirmed');
        } elseif ($latest['status']==='success') {
            $confirmed=$group['confirmed']??null;
            // A dry run, audit or IndexNow retry is not a confirmed recovery.
            if (is_array($confirmed)&&$confirmed['id']===$latest['id']&&$confirmed['attempt']===$latest['attempt']) {
                $out[$key]=notification_observation($key,'persistent','healthy',$stamp,$label.' — Actual deployment confirmed');
            }
        }
    }
    foreach(['dependency-security-audit.yml','published-security-headers.yml'] as $file){
        $group=$snapshot['groups'][$file]??null;$r=$group['latest']??null;
        if(!is_array($group)||($group['available']??false)!==true||!is_array($r)||($r['branch']??null)!=='main'
            ||!in_array($r['event']??null,['schedule','push','workflow_dispatch'],true))continue;
        $stamp=strtotime($r['updated_at']??$r['created_at']);if($stamp===false)continue;
        $key='github:'.$file;$label=github_monitor_catalog()[$file]['name'];
        if(in_array($r['status'],['failure','timed_out','startup_failure','action_required'],true))
            $out[$key]=notification_observation($key,'persistent','fault',$stamp,$label.' — Latest security workflow failed or requires action');
        elseif($r['status']==='success')
            $out[$key]=notification_observation($key,'persistent','healthy',$stamp,$label.' — Security workflow passed its configured policy');
    }
    return $out;
}
function notification_security_observations(array $state): array {
    $r=$state['report']??null;
    if(!is_array($r)||!in_array($state['status']??null,['failed','warning','healthy','unknown'],true)||!is_int($state['activation']??null)
        ||$r['at']<$state['activation']||($state['note']??null)!=='Latest recorded security observations')return [];
    $key='security:findings';
    if($r['counts']['fail']>0){
        $labels=security_check_labels();$names=[];
        foreach($r['checks'] as $id=>$c)if($c['status']==='fail')$names[]=$labels[$id];
        return [$key=>notification_observation($key,'persistent','fault',$r['at'],'Security audit — '.implode(', ',$names))];
    }
    if($r['counts']['unknown']===0)return [$key=>notification_observation($key,'persistent','healthy',$r['at'],'Security audit — No failed security checks in the latest complete observation')];
    return [];
}
function notification_collect(array $settings,int $now,string $private): array {
    $out=[];
    try {
        $pdo=db();$ok=(string)$pdo->query('SELECT 1')->fetchColumn()==='1';
    } catch (\Throwable $e) { $ok=false; }
    $out['database']=notification_observation('database','persistent',$ok?'healthy':'fault',$now,
        $ok?'Database connectivity restored':'Database connectivity check failed');
    if ($ok) {
        try {$out+=notification_task_observations(job_local_status($now),$now,$settings['enabled_at']);}
        catch (\Throwable $e) {} // no false recovery or invented task status
    }
    try {
        require_once __DIR__.'/AnalyticsScheduler.php';
        require_once __DIR__.'/AnalyticsClarity.php';
        $sources=analytics_schedule_config($private.'/analytics-schedule.json');
        if ($sources) {
            $providerHealth=analytics_health_read($private,$now);
            if ($providerHealth!==null) {
                // Filter out disabled reports without inventing recoveries.
                $current=analytics_health_prepare($providerHealth,$sources,clarity_enabled($private),$now);
                $providerHealth['streams']=array_intersect_key($providerHealth['streams'],$current['streams']);
                $out+=analytics_health_observations($providerHealth,$now,$settings['enabled_at']);
            }
        }
    } catch (\Throwable $e) {} // missing evidence never clears a provider incident
    try {
        $journal=technical_file_rows($private,'owner',$now,2);
        $out+=notification_application_observations($journal['rows'],$settings['enabled_at'],$now);
    } catch (\Throwable $e) {}
    try {
        require_once __DIR__.'/BackupHealth.php';
        $health=backup_health(dirname($private),config(),$now);
        foreach($health['checks'] as $name=>$check) {
            $key='backup:'.$name;
            $out[$key]=notification_observation($key,'persistent',$check['status'],$check['at'],'Backups — '.$check['note']);
        }
    } catch (\Throwable $e) {}
    try {
        require_once __DIR__.'/SecurityAuditState.php';
        $out+=notification_security_observations(security_current($private,$now));
    }catch(\Throwable $e){}
    try {$out+=notification_github_observations(github_recent_runs());}
    catch (\Throwable $e) {}
    return $out;
}
/** State contains only bounded incident keys, timestamps and result categories.
 * A changed activation resets prior deduplication state. */
function notification_new_state(int $activation): array {
    return ['v'=>1,'activation'=>$activation,'items'=>[],'last_delivery'=>null];
}
function notification_state_validate(array $state,int $activation,int $now): ?array {
    if (($state['v']??null)!==1||!is_int($state['activation']??null)||$state['activation']<1||$state['activation']>$now
        ||!is_array($state['items']??null)||count($state['items'])>NOTIFICATION_KEYS_LIMIT) return null;
    if ($state['activation']!==$activation) return notification_new_state($activation);
    $validResults=['pending','accepted','configuration','authorization','rate_limit','rejected','unconfirmed'];
    $items=[];
    foreach($state['items'] as $key=>$item) {
        if (!is_string($key)||!notification_key_allowed($key)||!is_array($item)||!is_bool($item['announced']??null)) return null;
        foreach(['fault_evidence','sent_evidence','attempted','accepted'] as $f) {
            if (!is_int($item[$f]??null)||$item[$f]<0||$item[$f]>$now+60) return null;
        }
        if (!in_array($item['result']??null,$validResults,true)) return null;
        $items[$key]=array_intersect_key($item,array_flip(['announced','fault_evidence','sent_evidence','attempted','accepted','result']));
    }
    $delivery=$state['last_delivery']??null;
    if ($delivery!==null) {
        if (!is_array($delivery)||!is_int($delivery['at']??null)||$delivery['at']<1||$delivery['at']>$now+60
            ||!in_array($delivery['result']??null,$validResults,true)||!is_int($delivery['count']??null)||$delivery['count']<1||$delivery['count']>NOTIFICATION_KEYS_LIMIT) return null;
        $delivery=['at'=>$delivery['at'],'result'=>$delivery['result'],'count'=>$delivery['count']];
    }
    return ['v'=>1,'activation'=>$activation,'items'=>$items,'last_delivery'=>$delivery];
}
function notification_default_item(): array {
    return ['announced'=>false,'fault_evidence'=>0,'sent_evidence'=>0,'attempted'=>0,'accepted'=>0,'result'=>'configuration'];
}
/** Pure planner: only explicit evidence can close a persistent incident.
 * Event alerts never generate unsupported recovery messages. */
function notification_plan(array $state,array $observations,array $settings,int $now): array {
    $actions=[];$repeat=$settings['interval_hours']*3600;
    if (!$settings['critical']) return ['state'=>$state,'actions'=>[]];
    foreach($observations as $key=>$o) {
        if (!notification_key_allowed($key)||!is_int($o['evidence']??null)||$o['evidence']<1||$o['evidence']>$now) continue;
        $item=$state['items'][$key]??notification_default_item();
        // After uncertain acceptance or an interrupted delivery, delay retries
        // for a full repeat interval; definite rejection can retry after 15m.
        $cooldown=in_array($item['result'],['pending','unconfirmed','accepted'],true)?$repeat:NOTIFICATION_RETRY_SECONDS;
        $ready=$item['attempted']===0||$now-$item['attempted']>=$cooldown;
        if ($o['status']==='fault') {
            if ($o['kind']==='event'&&$o['evidence']<=$settings['enabled_at']) continue;
            $item['fault_evidence']=max($item['fault_evidence'],$o['evidence']);
            $due=$o['kind']==='persistent'||$o['evidence']>$item['sent_evidence'];
            if ($ready&&$due) $actions[$key]=['type'=>'alert','evidence'=>$o['evidence'],'description'=>$o['description'],'kind'=>$o['kind']];
        } elseif ($o['status']==='healthy'&&$o['kind']==='persistent'&&$item['fault_evidence']>0&&$o['evidence']>=$item['fault_evidence']) {
            if (!$item['announced']||!$settings['recovery']) {
                // Only reset with positive evidence, not absence/unknown.
                $item=notification_default_item();
            } else {
                // Successful prior alert: recovery may go out immediately.
                // A failed recovery delivery still observes retry cooldown.
                $canRecover=$item['result']==='accepted'||$ready;
                if ($canRecover) $actions[$key]=['type'=>'recovery','evidence'=>$o['evidence'],'description'=>$o['description'],'kind'=>'persistent'];
            }
        }
        if ($item!==notification_default_item()||isset($actions[$key])) $state['items'][$key]=$item;
        else unset($state['items'][$key]);
    }
    return ['state'=>$state,'actions'=>$actions];
}
function notification_reserve(array $state,array $actions,int $now): array {
    foreach($actions as $key=>$action) {
        $state['items'][$key]['attempted']=$now;$state['items'][$key]['result']='pending';
    }
    $state['last_delivery']=['at'=>$now,'result'=>'pending','count'=>count($actions)];
    return $state;
}
function notification_complete(array $state,array $actions,string $result,int $now): array {
    if (!in_array($result,['accepted','configuration','authorization','rate_limit','rejected','unconfirmed'],true)) $result='unconfirmed';
    foreach($actions as $key=>$action) {
        $item=$state['items'][$key];$item['result']=$result;
        if ($result==='accepted') {
            if ($action['type']==='recovery') {unset($state['items'][$key]);continue;}
            $item['accepted']=$now;$item['sent_evidence']=max($item['sent_evidence'],$action['evidence']);
            $item['announced']=$action['kind']==='persistent';
        }
        $state['items'][$key]=$item;
    }
    $state['last_delivery']=['at'=>$now,'result'=>$result,'count'=>count($actions)];
    return $state;
}
function notification_message(array $actions,int $now): array {
    $alerts=count(array_filter($actions,static fn($a)=>$a['type']==='alert'));
    $recoveries=count($actions)-$alerts;
    $subject='Israel Taxi & Travel – '.($alerts?'System alert':'Recovery notice');
    $lines=['System notifications',job_time($now),''];
    if ($alerts) $lines[]=$alerts.' alert(s).';
    if ($recoveries) $lines[]=$recoveries.' confirmed recovery notice(s).';
    foreach($actions as $a) $lines[]="\n".($a['type']==='alert'?'ALERT: ':'RECOVERY: ').$a['description']."\nObserved: ".job_time($a['evidence']);
    $lines[]="\nAutomation & Logs: https://www.israel-taxi.com/admin/?page=jobs";
    $lines[]='A workflow failure or missing record does not by itself prove website downtime.';
    return [$subject,implode("\n",$lines)];
}
function notification_state_read(string $path,int $activation,int $now): ?array {
    if (is_link($path)) return null;
    if (!file_exists($path)) return notification_new_state($activation);
    if (!is_file($path)||!is_readable($path)) return null;
    $raw=@file_get_contents($path,false,null,0,NOTIFICATION_STATE_BYTES+1);
    if (!is_string($raw)||strlen($raw)>NOTIFICATION_STATE_BYTES) return null;
    try {$d=json_decode($raw,true,16,JSON_THROW_ON_ERROR);return is_array($d)?notification_state_validate($d,$activation,$now):null;}
    catch (\Throwable $e) {return null;}
}
function notification_state_write(string $path,array $state): bool {
    $dir=dirname($path);if (is_link($dir)||is_link($path)||!is_dir($dir)) return false;
    $mask=umask(0077);try {$tmp=@tempnam($dir,'.notification-');}finally{umask($mask);}
    if ($tmp===false) return false;
    try {
        $json=json_encode($state,JSON_THROW_ON_ERROR);
        return dirname($tmp)===$dir&&strlen($json)<=NOTIFICATION_STATE_BYTES&&@chmod($tmp,0600)
            &&@file_put_contents($tmp,$json)===strlen($json)&&!is_link($path)&&@rename($tmp,$path);
    } catch (\Throwable $e) {return false;}
    finally {if(is_file($tmp)) @unlink($tmp);}
}
/** The future CLI runner supplies explicit validated owner settings. A single
 * private lock covers read, observe, reserve, send and persist. No DB required
 * for deduplication or mail transport. Persist reservation BEFORE sending. */
function notification_tick(string $private,array $rawSettings,array $mailConfig,int $now,?callable $collect=null,?callable $send=null): array {
    $settings=notification_settings($rawSettings,$now);
    if ($settings===null||!$settings['critical']) return ['status'=>'disabled','count'=>0];
    if (notification_mail_config($mailConfig)===null) return ['status'=>'configuration','count'=>0];
    if (!is_dir($private)||is_link($private)) return ['status'=>'storage','count'=>0];
    $path=$private.'/notification-state.json';$lockPath=$private.'/notification.lock';
    if (is_link($lockPath)) return ['status'=>'storage','count'=>0];
    $mask=umask(0077);try {$lock=@fopen($lockPath,'c');}finally{umask($mask);}
    if (!$lock) return ['status'=>'storage','count'=>0];
    try {
        if (!flock($lock,LOCK_EX|LOCK_NB)) return ['status'=>'busy','count'=>0];
        $state=notification_state_read($path,$settings['enabled_at'],$now);
        if ($state===null) return ['status'=>'storage','count'=>0];
        $collect??=__NAMESPACE__.'\\notification_collect';$send??=__NAMESPACE__.'\\notification_mail_send';
        $observed=$collect($settings,$now,$private);
        $plan=notification_plan($state,$observed,$settings,$now);$state=$plan['state'];$actions=$plan['actions'];
        if (!$actions) {
            return ['status'=>notification_state_write($path,$state)?'idle':'storage','count'=>0];
        }
        $state=notification_reserve($state,$actions,$now);
        if (!notification_state_write($path,$state)) return ['status'=>'storage','count'=>0];
        [$subject,$body]=notification_message($actions,$now);
        try {$result=$send($mailConfig,$settings['recipient'],$subject,$body,$actions);}
        catch (\Throwable $e) {$result='unconfirmed';}
        if (!is_string($result)) $result='unconfirmed';
        $state=notification_complete($state,$actions,$result,$now);
        if (!notification_state_write($path,$state)) return ['status'=>'storage_after_attempt','count'=>count($actions)];
        return ['status'=>$state['last_delivery']['result'],'count'=>count($actions)];
    } catch (\Throwable $e) {return ['status'=>'internal','count'=>0];}
    finally {flock($lock,LOCK_UN);fclose($lock);}
}

