<?php
declare(strict_types=1);
namespace ITH\Admin;
if (PHP_SAPI!=='cli') { http_response_code(404);exit(1); }
require_once dirname(__DIR__).'/src/JobMonitor.php';
require_once dirname(__DIR__).'/src/FxRefresh.php';
ini_set('display_errors','0');
$run=job_begin('fx-refresh');
try {
    $r=fx_refresh(dirname(__DIR__),dirname(__DIR__,2).'/public_html');
    job_finish($run,$r['outcome'],['reason'=>$r['reason']]);
    echo 'FX refresh: '.$r['outcome'].'; '.$r['reason'].(isset($r['publication'])?'; publication='.$r['publication']:'').PHP_EOL;
    exit($r['outcome']==='partial'?1:0);
} catch (\Throwable $e) {
    job_finish($run,'failure',['reason'=>'internal']);
    fwrite(STDERR,"FX refresh unavailable; last snapshot retained.\n");exit(1);
}
