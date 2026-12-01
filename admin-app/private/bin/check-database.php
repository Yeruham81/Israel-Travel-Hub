<?php
declare(strict_types=1);

namespace ITH\Admin;

// Run over SSH only. This file must stay outside public_html.
if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}
require dirname(__DIR__) . '/src/Core.php';

try {
    $pdo = db();
    $database = $pdo->query('SELECT DATABASE()')->fetchColumn();
    if (!is_string($database) || $database === '') {
        throw new \RuntimeException('No database is selected.');
    }
    // Never print usernames, passwords, SQL errors or server credentials.
    fwrite(STDOUT, "Database connection: OK\n");
    $expected = [
        'admin_users','admin_audit','admin_login_attempts','admin_enquiries',
        'admin_consent_events','admin_consent_rate_limits','admin_redirects',
        'admin_seo_overrides','admin_job_events','admin_backups','admin_fare_changes',
    ];
    $query = $pdo->prepare(
        'SELECT table_name FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = ?'
    );
    $missing = [];
    foreach ($expected as $name) {
        $query->execute([$name]);
        if (!$query->fetchColumn()) $missing[] = $name;
    }
    if ($missing) {
        fwrite(STDOUT, "Admin schema: NOT INSTALLED (".count($missing)." tables missing)\n");
        fwrite(STDOUT, "Run the private install.php script over SSH after choosing an owner password.\n");
        exit(0);
    }
    fwrite(STDOUT, "Admin schema: OK (".count($expected)." required tables found)\n");
    $owner = $pdo->query('SELECT COUNT(*) FROM admin_users WHERE role = "owner" AND active = 1')->fetchColumn();
    fwrite(STDOUT, ((int)$owner > 0 ? "Active owner account: PRESENT\n" : "Active owner account: NOT CREATED\n"));
} catch (\Throwable $error) {
    fwrite(STDERR, "Database setup check failed. Verify the private config, DB host/user and access permissions.\n");
    exit(1);
}
