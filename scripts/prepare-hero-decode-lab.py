#!/usr/bin/env python3
"""Apply one disposable first-slide decoding hint change, then verify static image parity."""
import json
import sys
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path("/tmp/homepage-js-css-variants")
SOURCE = Path("src/components/HeroCarousel.tsx")

class Images(HTMLParser):
    def __init__(self):
        super().__init__()
        self.images = []
    def handle_starttag(self, tag, attrs):
        if tag == "img":
            self.images.append(dict(attrs))

def images(path):
    parser = Images()
    parser.feed(path.read_text())
    return parser.images

if sys.argv[1:] == ["prepare"]:
    source = SOURCE.read_text()
    old = 'decoding="async"'
    new = 'decoding={i === 0 ? "sync" : "async"}'
    assert source.count(old) == 1
    assert 'fetchPriority={i === 0 ? "high" : "auto"}' in source
    SOURCE.write_text(source.replace(old, new))
    print("HERO_DECODE_TRANSFORM: exactly one source substitution")
elif sys.argv[1:] == ["verify"]:
    baseline, candidate = ROOT / "baseline", ROOT / "candidate"
    pages = sorted(p.relative_to(baseline) for p in baseline.rglob("index.html") if not str(p.relative_to(baseline)).startswith("maps/"))
    assert pages == sorted(p.relative_to(candidate) for p in candidate.rglob("index.html") if not str(p.relative_to(candidate)).startswith("maps/"))
    changes = []
    for page in pages:
        a, b = images(baseline / page), images(candidate / page)
        assert len(a) == len(b), str(page)
        for idx, (x, y) in enumerate(zip(a, b)):
            if x == y:
                continue
            assert page == Path("index.html"), (str(page), idx, x, y)
            assert x.get("decoding") == "async" and y.get("decoding") == "sync", (x, y)
            assert x.get("fetchpriority") == "high" and "hero-refresh-tel-aviv-coastline" in x.get("src", ""), x
            assert {**x, "decoding": "sync"} == y, (x, y)
            changes.append({"page": str(page), "index": idx, "src": x["src"], "before": "async", "after": "sync"})
    assert len(changes) == 1, changes
    out = Path("homepage-lcp-report")
    out.mkdir(exist_ok=True)
    report = {"pages": len(pages), "changes": changes}
    (out / "hero-decode-parity.json").write_text(json.dumps(report, indent=2))
    print("HERO_DECODE_PARITY", json.dumps(report), flush=True)
else:
    raise SystemExit("Specify prepare or verify")
