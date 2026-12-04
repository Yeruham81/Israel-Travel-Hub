#!/usr/bin/env python3
"""Compare locally generated static builds; never touch Hostinger."""
import argparse
from collections import Counter, defaultdict, deque
import csv
import hashlib
import json
from pathlib import Path
import re

HASHED = re.compile(r"^assets/([^/]+)-[A-Za-z0-9_-]{8}\.(js|mjs|css|webp|avif|png|jpe?g|gif|svg|ico|woff2?|ttf|otf)$")
STATIC = re.compile(r"\.(js|mjs|css|webp|avif|png|jpe?g|gif|svg|ico|woff2?|ttf|otf)$", re.I)


# A conservative inventory of emitted asset-name references, including preload
# arrays and import strings. This is not a JavaScript AST or source module graph.
REFERENCE = re.compile(rb"(?<![A-Za-z0-9_.-])([A-Za-z0-9_.-]+\.(?:js|mjs|css|webp|avif|png|jpe?g|gif|svg|ico|woff2?|ttf|otf))(?![A-Za-z0-9_.-])")


def family(path):
    match = HASHED.fullmatch(path)
    return (match.group(1) + "." + match.group(2)) if match else path


def reference_inventory(root, files):
    names = defaultdict(list)
    families = Counter(family(path) for path in files)
    for path in files:
        if path.startswith("assets/"):
            names[Path(path).name.encode("ascii", errors="ignore")].append(path)
    def resolve(match):
        paths = names.get(match.group(1), [])
        return paths[0] if len(paths) == 1 else None
    chunks = {}
    for path in files:
        if not path.startswith("assets/") or Path(path).suffix not in (".js", ".mjs"):
            continue
        content = (root / path).read_bytes()
        refs = sorted({target for match in REFERENCE.finditer(content)
                       if (target := resolve(match)) and target != path})
        def normalize(match):
            target = resolve(match)
            if target and target != path and families[family(target)] == 1:
                return ("@ASSET:" + family(target) + "@").encode("utf-8")
            return match.group(0)
        chunks[path] = {"family": family(path), "references": refs,
                        "normalized_sha256": hashlib.sha256(REFERENCE.sub(normalize, content)).hexdigest()}
    return chunks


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
    return {"commit": commit, "files": files, "chunks": reference_inventory(root, files)}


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


def chunk_analysis(before, after):
    old = before.get("chunks", {})
    new = after.get("chunks", {})
    old_families = defaultdict(list)
    new_families = defaultdict(list)
    for path, item in old.items():
        old_families[item["family"]].append(path)
    for path, item in new.items():
        new_families[item["family"]].append(path)
    # Only pair exact URLs or unambiguous filename families; do not guess
    # identity for multiple chunks sharing a family.
    pairs = {path: path for path in new if path in old}
    for key, paths in new_families.items():
        previous = old_families.get(key, [])
        if len(paths) == len(previous) == 1:
            pairs.setdefault(paths[0], previous[0])
    reverse = defaultdict(set)
    for path, item in new.items():
        for dep in item["references"]:
            if dep in new:
                reverse[dep].add(path)
    rows = []
    for path, item in sorted(new.items()):
        previous = pairs.get(path)
        if previous is None:
            state = "unpaired"
        elif before["files"][previous]["sha256"] == after["files"][path]["sha256"]:
            state = "unchanged bytes"
        elif old[previous]["normalized_sha256"] == item["normalized_sha256"]:
            state = "reference-name-only change"
        else:
            state = "other emitted-byte change"
        affected = set()
        todo = deque(reverse[path])
        while todo:
            dependent = todo.popleft()
            if dependent == path or dependent in affected:
                continue
            affected.add(dependent)
            todo.extend(reverse[dependent] - affected)
        changed_deps = [dep for dep in item["references"] if dep not in before["files"]
                        or before["files"][dep]["sha256"] != after["files"][dep]["sha256"]]
        rows.append({"path": path, "previous": previous or "", "state": state,
                     "url_changed": previous != path, "bytes": after["files"][path]["bytes"],
                     "references": item["references"], "changed_reference_urls": changed_deps,
                     "transitive_referrers": len(affected), "referrers": sorted(affected)})
    counts = Counter(row["state"] for row in rows)
    changed = [r for r in rows if r["url_changed"] or r["state"] not in ("unchanged bytes",)]
    roots = sorted((r for r in changed if r["state"] == "other emitted-byte change"),
                   key=lambda r: (-r["transitive_referrers"], r["path"]))[:20]
    return {"counts": dict(counts), "rows": rows, "possible_change_roots": roots,
            "paired": len(pairs), "target_chunks": len(new)}


def write_chunk_report(before, after, output):
    result = chunk_analysis(before, after)
    (output / "chunk-analysis.json").write_text(json.dumps(result, indent=2) + "\n")
    with (output / "chunk-analysis.csv").open("w", newline="") as stream:
        keys = ["path", "previous", "state", "url_changed", "bytes", "transitive_referrers",
                "references", "changed_reference_urls", "referrers"]
        writer = csv.DictWriter(stream, fieldnames=keys)
        writer.writeheader()
        for row in result["rows"]:
            writer.writerow({k: "; ".join(v) if isinstance(v, list) else v for k, v in row.items()})
    lines = ["# JavaScript emitted-reference analysis", "",
             f"Paired chunks: {result['paired']}/{result['target_chunks']}",
             "", "Reference-name-only means the emitted bytes become identical after substituting unambiguous asset families.",
             "Other emitted-byte changes can include minification, generated data or ambiguous references; they are not proof of source edits.",
             "Edges are filename references (imports, preload arrays or other literals), not proven runtime imports.",
             "", "| Classification | Chunks |", "|---|---:|"]
    for state, count in sorted(result["counts"].items()):
        lines.append(f"| {state} | {count} |")
    lines.extend(["", "## Possible change roots ranked by transitive referrers", "",
                  "| Target chunk | Baseline chunk | Referrers | Changed referenced URLs |",
                  "|---|---|---:|---:|"])
    for row in result["possible_change_roots"]:
        lines.append(f"| {row['path']} | {row['previous']} | {row['transitive_referrers']} | {len(row['changed_reference_urls'])} |")
    (output / "chunk-analysis.md").write_text("\n".join(lines) + "\n")
    print((output / "chunk-analysis.md").read_text())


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
    write_chunk_report(before, after, output)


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
