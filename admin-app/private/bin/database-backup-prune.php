<?php
declare(strict_types=1);
if (PHP_SAPI!=='cli') { http_response_code(404); exit(1); }
ini_set('display_errors','0');
ini_set('log_errors','0');
try {
    if ($argc!==2 || !preg_match('/^db-\d{8}T\d{6}Z-[A-Za-z0-9]{12}$/D',$argv[1]))
        throw new RuntimeException('Invalid bundle');
    // This entrypoint is called only by the runner with its inherited lock fd.
    // Independently check the inherited descriptor points to the common lock.
    $root=dirname(__DIR__,2).'/private-admin-db-backups';
    $lock=@fopen('php://fd/9','r');
    $expected=@lstat($root.'/.lock');
    $actual=$lock?fstat($lock):false;
    if (!$expected||!$actual||$expected['ino']!==$actual['ino']||$expected['dev']!==$actual['dev']
        || ($expected['mode']&0170000)!==0100000 || !flock($lock,LOCK_EX|LOCK_NB))
        throw new RuntimeException('Missing backup lock');
    require dirname(__DIR__).'/src/BackupStorage.php';
    $count=\ITH\Admin\backup_prune($root,$argv[1]);
    echo 'Database retention: removed '.$count." expired bundles.\n";
} catch (Throwable $e) {
    fwrite(STDERR,"Database retention: not completed; retained backup requires review.\n");
    exit(1);
}
