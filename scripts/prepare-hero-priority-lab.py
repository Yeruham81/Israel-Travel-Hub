#!/usr/bin/env python3
"""Diagnostic: omit homepage modulepreload hints, leaving executable imports intact."""
import gzip
import hashlib
import json
import re
import shutil
from html.parser import HTMLParser
from pathlib import Path

VARIANTS = Path("/tmp/homepage-js-css-variants")
OUT = Path("css-critical-path-report")
BASE = VARIANTS / "baseline"
CANDIDATE = VARIANTS / "candidate"

class HeadLinks(HTMLParser):
    def __init__(self):
        super().__init__()
        self.modules = []
        self.other_links = []
    def handle_starttag(self, tag, attrs):
        if tag != "link":
            return
        a = dict(attrs)
        if a.get("rel") == "modulepreload":
            self.modules.append((self.get_starttag_text(), a["href"]))
        else:
            self.other_links.append(self.get_starttag_text())

shutil.copytree(BASE, CANDIDATE)
html = (BASE / "index.html").read_text()
head, tail = html.split("</head>", 1)
before = HeadLinks()
before.feed(head)
assert before.modules, "No homepage modulepreload hints"
assert len({href for _,href in before.modules}) == len(before.modules)
assets = []
for tag, href in before.modules:
    assert href.startswith("/assets/") and href.endswith(".js"), href
    raw = (BASE / href.lstrip("/")).read_bytes()
    assets.append({"url":href,"raw":len(raw),"gzip":len(gzip.compress(raw,compresslevel=6,mtime=0))})
    assert head.count(tag) == 1
    head = head.replace(tag, "", 1)
after = HeadLinks()
after.feed(head)
assert not after.modules
assert before.other_links == after.other_links, "Non-module hints changed"
changed = head + "</head>" + tail
assert changed.split("</head>",1)[1] == tail
(CANDIDATE / "index.html").write_text(changed)
for item in BASE.rglob("*"):
    if item.is_file() and item.relative_to(BASE) != Path("index.html"):
        assert hashlib.sha256(item.read_bytes()).digest() == hashlib.sha256((CANDIDATE/item.relative_to(BASE)).read_bytes()).digest(),item
summary={"removedHints":len(assets),"hintedGzipBytes":sum(x["gzip"] for x in assets),
         "baselineHtmlGzip":len(gzip.compress(html.encode(),compresslevel=6,mtime=0)),
         "candidateHtmlGzip":len(gzip.compress(changed.encode(),compresslevel=6,mtime=0)),
         "assets":assets,"otherLinksPreserved":True,"bodyIdentical":True}
(OUT/"hero-priority-change.json").write_text(json.dumps(summary,indent=2)+"\n")
print("HERO_PRIORITY_CHANGE",json.dumps({k:v for k,v in summary.items() if k!="assets"}),flush=True)
