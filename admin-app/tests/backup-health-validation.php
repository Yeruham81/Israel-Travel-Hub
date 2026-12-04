<?php
declare(strict_types=1);
require __DIR__.'/../private/src/BackupHealth.php';
require __DIR__.'/../private/src/NotificationEngine.php';
require __DIR__.'/../private/src/AuditTrail.php';
use function ITH\Admin\{backup_health,backup_manual_request,notification_key_allowed,notification_task_observations,audit_safe_details,audit_actions};
function check(bool $ok):void{if(!$ok)throw new RuntimeException('Backup health assertion failed');}
umask(0077);
$domain=sys_get_temp_dir().'/backup-health-'.bin2hex(random_bytes(8));mkdir($domain.'/private-admin',0700,true);
try{
    $now=time();
    $h=backup_health($domain,[],$now);check($h['count']===null&&$h['checks']['storage']['status']==='unknown');
    backup_manual_request($domain.'/private-admin',1);
    $h=backup_health($domain,[],$now+901);check($h['checks']['manual']['status']==='fault');
    check(notification_key_allowed('backup:manual')&&notification_key_allowed('backup:integrity')&&notification_key_allowed('task:database-backup'));
    $rows=[['key'=>'database-backup','last'=>null,'last_success'=>null]];
    check(notification_task_observations($rows,$now,$now-999999)===[]);
    $rows[0]['last']=['outcome'=>'failure','started'=>$now-20,'finished'=>$now-10];
    check(notification_task_observations($rows,$now,$now-999999)['task:database-backup']['status']==='fault');
    $safe=audit_safe_details(['module'=>'backups','details_json'=>'{"status":"queued","secret":"not allowed"}']);
    check($safe===['status'=>'queued']&&isset(audit_actions()['backup_result']));
}finally{
    foreach(glob($domain.'/private-admin/*') as $p)unlink($p);
    rmdir($domain.'/private-admin');rmdir($domain);
}
echo "PASS: backup health, pending request age, notification cadence and safe audit labels\n";
