#!/usr/bin/env python3
"""Map live PHP dependencies and optionally create a private verified rollback archive.

Runs on the approved Hostinger account. Never execute application code, print
source/configuration, include credentials in GitHub, or modify the webroot.
"""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import stat
import subprocess
import tarfile
import tempfile

MAX_FILES = 100
MAX_BYTES = 20 * 1024 * 1024
CONFIG_NAMES = (".htaccess", ".user.ini", "php.ini")
PRIVATE_CONFIG = "ith-hostinger-config.php"
BINARIES = {v: f"/opt/alt/php{v}/usr/bin/php" for v in ("83", "84", "85")}
CALLS = ("curl_close", "curl_share_close", "mysqli_ping", "fgetcsv", "fputcsv",
         "trigger_error", "utf8_encode", "utf8_decode", "gd_info", "imagecreate",
         "gmp_init", "imap_open", "locale_get_default", "xmlrpc_encode",
         "timezone_version_get", "tidy_parse_string")
CLASSES = ("Imagick", "IntlDateFormatter", "NumberFormatter", "Collator",
           "Normalizer", "SoapClient", "SoapServer", "ZipArchive", "GMP", "IntlCalendar")
TOKENIZER = r"""
$source = file_get_contents($argv[1]);
if ($source === false) exit(2);
$allowed = json_decode($argv[2], true);
$calls = json_decode($argv[3], true);
$classes = json_decode($argv[4], true);
$tokens = token_get_all($source);
$result = ['calls'=>[], 'classes'=>[], 'includes'=>[], 'config_hints'=>[]];
$names = array_map('strtolower', $allowed);
foreach ($tokens as $i=>$token) {
    if (!is_array($token)) continue;
    [$kind,$value,$line] = $token;
    $lower = strtolower(ltrim($value,'\\'));
    if (in_array($kind, [T_STRING, T_NAME_FULLY_QUALIFIED], true)) {
        $next = $i+1;
        while (isset($tokens[$next]) && is_array($tokens[$next]) &&
               in_array($tokens[$next][0],[T_WHITESPACE,T_COMMENT,T_DOC_COMMENT],true)) $next++;
        if (in_array($lower,$calls,true) && ($tokens[$next]??null)==='(') {
            $result['calls'][$lower][]=$line;
        }
        if (in_array($lower,$classes,true)) $result['classes'][$lower][]=$line;
    }
    if (in_array($kind,[T_REQUIRE,T_REQUIRE_ONCE,T_INCLUDE,T_INCLUDE_ONCE],true)) {
        $expression = '';
        for ($j=$i+1;$j<count($tokens) && $j<$i+150;$j++) {
            $part=$tokens[$j];
            if ($part===';') break;
            $expression .= is_array($part)?$part[1]:$part;
        }
        $targets=[];
        foreach ($names as $k=>$name) {
            if (stripos($expression,$name)!==false) $targets[]=$allowed[$k];
        }
        $result['includes'][]=['line'=>$line,'known_filename_hints'=>$targets];
    }
    if ($kind===T_CONSTANT_ENCAPSED_STRING && stripos($value,'ith-hostinger-config.php')!==false) {
        $result['config_hints'][]=$line;
    }
}
echo json_encode($result, JSON_THROW_ON_ERROR);
"""


def safe_file(path, domain):
    # Refuse symlinks or unusual file types, including in ancestor directories.
    if domain not in path.parents:
        raise ValueError("Path outside approved site directory")
    for part in (path, *path.parents):
        if part == domain.parent:
            break
        if part.is_symlink():
            raise ValueError("Symlink in backup scope")
    if not path.is_file():
        raise ValueError("Expected regular file")
    return path


def collect(root):
    domain = root.parent
    files = set()
    php = set()
    for directory, dirs, names in os.walk(root, followlinks=False):
        base = Path(directory)
        dirs[:] = [d for d in dirs if not (base / d).is_symlink()]
        for name in names:
            path = base / name
            if name.lower().endswith(".php"):
                php.add(safe_file(path, domain))
    if not php or len(php) > MAX_FILES:
        raise ValueError("Unexpected PHP inventory size")
    private = domain / PRIVATE_CONFIG
    if not private.is_file() or private.is_symlink():
        raise ValueError("Expected private site config is missing or unsafe")
    php.add(safe_file(private, domain))
    files.update(php)
    directories = {domain, root}
    for file in php:
        for directory in file.parents:
            if directory == domain.parent:
                break
            directories.add(directory)
    for directory in directories:
        for name in CONFIG_NAMES:
            path = directory / name
            if path.exists() or path.is_symlink():
                files.add(safe_file(path, domain))
    if len(files) > MAX_FILES or sum(p.stat().st_size for p in files) > MAX_BYTES:
        raise ValueError("Backup exceeds reviewed scope limits")
    return sorted(php), sorted(files)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def lint(binary, file):
    result = subprocess.run([binary, "-d", "display_errors=stderr", "-d",
                             "error_reporting=-1", "-d", "log_errors=0",
                             "-l", str(file)], capture_output=True, timeout=30)
    raw = result.stdout + result.stderr
    warning = bool(re.search(rb"\b(?:deprecated|warning|notice|fatal error|parse error)\b",
                             raw, re.I))
    return result.returncode == 0, warning


def audit(root, php):
    domain = root.parent
    binary = BINARIES["83"]
    if not os.access(binary, os.X_OK):
        raise ValueError("PHP 8.3 CLI unavailable for tokenizer")
    # Only print reviewed relative names; never display source or arbitrary
    # string literals, include expressions, environment values or lint output.
    known = sorted(set(p.name for p in php) - {"index.php"})
    for file in php:
        rel = str(file.relative_to(domain))
        if not re.fullmatch(r"[A-Za-z0-9_./-]+", rel):
            raise ValueError("Unexpected PHP filename")
        result = subprocess.run(
            [binary, "-d", "display_errors=stderr", "-d", "log_errors=0", "-r",
             TOKENIZER, str(file), json.dumps(known),
             json.dumps(list(CALLS)), json.dumps([c.lower() for c in CLASSES])],
            capture_output=True, timeout=30,
        )
        if result.returncode != 0:
            raise ValueError("PHP tokenizer failed")
        metadata = json.loads(result.stdout)
        print("PHP_FILE", rel, flush=True)
        print("PHP_CALL_HINTS", json.dumps(metadata["calls"], sort_keys=True), flush=True)
        print("PHP_CLASS_HINTS", json.dumps(metadata["classes"], sort_keys=True), flush=True)
        print("PHP_INCLUDE_HINTS", json.dumps(metadata["includes"], sort_keys=True), flush=True)
        if metadata["config_hints"]:
            print("PHP_PRIVATE_CONFIG_REFERENCE_LINES", metadata["config_hints"], flush=True)
        for version, executable in BINARIES.items():
            if not os.access(executable, os.X_OK):
                print(f"PHP_LINT {version}: unavailable", flush=True)
                continue
            passed, warning = lint(executable, file)
            print(f"PHP_LINT {version}: {'PASS' if passed else 'FAIL'}, "
                  f"diagnostic={'yes' if warning else 'no'}", flush=True)
    for name in CONFIG_NAMES:
        print(f"PHP_CONFIG_PRESENT {name}: "
              f"{'yes' if (root / name).is_file() else 'no'}", flush=True)
    print("PHP_PRIVATE_CONFIG_PRESENT: yes", flush=True)
    print("PHP_MAPPING_LIMITATION: filename hints are not resolved dependency paths; "
          "dynamic includes, server environment and web SAPI require follow-up", flush=True)


def backup(root, files, run):
    domain = root.parent
    if not re.fullmatch(r"[0-9]+-[0-9]+", run):
        raise ValueError("Invalid workflow run identifier")
    os.umask(0o077)
    destination = domain / "php-upgrade-backups"
    if destination.is_symlink():
        raise ValueError("Backup directory is a symlink")
    destination.mkdir(mode=0o700, exist_ok=True)
    if not destination.is_dir() or stat.S_IMODE(destination.stat().st_mode) & 0o077:
        raise ValueError("Backup directory is not private")
    target = Path(tempfile.mkdtemp(prefix=run + "-", dir=destination))
    archive = target / "php-config.tar.gz"
    manifest_path = target / "manifest.json"
    try:
        expected = {}
        for file in files:
            safe_file(file, domain)
            expected[str(file.relative_to(domain))] = {
                "sha256": digest(file.read_bytes()),
                "mode": stat.S_IMODE(file.stat().st_mode),
                "bytes": file.stat().st_size,
            }
        with tarfile.open(archive, "x:gz") as out:
            for file in files:
                out.add(file, arcname=str(file.relative_to(domain)), recursive=False)
        os.chmod(archive, 0o600)
        with tarfile.open(archive, "r:gz") as saved:
            members = saved.getmembers()
            if len(members) != len(expected) or {m.name for m in members} != expected.keys():
                raise ValueError("Archive inventory mismatch")
            for member in members:
                item = expected[member.name]
                if not member.isfile() or member.size != item["bytes"]:
                    raise ValueError("Archive file type or size mismatch")
                stream = saved.extractfile(member)
                if stream is None or digest(stream.read()) != item["sha256"]:
                    raise ValueError("Archive integrity mismatch")
                if stat.S_IMODE(member.mode) != item["mode"]:
                    raise ValueError("Archive mode mismatch")
                original = safe_file(domain / member.name, domain)
                if digest(original.read_bytes()) != item["sha256"]:
                    raise ValueError("Source changed during backup")
        manifest_path.write_text(json.dumps({
            "version": 1, "run": run, "files": expected,
            "archive_sha256": digest(archive.read_bytes()),
        }, indent=2) + "\n", encoding="utf-8")
        os.chmod(manifest_path, 0o600)
        if any(stat.S_IMODE(p.stat().st_mode) & 0o077 for p in
               (target, archive, manifest_path)):
            raise ValueError("Backup permissions are not private")
        print("PHP_BACKUP_VERIFIED: yes", flush=True)
        print("PHP_BACKUP_LOCATION:", "php-upgrade-backups/" + target.name, flush=True)
        print("PHP_BACKUP_FILE_COUNT:", len(expected), flush=True)
        print("PHP_BACKUP_ARCHIVE_BYTES:", archive.stat().st_size, flush=True)
        print("PHP_BACKUP_SCOPE: PHP sources and relevant existing site configuration only; "
              "no cache, logs, database, or site assets", flush=True)
    except Exception:
        # Remove only this newly created, private attempt; never touch originals.
        shutil.rmtree(target)
        raise


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("root")
    parser.add_argument("run")
    parser.add_argument("backup", choices=("true", "false"))
    args = parser.parse_args()
    root = Path(args.root.rstrip("/"))
    if not re.fullmatch(r"/home/[A-Za-z0-9_-]+/domains/[A-Za-z0-9.-]+/public_html", str(root)):
        raise ValueError("Unexpected webroot")
    if root.is_symlink() or root.parent.is_symlink() or not (root / ".ith-static-deploy-ok").is_file():
        raise ValueError("Unverified static webroot")
    php, files = collect(root)
    print("PHP_MAP_PUBLIC_COUNT:", len(php) - 1, flush=True)
    print("PHP_MAP_PRIVATE_COUNT: 1", flush=True)
    print("PHP_MAP_CONFIG_COUNT:", len(files) - len(php), flush=True)
    audit(root, php)
    if args.backup == "true":
        backup(root, files, args.run)
    else:
        print("PHP_BACKUP_SKIPPED: explicit backup input not selected", flush=True)


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        # Never forward arbitrary exception messages, paths or source to logs.
        print("PHP_PREPARATION_FAILED:", type(exc).__name__, flush=True)
        raise SystemExit(1)
