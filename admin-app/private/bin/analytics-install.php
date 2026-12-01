<?php
declare(strict_types=1);
namespace ITH\Admin;
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
require dirname(__DIR__) . '/src/Core.php';
require dirname(__DIR__) . '/src/AnalyticsStorage.php';
try {
    analytics_install(db());
    fwrite(STDOUT, "Analytics schema: OK (2 additive tables; no account changes)\n");
} catch (\Throwable $error) {
    fwrite(STDERR, "Analytics schema: FAILED. Verify database access and permissions.\n");
    exit(1);
}
