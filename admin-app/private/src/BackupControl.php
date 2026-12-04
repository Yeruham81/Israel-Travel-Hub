<?php
declare(strict_types=1);
namespace ITH\Admin;
require_once __DIR__.'/BackupStorage.php';

function backup_manual_allowed(array $user): bool { return ($user['role']??null)==='owner'; }
function backup_verify_allowed(array $user): bool { return in_array($user['role']??null,['owner','admin'],true); }
function backup_valid_id(mixed $id): bool { return is_string($id)&&preg_match('/^db-\d{8}T\d{6}Z-[A-Za-z0-9]{12}$/D',$id)===1; }

// Common file locking with the shell runner. No pathname from the browser.
function backup_open_lock(string $root,string $name,bool $create=false) {
    backup_safe_stat($root,0700,true);
    if (realpath($root)!==$root||!in_array($name,['.lock','backup-manual.lock'],true)) throw new \RuntimeException('Unsafe lock');
    $path=$root.'/'.$name;
    if ($create&&!file_exists($path)&&!is_link($path)) {
        $old=umask(0077);
        try { $new=@fopen($path,'x'); if($new) fclose($new); } finally { umask($old); }
    }
    $s=backup_safe_stat($path,0600,false);
    if($s['uid']!==fileowner($root)) throw new \RuntimeException('Unsafe lock owner');
    $f=@fopen($path,'r+');
    $actual=$f?fstat($f):false;
    if(!$actual||$actual['ino']!==$s['ino']||$actual['dev']!==$s['dev']||!flock($f,LOCK_EX|LOCK_NB)) {
        if($f) fclose($f);
        throw new \RuntimeException('Backup operation busy or unavailable');
    }
    return $f;
}
function backup_manual_state(string $private): ?array {
    backup_safe_stat($private,0700,true);
    if(realpath($private)!==$private) throw new \RuntimeException('Unsafe private state');
    $path=$private.'/backup-manual.json';
    if(!file_exists($path)&&!is_link($path)) return null;
    $s=backup_safe_stat($path,0600,false);
    if($s['uid']!==fileowner($private)||$s['size']>4096) throw new \RuntimeException('Invalid request state');
    $r=json_decode((string)file_get_contents($path),true,16,JSON_THROW_ON_ERROR);
    if(!is_array($r)||!is_string($r['request']??null)||!preg_match('/^[a-f0-9]{32}$/D',$r['request'])
        ||!is_int($r['actor']??null)||$r['actor']<1||!is_int($r['requested']??null)
        ||!is_int($r['updated']??null)||!in_array($r['status']??null,['queued','running','success','partial','failed','interrupted'],true)
        ||(isset($r['backup_id'])&&!backup_valid_id($r['backup_id']))) throw new \RuntimeException('Invalid request state');
    return $r;
}
function backup_atomic_json(string $directory,string $name,array $value): void {
    if(!in_array($name,['backup-manual.json','manifest.json'],true)) throw new \RuntimeException('Unsafe state name');
    backup_safe_stat($directory,0700,true);
    if(realpath($directory)!==$directory) throw new \RuntimeException('Unsafe state directory');
    $path=$directory.'/'.$name;
    if(file_exists($path)||is_link($path)) backup_safe_stat($path,0600,false);
    $tmp=$directory.'/.backup-write-'.bin2hex(random_bytes(12));
    $old=umask(0077);
    try {
        $json=json_encode($value,JSON_THROW_ON_ERROR|JSON_PRETTY_PRINT)."\n";
        $f=fopen($tmp,'x');
        if(!$f) throw new \RuntimeException('Cannot write state');
        try { if(fwrite($f,$json)!==strlen($json)||!fflush($f)) throw new \RuntimeException('Cannot write state'); }
        finally { fclose($f); }
        if(!rename($tmp,$path)) throw new \RuntimeException('Cannot publish state');
    } finally { umask($old); if(is_file($tmp)&&!is_link($tmp)) unlink($tmp); }
}
function backup_manual_request(string $private,int $actor): array {
    if($actor<1) throw new \RuntimeException('Invalid actor');
    $lock=backup_open_lock($private,'backup-manual.lock',true);
    try {
        $prior=backup_manual_state($private);
        if($prior&&in_array($prior['status'],['queued','running'],true)) throw new \RuntimeException('A manual backup request is already pending');
        if($prior&&time()-$prior['requested']<300) throw new \RuntimeException('Manual requests are limited to one per five minutes');
        $state=['request'=>bin2hex(random_bytes(16)),'actor'=>$actor,'requested'=>time(),'updated'=>time(),'status'=>'queued'];
        backup_atomic_json($private,'backup-manual.json',$state);
        return $state;
    } finally { fclose($lock); }
}

// Worker holds the queue lock across claim, dump and completion. Interrupted
// jobs are never silently retried: a new explicit request is required.
function backup_worker_claim(string $private): ?array {
    $state=backup_manual_state($private);
    if(!$state) return null;
    if($state['status']==='running') {
        $state['status']='interrupted';$state['updated']=time();
        backup_atomic_json($private,'backup-manual.json',$state);
        return null;
    }
    if($state['status']!=='queued') return null;
    $state['status']='running';$state['updated']=time();
    backup_atomic_json($private,'backup-manual.json',$state);
    return $state;
}
function backup_worker_finish(string $private,string $request,string $status,?string $id): array {
    $state=backup_manual_state($private);
    if(!$state||$state['status']!=='running'||!hash_equals($state['request'],$request)
        ||!in_array($status,['success','partial','failed'],true)
        ||(($status!=='failed')!==backup_valid_id($id))) throw new \RuntimeException('Invalid worker result');
    if($id!==null) {
        $found=false;
        foreach(backup_inventory(dirname($private).'/private-admin-db-backups')['rows'] as $row)
            if($row['id']===$id&&$row['kind']==='manual') $found=true;
        if(!$found) throw new \RuntimeException('Published backup unavailable');
        $state['backup_id']=$id;
    }
    $state['status']=$status;$state['updated']=time();
    backup_atomic_json($private,'backup-manual.json',$state);
    return $state;
}
