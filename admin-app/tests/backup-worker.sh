#!/usr/bin/env bash
set -euo pipefail
umask 077
tmp="$(mktemp -d)"
trap 'rm -rf -- "$tmp"' EXIT
mkdir -m 700 "$tmp/private-admin" "$tmp/private-admin/bin" "$tmp/private-admin/src" "$tmp/public_html"
cp admin-app/private/bin/database-backup* "$tmp/private-admin/bin/"
cp admin-app/private/src/Backup{Storage,Control}.php "$tmp/private-admin/src/"
cat > "$tmp/private-admin/config.php" <<'PHP'
<?php
return ['db_dsn'=>'mysql:host=127.0.0.1;port=3306;dbname=ith_backup_fixture;charset=utf8mb4','db_user'=>'root','db_password'=>'ci-only-password'];
PHP
php -r 'require $argv[1]."/src/BackupControl.php"; \ITH\Admin\backup_manual_request($argv[1],1);' "$tmp/private-admin"
bash "$tmp/private-admin/bin/database-backup-worker.sh"
php -r 'require $argv[1]."/src/BackupControl.php"; $s=\ITH\Admin\backup_manual_state($argv[1]);if($s["status"]!=="success"||!\ITH\Admin\backup_valid_id($s["backup_id"]))exit(1);' "$tmp/private-admin"
bash "$tmp/private-admin/bin/database-backup-worker.sh"
test "$(find "$tmp/private-admin-db-backups" -mindepth 1 -maxdepth 1 -type d | wc -l)" = 1
echo 'PASS: real queued manual dump through private worker; no duplicate'
