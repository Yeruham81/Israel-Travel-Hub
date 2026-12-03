<?php
declare(strict_types=1);
namespace ITH\Admin;
if(PHP_SAPI!=='cli') {http_response_code(404);exit(1);}
ini_set('display_errors','0');
require_once dirname(__DIR__).'/src/NotificationRunner.php';
$args=array_slice($argv,1);
if(!in_array($args,[[],['--check'],['--manual']],true)) {
    fwrite(STDERR,"Usage: notification-check.php [--check | --manual]\n");exit(2);
}
try {
    $private=dirname(__DIR__);
    // Missing configuration must not expose file contents or credentials.
    try {$mail=config();}catch(\Throwable $e){$mail=[];}
    if($args===['--check']) {
        $r=notification_check($private,$mail,time());
        echo 'Notification check: settings='.$r['settings'].'; transport='.$r['transport'].'; scheduler='.$r['scheduler'].PHP_EOL;
        exit($r['settings']==='unavailable'?1:0);
    }
    $r=notification_run($private,$mail,time(),$args===['--manual']?'manual':'scheduled');
    echo 'Notifications: '.$r['status'].'; critical='.$r['critical'].'; daily='.$r['daily'].PHP_EOL;
    exit(in_array($r['status'],['disabled','idle','accepted','busy'],true)?0:1);
} catch(\Throwable $e) {fwrite(STDERR,"Notification check failed.\n");exit(1);}
