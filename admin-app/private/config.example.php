<?php
declare(strict_types=1);

/*
 * Server-only example. Copy to
 *   /home/<user>/domains/<domain>/private-admin/config.php
 * and replace the PASSWORD and HMAC secret privately on Hostinger.
 * Never put the configured file under public_html
 * or commit production credentials.
 */
return [
    'db_dsn' => 'mysql:host=localhost;dbname=u344762199_itt_admin;charset=utf8mb4',
    'db_user' => 'u344762199_itt_admin_user',
    'db_password' => 'YOUR_DATABASE_PASSWORD',
    // Run: php -r 'echo bin2hex(random_bytes(32)), PHP_EOL;'
    'audit_hmac_secret' => 'REPLACE_WITH_A_RANDOM_64_CHARACTER_HEX_VALUE',
    // Optional: fine-grained token limited to GitHub Actions READ-ONLY.
    'github_read_token' => '',
    // Optional separate fine-grained token: this repository only, Contents read/write.
    'github_seo_write_token' => '',
];
