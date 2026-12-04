<?php
declare(strict_types=1);
if(PHP_SAPI!=='cli'){http_response_code(404);exit(1);}
ini_set('display_errors','0');ini_set('log_errors','0');
require dirname(__DIR__).'/src/JobMonitor.php';
try {
    if($argc===3&&$argv[1]==='begin'&&in_array($argv[2],['scheduled','manual'],true)) {
        $run=\ITH\Admin\job_begin('database-backup',$argv[2]);
        echo $run?$run['id'].':'.$run['clock'].':'.$run['mode']."\n":"NONE\n";
    } elseif($argc===5&&$argv[1]==='finish'&&preg_match('/^([a-f0-9]{32}):([0-9]{1,20}):(scheduled|manual)$/D',$argv[2],$m)
        &&in_array($argv[3],['success','partial','failure','busy'],true)&&in_array($argv[4],['0','1'],true)) {
        \ITH\Admin\job_finish(['key'=>'database-backup','id'=>$m[1],'clock'=>(int)$m[2],'mode'=>$m[3]],$argv[3],['updated'=>(int)$argv[4]]);
        if(in_array($argv[3],['failure','partial'],true)) \ITH\Admin\technical_event('backup_execution');
    } else exit(1);
} catch(Throwable $e){exit(1);}
