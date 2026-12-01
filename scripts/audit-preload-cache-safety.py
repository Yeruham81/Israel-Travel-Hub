#!/usr/bin/env python3
"""Fail on changed JS bytes sharing a static asset URL between paired builds."""
import gzip
import hashlib
import json
from pathlib import Path

ROOT = Path("/tmp/homepage-js-css-variants")
OUT = Path("homepage-lcp-report")


def inventory(policy):
    root = ROOT / policy
    rows = {}
    for path in sorted((root / "assets").rglob("*.js")):
        data = path.read_bytes()
        rows[str(path.relative_to(root))] = {
            "sha256": hashlib.sha256(data).hexdigest(),
            "raw": len(data),
            "gzip": len(gzip.compress(data, compresslevel=6, mtime=0)),
        }
    assert rows, "Missing JS assets"
    return rows


def entry(rows):
    return max((k for k in rows if k.startswith("assets/index-")), key=lambda k: rows[k]["raw"])


a, b = inventory("baseline"), inventory("candidate")
first, second = entry(a), entry(b)
shared = set(a) & set(b)
collisions = sorted(k for k in shared if a[k]["sha256"] != b[k]["sha256"])
report = {
    "baseline": {"file": first, **a[first]},
    "candidate": {"file": second, **b[second]},
    "sameUrlDifferentBytes": collisions,
    "sharedUnchanged": len(shared) - len(collisions),
    "baselineOnly": len(set(a) - set(b)),
    "candidateOnly": len(set(b) - set(a)),
}
OUT.mkdir(exist_ok=True)
(OUT / "cache-safety.json").write_text(json.dumps(report, indent=2) + "\n")
print("CACHE_SAFETY", json.dumps(report), flush=True)
assert first != second, "Optimized entry must have a new URL"
assert not collisions, "Changed JS bytes reuse a previous URL"
assert b[second]["gzip"] < a[first]["gzip"], "Expected smaller entry"
