#!/usr/bin/env bash
set -euo pipefail
tmp="$(mktemp -d)"
pid=""
cleanup() {
  local rc=$?
  if [ -n "$pid" ]; then
    kill "$pid" 2>/dev/null || true
    wait "$pid" 2>/dev/null || true
  fi
  rm -rf "$tmp"
  exit "$rc"
}
trap cleanup EXIT
trap 'printf "::error::Consent endpoint fixture failed at line %s\n" "$LINENO" >&2' ERR
mkdir -p "$tmp/public_html/admin" "$tmp/private-admin"
cp -a admin-app/private/. "$tmp/private-admin/"
cp admin-app/web/consent.php "$tmp/public_html/admin/"
cat > "$tmp/router.php" <<'PHP'
<?php
$_SERVER['HTTPS']='on';
require __DIR__.'/public_html/admin/consent.php';
PHP
cat > "$tmp/public_html/sitemap.xml" <<'XML'
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>https://localhost:8766/airport-transfers/</loc></url></urlset>
XML
cp "$tmp/private-admin/config.php" "$tmp/private-admin/config-base.php"
configure() {
  printf "<?php return array_replace(require __DIR__.'/config-base.php',['consent_origin'=>'https://localhost:8766','consent_ledger_enabled'=>%s]);\n" "$1" > "$tmp/private-admin/config-next.php"
  mv -f "$tmp/private-admin/config-next.php" "$tmp/private-admin/config.php"
}
url=http://localhost:8766/admin/consent.php
request() {
  curl --noproxy '*' -4 --connect-timeout 2 --max-time 10 -sS "$@"
}
start_server() {
  php -d opcache.enable_cli=0 -S 127.0.0.1:8766 -t "$tmp/public_html" "$tmp/router.php" >"$tmp/server.log" 2>&1 &
  pid=$!
  local ready=0 status
  for i in $(seq 1 40); do
    if ! kill -0 "$pid" 2>/dev/null; then
      echo "::error::Temporary PHP server exited before readiness" >&2
      return 1
    fi
    if status=$(request -o /dev/null -w '%{http_code}' "$url" 2>/dev/null) && [ "$status" = 405 ]; then
      ready=1
      break
    fi
    sleep 0.25
  done
  if [ "$ready" != 1 ]; then
    echo "::error::Temporary PHP server did not return expected GET 405" >&2
    return 1
  fi
}
stop_server() {
  kill "$pid"
  wait "$pid" 2>/dev/null || true
  pid=""
}
expect_status() {
  local label="$1" expected="$2" actual
  shift 2
  if ! actual=$("$@"); then
    printf '::error::%s: HTTP transport failed\n' "$label" >&2
    return 1
  fi
  if [ "$actual" != "$expected" ]; then
    printf '::error::%s: expected HTTP %s, received %s\n' "$label" "$expected" "$actual" >&2
    return 1
  fi
  printf 'PASS: %s (HTTP %s)\n' "$label" "$actual"
}
configure false
start_server
payload='{"eventId":"12345678-1234-4234-8234-123456789099","policyVersion":"2026-12-v1","categories":{"analytics":false,"external":false,"marketing":false,"advertising":false},"action":"essential_only","eventType":"initial","revokedMask":0,"sourcePath":"/airport-transfers/"}'
post() {
  request -D "$tmp/headers" -o "$tmp/body" -w '%{http_code}' -H "Origin: $1" -H "Content-Type: $2" --data-binary "$3" "$url"
}
expect_status 'GET rejected' 405 request -o "$tmp/body" -w '%{http_code}' "$url"
expect_status 'Disabled ledger rejects valid POST' 503 post 'https://localhost:8766' 'application/json' "$payload"
grep -q '"accepted":false' "$tmp/body"
php -r 'require "admin-app/private/src/Core.php"; if ((int)\ITH\Admin\db()->query("SELECT COUNT(*) FROM admin_consent_events WHERE event_id=\"12345678-1234-4234-8234-123456789099\"")->fetchColumn()!==0) exit(1);'
stop_server
configure true
start_server
expect_status 'Foreign origin rejected' 403 post 'https://evil.example' 'application/json' "$payload"
expect_status 'Wrong content type rejected' 415 post 'https://localhost:8766' 'application/jsonx' "$payload"
expect_status 'Malformed payload rejected' 400 post 'https://localhost:8766' 'application/json' '{}'
expect_status 'Oversize payload rejected' 413 post 'https://localhost:8766' 'application/json' "$(printf '%2050s' '')"
expect_status 'Enabled valid choice accepted' 202 post 'https://localhost:8766' 'application/json; charset=UTF-8' "$payload"
grep -q '"accepted":true' "$tmp/body"
grep -qi '^Cache-Control: .*no-store' "$tmp/headers"
if grep -qi '^Set-Cookie:' "$tmp/headers"; then
  echo "::error::Consent endpoint unexpectedly sets a cookie" >&2
  exit 1
fi
expect_status 'Identical retry accepted' 202 post 'https://localhost:8766' 'application/json' "$payload"
php -r 'require "admin-app/private/src/Core.php"; $row=\ITH\Admin\db()->query("SELECT COUNT(*) AS n,MAX(source_path) AS path FROM admin_consent_events WHERE event_id=\"12345678-1234-4234-8234-123456789099\"")->fetch(); if ((int)$row["n"]!==1 || $row["path"]!=="/airport-transfers/") exit(1);'
echo "PASS: real HTTP endpoint is disabled by default, rejects malformed requests, and records only enabled valid choices"
