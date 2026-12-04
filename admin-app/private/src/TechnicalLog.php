<?php
declare(strict_types=1);
namespace ITH\Admin;

// Only fixed codes are accepted. No exception text, URLs, request IDs, payloads,
// credentials, account names, remote response bodies or visitor identifiers.
function technical_catalog(): array {
    return [
        'admin_database'=>['Administration','error','Database operation failed',false],
        'admin_controller'=>['Administration','error','Unexpected application error',false],
        'audit_unavailable'=>['Administration','warning','Audit record could not be stored',false],
        'consent_storage'=>['Cookie consent','error','Consent ledger unavailable',false],
        'inbox_storage'=>['Messages','warning','Message archive unavailable; email delivery may continue',false],
        'inbox_delivery_update'=>['Messages','warning','Delivery status could not be recorded',false],
        'brevo_timeout'=>['Email delivery','error','Email provider request timed out',false],
        'brevo_network'=>['Email delivery','error','Email provider connection failed',false],
        'brevo_auth'=>['Email delivery','error','Email provider authorization failed',false],
        'brevo_rate_limit'=>['Email delivery','warning','Email provider rate limit',false],
        'brevo_provider'=>['Email delivery','error','Email provider error or rejection',false],
        'brevo_unconfirmed'=>['Email delivery','warning','Email provider acceptance not confirmed',false],
        'seo_queries'=>['SEO / Search Console','error','Search query refresh failed',true],
        'seo_inspection'=>['SEO / Search Console','error','Manual inspection refresh failed',true],
        'seo_report'=>['SEO / Search Console','error','Page report refresh failed',true],
        'seo_report_partial'=>['SEO / Search Console','warning','Page report refreshed with incomplete comparison or sitemap status',true],
        'analytics_refresh'=>['Reporting','error','Manual reporting refresh could not be completed',true],
        'backup_execution'=>['Backups','error','Database backup execution failed or was incomplete',false],
        'backup_integrity'=>['Backups','error','Backup checksum verification failed',false],
        'job_record'=>['Automation','warning','Task monitoring record unavailable',false],
        'fare_publication_request'=>['Fares','error','GitHub fare publication request was not confirmed',false],
        'github_connection'=>['GitHub Actions','warning','Workflow metadata refresh failed',false],
    ];
}
function technical_brevo_code(array $result): ?string {
    if (($result['accepted']??false)===true) return null;
    return match($result['error']??null) {
        'BREVO_TIMEOUT'=>'brevo_timeout','BREVO_NETWORK','BREVO_REDIRECT'=>'brevo_network',
        'BREVO_UNAUTHORIZED','BREVO_FORBIDDEN'=>'brevo_auth','BREVO_RATE_LIMIT'=>'brevo_rate_limit',
        'BREVO_RUNTIME','BREVO_PROVIDER','BREVO_REJECTED','BREVO_SENDER','BREVO_RESPONSE'=>'brevo_provider',
        default=>'brevo_unconfirmed',
    };
}
function technical_read_day(string $file,string $day): ?array {
    if (is_link($file)||!is_file($file)||!is_readable($file)) return null;
    $raw=@file_get_contents($file,false,null,0,65537);
    if (!is_string($raw)||strlen($raw)>65536) return null;
    try { $d=json_decode($raw,true,8,JSON_THROW_ON_ERROR); } catch (\Throwable $e) { return null; }
    if (!is_array($d)||($d['v']??null)!==1||($d['day']??null)!==$day||!is_array($d['events']??null)) return null;
    $catalog=technical_catalog();$out=[];
    foreach($d['events'] as $code=>$row) {
        if (!isset($catalog[$code])||!is_array($row)) continue;
        $first=$row['first']??null;$last=$row['last']??null;$count=$row['count']??null;
        if (!is_int($first)||!is_int($last)||!is_int($count)||$count<1||$count>1000000000||$first>$last
            ||gmdate('Y-m-d',$first)!==$day||gmdate('Y-m-d',$last)!==$day) return null;
        $out[$code]=['first'=>$first,'last'=>$last,'count'=>$count];
    }
    return $out;
}
/** Atomic daily aggregates with a nonblocking private lock. Best effort: logging
 * never changes delivery, consent, or admin response semantics. */
function technical_record(string $code,?string $private=null,?int $now=null): bool {
    if (!isset(technical_catalog()[$code])) return false;
    $private??=dirname(__DIR__);$now??=time();
    $dir=$private.'/technical-events';
    if (is_link($private)||!is_dir($private)||is_link($dir)) return false;
    if (!is_dir($dir)&&!@mkdir($dir,0700)&&!is_dir($dir)) return false;
    if (is_link($dir)) return false;
    $day=gmdate('Y-m-d',$now);$file=$dir.'/'.$day.'.json';$lockPath=$dir.'/.lock';
    if (is_link($file)||is_link($lockPath)) return false;
    $mask=umask(0077);try { $lock=@fopen($lockPath,'c'); } finally { umask($mask); }
    if (!$lock) return false;
    try {
        if (!flock($lock,LOCK_EX|LOCK_NB)) return false;
        if (is_link($file)) return false;
        $events=technical_read_day($file,$day);
        if ($events===null&&file_exists($file)) return false;
        $events??=[];$old=$events[$code]??['first'=>$now,'last'=>$now,'count'=>0];
        $events[$code]=['first'=>min($old['first'],$now),'last'=>max($old['last'],$now),'count'=>min(1000000000,$old['count']+1)];
        $json=json_encode(['v'=>1,'day'=>$day,'events'=>$events],JSON_THROW_ON_ERROR);
        $tmp=@tempnam($dir,'.event-');if ($tmp===false) return false;
        try {
            return dirname($tmp)===$dir&&@chmod($tmp,0600)&&@file_put_contents($tmp,$json)===strlen($json)&&!is_link($file)&&@rename($tmp,$file);
        } finally { if (is_file($tmp)) @unlink($tmp); }
    } catch (\Throwable $e) { return false; }
    finally { flock($lock,LOCK_UN);fclose($lock); }
}
/** Normalized daily groups; no arbitrary paths from the request. */
function technical_file_rows(string $private,string $role,int $now,int $days=30): array {
    $days=max(1,min(365,$days));$dir=$private.'/technical-events';$rows=[];$unreadable=0;
    if (is_link($dir)) return ['rows'=>[],'unreadable'=>1];
    $catalog=technical_catalog();
    for($i=0;$i<$days;$i++) {
        $day=gmdate('Y-m-d',$now-$i*86400);$file=$dir.'/'.$day.'.json';
        if (!file_exists($file)&&!is_link($file)) continue;
        $events=technical_read_day($file,$day);
        if ($events===null) {$unreadable++;continue;}
        foreach($events as $code=>$e) {
            [$component,$severity,$message,$owner]=$catalog[$code];
            if ($owner&&$role!=='owner') continue;
            $rows[]=['day'=>$day,'source'=>'Application','component'=>$component,'severity'=>$severity,'code'=>$code,'message'=>$message]+$e;
        }
    }
    return ['rows'=>$rows,'unreadable'=>$unreadable];
}
function technical_add_group(array &$groups,array $row): void {
    $key=$row['day'].'|'.$row['source'].'|'.$row['code'];
    if (!isset($groups[$key])) {$groups[$key]=$row;return;}
    $groups[$key]['count']+=$row['count'];
    $groups[$key]['first']=min($groups[$key]['first'],$row['first']);
    $groups[$key]['last']=max($groups[$key]['last'],$row['last']);
}
function technical_job_rows(array $records,int $now): array {
    $groups=[];$catalog=job_catalog();
    foreach($records as $r) {
        $key=$r['job_name']??'';if (!isset($catalog[$key])) continue;
        $d=job_decode($r);if ($d===null) continue;
        $outcome=$d['outcome'];
        if ($outcome==='running'&&$now-$d['started']>$catalog[$key]['runtime']) $outcome='interrupted';
        if (!in_array($outcome,['failure','partial','interrupted'],true)) continue;
        $at=$d['finished']??$d['started'];
        technical_add_group($groups,['day'=>gmdate('Y-m-d',$at),'source'=>'Task history','component'=>$catalog[$key]['label'],'severity'=>$outcome==='failure'?'error':'warning',
            'code'=>$key.'_'.$outcome,'message'=>match($outcome){'failure'=>'Task failed','partial'=>'Task reported partial success','interrupted'=>'Task has no completion record'},
            'first'=>$at,'last'=>$at,'count'=>1]);
    }
    return array_values($groups);
}
function technical_provider_category($code): string {
    if (is_string($code)&&preg_match('/^http_[1-5][0-9]{2}$/D',$code)) return $code;
    return in_array($code,['transport','invalid_response','configuration','internal'],true)?$code:'internal';
}
function technical_provider_rows(array $records): array {
    $groups=[];
    $labels=['ga4'=>'Google Analytics 4','gsc'=>'Google Search Console','bing'=>'Bing Webmaster Tools','tp-stats'=>'Travelpayouts statistics','tp-finance'=>'Travelpayouts finance','tp-payouts'=>'Travelpayouts payouts','awin-performance'=>'Awin performance','awin-transactions'=>'Awin transactions','cj'=>'CJ Affiliate'];
    foreach($records as $r) {
        $source=$r['source']??'';if (!isset($labels[$source])) continue;
        $first=job_stamp($r['first_at']??null);$last=job_stamp($r['last_at']??null);$count=(int)($r['n']??0);
        if ($first===null||$last===null||$last<$first||$count<1) continue;
        $code=technical_provider_category($r['error_code']??null);
        technical_add_group($groups,['day'=>gmdate('Y-m-d',$last),'source'=>'Provider history','component'=>$labels[$source],'severity'=>$code==='http_429'?'warning':'error','code'=>$source.'_'.$code,
            'message'=>str_starts_with($code,'http_')?'Provider returned HTTP '.substr($code,5):ucfirst(str_replace('_',' ',$code)),
            'first'=>$first,'last'=>$last,'count'=>$count]);
    }
    return array_values($groups);
}
function technical_log_rows(array $user,int $now,int $days=30): array {
    if (!role_allows((string)$user['role'],'jobs')) throw new \RuntimeException('Access denied.');
    require_once __DIR__.'/JobMonitor.php';
    $days=max(1,min(365,$days));$role=(string)$user['role'];$base=technical_file_rows(dirname(__DIR__),$role,$now,$days);
    $rows=$base['rows'];$warnings=[];
    if ($base['unreadable']) $warnings[]='Some private journal dates could not be read.';
    $from=gmdate('Y-m-d 00:00:00',$now-($days-1)*86400);
    try {
        $records=query_all("SELECT job_name,status,details,observed_at FROM admin_job_events WHERE observed_at>=? AND status IN ('failure','unknown','running') ORDER BY observed_at DESC,id DESC LIMIT 5001",[$from]);
        if(count($records)>5000) {$warnings[]='Task incident history is limited to 5,000 recent records.';array_pop($records);}
        $rows=array_merge($rows,technical_job_rows($records,$now));
    } catch (\Throwable $e) { $warnings[]='Task incident history unavailable.'; }
    if($role==='owner') {
        try {
            $records=query_all("SELECT source,error_code,MIN(finished_at) AS first_at,MAX(finished_at) AS last_at,COUNT(*) AS n FROM admin_analytics_runs WHERE status='failed' AND finished_at>=? GROUP BY source,error_code,DATE(finished_at)",[$from]);
            $rows=array_merge($rows,technical_provider_rows($records));
        } catch (\Throwable $e) { $warnings[]='Provider incident history unavailable.'; }
    }
    usort($rows,static fn($a,$b)=>[$b['last'],$b['source'],$b['code']]<=>[$a['last'],$a['source'],$a['code']]);
    return ['rows'=>$rows,'warnings'=>$warnings,'days'=>$days];
}
