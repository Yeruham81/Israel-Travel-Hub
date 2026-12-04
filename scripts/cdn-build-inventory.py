#!/usr/bin/env python3
"""Compare locally generated static builds; never touch Hostinger."""
import argparse
from collections import defaultdict
import csv
import hashlib
import json
from pathlib import Path
import re

HASHED = re.compile(r"^assets/([^/]+)-[A-Za-z0-9_-]{8}\.(js|mjs|css|webp|avif|png|jpe?g|gif|svg|ico|woff2?|ttf|otf)$")
STATIC = re.compile(r"\.(js|mjs|css|webp|avif|png|jpe?g|gif|svg|ico|woff2?|ttf|otf)$", re.I)


def inventory(root, commit):
    if not (root / "index.html").is_file() or not (root / "sitemap.xml").is_file():
        raise ValueError("Not a completed static export")
    files = {}
    for file in sorted(root.rglob("*")):
        if not file.is_file() or file.is_symlink():
            continue
        name = file.relative_to(root).as_posix()
        if not STATIC.search(name):
            continue
        digest = hashlib.sha256()
        with file.open("rb") as stream:
            for block in iter(lambda: stream.read(1024 * 1024), b""):
                digest.update(block)
        files[name] = {"sha256": digest.hexdigest(), "bytes": file.stat().st_size,
                       "immutable_pattern": bool(HASHED.fullmatch(name))}
    if not files or not any(x["immutable_pattern"] for x in files.values()):
        raise ValueError("Missing generated assets")
    return {"commit": commit, "files": files}


def compare(before, after):
    old = before["files"]
    new = after["files"]
    rows = []
    groups = defaultdict(lambda: defaultdict(int))
    by_digest = defaultdict(list)
    for path, item in old.items():
        by_digest[item["sha256"]].append(path)
    for path in sorted(set(old) | set(new)):
        a, b = old.get(path), new.get(path)
        if a is None:
            same = sorted(by_digest.get(b["sha256"], []))
            state = "new URL, identical bytes" if same else "new URL"
        else:
            same = []
            if b is None:
                state = "removed from build"
            elif a["sha256"] == b["sha256"]:
                state = "unchanged"
            elif a["immutable_pattern"] or b["immutable_pattern"]:
                state = "changed bytes at immutable URL"
            else:
                state = "changed bytes at fixed URL"
        extension = Path(path).suffix.lower()
        g = groups[extension]
        g[state] += 1
        if a:
            g["old URLs"] += 1
            g["old bytes"] += a["bytes"]
        if b:
            g["new URLs"] += 1
            g["new bytes"] += b["bytes"]
        rows.append({"path": path, "state": state, "old_bytes": a["bytes"] if a else "",
                     "new_bytes": b["bytes"] if b else "", "identical_old_urls": "; ".join(same)})
    return {"baseline": before["commit"], "target": after["commit"],
            "groups": {k: dict(v) for k, v in sorted(groups.items())}, "files": rows}


def report(before, after, output):
    result = compare(before, after)
    output.mkdir(parents=True, exist_ok=True)
    (output / "build-compare.json").write_text(json.dumps(result, indent=2) + "\n")
    with (output / "build-compare.csv").open("w", newline="") as stream:
        writer = csv.DictWriter(stream, fieldnames=["path", "state", "old_bytes", "new_bytes", "identical_old_urls"])
        writer.writeheader()
        writer.writerows(result["files"])
    lines = ["# Generated asset stability", "", f"Baseline: {result['baseline']}", f"Target: {result['target']}",
             "", "These are isolated rebuilds, not historical CDN observations. Removed URLs may still be retained on the server.",
             "", "| Type | Old URLs | New URLs | Unchanged | New URL | Same bytes/new URL | Fixed URL changed | Immutable URL changed |",
             "|---|---:|---:|---:|---:|---:|---:|---:|"]
    for ext, g in result["groups"].items():
        lines.append("| " + ext + " | " + " | ".join(str(g.get(k, 0)) for k in
                     ("old URLs", "new URLs", "unchanged", "new URL", "new URL, identical bytes",
                      "changed bytes at fixed URL", "changed bytes at immutable URL")) + " |")
    lines.extend(["", "## Review: changed bytes at the same URL", ""])
    lines.extend("- " + r["path"] + " — " + r["state"] for r in result["files"]
                 if r["state"] in ("changed bytes at immutable URL", "changed bytes at fixed URL"))
    (output / "build-compare.md").write_text("\n".join(lines) + "\n")
    print((output / "build-compare.md").read_text())


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    sub = p.add_subparsers(dest="mode", required=True)
    capture = sub.add_parser("capture")
    capture.add_argument("--root", type=Path, required=True)
    capture.add_argument("--commit", required=True)
    capture.add_argument("--output", type=Path, required=True)
    comp = sub.add_parser("compare")
    comp.add_argument("--before", type=Path, required=True)
    comp.add_argument("--after", type=Path, required=True)
    comp.add_argument("--output", type=Path, required=True)
    a = p.parse_args()
    if a.mode == "capture":
        a.output.parent.mkdir(parents=True, exist_ok=True)
        a.output.write_text(json.dumps(inventory(a.root, a.commit), indent=2) + "\n")
    else:
        report(json.loads(a.before.read_text()), json.loads(a.after.read_text()), a.output)
