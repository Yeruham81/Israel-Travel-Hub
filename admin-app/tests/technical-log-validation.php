<?php
declare(strict_types=1);
namespace ITH\Admin;
require_once dirname(__DIR__).'/private/src/TechnicalLog.php';
require_once dirname(__DIR__).'/private/src/JobMonitor.php';

$now=time();$fixture=sys_get_temp_dir().'/ith-technical-'.bin2hex(random_bytes(8));
mkdir($fixture,0700);
try {
    verify(technical_record('brevo_timeout',$fixture,$now),'Incident recorded without database');
    verify(technical_record('brevo_timeout',$fixture,$now),'Repeated incident recorded');
    verify(technical_record('seo_report',$fixture,$now),'Owner-only reporting incident recorded');
    verify(!technical_record('apiKey=secret',$fixture,$now),'Arbitrary error text rejected');
    $owner=technical_file_rows($fixture,'owner',$now);
    $viewer=technical_file_rows($fixture,'viewer',$now);
    verify(count($owner['rows'])===2&&count($viewer['rows'])===1,'Role boundary for reporting incidents');
    verify($viewer['rows'][0]['count']===2&&$viewer['rows'][0]['code']==='brevo_timeout','Daily incident count');
    verify(technical_brevo_code(['accepted'=>true])===null&&technical_brevo_code(['accepted'=>false,'error'=>'BREVO_TIMEOUT'])==='brevo_timeout','Provider acceptance is not logged as a fault');
    verify(technical_brevo_code(['accepted'=>false,'error'=>'private response'])==='brevo_unconfirmed','Unrecognized provider response does not leak');
    $file=$fixture.'/technical-events/'.gmdate('Y-m-d',$now).'.json';
    verify((fileperms($file)&0777)===0600&&!str_contains(file_get_contents($file),'secret'),'Private bounded journal');
    $records=[
        ['job_name'=>'fx-refresh','status'=>'failure','observed_at'=>gmdate('Y-m-d H:i:s',$now-60),'details'=>json_encode(['v'=>1,'mode'=>'scheduled','outcome'=>'failure','finished_at'=>$now-59,'duration_seconds'=>1,'metrics'=>['secret'=>'private']])],
        ['job_name'=>'fx-refresh','status'=>'running','observed_at'=>gmdate('Y-m-d H:i:s',$now-600),'details'=>json_encode(['v'=>1,'mode'=>'scheduled','outcome'=>'running'])],
        ['job_name'=>'fx-refresh','status'=>'running','observed_at'=>gmdate('Y-m-d H:i:s',$now-10),'details'=>json_encode(['v'=>1,'mode'=>'scheduled','outcome'=>'running'])],
        ['job_name'=>'legacy','status'=>'failure','observed_at'=>gmdate('Y-m-d H:i:s',$now),'details'=>'private raw data'],
    ];
    $rows=technical_job_rows($records,$now);
    verify(count($rows)===2&&!str_contains(json_encode($rows),'private'),'Only typed failures and interrupted jobs exposed');
    $provider=technical_provider_rows([['source'=>'ga4','error_code'=>'private token','first_at'=>gmdate('Y-m-d H:i:s',$now),'last_at'=>gmdate('Y-m-d H:i:s',$now),'n'=>2]]);
    verify(count($provider)===1&&$provider[0]['count']===2&&$provider[0]['code']==='ga4_internal','Unknown provider code normalized');
    file_put_contents($file,'invalid');
    verify(!technical_record('admin_controller',$fixture,$now)&&technical_file_rows($fixture,'owner',$now)['unreadable']===1,'Corrupt journal preserved and visibly unavailable');
} finally {
    foreach(glob($fixture.'/technical-events/*')?:[] as $file) unlink($file);
    @unlink($fixture.'/technical-events/.lock');
    rmdir($fixture.'/technical-events');rmdir($fixture);
}
fwrite(STDOUT,"PASS: private technical incident journal, aggregation, role scope and safe normalization\n");
