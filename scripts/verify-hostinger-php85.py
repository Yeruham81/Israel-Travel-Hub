#!/usr/bin/env python3
"""Verify the actual PHP web runtime, then check the public APIs.
Only a short-lived, authenticated, non-sensitive diagnostic file is created.
No application configuration, email, cache or PHP settings are changed.
"""
import hashlib
import json
import os
from pathlib import Path
import re
import secrets
import stat
import subprocess
import sys
import time
from urllib.error import HTTPError
from urllib.request import Request, urlopen

ORIGIN = "https://www.israel-taxi.com"
REQUIRED = ("curl", "filter", "hash", "json", "mbstring", "openssl")
BASELINE_EXTRA = ("gd", "gmp", "imagick", "imap", "intl", "soap", "tidy", "timezonedb", "xmlrpc", "zip")
PHP = "/opt/alt/php85/usr/bin/php"
FILES = ("public_html/api/_internal/fx.php", "public_html/api/_internal/quote.php",
         "public_html/api/_internal/shared.php", "public_html/api/exchange-rates/index.php",
         "public_html/api/quote-request/index.php", "public_html/default.php",
         "ith-hostinger-config.php")


class CheckError(Exception):
    pass


def checked_file(domain, relative):
    p = domain / relative
    if not p.is_file() or p.is_symlink():
        raise CheckError("Expected regular site file missing")
    for parent in p.parents:
        if parent.is_symlink():
            raise CheckError("Unexpected symlink")
        if parent == domain:
            break
    return p


def request(path, token=None):
    headers = {"Accept": "application/json", "Cache-Control": "no-cache, no-store",
               "User-Agent": "IsraelTaxi-PHP-Verification/1.0"}
    if token:
        headers["X-ITH-Diagnostic"] = token
    req = Request(ORIGIN + path, headers=headers)
    with urlopen(req, timeout=20) as response:
        if response.status != 200 or response.geturl() != ORIGIN + path:
            raise CheckError("Unexpected HTTP response")
        if "application/json" not in response.headers.get("Content-Type", "").lower():
            raise CheckError("Expected JSON response")
        return json.loads(response.read(1024 * 1024))


def lint(domain):
    for relative in FILES:
        path = checked_file(domain, relative)
        result = subprocess.run([PHP, "-d", "display_errors=stderr", "-d",
                                 "error_reporting=-1", "-d", "log_errors=0",
                                 "-l", str(path)], capture_output=True, timeout=30)
        if result.returncode or result.stderr or re.search(
                rb"\b(?:deprecated|warning|notice|fatal error|parse error)\b", result.stdout, re.I):
            raise CheckError("PHP 8.5 lint failed")
        if relative.endswith(("/fx.php", "/quote.php")) and re.search(rb"\bcurl_close\s*\(", path.read_bytes(), re.I):
            raise CheckError("Deprecated curl_close still present")
    print("POST_UPGRADE_LINT_OK: 7/7 files; both deprecated calls absent", flush=True)


def web_runtime(root):
    # A randomly named PHP file has no credentials or application configuration.
    # Require a random header (only its digest is embedded), reject other requests,
    # expire after 180 seconds, and remove the file even on HTTP/test failure.
    token = secrets.token_hex(32)
    digest = hashlib.sha256(token.encode()).hexdigest()
    nonce = secrets.token_hex(16)
    name = "ith-php-check-" + nonce + ".php"
    deadline = int(time.time()) + 180
    modules = ", ".join("'" + x + "'" for x in REQUIRED + BASELINE_EXTRA)
    source = """<?php
header('Cache-Control: no-store, private, max-age=0');
header('X-Robots-Tag: noindex, nofollow');
if (time() > DEADLINE || !hash_equals('DIGEST', hash('sha256', $_SERVER['HTTP_X_ITH_DIAGNOSTIC'] ?? ''))) {
    http_response_code(404);
    exit;
}
header('Content-Type: application/json');
$extensions = [];
foreach ([MODULES] as $module) $extensions[$module] = extension_loaded($module);
echo json_encode(['nonce'=>'NONCE', 'version'=>PHP_VERSION, 'sapi'=>PHP_SAPI,
    'extensions'=>$extensions, 'curl_init'=>function_exists('curl_init') && curl_init() !== false,
    'display_errors'=>(bool) ini_get('display_errors'),
    'log_errors'=>(bool) ini_get('log_errors')], JSON_THROW_ON_ERROR);
""".replace("DEADLINE", str(deadline)).replace("DIGEST", digest).replace("MODULES", modules).replace("NONCE", nonce)
    path = root / name
    created = False
    try:
        with os.fdopen(os.open(str(path), os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), "w") as out:
            created = True
            out.write(source)
            out.flush()
            os.fchmod(out.fileno(), 0o644)
        try:
            request("/" + name)
        except HTTPError as exc:
            if exc.code != 404:
                raise CheckError("Diagnostic endpoint did not reject unauthenticated request")
        else:
            raise CheckError("Diagnostic endpoint accepted unauthenticated request")
        data = request("/" + name + "?check=" + nonce, token)
        version, sapi = data.get("version"), data.get("sapi")
        if data.get("nonce") != nonce or not isinstance(version, str) or not re.fullmatch(r"8\.\d+\.\d+(?:[-+.A-Za-z0-9]*)?", version):
            raise CheckError("Web diagnostic response not recognized")
        if sapi not in ("litespeed", "fpm-fcgi", "cgi-fcgi", "apache2handler", "cgi"):
            raise CheckError("Unexpected web SAPI")
        print("PHP_WEB_VERSION:", version, flush=True)
        print("PHP_WEB_SAPI:", sapi, flush=True)
        if not version.startswith("8.5."):
            raise CheckError("Website is not executing PHP 8.5")
        extensions = data.get("extensions", {})
        missing = [x for x in REQUIRED if extensions.get(x) is not True]
        print("PHP_WEB_REQUIRED_EXTENSIONS_MISSING:", ",".join(missing) or "none", flush=True)
        print("PHP_WEB_OPTIONAL_EXTENSIONS_MISSING:", ",".join(x for x in BASELINE_EXTRA if extensions.get(x) is not True) or "none", flush=True)
        print("PHP_WEB_DISPLAY_ERRORS:", data.get("display_errors") is True, flush=True)
        print("PHP_WEB_LOG_ERRORS:", data.get("log_errors") is True, flush=True)
        if missing or data.get("curl_init") is not True:
            raise CheckError("Required runtime capability missing")
    finally:
        if created:
            path.unlink()
            print("PHP_DIAGNOSTIC_FILE_REMOVED:", not path.exists(), flush=True)


def check_apis():
    # Fresh GET requests, no submission or email.
    for route in ("/api/quote-request/", "/api/exchange-rates/"):
        data = request(route + "?ith_verify=" + secrets.token_hex(8))
        if route.endswith("quote-request/") and data.get("available") is not True:
            raise CheckError("Enquiry API unavailable")
        if route.endswith("exchange-rates/") and data.get("status") not in ("fresh", "stale"):
            raise CheckError("Exchange rate API unavailable")
        print("POST_UPGRADE_API_OK:", route, flush=True)


def check_log_tail(root):
    # Report only counts; no contents, paths outside site, or assumption that
    # older log entries were produced by this upgrade.
    found = 0
    counts = {"fatal": 0, "deprecated": 0, "warning": 0}
    for rel in ("error_log", "php_error.log", "api/error_log", "api/quote-request/error_log",
                "api/exchange-rates/error_log", "api/_internal/error_log"):
        p = root / rel
        if not p.is_file() or p.is_symlink():
            continue
        if any(parent.is_symlink() for parent in p.parents):
            continue
        found += 1
        with p.open("rb") as log:
            log.seek(max(0, p.stat().st_size - 65536))
            tail = log.read(65536)
        for label, pattern in (("fatal", rb"PHP (?:Fatal|Parse) error"), ("deprecated", rb"PHP Deprecated"), ("warning", rb"PHP Warning")):
            counts[label] += len(re.findall(pattern, tail, re.I))
    print("PHP_LOG_TAIL_FILES:", found, flush=True)
    print("PHP_LOG_TAIL_COUNTS_HISTORICAL:", json.dumps(counts), flush=True)


def main():
    root = Path(sys.argv[1].rstrip("/"))
    if not re.fullmatch(r"/home/[A-Za-z0-9_-]+/domains/(?:www\.)?israel-taxi\.com/public_html", str(root)):
        raise CheckError("Unexpected production webroot")
    checked_file(root.parent, "public_html/.ith-static-deploy-ok")
    lint(root.parent)
    web_runtime(root)
    check_apis()
    check_log_tail(root)
    print("PHP85_POST_UPGRADE_VERIFIED: runtime and GET checks passed", flush=True)
    print("PHP85_LIMITATION: actual form POST/email and full server logs not verified", flush=True)


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        # Only our fixed messages are safe; raw HTTP or OS exceptions are not.
        detail = str(exc) if type(exc) is CheckError else "private diagnostic details withheld"
        print("PHP85_VERIFICATION_FAILED:", type(exc).__name__, detail, flush=True)
        raise SystemExit(1)
