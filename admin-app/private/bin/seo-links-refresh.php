<?php
declare(strict_types=1);
if (PHP_SAPI!=='cli') { http_response_code(404);exit(1); }
require_once dirname(__DIR__).'/src/SeoInternalLinks.php';
try {
    $r=\ITH\Admin\seo_link_refresh(dirname(__DIR__),\ITH\Admin\seo_webroot());
    echo 'Internal links: sources='.$r['sources'].'/'.$r['total_sources'].'; targets='.$r['targets'].'; checked='.$r['checked'].'; pending='.$r['pending'].PHP_EOL;
    exit(0);
} catch (Throwable $e) {
    fwrite(STDERR,"Internal link scan unavailable. Check deployment and private cache permissions.\n");
    exit(1);
}
