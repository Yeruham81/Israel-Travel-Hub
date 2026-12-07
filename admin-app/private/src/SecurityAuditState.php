<?php
declare(strict_types=1);
namespace ITH\Admin;
require_once __DIR__.'/SecurityAudit.php';
require_once __DIR__.'/BackupStorage.php';

const SECURITY_STATE_FILES=['enabled','request','scheduled','latest'];
const SECURITY_REPORT_MAX_AGE=97200;
function security_check_labels(): array {
    return [
        'public_scan'=>'Public file scan','public_required_files'=>'Required public files','public_sensitive_entries'=>'Sensitive public entries',
        'public_world_writable'=>'World-writable entries','public_symlinks'=>'Public symbolic links','public_special_entries'=>'Special filesystem entries',
        'public_php_inventory'=>'Public PHP inventory','public_unexpected_php'=>'Unexpected public PHP files','private_admin'=>'Private admin directory','private_database_backups'=>'Private database backups',
        'private_admin_config'=>'Private admin configuration','private_site_config'=>'Private site configuration',
        'php_cli_version'=>'PHP CLI version','php_cli_extensions'=>'PHP CLI extensions','database_connection'=>'Database connection',
        'authentication_events_24h'=>'Recorded authentication events (24h)','http_home_https'=>'Homepage TLS','http_home_headers'=>'Homepage security headers',
        'http_home_response'=>'Homepage HTTP status','http_home_certificate'=>'TLS certificate lifetime (days)','http_home_hsts'=>'Homepage HSTS',
        'http_quote_https'=>'Quote API TLS','http_quote_headers'=>'Quote API headers','http_quote_response'=>'Quote API HTTP status',
        'http_admin_https'=>'Admin TLS','http_admin_headers'=>'Admin security headers','http_admin_response'=>'Admin HTTP status',
        'http_admin_session_cookie'=>'Admin session cookie attributes','http_admin_noindex'=>'Admin noindex','http_upgrade'=>'HTTP to HTTPS redirect',
        'php_cli_url_include'=>'PHP CLI allow_url_include','database_global_privileges'=>'Database global grants review','database_local_infile'=>'Database local_infile',
    ];
}
function security_state_root(string $private): array {
    $s=backup_safe_stat($private,0700,true);
    if(realpath($private)!==$private)throw new \RuntimeException('Security storage unavailable.');
    return $s;
}
function security_state_path(string $private,string $name): string {
    if(!in_array($name,SECURITY_STATE_FILES,true))throw new \RuntimeException('Invalid security state.');
    return $private.'/security-audit-'.$name.'.json';
}
function security_state_read(string $private,string $name): ?array {
    $owner=security_state_root($private)['uid'];$path=security_state_path($private,$name);
    clearstatcache(true,$path);
    if(!file_exists($path)&&!is_link($path))return null;
    $s=backup_safe_stat($path,0600,false);
    if($s['uid']!==$owner||$s['size']>32768)throw new \RuntimeException('Invalid security state.');
    $raw=@file_get_contents($path,false,null,0,32769);
    if(!is_string($raw)||strlen($raw)>32768)throw new \RuntimeException('Invalid security state.');
    $r=json_decode($raw,true,10,JSON_THROW_ON_ERROR);
    if(!is_array($r)||($r['v']??null)!==1)throw new \RuntimeException('Invalid security state.');
    return $r;
}
function security_state_write(string $private,string $name,array $value): void {
    $owner=security_state_root($private)['uid'];$path=security_state_path($private,$name);
    if(file_exists($path)||is_link($path))if(backup_safe_stat($path,0600,false)['uid']!==$owner)throw new \RuntimeException('Invalid security state.');
    $raw=json_encode(['v'=>1]+$value,JSON_THROW_ON_ERROR);
    if(strlen($raw)>32768)throw new \RuntimeException('Invalid security state.');
    $tmp=$private.'/.security-audit-'.bin2hex(random_bytes(12));
    $old=umask(0077);
    try{
        $f=@fopen($tmp,'x');
        if(!$f)throw new \RuntimeException('Security state unavailable.');
        try{if(fwrite($f,$raw)!==strlen($raw)||!fflush($f))throw new \RuntimeException('Security state unavailable.');}
        finally{fclose($f);}
        if(!rename($tmp,$path))throw new \RuntimeException('Security state unavailable.');
    }finally{umask($old);if(is_file($tmp)&&!is_link($tmp))unlink($tmp);}
}
function security_lock(string $private) {
    $owner=security_state_root($private)['uid'];$path=$private.'/security-audit.lock';
    if(!file_exists($path)&&!is_link($path)){
        $old=umask(0077);try{$f=@fopen($path,'x');if($f)fclose($f);}finally{umask($old);}
    }
    $s=backup_safe_stat($path,0600,false);
    if($s['uid']!==$owner)throw new \RuntimeException('Security lock unavailable.');
    $f=@fopen($path,'r+');$actual=$f?fstat($f):false;
    if(!$actual||$actual['ino']!==$s['ino']||$actual['dev']!==$s['dev']){if($f)fclose($f);throw new \RuntimeException('Security lock unavailable.');}
    if(!flock($f,LOCK_EX|LOCK_NB)){fclose($f);return null;}
    return $f;
}
function security_activation(string $private,int $now): ?int {
    $r=security_state_read($private,'enabled');
    if($r===null)return null;
    if(!is_bool($r['enabled']??null)||!is_int($r['at']??null)||$r['at']<1||$r['at']>$now+60)
        throw new \RuntimeException('Invalid security activation.');
    return $r['enabled']?$r['at']:null;
}
function security_set_enabled(string $private,bool $enabled,int $now): void {
    $lock=security_lock($private);
    if(!$lock)throw new \RuntimeException('Security audit busy.');
    try{
        $old=security_activation($private,$now);
        if($enabled&&$old!==null)return;
        security_state_write($private,'enabled',['enabled'=>$enabled,'at'=>$now]);
    }finally{fclose($lock);}
}
function security_request_read(string $private,int $now): ?array {
    $r=security_state_read($private,'request');
    if($r===null)return null;
    if(!is_string($r['id']??null)||!preg_match('/^[a-f0-9]{32}$/D',$r['id'])||!is_int($r['actor']??null)||$r['actor']<1
        ||!is_int($r['requested']??null)||$r['requested']<1||$r['requested']>$now+60||!is_int($r['updated']??null)
        ||$r['updated']<$r['requested']||$r['updated']>$now+60||!in_array($r['status']??null,['queued','running','completed','failed','interrupted'],true))
        throw new \RuntimeException('Invalid security request.');
    return $r;
}
function security_request(string $private,int $actor,int $now): array {
    if($actor<1)throw new \RuntimeException('Invalid security request.');
    $lock=security_lock($private);
    if(!$lock)throw new \RuntimeException('Security audit busy.');
    try{
        $activation=security_activation($private,$now);
        if($activation===null)throw new \RuntimeException('Security audit not enabled.');
        $old=security_request_read($private,$now);
        if($old&&$old['requested']>=$activation&&(in_array($old['status'],['queued','running'],true)&&$now-$old['updated']<900||$now-$old['requested']<300))
            throw new \RuntimeException('A security audit is pending or was requested recently.');
        $r=['id'=>bin2hex(random_bytes(16)),'actor'=>$actor,'requested'=>$now,'updated'=>$now,'status'=>'queued'];
        security_state_write($private,'request',$r);return $r;
    }finally{fclose($lock);}
}
function security_report_validate(array $r,int $now): ?array {
    if(($r['v']??null)!==1||!is_int($r['at']??null)||$r['at']<1||$r['at']>$now+60
        ||!in_array($r['mode']??null,['manual','scheduled'],true)||!is_array($r['checks']??null))return null;
    $labels=security_check_labels();
    if(count($r['checks'])!==count($labels)||array_diff_key($labels,$r['checks']))return null;
    $checks=[];
    foreach($labels as $key=>$unused){
        $c=$r['checks'][$key];
        if(!is_array($c)||!in_array($c['status']??null,['pass','info','warning','fail','unknown'],true)||!is_int($c['count']??null)||$c['count']<0||$c['count']>1000000000)return null;
        $checks[$key]=security_audit_check($c['status'],$c['count']);
    }
    return ['v'=>1,'at'=>$r['at'],'mode'=>$r['mode'],'checks'=>$checks]+security_audit_summary($checks);
}
function security_latest(string $private,int $now): ?array {
    $r=security_state_read($private,'latest');
    if($r===null)return null;
    $validated=security_report_validate($r,$now);
    if($validated===null){
        // A pre-simplification snapshot cannot establish current health. Wait for a new scan.
        $obsolete=['integrity_static','integrity_admin','integrity_legacy','integrity_unexpected_executables','integrity_unmanaged_public_files'];
        $oldKeys=array_diff(array_keys(security_check_labels()),['public_unexpected_php']);
        $expected=array_merge($oldKeys,$obsolete);
        if(is_array($r['checks']??null)&&count($r['checks'])===count($expected)&&!array_diff($expected,array_keys($r['checks'])))return null;
        throw new \RuntimeException('Invalid security report.');
    }
    return $validated;
}
function security_current(string $private,int $now): array {
    $out=['activation'=>null,'report'=>null,'request'=>null,'status'=>'not_configured','note'=>'Not enabled'];
    try{
        $out['activation']=security_activation($private,$now);
        if($out['activation']===null)return $out;
        $out['request']=security_request_read($private,$now);
        if($out['request']&&$out['request']['requested']<$out['activation'])$out['request']=null;
        $out['report']=security_latest($private,$now);
        $r=$out['report'];
        if(!$r||$r['at']<$out['activation']||$now-$r['at']>SECURITY_REPORT_MAX_AGE)
            return array_replace($out,['status'=>'unknown','note'=>'No fresh security result']);
        return array_replace($out,['status'=>match($r['status']){'fail'=>'failed','warning'=>'warning','unknown'=>'unknown',default=>'healthy'},'note'=>'Latest recorded security observations']);
    }catch(\Throwable $e){return array_replace($out,['status'=>'unknown','note'=>'Private security state unavailable']);}
}
function security_due_mode(string $private,int $now,int $activation): ?string {
    $scheduled=security_state_read($private,'scheduled');
    if($scheduled!==null&&(!is_int($scheduled['at']??null)||$scheduled['at']<1||$scheduled['at']>$now+60))
        throw new \RuntimeException('Invalid security schedule state.');
    // At most one scheduled attempt per UTC day, starting at 05:00 UTC.
    if((int)gmdate('G',$now)>=5&&(!$scheduled||$scheduled['at']<$activation||gmdate('Y-m-d',$scheduled['at'])!==gmdate('Y-m-d',$now)))return 'scheduled';
    $request=security_request_read($private,$now);
    if($request&&$request['requested']>=$activation&&$request['status']==='queued')return 'manual';
    return null;
}
function security_tick(string $private,int $now,?callable $scan=null,?callable $record=null): string {
    if(security_activation($private,$now)===null)return 'disabled';
    $lock=security_lock($private);
    if(!$lock)return 'busy';
    try{
        $activation=security_activation($private,$now);
        if($activation===null)return 'disabled';
        $request=security_request_read($private,$now);
        if($request&&$request['status']==='running'){
            $request['status']='interrupted';$request['updated']=$now;security_state_write($private,'request',$request);
        }
        $mode=security_due_mode($private,$now,$activation);
        if($mode===null)return 'idle';
        if($mode==='scheduled')security_state_write($private,'scheduled',['at'=>$now]);
        else{
            $request['status']='running';$request['updated']=$now;security_state_write($private,'request',$request);
        }
        require_once __DIR__.'/JobMonitor.php';
        $record??=static function(string $event,string $mode,?array $run,array $metrics=[]):?array {
            if($event==='begin')return job_begin('security-audit',$mode);
            job_finish($run,$event,$metrics);return null;
        };
        $scan??=__NAMESPACE__.'\\security_audit_local';
        $run=$record('begin',$mode,null);
        try{
            $raw=$scan(dirname($private));
            $finished=max($now,time());
            $r=security_report_validate(['v'=>1,'at'=>$finished,'mode'=>$mode,'checks'=>$raw['checks']??null],$finished);
            if($r===null)throw new \RuntimeException('Invalid security audit result.');
            security_state_write($private,'latest',$r);
            $record('success',$mode,$run,['checked'=>count($r['checks']),'security_pass'=>$r['counts']['pass'],'security_fail'=>$r['counts']['fail'],'security_warning'=>$r['counts']['warning'],'security_unknown'=>$r['counts']['unknown']]);
            if($mode==='manual'){$request['status']='completed';$request['updated']=$finished;security_state_write($private,'request',$request);}
            return 'completed';
        }catch(\Throwable $e){
            $record('failure',$mode,$run,['reason'=>'internal']);
            if($mode==='manual'){$request['status']='failed';$request['updated']=max($now,time());security_state_write($private,'request',$request);}
            return 'failed';
        }
    }finally{fclose($lock);}
}
