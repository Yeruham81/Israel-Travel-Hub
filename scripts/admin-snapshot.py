#!/usr/bin/env python3
"""Private admin rollback snapshots: create before upload, mark after smoke.

Only new managed snapshots with explicit success evidence are pruned.
Legacy, failed, unknown and unsafe entries are never automatically deleted.
"""
import os
from pathlib import Path
import re
import shutil
import stat
import sys
import tempfile

RUN = re.compile(r"[0-9]{8,15}-[1-9][0-9]{0,2}")
TAG = ".ith-admin-snapshot-v1"
SUCCESS = ".successful"
KEEP = 5

def safe_dir(path):
    return path.is_dir() and not path.is_symlink() and path.resolve() == path

def regular(path):
    return not path.is_symlink() and path.is_file() and path.stat().st_nlink == 1

def private_dir(path):
    return safe_dir(path) and path.stat().st_uid == os.getuid() and stat.S_IMODE(path.stat().st_mode) == 0o700

def root_for(domain):
    if not safe_dir(domain) or not regular(domain / "public_html" / ".ith-static-deploy-ok"):
        raise ValueError("unverified site")
    root = domain / "private-admin-backups"
    if root.exists() or root.is_symlink():
        if not private_dir(root):
            raise ValueError("unsafe snapshot root")
    return root

def copy_file(source, target):
    if not regular(source):
        raise ValueError("unsafe snapshot source")
    shutil.copyfile(source, target)
    target.chmod(0o600)

def copy_code(source, target, pattern):
    if not safe_dir(source):
        raise ValueError("unsafe code directory")
    target.mkdir(mode=0o700)
    for entry in source.iterdir():
        if pattern.fullmatch(entry.name):
            copy_file(entry, target / entry.name)

def create(domain, run):
    if not RUN.fullmatch(run):
        raise ValueError("invalid run")
    root = root_for(domain)
    web = domain / "public_html" / "admin"
    private = domain / "private-admin"
    if not (web / ".ith-admin-deploy-ok").exists() and not (web / ".ith-admin-deploy-ok").is_symlink():
        if (web / "index.php").exists() or (web / "index.php").is_symlink():
            raise ValueError("unverified existing admin")
        return False
    if not safe_dir(web) or not regular(web / ".ith-admin-deploy-ok") or not private_dir(private):
        raise ValueError("unsafe admin source")
    root.mkdir(mode=0o700, exist_ok=True)
    if not private_dir(root):
        raise ValueError("unsafe snapshot root")
    target = root / run
    if target.exists() or target.is_symlink():
        raise ValueError("snapshot already exists")
    tmp = Path(tempfile.mkdtemp(prefix=".snapshot-", dir=root))
    try:
        out = tmp / "web"
        out.mkdir(mode=0o700)
        for name in (".ith-admin-deploy-ok", ".htaccess", "index.php", "consent.php"):
            p = web / name
            if p.exists() or p.is_symlink():
                copy_file(p, out / name)
        if not regular(out / "index.php") or not regular(out / ".htaccess"):
            raise ValueError("incomplete admin snapshot")
        copy_code(web / "assets", out / "assets", re.compile(r"[A-Za-z0-9_.-]+\.(?:css|js|svg|png|webp|woff2?)"))
        for name in ("src", "bin"):
            copy_code(private / name, tmp / name, re.compile(r"[A-Za-z0-9_.-]+\.(?:php|sh)"))
        copy_file(private / "schema.sql", tmp / "schema.sql")
        (tmp / TAG).touch(exist_ok=False)
        tmp.rename(target)
    finally:
        if tmp.exists():
            shutil.rmtree(tmp)
    return True

def managed(path):
    if not RUN.fullmatch(path.name) or not private_dir(path) or not regular(path / TAG):
        return False
    if set(p.name for p in path.iterdir()) not in (
        {TAG, "web", "src", "bin", "schema.sql"},
        {TAG, SUCCESS, "web", "src", "bin", "schema.sql"},
    ):
        return False
    for directory, dirs, files in os.walk(path, followlinks=False):
        d = Path(directory)
        if any(not private_dir(d / name) for name in dirs):
            return False
        if any(not regular(d / name) or stat.S_IMODE((d / name).stat().st_mode) != 0o600 for name in files):
            return False
    return all(regular(path / "web" / n) for n in ("index.php", ".htaccess", ".ith-admin-deploy-ok")) and regular(path / "schema.sql")

def finish(domain, run):
    if not RUN.fullmatch(run):
        raise ValueError("invalid run")
    root = root_for(domain)
    target = root / run
    if not target.exists() and not target.is_symlink():
        return 0  # First install: no previous code snapshot.
    if not managed(target) or (target / SUCCESS).exists() or (target / SUCCESS).is_symlink():
        raise ValueError("invalid current snapshot")
    (target / SUCCESS).touch(exist_ok=False)
    successful = [p for p in root.iterdir() if managed(p) and regular(p / SUCCESS)]
    successful.sort(key=lambda p: ((p / SUCCESS).stat().st_mtime_ns, p.name), reverse=True)
    removed = 0
    # Never delete the current snapshot, even when clocks or timestamps differ.
    keep = {target, *[p for p in successful if p != target][:KEEP - 1]}
    for p in successful:
        if p not in keep:
            if not managed(p) or not regular(p / SUCCESS):
                raise ValueError("snapshot changed")
            shutil.rmtree(p)
            removed += 1
    return removed

if __name__ == "__main__":
    os.umask(0o077)
    if len(sys.argv) != 4 or sys.argv[1] not in ("create", "finish"):
        sys.exit("usage: admin-snapshot.py create|finish DOMAIN RUN-ID-ATTEMPT")
    try:
        domain = Path(sys.argv[2])
        if not re.fullmatch(r"/home/[A-Za-z0-9_-]+/domains/[A-Za-z0-9.-]+", str(domain)):
            raise ValueError("invalid domain")
        if sys.argv[1] == "create":
            print("Admin snapshot created." if create(domain, sys.argv[3]) else "No previous admin snapshot.")
        else:
            print(f"Admin snapshot maintenance: removed {finish(domain, sys.argv[3])} older confirmed snapshots.")
    except (OSError, ValueError):
        sys.exit("Admin snapshot operation blocked; check private storage.")
