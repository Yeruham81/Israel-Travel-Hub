#!/usr/bin/env python3
"""Post-deploy storage maintenance. Run on the verified static webroot only.

No general rsync --delete: protect server files, unknown assets, retained
generations and dependencies referenced by live (including obsolete) pages.
"""
import json
import os
from pathlib import Path
import re
import shutil
import sys
import time

KEEP = 3
GRACE = 14 * 86400
RUN = re.compile(r"[0-9]+-[0-9]+")
# Vite's default 8-character hash. Unknown legacy images are never removed.
HASHED = re.compile(r"(.+)-[A-Za-z0-9_-]{8}\.(js|css|mjs|woff2?|ttf|png|jpe?g|webp|avif|svg|gif|ico)")
TEXT = {".html", ".htm", ".js", ".mjs", ".css", ".json", ".webmanifest", ".xml", ".svg", ".php", ".txt", ".map", ".ini", ".htaccess"}
TOKEN = re.compile(rb"[A-Za-z0-9_.-]+\.(?:js|css|mjs|woff2?|ttf|png|jpe?g|webp|avif|svg|gif|ico)")
SAFE_NAME = re.compile(r"[A-Za-z0-9_.-]+")


def regular(path):
    return not path.is_symlink() and path.is_file()


def manifest(path):
    if not regular(path):
        raise ValueError("missing or unsafe asset manifest")
    names = set(path.read_text().splitlines())
    if not names or any(not SAFE_NAME.fullmatch(n) or n in {".", ".."} for n in names):
        raise ValueError("invalid or empty asset manifest")
    return names


def atomic_json(path, obj):
    temp = path.with_name(path.name + ".tmp")
    if path.is_symlink() or temp.exists() or temp.is_symlink():
        raise ValueError("unsafe catalog path")
    with temp.open("x") as out:
        json.dump(obj, out, sort_keys=True)
    temp.replace(path)


def verified_root(webroot):
    root = Path(webroot)
    if (not re.fullmatch(r"/home/[A-Za-z0-9_-]+/domains/[A-Za-z0-9.-]+/public_html", str(root))
            or root.resolve() != root
            or not regular(root / ".ith-static-deploy-ok")
            or not regular(root / "index.html")
            or any((root / n).exists() for n in ("wp-config.php", "wp-load.php", "wp-admin", "wp-includes"))
            or not all(regular(root / "api" / n / "index.php") for n in ("quote-request", "exchange-rates"))):
        raise ValueError("not the verified static webroot")
    return root


def maintain(webroot, run, now=None):
    root = verified_root(webroot)
    if not RUN.fullmatch(run):
        raise ValueError("invalid deployment run")
    return maintain_verified(root, run, time.time() if now is None else now)


def maintain_verified(root, run, now, dry_run=False):
    backups = root.parent / "deployment-backups"
    assets = root / "assets"
    active = backups / run
    for path in (backups, active, assets):
        if path.is_symlink() or not path.is_dir():
            raise ValueError("missing or unsafe maintenance directory")

    current = manifest(active / ".asset-manifest")
    if any(not regular(assets / n) for n in current):
        raise ValueError("build assets missing from live server; no cleanup")

    # Only directories created by our workflow; unrelated directories untouched.
    runs = [p for p in backups.iterdir()
            if RUN.fullmatch(p.name) and p.is_dir() and not p.is_symlink()]
    previous = [p for p in runs if p != active and regular(p / ".successful")]
    previous.sort(key=lambda p: (p.joinpath(".successful").stat().st_mtime,
                                 tuple(map(int, p.name.split("-")))), reverse=True)
    retained = [active] + previous[:KEEP - 1]
    protected = set(current)
    for p in retained[1:]:
        protected.update(manifest(p / ".asset-manifest"))

    catalog_path = backups / ".asset-catalog.json"
    if catalog_path.exists() or catalog_path.is_symlink():
        if not regular(catalog_path):
            raise ValueError("unsafe asset catalog")
        catalog = json.loads(catalog_path.read_text())
        if not isinstance(catalog, dict) or any(
                not SAFE_NAME.fullmatch(n) or not isinstance(t, (int, float))
                or not 0 <= t <= now for n, t in catalog.items()):
            raise ValueError("invalid asset catalog")
    else:
        catalog = {}

    # Track the last time a file was part of a successful build, not only mtime.
    for n in current:
        catalog[n] = now
    families = {(m.group(1), m.group(2)) for n in current if (m := HASHED.fullmatch(n))}
    candidates = set()
    candidate_stats = {}
    for p in assets.iterdir():
        n = p.name
        m = HASHED.fullmatch(n)
        if not m or not regular(p) or n in protected:
            continue
        info = p.stat()
        if info.st_nlink != 1:
            continue
        if n in catalog:
            eligible = now - max(catalog[n], info.st_mtime) >= GRACE
        else:
            # Bootstrap existing generated JS/CSS only if a current sibling
            # confirms its filename family. Never infer ownership of images.
            eligible = (m.group(2) in {"js", "mjs", "css"}
                        and (m.group(1), m.group(2)) in families
                        and now - info.st_mtime >= GRACE)
        if eligible:
            candidates.add(n)
            candidate_stats[n] = (info.st_dev, info.st_ino, info.st_size, info.st_mtime_ns)

    # Mark dependencies reachable from all live text files other than proposed
    # obsolete assets; follow candidate-to-candidate imports transitively.
    # A read error aborts maintenance before any deletions.
    def references(path):
        return {t.decode("ascii") for t in TOKEN.findall(path.read_bytes())} & candidates

    def traversal_error(error):
        raise error

    reachable = set()
    if candidates:
        # Also protect dependencies of rollback HTML and scripts in the
        # three retained backups, including the version preceding the oldest.
        for source in [root] + retained:
            for directory, dirs, files in os.walk(source, followlinks=False, onerror=traversal_error):
                base = Path(directory)
                if any((base / d).is_symlink() for d in dirs):
                    raise ValueError("symlink directory; asset cleanup aborted")
                for name in files:
                    path = base / name
                    if path.suffix.lower() not in TEXT and name != ".htaccess":
                        continue
                    if base == assets and name in candidates:
                        continue
                    if not regular(path):
                        raise ValueError("unsafe reference source")
                    reachable.update(references(path))
        todo = list(reachable)
        while todo:
            n = todo.pop()
            new = references(assets / n) - reachable
            reachable.update(new)
            todo.extend(new)

    # Abort before changing the catalog or deleting anything if candidates changed.
    for n, expected in candidate_stats.items():
        path = assets / n
        if not regular(path):
            raise ValueError("candidate changed during maintenance")
        info = path.stat()
        if info.st_nlink != 1 or (info.st_dev, info.st_ino, info.st_size, info.st_mtime_ns) != expected:
            raise ValueError("candidate changed during maintenance")

    removed_assets = candidates - reachable
    old = [p for p in runs if p not in retained]
    if dry_run:
        return {
            "status": "dry_run_complete",
            "automatic_cleanup_grace_days": GRACE // 86400,
            "retained_generations": len(retained),
            "eligible_assets": len(candidates),
            "referenced_assets_preserved": len(reachable),
            "would_remove_assets": len(removed_assets),
            "would_remove_asset_bytes": sum(candidate_stats[n][2] for n in removed_assets),
            "would_remove_old_attempts": len(old),
            "files_changed": 0,
        }

    # Persist inventory before deletion. Record success only after the caller's
    # smoke test, so a failed transfer never triggers retention cleanup.
    catalog = {n: t for n, t in catalog.items() if regular(assets / n)}
    atomic_json(catalog_path, catalog)
    marker = active / ".successful"
    if marker.exists() or marker.is_symlink():
        raise ValueError("deployment attempt already marked")
    marker.touch(exist_ok=False)

    for n in sorted(removed_assets):
        path = assets / n
        if regular(path):
            path.unlink()
    # Only direct, workflow-named children; shutil does not follow symlinks.
    for p in old:
        if p.is_symlink() or p.parent != backups:
            raise ValueError("unsafe backup path")
        shutil.rmtree(p)
    print(f"Storage maintenance: kept {len(retained)} successful backups; "
          f"removed {len(old)} old attempts and {len(removed_assets)} obsolete assets; "
          f"protected {len(reachable)} referenced candidates.")
    if (root.parent / "cms-static-backups").exists():
        print("Legacy cms-static-backups directory left untouched; review separately.")


def preview_verified(root, now):
    """Simulate maintenance against the latest successful deployed generation."""
    private = root.parent / "private-admin"
    backups = root.parent / "deployment-backups"
    if any(p.is_symlink() or not p.is_dir() for p in (private, backups)):
        raise ValueError("unsafe preview directory")
    approved = private / "security-static.json"
    pending = private / "security-static.pending"
    catalog = backups / ".asset-catalog.json"

    def snapshot():
        if os.path.lexists(pending) or not regular(approved):
            raise ValueError("deployment pending or missing approved release")
        runs = sorted(
            (p for p in backups.iterdir()
             if RUN.fullmatch(p.name) and p.is_dir() and not p.is_symlink()
             and regular(p / ".successful")),
            key=lambda p: (p.joinpath(".successful").stat().st_mtime,
                           tuple(map(int, p.name.split("-")))), reverse=True)
        if not runs:
            raise ValueError("no successful deployment")
        retained = runs[:KEEP]
        inventories = tuple((p.name, frozenset(manifest(p / ".asset-manifest"))) for p in retained)
        if os.path.lexists(catalog) and not regular(catalog):
            raise ValueError("unsafe catalog")
        return approved.read_bytes(), inventories, catalog.read_bytes() if regular(catalog) else None

    before = snapshot()
    release = json.loads(before[0])
    if (release.get("version") != 1 or release.get("scope") != "static"
            or not re.fullmatch(r"[a-f0-9]{40}", release.get("revision", ""))
            or not isinstance(release.get("files"), dict)):
        raise ValueError("invalid approved release")
    prefix = "public_html/assets/"
    current = {n[len(prefix):] for n in release["files"] if n.startswith(prefix)}
    if not current or not current.issubset(before[1][0][1]):
        raise ValueError("approved release differs from latest successful inventory")
    report = maintain_verified(root, before[1][0][0], now, dry_run=True)
    if snapshot() != before:
        raise ValueError("deployment state changed during preview")
    report["revision"] = release["revision"]
    report["basis"] = "current_successful_deployment"
    return report


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit("usage: maintain-deployment-storage.py WEBROOT RUN-ID-ATTEMPT|--dry-run")
    if sys.argv[2] == "--dry-run":
        root = verified_root(sys.argv[1])
        print(json.dumps(preview_verified(root, time.time()), indent=2, sort_keys=True))
    else:
        maintain(sys.argv[1], sys.argv[2])
