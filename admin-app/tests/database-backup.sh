#!/usr/bin/env bash
set -euo pipefail
umask 077
tmp="$(mktemp -d)"
trap 'rm -rf -- "$tmp"' EXIT
mkdir -m 700 "$tmp/private-admin" "$tmp/private-admin/bin" "$tmp/private-admin/src" "$tmp/public_html"
cp admin-app/private/bin/database-backup{.sh,-helper.php,-prune.php} "$tmp/private-admin/bin/"
cp admin-app/private/src/BackupStorage.php "$tmp/private-admin/src/"
cat > "$tmp/private-admin/config.php" <<'PHP'
<?php
return ['db_dsn'=>'mysql:host=127.0.0.1;port=3306;dbname=ith_backup_fixture;charset=utf8mb4','db_user'=>'root','db_password'=>'ci-only-password'];
PHP
php -r '$c=require $argv[1];$p=new PDO($c["db_dsn"],$c["db_user"],$c["db_password"],[PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION]);$p->exec("CREATE TABLE fixture (id INT PRIMARY KEY, payload VARBINARY(20)) ENGINE=InnoDB");$p->exec("INSERT INTO fixture VALUES (1,0x00FF4142)");' "$tmp/private-admin/config.php"
entry="$tmp/private-admin/bin/database-backup.sh"
root="$tmp/private-admin-db-backups"
bash "$entry" --check
test ! -e "$root"
test -z "$(find "$tmp/private-admin" -maxdepth 1 -name '.db-backup-*' -print)"
bash "$entry" --backup
bundle="$(find "$root" -mindepth 1 -maxdepth 1 -type d -name 'db-*')"
test -d "$bundle"
test "$(stat -c %a "$root")" = 700
test "$(stat -c %a "$bundle")" = 700
test "$(stat -c %a "$bundle/database.sql.gz")" = 600
test "$(stat -c %a "$bundle/manifest.json")" = 600
test "$(find "$bundle" -type f | wc -l)" = 2
gzip -t "$bundle/database.sql.gz"
gzip -dc "$bundle/database.sql.gz" > "$tmp/fixture.sql"
grep -qi 'CREATE TABLE.*fixture' "$tmp/fixture.sql"
grep -qi '00FF4142' "$tmp/fixture.sql"
! grep -q 'ci-only-password' "$tmp/fixture.sql"
php -r '$m=json_decode(file_get_contents($argv[1]."/manifest.json"),true,512,JSON_THROW_ON_ERROR);$f=$argv[1]."/database.sql.gz";if($m["sha256"]!==hash_file("sha256",$f)||$m["bytes"]!==filesize($f)||$m["base_tables"]!==1)exit(1);' "$bundle"
# A held lock must prevent a second publication.
( flock -n 9; if bash "$entry" --backup; then exit 1; fi ) 9>"$root/.lock"
# Scheduled invocation is idempotent for the same UTC date.
bash "$entry" --scheduled
bash "$entry" --scheduled
test "$(find "$root" -mindepth 1 -maxdepth 1 -type d | wc -l)" = 2
bash "$entry" --pre-schema
test "$(find "$root" -mindepth 1 -maxdepth 1 -type d | wc -l)" = 3
# Broken credentials: no second bundle or staged credential file.
sed -i 's/ci-only-password/incorrect-fixture-password/' "$tmp/private-admin/config.php"
if bash "$entry" --backup; then exit 1; fi
test "$(find "$root" -mindepth 1 -maxdepth 1 -type d | wc -l)" = 3
# Refuse a symlink from private backup storage into public_html.
mv "$root" "$tmp/retained"
ln -s "$tmp/public_html" "$root"
if bash "$entry" --backup; then exit 1; fi
test -z "$(find "$tmp/public_html" -mindepth 1 -print)"
echo 'PASS: native fixture dump, checksum, private permissions, lock, failure cleanup and symlink rejection'
