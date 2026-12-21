#!/usr/bin/env python3
"""Keep three automatic staging rollback generations, including the new attempt."""
import re
from pathlib import Path
import shutil
import sys

KEEP = 3
# Legacy previews used only the run ID; new previews also record the attempt.
RUN = re.compile(r"[1-9][0-9]*(?:-[1-9][0-9]*)?")
ATTEMPT = re.compile(r"[1-9][0-9]*-[1-9][0-9]*")
STAGING_DOMAIN = "desired-steelblue-salmon-97." + "hostinger" + "site.com"


def verified_staging_root(webroot, production_root):
    root = Path(webroot)
    prod = Path(production_root)
    expected = prod.parent.parent / STAGING_DOMAIN / "public_html"
    if (prod.name != "public_html" or prod.parent.name != "israel-taxi.com"
            or prod.parent.parent.name != "domains" or root != expected
            or root == prod or not root.is_absolute() or not prod.is_absolute()
            or any(not p.is_dir() or p.is_symlink() or p.resolve() != p
                   for p in (root, prod))):
        raise ValueError("not the isolated, verified staging webroot")
    for name in ("index.html", ".htaccess", "staging-version.txt"):
        marker = root / name
        if marker.is_symlink() or not marker.is_file():
            raise ValueError("missing or unsafe staging marker")
    if (root / "wp-config.php").exists() or (root / "wp-admin").exists():
        raise ValueError("unexpected WordPress files in staging")
    if 'X-Robots-Tag "noindex, nofollow, noarchive"' not in (root / ".htaccess").read_text():
        raise ValueError("staging noindex protection missing")
    return root


def prepare_backup(webroot, production_root, attempt):
    # Validate before touching any filesystem path outside the staging webroot.
    root = verified_staging_root(webroot, production_root)
    if not ATTEMPT.fullmatch(attempt):
        raise ValueError("invalid staging run ID or attempt")
    backups = root.parent / "staging-preview-backups"
    if backups.is_symlink() or (backups.exists() and
            (not backups.is_dir() or backups.resolve() != backups)):
        raise ValueError("unsafe staging backup directory")
    backups.mkdir(mode=0o700, exist_ok=True)
    current = backups / attempt
    if current.exists() or current.is_symlink():
        raise ValueError("staging backup attempt already exists; refusing to overwrite")

    # Keep manual folders, files and symlinks, even if their names resemble runs.
    runs = [p for p in backups.iterdir()
            if RUN.fullmatch(p.name) and not p.is_symlink() and p.is_dir()]
    runs.sort(key=lambda p: (p.lstat().st_mtime_ns, tuple(map(int, p.name.split("-")))),
              reverse=True)
    retained = runs[:KEEP - 1]
    obsolete = runs[KEEP - 1:]

    # Fail closed if safe recursive deletion is not available or a path is unsafe.
    if obsolete and not shutil.rmtree.avoids_symlink_attacks:
        raise ValueError("safe recursive backup removal is unavailable")
    for path in obsolete:
        if path.is_symlink() or not path.is_dir() or path.resolve() != path:
            raise ValueError("unsafe staging backup candidate")
    for path in obsolete:
        shutil.rmtree(path)
        print(f"Removed obsolete staging backup: {path.name}")

    # Reserve the new generation only after pruning, to free quota before upload.
    current.mkdir(mode=0o700)
    print("Retained previous staging backups:", ", ".join(p.name for p in retained) or "none")
    print(f"Reserved staging backup: {current.name}")
    return current


if __name__ == "__main__":
    if len(sys.argv) != 4:
        sys.exit("usage: prepare-staging-backup.py WEBROOT PRODUCTION_ROOT RUN-ID-ATTEMPT")
    prepare_backup(sys.argv[1], sys.argv[2], sys.argv[3])
