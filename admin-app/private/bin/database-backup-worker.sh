#!/usr/bin/env bash
# Private cron worker; never call from HTTP or supply user-controlled commands.
set -euo pipefail
umask 077
bin="$(cd -- "$(dirname -- "$0")" && pwd -P)"
private="$(dirname "$bin")"
[[ "$(basename "$private")" == private-admin && ! -L "$private" && -O "$private" &&
   "$(stat -c %a "$private")" == 700 ]] || exit 1
lock="$private/backup-manual.lock"
[[ ! -L "$lock" && ( ! -e "$lock" || -f "$lock" ) ]] || exit 1
# No requests means no work; don't create a lock until first explicit request.
[[ -e "$private/backup-manual.json" || -L "$private/backup-manual.json" ]] || exit 0
[[ -f "$lock" && "$(stat -c %a "$lock")" == 600 && -O "$lock" ]] || exit 1
exec 8<>"$lock"
flock -n 8 || exit 0
request="$(php "$bin/database-backup-worker.php" claim)"
[[ "$request" != IDLE ]] || exit 0
[[ "$request" =~ ^[a-f0-9]{32}$ ]] || exit 1
token="$(php "$bin/database-backup-telemetry.php" begin manual 2>/dev/null || true)"
status=failed
id=-
# Only the fixed, already tested dump runner is invoked. Capture fixed output,
# not SQL or credentials; a published bundle can survive a retention failure.
if output="$(bash "$bin/database-backup.sh" --backup 2>/dev/null)"; then
  status=success
else
  status=partial
fi
while IFS= read -r line; do
  if [[ "$line" =~ ^BACKUP_ID=(db-[0-9]{8}T[0-9]{6}Z-[A-Za-z0-9]{12})$ ]]; then id="${BASH_REMATCH[1]}"; fi
done <<< "$output"
if [[ "$id" == - ]]; then status=failed; fi
php "$bin/database-backup-worker.php" finish "$request" "$status" "$id"
if [[ "$token" != NONE && -n "$token" ]]; then
  outcome="$status"; [[ "$outcome" != failed ]] || outcome=failure
  created=0; [[ "$id" == - ]] || created=1
  php "$bin/database-backup-telemetry.php" finish "$token" "$outcome" "$created" 2>/dev/null || true
fi
[[ "$status" == success ]]
