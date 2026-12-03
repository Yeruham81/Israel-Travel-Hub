<?php
declare(strict_types=1);
if (PHP_SAPI!=='cli') { http_response_code(404);exit(1); }
require_once dirname(__DIR__).'/src/SeoIndexInspection.php';
try {
    $result=\ITH\Admin\seo_index_refresh(dirname(__DIR__),\ITH\Admin\seo_webroot());
    echo 'SEO index inspection: updated='.$result['updated'].'; failed='.$result['failed'].'; without snapshot='.$result['remaining'].'; '.$result['reason'].PHP_EOL;
    exit($result['failed']?1:0);
} catch (Throwable $e) {
    fwrite(STDERR,"SEO index inspection unavailable. Check private Search Console configuration and cache permissions.\n");
    exit(1);
}
