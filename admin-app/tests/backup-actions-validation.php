<?php
declare(strict_types=1);
require __DIR__.'/../private/src/BackupActions.php';
use function ITH\Admin\{backup_manual_allowed,backup_verify_allowed,backup_manual_request,backup_manual_state,backup_worker_claim,backup_worker_finish,backup_find_row,backup_verify_record,backup_delete_manual,backup_open_lock};
function check(bool $v):void{if(!$v)throw new RuntimeException('Backup actions assertion failed');}
function denied(callable $f):void{try{$f();}catch(RuntimeException $e){return;}throw new LogicException('Expected rejection');}
function clean(string $p):void{if(is_link($p)||is_file($p)){unlink($p);return;}foreach(array_diff(scandir($p),['.','..'])as $n)clean($p.'/'.$n);rmdir($p);}
umask(0077);
$domain=sys_get_temp_dir().'/backup-actions-'.bin2hex(random_bytes(8));
$private=$domain.'/private-admin';$root=$domain.'/private-admin-db-backups';
mkdir($private,0700,true);mkdir($root,0700);
try{
    check(backup_manual_allowed(['role'=>'owner'])&&!backup_manual_allowed(['role'=>'admin']));
    check(backup_verify_allowed(['role'=>'admin'])&&!backup_verify_allowed(['role'=>'viewer']));
    $q=backup_manual_request($private,1);check($q['status']==='queued');
    denied(fn()=>backup_manual_request($private,1));
    $lock=backup_open_lock($private,'backup-manual.lock');
    denied(fn()=>backup_open_lock($private,'backup-manual.lock'));
    check(backup_worker_claim($private)['status']==='running');
    check(backup_worker_claim($private)===null&&backup_manual_state($private)['status']==='interrupted');
    fclose($lock);
    denied(fn()=>backup_find_row($root,'../../config.php'));
    $ids=[];
    foreach(['manual','scheduled'] as $k){
        $id='db-'.gmdate('Ymd\THis\Z').'-'.($k==='manual'?'aaaaaaaaaaaa':'bbbbbbbbbbbb');
        $ids[$k]=$id;$dir=$root.'/'.$id;mkdir($dir,0700);
        $gz=gzencode('fixture-'.$k);file_put_contents($dir.'/database.sql.gz',$gz);
        file_put_contents($dir.'/manifest.json',json_encode(['format_version'=>1,'type'=>'database','kind'=>$k,
        'created_at'=>gmdate('Y-m-d\TH:i:s\Z'),'file'=>'database.sql.gz','compression'=>'gzip','bytes'=>strlen($gz),'sha256'=>hash('sha256',$gz),'base_tables'=>1],JSON_THROW_ON_ERROR));
    }
    $row=backup_find_row($root,$ids['manual']);check(backup_verify_record($root,$row));
    check(backup_find_row($root,$ids['manual'])['verification']==='passed');
    $scheduled=backup_find_row($root,$ids['scheduled']);denied(fn()=>backup_delete_manual($root,$scheduled));
    $path=$root.'/'.$ids['scheduled'].'/database.sql.gz';$original=file_get_contents($path);
    file_put_contents($path,str_repeat('x',strlen($original)));
    check(!backup_verify_record($root,$scheduled));
    denied(fn()=>backup_delete_manual($root,$row));
    file_put_contents($path,$original);check(backup_verify_record($root,$scheduled));
    backup_delete_manual($root,$row);denied(fn()=>backup_find_row($root,$ids['manual']));
    check(backup_find_row($root,$ids['scheduled'])['verification']==='passed');
}finally{clean($domain);}
echo "PASS: permissions, single request, worker recovery, exact IDs, checksum evidence and protected deletion\n";
