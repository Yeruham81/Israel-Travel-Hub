#!/usr/bin/env python3
"""Inline the identical compiled CSS on the lab homepage only, with URL rebasing."""
import gzip
import hashlib
import json
import re
import shutil
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin, urlsplit

VARIANTS = Path("/tmp/homepage-js-css-variants")
OUT = Path("css-critical-path-report")
base = VARIANTS / "baseline"
candidate = VARIANTS / "candidate"

class Links(HTMLParser):
    def __init__(self):
        super().__init__()
        self.styles = []
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "link" and a.get("rel") == "stylesheet":
            self.styles.append((self.get_starttag_text(), a))

shutil.copytree(base, candidate)
html = (base / "index.html").read_text()
p = Links()
p.feed(html.split("</head>", 1)[0])
assert len(p.styles) == 1, p.styles
tag, attrs = p.styles[0]
href = attrs["href"]
assert href.startswith("/assets/") and href.endswith(".css"), href
assert not attrs.get("media") and not attrs.get("disabled"), attrs
css = (base / href.lstrip("/")).read_text()
assert not re.search(r"</style", css, re.I), "Unsafe inline style boundary"
assert not re.search(r"@import\b", css, re.I), "Unresolved CSS imports"
rebased = []
def fix(match):
    value = match.group(2).strip()
    if not value or value.startswith(("#", "/", "data:", "blob:")) or urlsplit(value).scheme:
        return match.group(0)
    target = urljoin(href, value)
    assert (base / urlsplit(target).path.lstrip("/")).is_file(), target
    rebased.append((value, target))
    return 'url("' + target + '")'
inline = re.sub(r"""url\(\s*(["']?)(.*?)\1\s*\)""", fix, css, flags=re.I)
style = '<style data-audit-inline-css="true">' + inline + '</style>'
assert html.count(tag) == 1
# Place the inline rules after the existing preload tags, preserving their early
# discovery. Do not change actual JS or font/image preload order.
head, tail = html.split("</head>", 1)
# Keep stylesheet cascade relative to any other style tags: there must be none.
assert not re.search(r"<style(?:\s|>)", head, re.I), "Unexpected additional head style"
head = head.replace(tag, "", 1)
# Inline before the first modulepreload so it does not delay those hints
# unnecessarily, and after hero/font preload hints. If absent, end of head.
pos = re.search(r'<link\b[^>]*rel="modulepreload"[^>]*>', head, re.I)
assert pos, "Missing modulepreload hints"
head = head[:pos.start()] + style + head[pos.start():]
changed = head + "</head>" + tail
(candidate / "index.html").write_text(changed)
# Confirm every other file is unchanged by construction and by digest.
for item in base.rglob("*"):
    if item.is_file() and item.relative_to(base) != Path("index.html"):
        assert hashlib.sha256(item.read_bytes()).digest() == hashlib.sha256((candidate / item.relative_to(base)).read_bytes()).digest(), item
assert changed.split("</head>",1)[1] == html.split("</head>",1)[1]
def sizes(s):
    raw=s.encode()
    return {"raw":len(raw),"gzip":len(gzip.compress(raw,compresslevel=6,mtime=0))}
summary={"stylesheet":href,"css":sizes(css),"baselineHtml":sizes(html),"candidateHtml":sizes(changed),"rebasedUrls":rebased}
(OUT / "inline-css-change.json").write_text(json.dumps(summary,indent=2))
print("INLINE_CSS_CHANGE",json.dumps(summary),flush=True)
