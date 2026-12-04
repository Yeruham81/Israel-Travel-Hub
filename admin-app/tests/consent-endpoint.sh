#!/usr/bin/env bash
set -euo pipefail
tmp="$(mktemp -d)"
pid=""
trap 'if [ -n "$pid" ]; then kill "$pid" 2>/dev/null || true; fi; rm -rf "$tmp"' EXIT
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
  printf "<?php return array_replace(require __DIR__.'/config-base.php',['consent_origin'=>'https://localhost:8766','consent_ledger_enabled'=>%s]);\n" "$1" > "$tmp/private-admin/config.php"
}
configure false
php -S 127.0.0.1:8766 -t "$tmp/public_html" "$tmp/router.php" >"$tmp/server.log" 2>&1 &
pid=$!
url=http://localhost:8766/admin/consent.php
for i in $(seq 1 20); do
  if curl -4 -sS -o /dev/null "$url"; then break; fi
  sleep 1
done
payload='{"eventId":"12345678-1234-4234-8234-123456789099","policyVersion":"2026-12-v1","categories":{"analytics":false,"external":false,"marketing":false,"advertising":false},"action":"essential_only","eventType":"initial","revokedMask":0,"sourcePath":"/airport-transfers/"}'
post() {
  curl -4 -sS -D "$tmp/headers" -o "$tmp/body" -w '%{http_code}' -H "Origin: $1" -H "Content-Type: $2" --data-binary "$3" "$url"
}
test "$(curl -4 -sS -o "$tmp/body" -w '%{http_code}' "$url")" = 405
test "$(post 'https://localhost:8766' 'application/json' "$payload")" = 503
grep -q '"accepted":false' "$tmp/body"
php -r 'require "admin-app/private/src/Core.php"; if ((int)\ITH\Admin\db()->query("SELECT COUNT(*) FROM admin_consent_events WHERE event_id=\"12345678-1234-4234-8234-123456789099\"")->fetchColumn()!==0) exit(1);'
configure true
test "$(post 'https://evil.example' 'application/json' "$payload")" = 403
test "$(post 'https://localhost:8766' 'application/jsonx' "$payload")" = 415
test "$(post 'https://localhost:8766' 'application/json' '{}')" = 400
test "$(post 'https://localhost:8766' 'application/json' "$(printf '%2050s' '')")" = 413
test "$(post 'https://localhost:8766' 'application/json; charset=UTF-8' "$payload")" = 202
grep -q '"accepted":true' "$tmp/body"
grep -qi '^Cache-Control: .*no-store' "$tmp/headers"
! grep -qi '^Set-Cookie:' "$tmp/headers"
test "$(post 'https://localhost:8766' 'application/json' "$payload")" = 202
php -r 'require "admin-app/private/src/Core.php"; $row=\ITH\Admin\db()->query("SELECT COUNT(*) AS n,MAX(source_path) AS path FROM admin_consent_events WHERE event_id=\"12345678-1234-4234-8234-123456789099\"")->fetch(); if ((int)$row["n"]!==1 || $row["path"]!=="/airport-transfers/") exit(1);'
echo "PASS: real HTTP endpoint is disabled by default, rejects malformed requests, and records only enabled valid choices"
