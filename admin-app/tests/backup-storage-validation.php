<?php
declare(strict_types=1);
require __DIR__.'/../private/src/BackupStorage.php';
use function ITH\Admin\backup_retention_plan;
use function ITH\Admin\backup_storage_limit;
use function ITH\Admin\backup_inventory;
use function ITH\Admin\backup_prune;

function check(bool $ok): void { if (!$ok) throw new RuntimeException('Backup policy assertion failed'); }
$rows=[];
$today=new DateTimeImmutable('today',new DateTimeZone('UTC'));
for($i=0;$i<250;$i++) $rows[]=['id'=>'day'.$i,'kind'=>'scheduled','date'=>$today->modify("-$i days")];
for($i=0;$i<8;$i++) foreach(['manual','pre-schema'] as $k) $rows[]=['id'=>$k.$i,'kind'=>$k,'date'=>$today->modify("-$i days")];
usort($rows,fn($a,$b)=>$b['date']<=>$a['date']);
$p=backup_retention_plan($rows);
for($i=0;$i<14;$i++) check(in_array('day'.$i,$p['keep'],true));
check(count(array_filter($p['keep'],fn($s)=>str_starts_with($s,'manual')))===5);
check(count(array_filter($p['keep'],fn($s)=>str_starts_with($s,'pre-schema')))===5);
check(count($p['keep'])<14+8+6+10);
check(in_array('day249',$p['prune'],true));
check(count(array_unique(array_merge($p['keep'],$p['prune'])))===count($rows));
$root=sys_get_temp_dir().'/backup-test-'.bin2hex(random_bytes(8)).'/private-admin-db-backups';
umask(0077);
mkdir($root,0700,true);
try {
    $fresh='';
    for($i=5;$i>=0;$i--) {
        $time=time()-$i*60;
        $id='db-'.gmdate('Ymd\THis\Z',$time).'-'.str_pad((string)$i,12,'0',STR_PAD_LEFT);
        $dir=$root.'/'.$id; mkdir($dir,0700);
        $gz=gzencode('fixture '.$i);
        file_put_contents($dir.'/database.sql.gz',$gz);
        file_put_contents($dir.'/manifest.json',json_encode(['format_version'=>1,'type'=>'database','kind'=>'manual',
            'created_at'=>gmdate('Y-m-d\TH:i:s\Z',$time),'file'=>'database.sql.gz','compression'=>'gzip',
            'bytes'=>strlen($gz),'sha256'=>hash('sha256',$gz),'base_tables'=>1],JSON_THROW_ON_ERROR));
        if($i===0)$fresh=$id;
    }
    $inv=backup_inventory($root);check(count($inv['rows'])===6&&$inv['unknown']===0);
    check(backup_storage_limit($root,$inv,['backup_max_storage_bytes'=>1048576])<1048576);
    symlink('/tmp',$root.'/unknown');
    check(backup_inventory($root)['unknown']===1);
    try { backup_prune($root,$fresh); throw new LogicException('Unexpected prune'); } catch(RuntimeException $e) {}
    unlink($root.'/unknown');
    $path=$root.'/'.$fresh.'/database.sql.gz';
    $original=file_get_contents($path);
    file_put_contents($path,str_repeat('x',strlen($original)));
    try { backup_prune($root,$fresh); throw new LogicException('Unexpected prune'); } catch(RuntimeException $e) {}
    check(count(backup_inventory($root)['rows'])===6);
    file_put_contents($path,$original);
    check(backup_prune($root,$fresh)===1);
    check(count(backup_inventory($root)['rows'])===5);
} finally {
    foreach(glob($root.'/db-*') as $dir){foreach(glob($dir.'/*') as $f)unlink($f);rmdir($dir);}
    rmdir($root);rmdir(dirname($root));
}
echo "PASS: calendar retention union, separate manual and pre-schema limits, storage guard, unknown and corrupt bundle protection\n";
