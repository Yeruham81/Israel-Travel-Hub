#!/usr/bin/env bash
# Private SSH/cron entry point; invoke with bash, never from a web request.
set -euo pipefail
umask 077
stage=""
cleanup() {
  if [[ -n "$stage" && -d "$stage" && ! -L "$stage" ]]; then
    rm -rf -- "$stage"
  fi
}
trap cleanup EXIT
trap 'exit 1' HUP INT TERM
fail() { printf 'Database backup: %s\n' "$1" >&2; exit 1; }
[[ $# -ge 1 && $# -le 2 ]] || fail 'use --check, --backup, --scheduled or --pre-schema'
mode="$1"
kind=manual
inherited_lock=false
case "$mode" in
  --check|--backup) ;;
  --scheduled) kind=scheduled; mode=--backup ;;
  --pre-schema) kind=pre-schema; mode=--backup ;;
  --pre-schema-locked) kind=pre-schema; mode=--backup; inherited_lock=true ;;
  *) fail 'invalid mode' ;;
esac
script_dir="$(cd -- "$(dirname -- "$0")" && pwd -P)"
private="$(cd -- "$script_dir/.." && pwd -P)"
# Only the temporary Hostinger compatibility probe may supply a deployed config path.
if [[ $# == 2 ]]; then
  [[ "$mode" == --check ]] || fail 'unexpected path'
  private="$2"
fi
domain="$(dirname -- "$private")"
root="$domain/private-admin-db-backups"
[[ "$private" == "$domain/private-admin" && -d "$private" && ! -L "$private" &&
   "$(cd -- "$private" && pwd -P)" == "$private" && -O "$private" ]] || fail 'unsafe private admin path'
[[ -d "$domain/public_html" && ! -L "$domain/public_html" &&
   "$(cd -- "$domain/public_html" && pwd -P)" == "$domain/public_html" ]] || fail 'unsafe webroot'
[[ "$(stat -c %a -- "$private")" == 700 ]] || fail 'private admin must have mode 700'
for tool in php gzip flock mktemp stat mv date; do
  command -v "$tool" >/dev/null || fail "missing required tool: $tool"
done
if command -v mariadb-dump >/dev/null; then
  dump="$(command -v mariadb-dump)"
elif command -v mysqldump >/dev/null; then
  dump="$(command -v mysqldump)"
else
  fail 'no supported native database dump client'
fi
if [[ -e "$root" || -L "$root" ]]; then
  [[ -d "$root" && ! -L "$root" && -O "$root" &&
     "$(cd -- "$root" && pwd -P)" == "$root" &&
     "$(stat -c %a -- "$root")" == 700 && -w "$root" ]] || fail 'unsafe database backup storage'
else
  [[ -w "$domain" ]] || fail 'domain directory is not writable'
fi
if [[ "$mode" == --backup ]]; then
  if [[ ! -d "$root" ]]; then mkdir -m 700 -- "$root" || fail 'cannot create backup storage'; fi
  [[ ! -L "$root/.lock" && ( ! -e "$root/.lock" || -f "$root/.lock" ) ]] || fail 'unsafe lock'
  if [[ "$inherited_lock" == true ]]; then
    php -r '$f=@fopen("php://fd/9","r");$a=$f?fstat($f):false;$b=@lstat($argv[1]);if(!$a||!$b||($b["mode"]&0170000)!==0100000||$a["ino"]!==$b["ino"]||$a["dev"]!==$b["dev"]||!flock($f,LOCK_EX|LOCK_NB))exit(1);' "$root/.lock" ||
      fail 'invalid inherited migration lock'
  else
    exec 9>"$root/.lock"
    flock -n 9 || fail 'another database backup is running'
  fi
  limit="$(php -d display_errors=0 -d log_errors=0 "$script_dir/database-backup-helper.php" storage "$private" "$root" "$kind" 2>/dev/null)" ||
    fail 'storage limit reached, unavailable or requires review'
  if [[ "$limit" == SKIP ]]; then
    printf 'Database backup: already completed for current UTC day.\n'
    exit 0
  fi
  [[ "$limit" =~ ^[0-9]+$ && "$limit" -ge 1048576 ]] || fail 'invalid storage limit'
  stage="$(mktemp -d "$root/.db-backup-XXXXXXXXXXXX")"
else
  # Temporary mode-0700 working directory, removed even on failure; no retained backup.
  stage="$(mktemp -d "$private/.db-backup-XXXXXXXXXXXX")"
fi
helper="$script_dir/database-backup-helper.php"
[[ -f "$helper" && ! -L "$helper" ]] || fail 'missing private helper'
php -d display_errors=0 -d log_errors=0 "$helper" prepare "$private" "$stage" >/dev/null 2>&1 ||
  fail 'configuration, database metadata or private storage check failed'
IFS= read -r database < "$stage/database-name"
[[ "$database" =~ ^[A-Za-z0-9_]+$ ]] || fail 'invalid database identifier'
# Prevent implicit user option files or credential-bearing environment variables.
unset MYSQL_PWD
# MySQL may otherwise read a user login-path file even with --defaults-file.
export MYSQL_TEST_LOGIN_FILE="$stage/.unused-login-path"
# Keep defaults-handling switches before ordinary dump flags.
help="$("$dump" --no-defaults --help 2>/dev/null)" || fail 'cannot inspect native dump client'
flags=(--single-transaction --quick --skip-lock-tables --hex-blob --no-tablespaces --triggers --routines --events)
if [[ "$help" == *--set-gtid-purged* ]]; then flags+=(--set-gtid-purged=OFF); fi
if [[ "$help" == *--column-statistics* ]]; then flags+=(--column-statistics=0); fi
defaults=(--defaults-file="$stage/client.cnf")
if [[ "$help" == *--no-login-paths* ]]; then defaults+=(--no-login-paths); fi
if [[ "$mode" == --check ]]; then flags+=(--no-data); fi
# No SQL in logs, artifacts or GitHub; gzip directly without a plaintext SQL file.
if ! HOME="$stage" "$dump" "${defaults[@]}" "${flags[@]}" "$database" 2>"$stage/dump-error" |
     ( if [[ "$mode" == --backup ]]; then ulimit -f "$((limit / 1024))"; fi; gzip -c ) > "$stage/database.sql.gz"; then
  # Fixed diagnostic categories only; raw stderr may contain sensitive identifiers.
  if grep -Eqi 'unknown (option|variable)|unrecognized option|unknown argument' "$stage/dump-error"; then
    fail 'native dump rejected a client option'
  elif grep -Eqi 'access denied|permission denied|privilege|not authorized' "$stage/dump-error"; then
    fail 'native dump denied database privileges'
  elif grep -Eqi 'authentication plugin|authentication method|SSL|TLS|certificate' "$stage/dump-error"; then
    fail 'native dump authentication or transport compatibility failed'
  elif grep -Eqi 'cannot connect|can.t connect|lost connection|connection refused' "$stage/dump-error"; then
    fail 'native dump database connection failed'
  else
    fail 'native dump or compression failed (unclassified)'
  fi
fi
rm -f -- "$stage/dump-error"
rm -f -- "$stage/client.cnf" "$stage/database-name"
gzip -t "$stage/database.sql.gz" 2>/dev/null || fail 'gzip integrity check failed'
php -d display_errors=0 -d log_errors=0 "$helper" manifest "$private" "$stage" "$kind" >/dev/null 2>&1 ||
  fail 'manifest or checksum creation failed'
rm -f -- "$stage/table-count"
if [[ "$mode" == --check ]]; then
  printf 'Database backup preflight: PASS (transactional schema, native schema-only dump, gzip and SHA-256; no retained backup).\n'
  exit 0
fi
# Publish the entire bundle in one same-filesystem rename, only after successful dump.
suffix="$(basename -- "$stage")"
suffix="$(printf '%s' "$suffix" | cut -c 12-)"
id="db-$(date -u +%Y%m%dT%H%M%SZ)-$suffix"
[[ ! -e "$root/$id" && ! -L "$root/$id" ]] || fail 'backup identifier collision'
mv -T -- "$stage" "$root/$id" || fail 'atomic publication failed'
stage=""
printf 'Database backup: PASS (private bundle created and gzip checked).\n'
printf 'BACKUP_ID=%s\n' "$id"
php -d display_errors=0 -d log_errors=0 "$script_dir/database-backup-prune.php" "$id"
