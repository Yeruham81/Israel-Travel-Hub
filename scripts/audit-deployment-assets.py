#!/usr/bin/env python3
"""Read-only asset inventory. No deletion, rename, upload, or catalog updates."""
from collections import defaultdict
import json
import os
from pathlib import Path
import re
import stat
import sys
import time

NAME = re.compile(r"[A-Za-z0-9_.-]+")
HASHED = re.compile(r"(.+)-[A-Za-z0-9_-]{8}\.(js|css|mjs|woff2?|ttf|png|jpe?g|webp|avif|svg|gif|ico)")
RUN = re.compile(r"[0-9]+-[0-9]+")
TEXT = {".html", ".htm", ".js", ".mjs", ".css", ".json", ".webmanifest", ".xml", ".svg", ".php", ".txt", ".map", ".ini", ".htaccess"}
TOKEN = re.compile(rb"[A-Za-z0-9_.-]+\.(?:js|css|mjs|woff2?|ttf|png|jpe?g|webp|avif|svg|gif|ico)")
MAX_ENTRIES = 150000
MAX_BYTES = 2 * 1024**3
MAX_SECONDS = 240
DAY = 86400


def safe_dir(p):
    if p.resolve(strict=True) != p or not stat.S_ISDIR(p.lstat().st_mode):
        raise ValueError("unsafe directory")
    return p


def file_stat(p):
    s = p.lstat()
    if not stat.S_ISREG(s.st_mode):
        raise ValueError("unsafe file")
    return s


def read(p, cap):
    s = file_stat(p)
    if s.st_size > cap:
        raise ValueError("read budget exceeded")
    with p.open("rb") as f:
        raw = f.read(cap + 1)
    if len(raw) > cap:
        raise ValueError("read budget exceeded")
    return raw


def safe_name(n):
    return isinstance(n, str) and n not in (".", "..") and bool(NAME.fullmatch(n))


def audit(root, now=None, seconds=MAX_SECONDS, review_days=14):
    if type(review_days) is not int or review_days not in (7, 14):
        raise ValueError("unsupported review window")
    now = time.time() if now is None else now
    deadline = time.monotonic() + seconds
    root = safe_dir(root)
    assets = safe_dir(root / "assets")
    private = safe_dir(root.parent / "private-admin")
    backups = safe_dir(root.parent / "deployment-backups")
    pending = private / "security-static.pending"
    manifest_path = private / "security-static.json"

    def budget():
        if time.monotonic() > deadline:
            raise ValueError("time budget exceeded")

    def snapshot():
        if os.path.lexists(pending):
            raise ValueError("static deployment pending")
        return read(manifest_path, 8 * 1024**2)

    raw = snapshot()
    release = json.loads(raw)
    if (release.get("version") != 1 or release.get("scope") != "static"
            or not re.fullmatch(r"[a-f0-9]{40}", release.get("revision", ""))
            or not isinstance(release.get("files"), dict)):
        raise ValueError("invalid approved release")
    prefix = "public_html/assets/"
    current = {n[len(prefix):] for n in release["files"] if n.startswith(prefix)}
    if not current or any(not safe_name(n) for n in current):
        raise ValueError("unsupported nested or unsafe approved assets")

    runs = []
    for p in backups.iterdir():
        budget()
        if RUN.fullmatch(p.name) and p.is_dir() and not p.is_symlink():
            marker = p / ".successful"
            if os.path.lexists(marker):
                runs.append((file_stat(marker).st_mtime_ns, p.name, p))
    runs.sort(reverse=True)
    retained = [r[2] for r in runs[:3]]
    if not retained:
        raise ValueError("no successful rollback inventory")
    protected = set(current)
    backup_raw = []
    for p in retained:
        b = read(p / ".asset-manifest", 8 * 1024**2)
        names = set(b.decode("ascii").splitlines())
        if not names or any(not safe_name(n) for n in names):
            raise ValueError("invalid rollback inventory")
        backup_raw.append(b)
        protected.update(names)
    if not current.issubset(set(backup_raw[0].decode("ascii").splitlines())):
        raise ValueError("latest rollback inventory differs from approved release")

    catalog_path = backups / ".asset-catalog.json"
    catalog_raw = read(catalog_path, 32 * 1024**2) if os.path.lexists(catalog_path) else None
    catalog = json.loads(catalog_raw) if catalog_raw is not None else {}
    if not isinstance(catalog, dict) or any(not safe_name(n) or type(t) not in (int, float) or not 0 <= t <= now for n,t in catalog.items()):
        raise ValueError("invalid asset catalog")

    totals = defaultdict(lambda: {"files": 0, "bytes": 0})
    extensions = defaultdict(lambda: {"files": 0, "bytes": 0})
    ages = defaultdict(lambda: {"files": 0, "bytes": 0})
    entries = {}
    candidates = {}
    unsafe = 0
    nested = 0
    families = {(m.group(1), m.group(2)) for n in current if (m := HASHED.fullmatch(n))}

    def add(group, key, size):
        group[key]["files"] += 1
        group[key]["bytes"] += size

    for p in assets.iterdir():
        budget()
        if len(entries) + unsafe + nested >= MAX_ENTRIES:
            raise ValueError("asset count budget exceeded")
        s = p.lstat()
        if stat.S_ISDIR(s.st_mode):
            nested += 1
            continue
        if not stat.S_ISREG(s.st_mode) or s.st_nlink != 1:
            unsafe += 1
            continue
        n = p.name
        entries[n] = s
        add(totals, "all_flat_regular", s.st_size)
        ext = p.suffix.lower()
        add(extensions, ext if ext in {".js",".mjs",".css",".webp",".jpg",".jpeg",".png",".avif",".svg",".gif",".ico",".woff",".woff2",".ttf",".map"} else "other", s.st_size)
        age = max(0, now - max(s.st_mtime, catalog.get(n, 0)))
        if n in current:
            group = "current_release"
        elif n in protected:
            group = "rollback_manifest_only"
        else:
            add(ages, "under_1d" if age < DAY else "1_to_3d" if age < 3*DAY else "3_to_7d" if age < 7*DAY else "7_to_14d" if age < 14*DAY else "14d_or_more", s.st_size)
            m = HASHED.fullmatch(n)
            if not m or not safe_name(n):
                group = "nonstandard_preserve"
            elif age < review_days*DAY:
                group = "recent_preserve"
            else:
                group = "tracked_aged" if n in catalog else ("untracked_aged_matching_family" if (m.group(1),m.group(2)) in families else "untracked_aged_other")
                candidates[n] = group
        add(totals, group, s.st_size)
    if not protected.issubset(entries):
        raise ValueError("missing or unsafe protected assets")
    result = {"status":"inventory_complete", "revision":release["revision"], "retained_generations":len(retained), "review_days":review_days, "automatic_cleanup_grace_days":14, "review_candidate_count":len(candidates),
              "catalog_entries":len(catalog),"flat_asset_groups":dict(totals),"extensions":dict(extensions),
              "unprotected_age_groups":dict(ages),"nested_directories":nested,"unsafe_entries":unsafe,
              "reference_scan":"not_started","review_groups":{}}
    # Unknown ownership remains unknown even when no reference is discovered.
    # Scan all noncandidate text roots, then candidate dependency closure.
    reachable = set()
    scanned = 0
    scanned_bytes = 0
    visited_entries = 0

    def refs(p):
        nonlocal scanned, scanned_bytes
        budget()
        s = file_stat(p)
        if scanned >= MAX_ENTRIES or scanned_bytes + s.st_size > MAX_BYTES:
            raise ValueError("reference read budget exceeded")
        data = read(p, min(32*1024**2, MAX_BYTES-scanned_bytes))
        scanned += 1
        scanned_bytes += len(data)
        return {t.decode("ascii") for t in TOKEN.findall(data)} & candidates.keys()

    try:
        for source in [root] + retained:
            for directory, dirs, files in os.walk(source, followlinks=False, onerror=lambda e: (_ for _ in ()).throw(e)):
                budget()
                d = Path(directory)
                visited_entries += len(dirs) + len(files)
                if visited_entries > MAX_ENTRIES:
                    raise ValueError("reference traversal budget exceeded")
                if any((d / n).is_symlink() for n in dirs):
                    raise ValueError("symlink directory")
                for n in files:
                    p = d / n
                    if p.suffix.lower() not in TEXT and n != ".htaccess":
                        continue
                    if d == assets and n in candidates:
                        continue
                    reachable.update(refs(p))
        todo = list(reachable)
        while todo:
            n = todo.pop()
            if Path(n).suffix.lower() not in TEXT:
                continue
            new = refs(assets / n) - reachable
            reachable.update(new)
            todo.extend(new)
        if snapshot() != raw or any(read(p / ".asset-manifest", 8*1024**2) != b for p,b in zip(retained,backup_raw)):
            raise ValueError("release changed during audit")
        current_catalog = read(catalog_path, 32*1024**2) if os.path.lexists(catalog_path) else None
        if current_catalog != catalog_raw:
            raise ValueError("catalog changed during audit")
        # Confirm the scanned flat inventory is unchanged, including additions.
        live = {}
        for p in assets.iterdir():
            budget()
            s = p.lstat()
            if stat.S_ISREG(s.st_mode) and s.st_nlink == 1:
                live[p.name] = (s.st_dev,s.st_ino,s.st_size,s.st_mtime_ns)
        if live != {n:(s.st_dev,s.st_ino,s.st_size,s.st_mtime_ns) for n,s in entries.items()}:
            raise ValueError("asset inventory changed during audit")
        review = defaultdict(lambda: {"files":0,"bytes":0})
        for n, group in candidates.items():
            add(review, group + ("_referenced_preserve" if n in reachable else "_no_reference_found_review_only"), entries[n].st_size)
        result["reference_scan"] = "complete_bounded_literal_reference_scan"
        result["review_groups"] = dict(review)
    except (OSError, ValueError, UnicodeError):
        result["status"] = "incomplete_reference_scan"
        result["reference_scan"] = "incomplete_no_removal_assessment"
    result["text_files_read"] = scanned
    result["text_bytes_read"] = scanned_bytes
    return result


def main():
    if len(sys.argv) not in (2,3) or not re.fullmatch(r"/home/[A-Za-z0-9_-]+/domains/israel-taxi\.com/public_html", sys.argv[1]):
        raise ValueError("unexpected webroot")
    root = Path(sys.argv[1])
    file_stat(root / ".ith-static-deploy-ok")
    review_days = int(sys.argv[2]) if len(sys.argv) == 3 else 14
    result = audit(root, review_days=review_days)
    print(json.dumps(result, indent=2, sort_keys=True), flush=True)
    return 0 if result["reference_scan"] == "complete_bounded_literal_reference_scan" else 1


if __name__ == "__main__":
    try:
        sys.exit(main())
    except Exception:
        print("Asset inventory unavailable or incomplete; no files changed.", file=sys.stderr)
        sys.exit(1)
