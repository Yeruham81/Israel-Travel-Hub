#!/usr/bin/env python3
"""Guarded two-line PHP 8.5 compatibility change; no mail or PHP version changes."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import stat
import subprocess
import tempfile
from urllib.request import Request, urlopen
import tarfile

TARGETS = {"public_html/api/_internal/fx.php": 58,
           "public_html/api/_internal/quote.php": 95}
BACKUP = "php-upgrade-backups/46264565871-1-9j9xp2i5"
ORIGIN = "https://www.israel-taxi.com"
PHPS = [f"/opt/alt/php{v}/usr/bin/php" for v in ("83", "84", "85")]

TOKEN_CHECK = r"""
$tokens = token_get_all(stream_get_contents(STDIN), TOKEN_PARSE);
$clean = [];
$spans = [];
$offset = 0;
foreach ($tokens as $token) {
    $length = strlen(is_array($token) ? $token[1] : $token);
    if (!(is_array($token) && in_array($token[0], [T_WHITESPACE, T_COMMENT, T_DOC_COMMENT], true))) {
        $clean[] = $token;
        $spans[] = [$offset, $length];
    }
    $offset += $length;
}
$matches = [];
foreach ($clean as $i => $t) {
    if (!is_array($t) || !in_array($t[0], [T_STRING, T_NAME_FULLY_QUALIFIED], true)
        || strtolower(ltrim($t[1], '\\')) !== 'curl_close') continue;
    $p = $clean[$i-1] ?? null;
    $arg = $clean[$i+2] ?? null;
    $ok = in_array($p, [';', '{', '}'], true)
        && ($clean[$i+1] ?? null) === '('
        && is_array($arg) && $arg[0] === T_VARIABLE
        && ($clean[$i+3] ?? null) === ')'
        && ($clean[$i+4] ?? null) === ';';
    $matches[] = ['line'=>$t[2], 'standalone'=>$ok,
        'previous_kind'=>is_array($p) ? token_name($p[0]) : (in_array($p, [';', '{', '}', ')', ':'], true) ? $p : 'other'),
        'simple_argument'=>is_array($arg) && $arg[0] === T_VARIABLE,
        'spans'=>$ok ? array_slice($spans, $i, 5) : []];
}
echo json_encode($matches, JSON_THROW_ON_ERROR);
"""


def sha(data):
    return hashlib.sha256(data).hexdigest()


def safe_file(domain, relative):
    path = domain / relative
    if not path.is_file() or path.is_symlink() or domain not in path.parents:
        raise ValueError("Unexpected file in approved scope")
    for ancestor in path.parents:
        if ancestor.is_symlink():
            raise ValueError("Symlink in approved scope")
        if ancestor == domain:
            break
    return path


def tokens(data):
    result = subprocess.run([PHPS[0], "-d", "display_errors=stderr",
                             "-d", "log_errors=0", "-r", TOKEN_CHECK],
                            input=data, capture_output=True, timeout=30)
    if result.returncode or result.stderr:
        print("PHP_TOKENIZER_STATUS:", result.returncode, "stderr_present", bool(result.stderr), flush=True)
        raise ValueError("PHP tokenizer failed")
    return json.loads(result.stdout)


def patch(data, line):
    matches = tokens(data)
    print("PHP_PATCH_TOKEN_CHECK:", json.dumps([
        {key: value for key, value in match.items() if key != "spans"}
        for match in matches
    ]), flush=True)
    if len(matches) != 1 or matches[0]["line"] != line or not matches[0]["standalone"]:
        raise ValueError("Expected exactly one standalone curl_close call")
    spans = matches[0]["spans"]
    if len(spans) != 5:
        raise ValueError("Unexpected PHP token span")
    previous_end = 0
    for index, (offset, length) in enumerate(spans):
        if offset < previous_end or length < 1 or offset + length > len(data):
            raise ValueError("Unexpected PHP token span")
        part = data[offset:offset+length]
        expected = (rb"(?:\\)?curl_close", rb"\(", rb"\$[A-Za-z_][A-Za-z0-9_]*", rb"\)", rb";")[index]
        if not re.fullmatch(expected, part, re.I):
            raise ValueError("Unexpected PHP token span")
        previous_end = offset + length
    # Remove only the five verified tokens, not the physical line.
    # Adjacent code, comments, whitespace and newline bytes remain identical.
    new = data
    for offset, length in reversed(spans):
        new = new[:offset] + new[offset+length:]
    if tokens(new):
        raise ValueError("Deprecated call remains")
    print("PHP_PATCH_TOKEN_SPANS_OK: exactly five call tokens removed", flush=True)
    return new


def self_test():
    fixtures = [
        (b"<?php\n$x = 1;\ncurl_close($ch);\nreturn $x;\n",
         b"<?php\n$x = 1;\n\nreturn $x;\n", 3),
        (b"<?php\n$x = 1; curl_close($ch); return $x;\n",
         b"<?php\n$x = 1;  return $x;\n", 2),
        (b"<?php\r\n$x = 1;\r\ncurl_close ( /* keep */ $ch ); // keep\r\nreturn $x;\r\n",
         b"<?php\r\n$x = 1;\r\n  /* keep */   // keep\r\nreturn $x;\r\n", 3),
        ("<?php\n$x = 'שלום'; curl_close($ch); return $x;\n".encode(),
         "<?php\n$x = 'שלום';  return $x;\n".encode(), 2),
    ]
    for source, expected, line in fixtures:
        if patch(source, line) != expected:
            raise ValueError("PHP patch fixture mismatch")
    for source in (b"<?php\nif ($ok) curl_close($ch);\n",
                   b"<?php\n$x = curl_close($ch);\n",
                   b"<?php\n$x = 1; curl_close(get_handle());\n"):
        try:
            patch(source, 2)
        except ValueError as exc:
            if str(exc) != "Expected exactly one standalone curl_close call":
                raise
        else:
            raise ValueError("Unsafe PHP patch fixture accepted")
    print("PHP_PATCH_FIXTURES_OK: 4 positive, 3 negative", flush=True)


def lint(path):
    for executable in PHPS:
        result = subprocess.run([executable, "-d", "display_errors=stderr",
                                 "-d", "error_reporting=-1", "-d", "log_errors=0",
                                 "-l", str(path)], capture_output=True, timeout=30)
        if result.returncode or result.stderr or re.search(
                rb"\b(?:deprecated|warning|notice|fatal error|parse error)\b", result.stdout, re.I):
            raise ValueError("PHP lint or diagnostics failure")


def atomic_replace(path, data, original, private):
    fd, name = tempfile.mkstemp(prefix=".php-change-", dir=private)
    temp = Path(name)
    try:
        with os.fdopen(fd, "wb") as out:
            out.write(data)
            out.flush()
            os.fsync(out.fileno())
            os.fchmod(out.fileno(), stat.S_IMODE(original.st_mode))
            if (os.fstat(out.fileno()).st_uid, os.fstat(out.fileno()).st_gid) != (original.st_uid, original.st_gid):
                os.fchown(out.fileno(), original.st_uid, original.st_gid)
        os.replace(temp, path)
    finally:
        if temp.exists():
            temp.unlink()


def probe():
    for route in ("/api/quote-request/", "/api/exchange-rates/"):
        req = Request(ORIGIN + route, headers={"Cache-Control": "no-cache",
                     "User-Agent": "IsraelTaxi-PHP-Compatibility/1.0", "Accept": "application/json"})
        with urlopen(req, timeout=20) as response:
            if response.status != 200 or response.geturl() != ORIGIN + route:
                raise ValueError("Unexpected live API response")
            data = json.loads(response.read(1024 * 1024))
            if route.endswith("quote-request/"):
                if data.get("available") is not True:
                    raise ValueError("Enquiry API unavailable")
            elif data.get("status") not in ("fresh", "stale"):
                raise ValueError("Exchange rate API unavailable")
        print("PHP_LIVE_GET_OK:", route, flush=True)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("root")
    parser.add_argument("mode", choices=("preview", "apply"))
    args = parser.parse_args()
    root = Path(args.root.rstrip("/"))
    if not re.fullmatch(r"/home/[A-Za-z0-9_-]+/domains/[A-Za-z0-9.-]+/public_html", str(root)):
        raise ValueError("Unexpected webroot")
    domain = root.parent
    self_test()
    safe_file(domain, "public_html/.ith-static-deploy-ok")
    archive = safe_file(domain, BACKUP + "/php-config.tar.gz")
    manifest_file = safe_file(domain, BACKUP + "/manifest.json")
    private = archive.parent
    for path in (private.parent, private, archive, manifest_file):
        if stat.S_IMODE(path.stat().st_mode) & 0o077:
            raise ValueError("Backup permissions are not private")
    manifest = json.loads(manifest_file.read_text(encoding="utf-8"))
    if manifest.get("version") != 1 or manifest.get("run") != "46264565871-1":
        raise ValueError("Unexpected rollback manifest")
    if sha(archive.read_bytes()) != manifest["archive_sha256"]:
        raise ValueError("Backup archive digest mismatch")

    print("PHP_PATCH_BACKUP_INTEGRITY_OK", flush=True)
    originals, changes, metadata = {}, {}, {}
    with tarfile.open(archive, "r:gz") as saved:
        for relative, expected in manifest["files"].items():
            print("PHP_PATCH_CHECK_MEMBER:", relative if relative in TARGETS else "non-target", flush=True)
            path = safe_file(domain, relative)
            member = saved.getmember(relative)
            if not member.isfile():
                raise ValueError("Backup member is not regular")
            stream = saved.extractfile(member)
            if stream is None:
                raise ValueError("Backup member missing")
            old = stream.read()
            info = path.stat()
            if sha(old) != expected["sha256"]:
                raise ValueError("Backup member digest mismatch")
            if stat.S_IMODE(info.st_mode) != expected["mode"]:
                raise ValueError("Live permissions differ from backup")
            live = path.read_bytes()
            if relative in TARGETS:
                new = patch(old, TARGETS[relative])
                if live not in (old, new):
                    raise ValueError("Target changed since verified backup")
                originals[relative], changes[relative], metadata[relative] = old, new, info
                print("PHP_PATCH_CONTEXT_OK:", relative, "line", TARGETS[relative], flush=True)
            elif sha(live) != expected["sha256"]:
                raise ValueError("Other backed-up file changed since backup")
    if set(changes) != set(TARGETS):
        raise ValueError("Incomplete backup targets")

    # Stage outside public_html, test both candidate files in all versions.
    os.umask(0o077)
    with tempfile.TemporaryDirectory(prefix=".php-preview-", dir=private) as tmp:
        for relative, data in changes.items():
            staged = Path(tmp) / Path(relative).name
            staged.write_bytes(data)
            lint(staged)
            print("PHP_CANDIDATE_LINT_OK:", relative, "8.3,8.4,8.5", flush=True)
    if args.mode == "preview":
        print("PHP_PATCH_PREVIEW_OK: no live files changed", flush=True)
        return

    probe()
    installed = []
    try:
        for relative, data in changes.items():
            path = safe_file(domain, relative)
            live = path.read_bytes()
            if live == data:
                print("PHP_PATCH_ALREADY_APPLIED:", relative, flush=True)
                continue
            if live != originals[relative]:
                raise ValueError("Concurrent target change detected")
            atomic_replace(path, data, metadata[relative], private)
            installed.append(relative)
        # Validate all seven deployed PHP files, including private config.
        for relative in manifest["files"]:
            if relative.endswith(".php"):
                lint(safe_file(domain, relative))
        for relative, expected in changes.items():
            if safe_file(domain, relative).read_bytes() != expected:
                raise ValueError("Installed bytes differ from validated candidate")
        probe()
    except Exception:
        for relative in reversed(installed):
            path = safe_file(domain, relative)
            if path.read_bytes() != changes[relative]:
                raise RuntimeError("Concurrent change blocks automatic rollback")
            atomic_replace(path, originals[relative], metadata[relative], private)
        print("PHP_PATCH_ROLLED_BACK: newly changed files restored", flush=True)
        raise
    print("PHP_PATCH_APPLIED_VERIFIED: two targeted calls removed; all PHP lint checks passed", flush=True)
    print("PHP_PATCH_LIMITATION: live GET only; POST delivery and PHP web version not changed", flush=True)


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        # Only fixed, source-controlled error labels may be emitted.
        allowed = ["Unexpected file in approved scope","Symlink in approved scope","PHP tokenizer failed","Expected exactly one standalone curl_close call","Unexpected PHP token span","Deprecated call remains","PHP patch fixture mismatch","Unsafe PHP patch fixture accepted","PHP lint or diagnostics failure","Unexpected live API response","Enquiry API unavailable","Exchange rate API unavailable","Unexpected webroot","Backup permissions are not private","Unexpected rollback manifest","Backup archive digest mismatch","Backup member is not regular","Backup member missing","Backup member digest mismatch","Live permissions differ from backup","Target changed since verified backup","Other backed-up file changed since backup","Incomplete backup targets","Concurrent target change detected","Installed bytes differ from validated candidate"]
        reason = str(exc) if type(exc) is ValueError and str(exc) in allowed else "unclassified (private details withheld)"
        print("PHP_PATCH_FAILED:", type(exc).__name__, reason, flush=True)
        raise SystemExit(1)
