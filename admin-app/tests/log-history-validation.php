<?php
declare(strict_types=1);
namespace ITH\Admin;
require_once dirname(__DIR__).'/private/src/LogHistory.php';
require_once dirname(__DIR__).'/private/src/GithubMonitor.php';
$now=time();
$f=log_history_filters(['tl_from'=>'','tl_to'=>'','tl_size'=>'100','tl_status'=>'error'],'tl_',$now);
verify($f['from']===gmdate('Y-m-d',$now-364*86400)&&$f['size']===100,'Bounded all-history range');
verify(log_history_filters(['tl_size'=>'999','tl_p'=>[]],'tl_',$now)['size']===25,'Invalid pagination rejected');
$base=['day'=>gmdate('Y-m-d',$now),'source'=>'Application','component'=>'Email delivery','severity'=>'error','code'=>'brevo_timeout','message'=>'Email timed out','first'=>$now-1,'last'=>$now,'count'=>3];
$row=log_incident_normalize($base);
$warning=log_incident_normalize(array_replace($base,['code'=>'other','severity'=>'warning']));
verify(log_history_select([$row,$warning],$f)===[$row],'Incident filter matches only requested severity');
verify(log_history_select([$row],array_replace($f,['q'=>'missing']))===[],'Search respects filter');
verify(log_history_select([$row],array_replace($f,['from'=>'2099-01-01']))===[],'Invalid date range yields no rows');
$legacy=log_task_normalize(['id'=>1,'job_name'=>'untrusted secret','status'=>'failure','details'=>'raw token','observed_at'=>gmdate('Y-m-d H:i:s',$now)]);
verify($legacy['component']==='Legacy event'&&!str_contains(json_encode($legacy),'raw token'),'Legacy raw payload excluded');
$stream=fopen('php://temp','w+');
verify(write_log_history_csv($stream,[$row],'incidents')===1,'CSV exports all supplied rows');
rewind($stream);$csv=stream_get_contents($stream);fclose($stream);
verify(str_starts_with($csv,"\xEF\xBB\xBF")&&str_contains($csv,'Email timed out'),'CSV headers and normalized content');
verify(log_history_csv_cell('=SUM(1,2)')==="'=SUM(1,2)",'Spreadsheet formula protection');
$dir=sys_get_temp_dir().'/ith-log-retention-'.bin2hex(random_bytes(8));
mkdir($dir,0700);
try {
    $old=$now-366*86400;$recent=$now-30*86400;
    verify(technical_record('brevo_timeout',$dir,$old)&&technical_record('brevo_timeout',$dir,$recent),'Private journal fixtures');
    $unrelated=$dir.'/technical-events/unrelated.json';file_put_contents($unrelated,'keep');
    verify(log_prune_private($dir,$now)===1,'Only old valid daily journal removed');
    verify(is_file($unrelated)&&is_file($dir.'/technical-events/'.gmdate('Y-m-d',$recent).'.json'),'Recent and unrelated files retained');
} finally {
    foreach(glob($dir.'/technical-events/*')?:[] as $file) unlink($file);
    @unlink($dir.'/technical-events/.lock');rmdir($dir.'/technical-events');rmdir($dir);
}
fwrite(STDOUT,"PASS: history filters, CSV safety, legacy normalization and private retention\n");
