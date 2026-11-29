#!/usr/bin/env python3
"""Offline IndexNow manifest for the verified production static export."""
import argparse
import hashlib
import json
import re
import xml.etree.ElementTree as ET
from html.parser import HTMLParser
from pathlib import Path

ORIGIN = "https://www.israel-taxi.com"
KEY = "5679ac0baa8b44cd48569ac428b234d9"
NS = "{http://www.sitemaps.org/schemas/sitemap/0.9}"
ROUTE = re.compile(r"https://www\.israel-taxi\.com/(?:[a-z0-9-]+/)*")
SEMANTIC_TAGS = set("h1 h2 h3 h4 h5 h6 p li ul ol table tr th td a blockquote".split())


def normalized(value):
    return " ".join(value.split())


class Page(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.tokens = []
        self.body = False
        self.title = False
        self.ignored = None
        self.schema = None
        self.canonicals = []
        self.robots = []

    def handle_starttag(self, tag, attrs):
        if self.ignored:
            return
        values = dict(attrs)
        if tag == "script":
            if (values.get("type") or "").lower() == "application/ld+json":
                self.schema = []
            self.ignored = tag
            return
        if tag in {"style", "svg", "noscript", "template"}:
            self.ignored = tag
            return
        if tag == "body":
            self.body = True
        elif tag == "title" and not self.body:
            self.title = True
        elif tag == "link" and not self.body:
            if (values.get("rel") or "").lower() == "canonical":
                self.canonicals.append(values.get("href"))
        elif tag == "meta" and not self.body:
            name = (values.get("name") or values.get("property") or "").lower()
            content = values.get("content") or ""
            if name == "robots":
                self.robots.append(content)
            if name in {"description", "robots", "title"} or name.startswith(("og:", "twitter:")):
                self.tokens.append(["meta", name, normalized(content)])
        elif self.body and tag in SEMANTIC_TAGS:
            self.tokens.append(["start", tag, values.get("href") if tag == "a" else None])
        elif self.body and tag == "img":
            self.tokens.append(["image-alt", normalized(values.get("alt") or "")])

    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)
        self.handle_endtag(tag)

    def handle_endtag(self, tag):
        if self.ignored:
            if tag == self.ignored:
                if self.schema is not None:
                    self.tokens.append(["schema", json.loads("".join(self.schema))])
                    self.schema = None
                self.ignored = None
            return
        if tag == "body":
            self.body = False
        elif tag == "title":
            self.title = False
        elif self.body and tag in SEMANTIC_TAGS:
            self.tokens.append(["end", tag])

    def handle_data(self, data):
        if self.schema is not None:
            self.schema.append(data)
        elif not self.ignored and (self.body or self.title):
            value = normalized(data)
            if value:
                self.tokens.append(["text", value])


def fingerprint(html, url):
    page = Page()
    page.feed(html)
    page.close()
    if page.canonicals != [url] or page.robots != ["index,follow"]:
        raise ValueError(f"Unexpected canonical or robots for {url}")
    if page.ignored or not page.tokens:
        raise ValueError(f"Incomplete HTML for {url}")
    serialized = json.dumps(page.tokens, sort_keys=True, ensure_ascii=False, separators=(",", ":"))
    return hashlib.sha256(serialized.encode("utf-8")).hexdigest()


def build_manifest(root):
    root = Path(root)
    if (root / f"{KEY}.txt").read_text(encoding="utf-8").strip() != KEY:
        raise ValueError("Invalid IndexNow key file in static export")
    sitemap = ET.parse(root / "sitemap.xml").getroot()
    if sitemap.tag != NS + "urlset":
        raise ValueError("Expected a sitemap URL set")
    result = {}
    for entry in sitemap.findall(NS + "url"):
        url = entry.findtext(NS + "loc") or ""
        if not ROUTE.fullmatch(url) or url in result:
            raise ValueError(f"Unexpected or duplicate sitemap URL: {url}")
        path = url[len(ORIGIN):].strip("/")
        html = (root / path / "index.html").read_text(encoding="utf-8")
        result[url] = fingerprint(html, url)
    if not result:
        raise ValueError("Empty sitemap")
    return result


def compare(previous, current):
    return {
        "added": sorted(current.keys() - previous.keys()),
        "changed": sorted(url for url in current.keys() & previous.keys()
                          if current[url] != previous[url]),
        "removed": sorted(previous.keys() - current.keys()),
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", default=".output/public")
    parser.add_argument("--previous", type=Path)
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    manifest = build_manifest(args.root)
    previous = json.loads(args.previous.read_text(encoding="utf-8")) if args.previous else {}
    changes = compare(previous, manifest)
    args.output.write_text(json.dumps(manifest, indent=2, sort_keys=True) + "\n", encoding="utf-8")
    print(json.dumps(changes, indent=2))


if __name__ == "__main__":
    main()
