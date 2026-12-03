<?php
declare(strict_types=1);
if (PHP_SAPI!=='cli') { http_response_code(404);exit(1); }
require_once dirname(__DIR__).'/src/SeoInternalLinks.php';
require_once dirname(__DIR__).'/src/JobMonitor.php';
$run=\ITH\Admin\job_begin('seo-links');
try {
    $r=\ITH\Admin\seo_link_refresh(dirname(__DIR__),\ITH\Admin\seo_webroot());
    echo 'Internal links: sources='.$r['sources'].'/'.$r['total_sources'].'; targets='.$r['targets'].'; checked='.$r['checked'].'; pending='.$r['pending'].PHP_EOL;
    \ITH\Admin\job_finish($run,$r['pending']?'partial':'success',$r);
    exit(0);
} catch (Throwable $e) {
    \ITH\Admin\job_finish($run,'failure',['reason'=>'internal']);
    fwrite(STDERR,"Internal link scan unavailable. Check deployment and private cache permissions.\n");
    exit(1);
}
