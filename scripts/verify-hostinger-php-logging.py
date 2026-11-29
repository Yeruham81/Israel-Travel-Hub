#!/usr/bin/env python3
"""Opt-in web PHP logging verification. Never print log contents or private paths."""
import hashlib
import json
import os
from pathlib import Path
import re
import secrets
import stat
import sys
import time
from urllib.error import HTTPError
from urllib.request import Request, urlopen

ORIGIN = "https://www.israel-taxi.com"
TAIL = 256 * 1024
MAX_LOGS = 100

class CheckError(Exception):
    pass

def inside(path, directory):
    return path == directory or directory in path.parents

def public_logs(root):
    hits = []
    for directory, dirs, names in os.walk(root, followlinks=False):
        base = Path(directory)
        for name in dirs + names:
            low = name.lower()
            if (low in (".logs", "logs", "error_log", "php_errorlog")
                    or low.startswith(("error_log", "php_error"))
                    or re.search(r"\.log(?:[.-].*)?$", low)):
                hits.append(base / name)
    return hits

def candidates(home, explicit):
    directory = home / ".logs"
    paths = []
    if directory.is_dir() and not directory.is_symlink():
        for base, dirs, names in os.walk(directory, followlinks=False):
            dirs[:] = [d for d in dirs if not (Path(base) / d).is_symlink()]
            for name in names:
                p = Path(base) / name
                if p.is_file() and not p.is_symlink() and not name.endswith((".gz", ".zip")):
                    paths.append(p)
                    if len(paths) > MAX_LOGS:
                        raise CheckError("Too many private log candidates")
    if explicit is not None and explicit.is_file() and explicit not in paths:
        paths.append(explicit)
    return paths

def read_marker(path, marker):
    with path.open("rb") as stream:
        stream.seek(max(0, path.stat().st_size - TAIL))
        return marker in stream.read(TAIL)

def request(name, token, action):
    req = Request(ORIGIN + "/" + name + "?action=" + action,
                  headers={"X-ITH-Diagnostic": token, "Cache-Control": "no-store",
                           "Accept": "application/json", "User-Agent": "ITH-PHP-Log-Audit/1"})
    with urlopen(req, timeout=20) as response:
        if response.status != 200 or response.geturl() != req.full_url:
            raise CheckError("Unexpected diagnostic HTTP response")
        if "application/json" not in response.headers.get("Content-Type", "").lower():
            raise CheckError("Diagnostic did not return JSON")
        return json.loads(response.read(16384))

def main():
    root = Path(sys.argv[1].rstrip("/"))
    if not re.fullmatch(r"/home/[A-Za-z0-9_-]+/domains/(?:www\.)?israel-taxi\.com/public_html", str(root)):
        raise CheckError("Unexpected production webroot")
    if root.resolve() != root or not (root / ".ith-static-deploy-ok").is_file():
        raise CheckError("Unverified site root")
    home = root.parents[2]
    roots = [root, home / "public_html"]
    roots += list((home / "domains").glob("*/public_html"))
    public_roots = [p.resolve() for p in roots if p.exists()]
    if any(inside((home / ".logs").resolve(), p) for p in public_roots):
        raise CheckError("Default log directory resolves inside a webroot")
    before = public_logs(root)
    print("PUBLIC_LOG_CANDIDATES_BEFORE:", len(before), flush=True)
    if before:
        raise CheckError("Possible public log files or directories require private review")
    token = secrets.token_hex(32)
    marker = "ITH_PHP_LOG_VERIFICATION_" + secrets.token_hex(24)
    name = "ith-php-log-check-" + secrets.token_hex(16) + ".php"
    digest = hashlib.sha256(token.encode()).hexdigest()
    source = """<?php
header('Cache-Control: no-store, private, max-age=0');
header('X-Robots-Tag: noindex, nofollow');
if (time() > DEADLINE || !hash_equals('DIGEST', hash('sha256', $_SERVER['HTTP_X_ITH_DIAGNOSTIC'] ?? ''))) {
    http_response_code(404);
    exit;
}
header('Content-Type: application/json');
function ith_on($name) {
    return in_array(strtolower((string)ini_get($name)), ['1','on','yes','true'], true);
}
$config = ['version'=>PHP_VERSION, 'sapi'=>PHP_SAPI, 'log_errors'=>ith_on('log_errors'),
    'display_errors'=>ith_on('display_errors'), 'error_log'=>(string)ini_get('error_log'),
    'warning_reporting'=>(bool)(error_reporting() & E_USER_WARNING)];
if (($_GET['action'] ?? '') === 'emit') {
    if (!$config['log_errors'] || $config['display_errors'] || !$config['warning_reporting']) {
        http_response_code(409);
        exit;
    }
    trigger_error('MARKER', E_USER_WARNING);
}
echo json_encode($config, JSON_THROW_ON_ERROR);
""".replace("DEADLINE", str(int(time.time()) + 180)).replace("DIGEST", digest).replace("MARKER", marker)
    path = root / name
    created = False
    explicit = None
    try:
        with os.fdopen(os.open(str(path), os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), "w") as out:
            created = True
            out.write(source)
            out.flush()
            os.fchmod(out.fileno(), 0o644)
        try:
            request(name, "", "config")
        except HTTPError as exc:
            if exc.code != 404:
                raise CheckError("Diagnostic rejected with unexpected status")
        else:
            raise CheckError("Diagnostic accessible without authentication")
        cfg = request(name, token, "config")
        if not re.fullmatch(r"8\.5\.\d+(?:[-+.A-Za-z0-9]*)?", str(cfg.get("version"))):
            raise CheckError("Expected PHP 8.5 web runtime")
        print("PHP_WEB_LOG_ERRORS:", cfg.get("log_errors") is True, flush=True)
        print("PHP_WEB_DISPLAY_ERRORS:", cfg.get("display_errors") is True, flush=True)
        print("PHP_WEB_USER_WARNING_REPORTING:", cfg.get("warning_reporting") is True, flush=True)
        if cfg.get("log_errors") is not True or cfg.get("display_errors") is not False or cfg.get("warning_reporting") is not True:
            raise CheckError("Web logging or warning-reporting settings unsuitable")
        setting = cfg.get("error_log")
        if not isinstance(setting, str):
            raise CheckError("Invalid logging destination")
        if setting in ("", "syslog"):
            print("PHP_LOG_DESTINATION_TYPE: server-managed", flush=True)
        else:
            raw = Path(setting)
            if not raw.is_absolute():
                raise CheckError("Relative error_log destination; no warning emitted")
            explicit = raw.resolve()
            if not inside(explicit, home) or any(inside(explicit, p) for p in public_roots):
                raise CheckError("Explicit log destination not verified private; no warning emitted")
            if raw != explicit or (explicit.exists() and not explicit.is_file()):
                raise CheckError("Unsafe explicit log destination")
            print("PHP_LOG_DESTINATION_TYPE: private absolute file", flush=True)
        result = request(name, token, "emit")
        if result != cfg:
            raise CheckError("PHP configuration changed during probe")
        print("PHP_LOG_TEST_WARNING_EMITTED: yes", flush=True)
        matches = []
        for _ in range(10):
            matches = []
            for p in candidates(home, explicit):
                try:
                    resolved = p.resolve()
                    if not inside(resolved, home) or any(inside(resolved, x) for x in public_roots):
                        continue
                    if read_marker(resolved, marker.encode()):
                        matches.append(resolved)
                except OSError:
                    continue
            if matches:
                break
            time.sleep(2)
        after = public_logs(root)
        print("PUBLIC_LOG_CANDIDATES_AFTER:", len(after), flush=True)
        if after:
            raise CheckError("Potential public log appeared; inspect privately")
        if not matches:
            raise CheckError("Test marker not found in accessible private logs; logging destination unverified")
        if any(explicit is not None and p != explicit for p in matches) and explicit not in matches:
            raise CheckError("Configured file did not contain marker")
        for p in matches:
            mode = stat.S_IMODE(p.stat().st_mode)
            parent_mode = stat.S_IMODE(p.parent.stat().st_mode)
            if mode & 0o002 or parent_mode & 0o002:
                raise CheckError("Log file or directory world-writable")
            print("PHP_LOG_FILE_MODE:", format(mode, "04o"), flush=True)
            print("PHP_LOG_PARENT_MODE:", format(parent_mode, "04o"), flush=True)
        print("PHP_LOG_PRIVATE_MARKER_VERIFIED:", len(matches), flush=True)
        print("PHP_LOG_VERIFICATION_LIMIT: known account document roots and accessible logs; aliases and full server logs not enumerated", flush=True)
    finally:
        if created:
            path.unlink()
            print("PHP_LOG_DIAGNOSTIC_REMOVED:", not path.exists(), flush=True)

if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        print("PHP_LOG_VERIFICATION_FAILED:", str(exc) if type(exc) is CheckError else type(exc).__name__, flush=True)
        raise SystemExit(1)
