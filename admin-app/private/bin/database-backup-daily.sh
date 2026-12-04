#!/usr/bin/env bash
set -euo pipefail
umask 077
bin="$(cd -- "$(dirname -- "$0")" && pwd -P)"
token="$(php "$bin/database-backup-telemetry.php" begin scheduled 2>/dev/null || true)"
status=failure
created=0
if output="$(bash "$bin/database-backup.sh" --scheduled 2>&1)"; then
  status=success
elif [[ "$output" == *BACKUP_ID=* ]]; then
  status=partial
elif [[ "$output" == *"another database backup is running"* ]]; then
  status=busy
fi
if [[ "$output" == *BACKUP_ID=* ]]; then created=1; fi
if [[ "$token" != NONE && -n "$token" ]]; then
  php "$bin/database-backup-telemetry.php" finish "$token" "$status" "$created" 2>/dev/null || true
fi
printf 'Daily database backup: %s\n' "$status"
[[ "$status" == success ]]
