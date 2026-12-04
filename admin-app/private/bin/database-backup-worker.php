<?php
declare(strict_types=1);
if(PHP_SAPI!=='cli'){http_response_code(404);exit(1);}
ini_set('display_errors','0');ini_set('log_errors','0');
require dirname(__DIR__).'/src/BackupControl.php';
require_once dirname(__DIR__).'/src/Core.php';
try {
    $private=dirname(__DIR__);
    $lock=@fopen('php://fd/8','r');
    $expected=\ITH\Admin\backup_safe_stat($private.'/backup-manual.lock',0600,false);
    $actual=$lock?fstat($lock):false;
    if(!$actual||$actual['ino']!==$expected['ino']||$actual['dev']!==$expected['dev']||!flock($lock,LOCK_EX|LOCK_NB))
        throw new RuntimeException('Missing worker lock');
    if($argc===2&&$argv[1]==='claim') {
        $prior=\ITH\Admin\backup_manual_state($private);
        $state=\ITH\Admin\backup_worker_claim($private);
        if(!$state&&($prior['status']??null)==='running') {
            \ITH\Admin\audit_best_effort($prior['actor'],'backup_result','backups',$prior['request'],['status'=>'interrupted']);
            \ITH\Admin\technical_event('backup_execution');
        }
        echo $state?$state['request']."\n":"IDLE\n";
    } elseif($argc===5&&$argv[1]==='finish') {
        $state=\ITH\Admin\backup_worker_finish($private,$argv[2],$argv[3],$argv[4]==='-'?null:$argv[4]);
        $details=['status'=>$state['status']];
        if(isset($state['backup_id']))$details['backup_id']=$state['backup_id'];
        \ITH\Admin\audit_best_effort($state['actor'],'backup_result','backups',$state['request'],$details);
        echo "Manual backup request recorded.\n";
    } else throw new RuntimeException('Invalid invocation');
} catch(Throwable $e){fwrite(STDERR,"Manual backup worker state unavailable.\n");exit(1);}
