#!/usr/bin/env bash
# Only the disposable GitHub Actions database service, never a production config.
set -euo pipefail
umask 077
tmp="$(mktemp -d)"
trap 'rm -rf -- "$tmp"' EXIT
mkdir -m 700 "$tmp/private-admin" "$tmp/private-admin/bin" "$tmp/private-admin/src" "$tmp/public_html"
cp admin-app/private/bin/database-backup{.sh,-helper.php,-prune.php} admin-app/private/bin/migrate-{with-backup.sh,user-access.php,audit-trail.php,consent-ledger.php} "$tmp/private-admin/bin/"
cp admin-app/private/src/{Core,BackupStorage,TechnicalLog}.php "$tmp/private-admin/src/"
cat > "$tmp/client.cnf" <<'CNF'
[client]
host=127.0.0.1
port=3306
user=root
password=ci-only-password
default-character-set=utf8mb4
CNF
cat > "$tmp/private-admin/config.php" <<'PHP'
<?php
return ['db_dsn'=>'mysql:host=127.0.0.1;port=3306;dbname=ith_backup_restore_source;charset=utf8mb4','db_user'=>'root','db_password'=>'ci-only-password'];
PHP
mysql=(mysql --defaults-file="$tmp/client.cnf")
"${mysql[@]}" <<'SQL'
CREATE DATABASE ith_backup_restore_source CHARACTER SET utf8mb4;
CREATE DATABASE ith_backup_restore_target CHARACTER SET utf8mb4;
USE ith_backup_restore_source;
CREATE TABLE admin_users (id INT PRIMARY KEY, username VARCHAR(64)) ENGINE=InnoDB;
INSERT INTO admin_users VALUES (1,'fixture');
CREATE TABLE admin_audit (id INT PRIMARY KEY, action VARCHAR(80), item_id VARCHAR(100), occurred_at DATETIME) ENGINE=InnoDB;
INSERT INTO admin_audit VALUES (1,'fixture','/test/','2026-01-01 00:00:00');
CREATE TABLE admin_consent_events (id INT PRIMARY KEY) ENGINE=InnoDB;
INSERT INTO admin_consent_events VALUES (1);
CREATE TABLE admin_consent_rate_limits (id INT PRIMARY KEY, recorded_at DATETIME) ENGINE=InnoDB;
CREATE TABLE sample (id INT PRIMARY KEY, payload VARBINARY(20), text_value VARCHAR(100), nullable_value INT NULL) ENGINE=InnoDB;
CREATE TABLE child (id INT PRIMARY KEY, parent_id INT, FOREIGN KEY (parent_id) REFERENCES sample(id)) ENGINE=InnoDB;
INSERT INTO sample VALUES (1,0x00FF4142,'שלום – 日本語',NULL);
INSERT INTO child VALUES (1,1);
CREATE VIEW sample_view AS SELECT id,text_value FROM sample;
CREATE TRIGGER child_insert BEFORE INSERT ON child FOR EACH ROW SET NEW.parent_id=NEW.parent_id;
CREATE PROCEDURE sample_count() SELECT COUNT(*) FROM sample;
CREATE EVENT fixture_disabled ON SCHEDULE EVERY 1 DAY DISABLE DO SET @fixture=1;
SQL
bin="$tmp/private-admin/bin"
root="$tmp/private-admin-db-backups"
# Backup failure must prevent DDL; force a safe storage refusal.
cp "$tmp/private-admin/config.php" "$tmp/config-original"
sed -i "s/'db_user'=>'root'/'backup_max_storage_bytes'=>1,'db_user'=>'root'/" "$tmp/private-admin/config.php"
if bash "$bin/migrate-with-backup.sh"; then exit 1; fi
test "$(php "$bin/migrate-user-access.php" --check)" = NEEDED
cp "$tmp/config-original" "$tmp/private-admin/config.php"
bash "$bin/migrate-with-backup.sh"
test "$(php "$bin/migrate-user-access.php" --check)" = READY
test "$(php "$bin/migrate-audit-trail.php" --check)" = READY
test "$(php "$bin/migrate-consent-ledger.php" --check)" = READY
bundle="$(find "$root" -mindepth 1 -maxdepth 1 -type d -name 'db-*')"
test -d "$bundle"
php -r '$m=json_decode(file_get_contents($argv[1]."/manifest.json"),true);if($m["kind"]!=="pre-schema"||$m["sha256"]!==hash_file("sha256",$argv[1]."/database.sql.gz"))exit(1);' "$bundle"
# Only target schema exists empty before restore. No database selection in the dump.
gzip -dc "$bundle/database.sql.gz" | "${mysql[@]}" ith_backup_restore_target
php -r '
$p=new PDO("mysql:host=127.0.0.1;port=3306;charset=utf8mb4","root","ci-only-password",[PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION]);
foreach(["sample","child"] as $t){
 $a=$p->query("SELECT * FROM ith_backup_restore_source.$t ORDER BY id")->fetchAll(PDO::FETCH_ASSOC);
 $b=$p->query("SELECT * FROM ith_backup_restore_target.$t ORDER BY id")->fetchAll(PDO::FETCH_ASSOC);
 if($a!==$b||!$b)exit(1);
}
$p->exec("USE ith_backup_restore_target");
if($p->query("SELECT HEX(payload) FROM sample")->fetchColumn()!=="00FF4142")exit(1);
if($p->query("SELECT text_value FROM sample_view")->fetchColumn()!=="שלום – 日本語")exit(1);
if((int)$p->query("CALL sample_count()")->fetchColumn()!==1)exit(1);
if((int)$p->query("SELECT COUNT(*) FROM information_schema.TRIGGERS WHERE TRIGGER_SCHEMA=DATABASE() AND TRIGGER_NAME=\"child_insert\"")->fetchColumn()!==1)exit(1);
if((int)$p->query("SELECT COUNT(*) FROM information_schema.EVENTS WHERE EVENT_SCHEMA=DATABASE() AND EVENT_NAME=\"fixture_disabled\" AND STATUS=\"DISABLED\"")->fetchColumn()!==1)exit(1);
if((int)$p->query("SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME=\"admin_users\" AND COLUMN_NAME=\"full_name\"")->fetchColumn()!==0)exit(1);
if($p->query("SELECT username FROM admin_users WHERE id=1")->fetchColumn()!=="fixture")exit(1);
if($p->query("SELECT item_id FROM admin_audit WHERE id=1")->fetchColumn()!=="/test/")exit(1);
' 
bash "$bin/migrate-with-backup.sh"
test "$(find "$root" -mindepth 1 -maxdepth 1 -type d -name 'db-*' | wc -l)" = 1
echo 'PASS: failed backup blocks migration, protected migration, isolated pre-schema restore, exact data and objects, no redundant backup'
