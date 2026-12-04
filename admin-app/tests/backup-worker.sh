#!/usr/bin/env bash
set -euo pipefail
umask 077
tmp="$(mktemp -d)"
trap 'rm -rf -- "$tmp"' EXIT
mkdir -m 700 "$tmp/private-admin" "$tmp/private-admin/bin" "$tmp/private-admin/src" "$tmp/public_html"
cp admin-app/private/bin/database-backup* "$tmp/private-admin/bin/"
cp admin-app/private/src/Backup{Storage,Control}.php "$tmp/private-admin/src/"
cp admin-app/private/src/{Core,JobMonitor,TechnicalLog}.php "$tmp/private-admin/src/"
cat > "$tmp/private-admin/config.php" <<'PHP'
<?php
return ['db_dsn'=>'mysql:host=127.0.0.1;port=3306;dbname=ith_backup_fixture;charset=utf8mb4','db_user'=>'root','db_password'=>'ci-only-password'];
PHP
php -r 'require $argv[1]."/src/BackupControl.php"; \ITH\Admin\backup_manual_request($argv[1],1);' "$tmp/private-admin"
php -r '$c=require $argv[1];$p=new PDO($c["db_dsn"],$c["db_user"],$c["db_password"],[PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION]);$p->exec("CREATE TABLE admin_job_events (id BIGINT AUTO_INCREMENT PRIMARY KEY,job_name VARCHAR(80),run_id VARCHAR(80),status VARCHAR(20),details VARCHAR(500),observed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP) ENGINE=InnoDB");$p->exec("CREATE TABLE admin_audit (id BIGINT AUTO_INCREMENT PRIMARY KEY,actor_id BIGINT,action VARCHAR(80),module VARCHAR(80),item_id VARCHAR(500),details_json JSON) ENGINE=InnoDB");' "$tmp/private-admin/config.php"
bash "$tmp/private-admin/bin/database-backup-worker.sh"
php -r 'require $argv[1]."/src/BackupControl.php"; $s=\ITH\Admin\backup_manual_state($argv[1]);if($s["status"]!=="success"||!\ITH\Admin\backup_valid_id($s["backup_id"]))exit(1);' "$tmp/private-admin"
bash "$tmp/private-admin/bin/database-backup-worker.sh"
test "$(find "$tmp/private-admin-db-backups" -mindepth 1 -maxdepth 1 -type d | wc -l)" = 1
bash "$tmp/private-admin/bin/database-backup-daily.sh"
php -r 'require $argv[1]."/src/JobMonitor.php";$p=\ITH\Admin\db();$rows=$p->query("SELECT * FROM admin_job_events ORDER BY id")->fetchAll();if(count($rows)!==2)exit(1);foreach($rows as $r)if($r["job_name"]!=="database-backup"||\ITH\Admin\job_decode($r)["outcome"]!=="success")exit(1);if((int)$p->query("SELECT COUNT(*) FROM admin_audit")->fetchColumn()!==1)exit(1);' "$tmp/private-admin"
echo 'PASS: real queued and daily dumps; typed telemetry and audit outcome'
