<?php
declare(strict_types=1);
namespace ITH\Admin;

require_once dirname(__DIR__).'/private/src/JobMonitor.php';

function check_completion(bool $ok,string $label): void {
    if (!$ok) throw new \RuntimeException($label);
}

// This test intentionally disconnects a session. Never run it on production.
$cfg=config();
check_completion(
    $cfg['db_dsn']==='mysql:host=127.0.0.1;port=3306;dbname=ith_admin;charset=utf8mb4'
    &&$cfg['db_user']==='root'&&$cfg['db_password']==='ci-only-password',
    'Expected disposable CI MySQL configuration'
);
$shared=db();
check_completion($shared===db(),'Shared connection semantics preserved');
check_completion($shared->query('SELECT @@session.time_zone')->fetchColumn()==='+00:00','UTC shared session');

$fixtures=[
    ['seo-index','scheduled','success',['updated'=>12,'remaining'=>0,'reason'=>'complete']],
    ['analytics-batch','manual','partial',['data'=>2,'failed'=>1,'reason'=>'remote_failure']],
    ['seo-links','scheduled','failure',['reason'=>'internal']],
    ['fx-refresh','scheduled','skipped',['reason'=>'recent']],
    ['database-backup','manual','busy',['reason'=>'busy']],
    ['retention','scheduled','disabled',['reason'=>'disabled']],
];
$runs=[];
$observer=null;
try {
    foreach($fixtures as [$key,$mode,$outcome,$metrics]){
        $run=job_begin($key,$mode);
        check_completion($run!==null,'Start recorded for '.$key);
        $runs[]=[$run,$outcome,$metrics];
    }
    $observer=db_new_connection();
    check_completion($observer!==$shared,'Independent connection');
    check_completion($observer->query('SELECT @@session.time_zone')->fetchColumn()==='+00:00','UTC independent session');
    check_completion($observer->getAttribute(\PDO::ATTR_ERRMODE)===\PDO::ERRMODE_EXCEPTION,'Exception mode retained');
    check_completion(!$observer->getAttribute(\PDO::ATTR_EMULATE_PREPARES),'Native prepares retained');
    $read=$observer->prepare('SELECT status,details,observed_at FROM admin_job_events WHERE job_name=? AND run_id=?');
    foreach($runs as [$run,$outcome,$metrics]){
        $read->execute([$run['key'],$run['id']]);
        $row=$read->fetch();
        check_completion(is_array($row)&&job_decode($row)['outcome']==='running','Initial running row');
    }
    $shared->exec('SET SESSION wait_timeout=1');
    sleep(3);
    $disconnected=false;
    try {$shared->query('SELECT 1');}
    catch (\PDOException $e) {$disconnected=in_array((int)($e->errorInfo[1]??0),[2006,2013],true);}
    check_completion($disconnected,'MySQL must actually disconnect the idle connection');
    fwrite(STDOUT,"Verified original PDO session disconnected by wait_timeout.\n");

    foreach($runs as [$run,$outcome,$metrics]){
        job_finish($run,$outcome,$metrics);
        $read->execute([$run['key'],$run['id']]);
        $row=$read->fetch();
        $decoded=is_array($row)?job_decode($row):null;
        check_completion($decoded!==null,'Completion must be decodable for '.$run['key']);
        check_completion($decoded['outcome']===$outcome&&$decoded['mode']===$run['mode'],'Exact outcome and mode retained');
        check_completion($decoded['metrics']===$metrics,'Typed completion metrics retained');
        check_completion($decoded['finished']>=$decoded['started']&&$decoded['duration']>=3,'Valid completion timestamps');
        check_completion($read->fetch()===false,'Exactly one record for run');
    }
    check_completion(db()===$shared,'Completion must not replace shared PDO');
    // A missing start is a no-op. It must not require a valid shared connection.
    job_finish(null,'success');
    // Confirm the completion can drive the normal scheduled health and recovery path.
    $rows=job_local_status_for_fixture($observer);
    check_completion($rows['outcome']==='success'&&$rows['mode']==='scheduled','Successful scheduled evidence available');
    check_completion(job_health($rows,$rows['finished'],job_catalog()['seo-index'],time())['status']==='healthy','SEO health recovers');
    fwrite(STDOUT,"PASS: all six terminal outcomes recorded after real idle disconnect; shared PDO untouched.\n");
} finally {
    $cleanup=db_new_connection()->prepare('DELETE FROM admin_job_events WHERE job_name=? AND run_id=?');
    foreach($runs as [$run])$cleanup->execute([$run['key'],$run['id']]);
}

function job_local_status_for_fixture(\PDO $connection): array {
    $q=$connection->prepare("SELECT status,details,observed_at FROM admin_job_events WHERE job_name=? ORDER BY id DESC LIMIT 1");
    $q->execute(['seo-index']);
    $row=$q->fetch();
    $decoded=is_array($row)?job_decode($row):null;
    check_completion($decoded!==null,'Latest SEO task decodes');
    return $decoded;
}
