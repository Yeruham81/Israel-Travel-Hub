#!/usr/bin/env bash
# Private CLI only. All deployment migrations must be added to this list.
set -euo pipefail
umask 077
[[ $# == 0 ]] || exit 1
bin="$(cd -- "$(dirname -- "$0")" && pwd -P)"
private="$(dirname "$bin")"
root="$(dirname "$private")/private-admin-db-backups"
[[ "$(basename "$private")" == private-admin && ! -L "$private" && -O "$private" && "$(stat -c %a "$private")" == 700 ]]
[[ ! -L "$private/config.php" ]]
if [[ ! -f "$private/config.php" ]]; then
  echo 'Schema migration: not configured; no changes.'
  exit 0
fi
if [[ ! -e "$root" && ! -L "$root" ]]; then mkdir -m 700 "$root"; fi
[[ -d "$root" && ! -L "$root" && -O "$root" && "$(stat -c %a "$root")" == 700 ]]
[[ ! -L "$root/.lock" && ( ! -e "$root/.lock" || ( -f "$root/.lock" && -O "$root/.lock" && "$(stat -c %a "$root/.lock")" == 600 && "$(stat -c %h "$root/.lock")" == 1 ) ) ]]
exec 9>"$root/.lock"
flock -w 30 9 || { echo 'Schema migration blocked: backup operation in progress.' >&2; exit 1; }
scripts=(migrate-user-access.php migrate-audit-trail.php migrate-consent-ledger.php)
needed=false
for script in "${scripts[@]}"; do
  result="$(php "$bin/$script" --check)"
  case "$result" in NEEDED) needed=true ;; READY) ;; *) exit 1 ;; esac
done
if [[ "$needed" != true ]]; then
  echo 'Schema migration: already current; no redundant backup.'
  exit 0
fi
# Same flock remains held continuously from read-only checks through backup and DDL.
bash "$bin/database-backup.sh" --pre-schema-locked
for script in "${scripts[@]}"; do php "$bin/$script"; done
for script in "${scripts[@]}"; do [[ "$(php "$bin/$script" --check)" == READY ]]; done
echo 'Schema migration: completed after protected pre-schema backup.'
