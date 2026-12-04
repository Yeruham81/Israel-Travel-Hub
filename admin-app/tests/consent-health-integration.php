<?php
declare(strict_types=1);
namespace ITH\Admin;

require_once dirname(__DIR__).'/private/src/Core.php';
require_once dirname(__DIR__).'/private/src/ConsentHealth.php';
require_once dirname(__DIR__).'/private/src/Views.php';

function consent_health_check(bool $ok,string $label): void {
    if (!$ok) throw new \RuntimeException($label);
    echo "PASS: $label\n";
}
$now=time();
$dir=sys_get_temp_dir().'/ith-consent-health-'.bin2hex(random_bytes(8));
mkdir($dir,0700);
try {
    $sha=str_repeat('a',40);
    $build=['commit'=>$sha,'enabled'=>true,'policy'=>CONSENT_POLICY_VERSION,'recorded_at'=>$now];
    consent_health_check(consent_health_build($dir,$now)===null,'No deployment evidence is unknown');
    file_put_contents($dir.'/seo-published-commit',$sha."\n");
    file_put_contents($dir.'/consent-build-snapshot.json',json_encode($build));
    consent_health_check(consent_health_build($dir,$now)===$build,'Matching deployment evidence accepted');
    consent_health_check(consent_health_collection(false,$build)['status']==='not_configured','Server disable dominates');
    consent_health_check(consent_health_collection(true,null)['status']==='unknown','Missing build not treated as enabled');
    consent_health_check(consent_health_collection(true,array_replace($build,['enabled'=>false]))['status']==='not_configured','Build disable independent of server');
    consent_health_check(consent_health_collection(true,array_replace($build,['policy'=>'old']))['status']==='warning','Version mismatch identified');
    consent_health_check(consent_health_collection(true,$build)['status']==='healthy','Both flags enabled is configuration evidence only');
    file_put_contents($dir.'/seo-published-commit',str_repeat('b',40));
    consent_health_check(consent_health_build($dir,$now)===null,'Stale snapshot rejected');
    file_put_contents($dir.'/seo-published-commit',$sha);
    file_put_contents($dir.'/consent-build-snapshot.json',json_encode(array_replace($build,['recorded_at'=>$now+120])));
    consent_health_check(consent_health_build($dir,$now)===null,'Future evidence rejected');
    $run=['id'=>1,'attempt'=>1,'name'=>'Cookie consent browser audit','head_sha'=>$sha,'branch'=>'main','event'=>'push','status'=>'success'];
    consent_health_check(consent_health_audit($build,['runs'=>[$run]])['status']==='healthy','Matching MAIN audit passed');
    consent_health_check(consent_health_audit($build,['runs'=>[array_replace($run,['event'=>'pull_request'])]])['status']==='unknown','PR audit cannot verify live deployment revision');
    consent_health_check(consent_health_audit($build,['runs'=>[array_replace($run,['head_sha'=>str_repeat('b',40)])]])['status']==='unknown','Unrelated revision cannot verify live deployment');
    consent_health_check(consent_health_audit($build,['runs'=>[$run,array_replace($run,['attempt'=>2,'status'=>'failure'])]])['status']==='failed','Later failed attempt supersedes previous success');
    consent_health_check(technical_record('consent_storage',$dir,$now),'Record fixed-code test incident');
    consent_health_check(technical_record('consent_storage',$dir,$now),'Aggregate repeated test incident');
    consent_health_check(technical_record('admin_database',$dir,$now),'Record unrelated incident');
    $incident=consent_health_incidents($dir,$now);
    consent_health_check($incident['count']===2&&$incident['last']===$now&&!$incident['partial'],'Only consent errors included');
    file_put_contents($dir.'/technical-events/'.gmdate('Y-m-d',$now-86400).'.json','invalid');
    consent_health_check(consent_health_incidents($dir,$now)['partial'],'Unreadable journal marked partial');
    $pdo=db();
    $pdo->beginTransaction();
    try {
        $pdo->exec("INSERT INTO admin_consent_events (event_id,policy_version,analytics,external_content,marketing,advertising,recorded_at) VALUES ('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee','test',0,0,0,0,NOW()-INTERVAL 366 DAY)");
        $pdo->exec("INSERT INTO admin_consent_rate_limits (source_hash,recorded_at) VALUES (REPEAT('e',64),NOW()-INTERVAL 2 DAY)");
        $storage=consent_health_storage($pdo);
        consent_health_check($storage['expired']&&$storage['expired_rate']&&$storage['last']!==null,'Read-only storage check detects overdue records');
        $pdo->exec("DELETE FROM admin_job_events WHERE job_name='retention'");
        consent_health_check(consent_health_retention($pdo,$now)['status']==='unknown','Missing retention history not healthy');
        $details=json_encode(['v'=>1,'mode'=>'scheduled','outcome'=>'success','finished_at'=>$now,'duration_seconds'=>0,'metrics'=>['consent_receipts'=>1]]);
        $q=$pdo->prepare("INSERT INTO admin_job_events(job_name,run_id,status,details,observed_at) VALUES ('retention','test-health-run','success',?,?)");
        $q->execute([$details,gmdate('Y-m-d H:i:s',$now)]);
        consent_health_check(consent_health_retention($pdo,$now)['status']==='healthy','Actual recorded retention success recognized');
        consent_health_check(consent_health_retention($pdo,$now+100000)['status']==='warning','Overdue retention completion warned');
        ob_start();render_consent_health(['id'=>1,'role'=>'owner'],[]);$html=ob_get_clean();
        consent_health_check(str_contains($html,'Integration status')&&str_contains($html,'Consent policy')&&str_contains($html,'Check public endpoint')&&str_contains($html,'365 days'),'Owner panel renders real checks without outbound requests');
        ob_start();render_consent_health(['id'=>2,'role'=>'viewer'],[]);$html=ob_get_clean();
        consent_health_check(!str_contains($html,'Check public endpoint')&&str_contains($html,'Integration status'),'Viewer panel is read-only');
    } finally {$pdo->rollBack();}
} finally {
    foreach (glob($dir.'/technical-events/*')?:[] as $file) unlink($file);
    if (is_file($dir.'/technical-events/.lock')) unlink($dir.'/technical-events/.lock');
    if (is_dir($dir.'/technical-events')) rmdir($dir.'/technical-events');
    foreach (glob($dir.'/*')?:[] as $file) unlink($file);
    rmdir($dir);
}
