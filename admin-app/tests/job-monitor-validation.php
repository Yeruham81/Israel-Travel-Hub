<?php
declare(strict_types=1);
namespace ITH\Admin;
require_once dirname(__DIR__).'/private/src/JobMonitor.php';
require_once dirname(__DIR__).'/private/src/FxRefresh.php';

$stamp=strtotime('2026-12-03T16:00:00Z');
$spec=job_catalog()['fx-refresh'];
$last=['outcome'=>'success','started'=>$stamp-3,'finished'=>$stamp,'duration'=>3];
verify(job_health(null,null,$spec,$stamp)['status']==='unknown','No inferred success');
verify(job_health($last,$stamp,$spec,$stamp+43200)['status']==='healthy','Two daily runs permitted');
verify(job_health($last,$stamp,$spec,$stamp+50401)['status']==='warning','Missed expected FX cadence');
verify(job_health(array_replace($last,['outcome'=>'partial']),$stamp,$spec,$stamp)['status']==='warning','Fallback is not a direct-source success');
verify(job_health(array_replace($last,['outcome'=>'failure']),$stamp,$spec,$stamp)['status']==='failed','Failure visible');
verify(job_health(['outcome'=>'running','started'=>$stamp-400,'finished'=>null],null,$spec,$stamp)['status']==='warning','Interrupted run detected');
verify(job_safe_metrics(['updated'=>2,'token'=>'private','reason'=>'cached_fallback'])===['updated'=>2,'reason'=>'cached_fallback'],'Only typed monitoring details');
$fixture=sys_get_temp_dir().'/ith-fx-'.bin2hex(random_bytes(8));
mkdir($fixture,0700);mkdir($fixture.'/private',0700);mkdir($fixture.'/web',0700);mkdir($fixture.'/web/data',0700);
$target=$fixture.'/web/data/boi-exchange-rates.json';
$body=['exchangeRates'=>[
    ['key'=>'USD','unit'=>1,'currentExchangeRate'=>3.25,'lastUpdate'=>'2026-12-03T12:00:00Z'],
    ['key'=>'EUR','unit'=>1,'currentExchangeRate'=>3.54,'lastUpdate'=>'2026-12-03T12:00:00Z'],
]];
try {
    $out=fx_refresh($fixture.'/private',$fixture.'/web',static fn($url)=>$body,$stamp);
    verify($out['outcome']==='success'&&$out['publication']==='2026-12-03','Official FX source published');
    $snapshot=file_get_contents($target);
    $parsed=json_decode($snapshot,true,16,JSON_THROW_ON_ERROR);
    verify($parsed['rates']['ilsPerUnit']===['USD'=>3.25,'EUR'=>3.54],'Existing public snapshot format preserved');
    $fail=static function($url){ throw new \RuntimeException('offline'); };
    verify(rejects(fn()=>fx_refresh($fixture.'/private',$fixture.'/web',$fail,$stamp+10))&&file_get_contents($target)===$snapshot,'Total outage leaves previous file unchanged');
    $older=$body;foreach($older['exchangeRates'] as &$row)$row['lastUpdate']='2026-12-02T12:00:00Z';unset($row);
    verify(rejects(fn()=>fx_refresh($fixture.'/private',$fixture.'/web',static fn($url)=>$older,$stamp+10))&&file_get_contents($target)===$snapshot,'Older publication cannot overwrite');
    $mirror=static function($url) use ($parsed) { if ($url===FX_OFFICIAL_URL) throw new \RuntimeException('offline');return $parsed; };
    $out=fx_refresh($fixture.'/private',$fixture.'/web',$mirror,$stamp+10);
    verify($out['outcome']==='partial'&&$out['reason']==='cached_fallback','Validated mirror fallback reported accurately');
    $bad=$body;$bad['exchangeRates'][]=$bad['exchangeRates'][0];
    verify(rejects(fn()=>fx_official($bad,$stamp)),'Duplicate observation rejected');
    verify(rejects(fn()=>fx_official($older,$stamp+8*86400)),'Expired publication rejected');
} finally {
    foreach(glob($fixture.'/web/data/*')?:[] as $file) unlink($file);
    foreach(glob($fixture.'/private/*')?:[] as $file) unlink($file);
    rmdir($fixture.'/web/data');rmdir($fixture.'/web');rmdir($fixture.'/private');rmdir($fixture);
}
fwrite(STDOUT,"PASS: task cadence, verified FX refresh, safe fallback and non-regression\n");
