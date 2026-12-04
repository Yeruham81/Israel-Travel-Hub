<?php
declare(strict_types=1);
namespace ITH\Admin;
require_once __DIR__.'/BackupControl.php';

function backup_find_row(string $root,mixed $id): array {
    if(!backup_valid_id($id)) throw new \RuntimeException('Invalid backup identifier');
    foreach(backup_inventory($root)['rows'] as $row) if($row['id']===$id) return $row;
    throw new \RuntimeException('Backup not available');
}
function backup_verify_record(string $root,array $row): bool {
    $valid=backup_integrity($root,$row);
    $dir=$root.'/'.$row['id'];
    $manifest=json_decode((string)file_get_contents($dir.'/manifest.json'),true,16,JSON_THROW_ON_ERROR);
    $manifest['verified_at']=gmdate('Y-m-d\TH:i:s\Z');
    $manifest['verification']=$valid?'passed':'failed';
    backup_atomic_json($dir,'manifest.json',$manifest);
    return $valid;
}
function backup_delete_manual(string $root,array $row): void {
    if($row['kind']!=='manual') throw new \RuntimeException('Only manual backups may be deleted here');
    $inventory=backup_inventory($root);
    if($inventory['unknown']>0) throw new \RuntimeException('Unrecognized backup entries require review');
    $other=false;
    foreach($inventory['rows'] as $candidate)
        if($candidate['id']!==$row['id']&&backup_integrity($root,$candidate)){ $other=true;break; }
    if(!$other) throw new \RuntimeException('At least one other checksum-valid backup must remain');
    $dir=$root.'/'.$row['id'];
    if(scandir($dir)!==['.','..','database.sql.gz','manifest.json']) throw new \RuntimeException('Backup changed');
    backup_safe_stat($dir.'/manifest.json',0600,false);
    backup_safe_stat($dir.'/database.sql.gz',0600,false);
    $trash=$root.'/.prune-'.$row['id'];
    if(file_exists($trash)||is_link($trash)||!rename($dir,$trash)) throw new \RuntimeException('Cannot isolate backup');
    if(!unlink($trash.'/database.sql.gz')||!unlink($trash.'/manifest.json')||!rmdir($trash))
        throw new \RuntimeException('Deletion incomplete; private storage requires review');
}
function backup_download_stream(string $root,array $row,int $actor): never {
    $path=$root.'/'.$row['id'].'/database.sql.gz';
    $s=backup_safe_stat($path,0600,false);
    $f=fopen($path,'rb');
    if(!$f) throw new \RuntimeException('Backup unavailable');
    try {
        $actual=fstat($f);
        if(!$actual||$actual['ino']!==$s['ino']||$actual['dev']!==$s['dev']||$actual['size']!==$row['bytes'])
            throw new \RuntimeException('Backup changed');
        $hash=hash_init('sha256');
        if(hash_update_stream($hash,$f)!==$row['bytes']||!hash_equals($row['sha256'],hash_final($hash))||!rewind($f))
            throw new \RuntimeException('Checksum verification failed');
        // For sensitive export, fail closed when audit recording is unavailable.
        audit($actor,'backup_download','backups',$row['id'],['status'=>'started']);
        session_write_close();
        while(ob_get_level()>0) { if(!@ob_end_clean()) break; }
        header('Content-Type: application/gzip');
        header('Content-Disposition: attachment; filename="'.$row['id'].'.sql.gz"');
        header('Content-Length: '.$row['bytes']);
        header('Cache-Control: private, no-store, max-age=0');
        header('X-Content-Type-Options: nosniff');
        header('X-Accel-Buffering: no');
        fpassthru($f);
    } finally { fclose($f); }
    exit;
}
function backup_handle_action(array $user,string $action): never {
    assert_post_csrf();
    require_permission($user,'backups');
    $allowed=$action==='backup_verify'?backup_verify_allowed($user):backup_manual_allowed($user);
    if(!$allowed) {
        audit_access_denied($user,'backups');http_response_code(403);
        throw new \RuntimeException('Backup action not permitted');
    }
    $actor=(int)$user['id'];
    $private=dirname(__DIR__);
    $root=dirname($private).'/private-admin-db-backups';
    $id=null;
    try {
        if($action==='backup_create') {
            $state=backup_manual_request($private,$actor);
            $logged=audit_best_effort($actor,'backup_create','backups',$state['request'],['status'=>'queued']);
            notice('Manual backup requested. The private scheduled worker will process it.'.($logged?'':' Audit recording unavailable.'));
            redirect('backups',['backup_type'=>'database']);
        }
        $id=$_POST['backup_id']??null;
        if(!backup_valid_id($id)) throw new \RuntimeException('Invalid backup identifier');
        $lock=backup_open_lock($root,'.lock');
        try {
            $row=backup_find_row($root,$id);
            if($action==='backup_download') backup_download_stream($root,$row,$actor);
            if($action==='backup_verify') {
                $ok=backup_verify_record($root,$row);
                if(!$ok) technical_event('backup_integrity');
                $logged=audit_best_effort($actor,'backup_verify','backups',$id,['status'=>$ok?'passed':'failed']);
                notice(($ok?'SHA-256 checksum matches.':'Checksum mismatch. Backup requires review.').($logged?'':' Audit recording unavailable.'),$ok?'success':'error');
            } elseif($action==='backup_delete') {
                if(($_POST['confirmed']??null)!=='1') throw new \RuntimeException('Explicit deletion confirmation required');
                // Require an audit record before destructive mutation.
                audit($actor,'backup_delete','backups',$id,['status'=>'requested']);
                backup_delete_manual($root,$row);
                $logged=audit_best_effort($actor,'backup_delete','backups',$id,['status'=>'completed']);
                notice('Manual backup deleted.'.($logged?'':' Completion audit unavailable.'));
            } else throw new \RuntimeException('Unknown backup action');
        } finally { fclose($lock); }
    } catch(\Throwable $e) {
        audit_best_effort($actor,$action,'backups',backup_valid_id($id)?$id:null,['status'=>'not_completed']);
        notice('Backup operation not completed. Check permissions, storage, pending work or confirmation and retry.','error');
    }
    redirect('backups',['backup_type'=>'database']);
}
