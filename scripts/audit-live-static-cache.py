#!/usr/bin/env python3
"""Inspect public cache headers without changing the origin or CDN."""
import csv
import json
import re
import subprocess
import tempfile
import time
from collections import Counter
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin, urlsplit

ORIGIN = "https://www.israel-taxi.com"
HASHED = re.compile(r"^/assets/[^/]+-[A-Za-z0-9_-]{8}\.(?:js|mjs|css|webp|avif|png|jpe?g|svg|gif|woff2?|ttf|otf|ico)$", re.I)
HEADERS = ("cache-control", "expires", "age", "etag", "last-modified", "vary", "content-encoding", "content-type", "x-qc-cache", "x-qc-pop", "x-litespeed-cache", "server")
PAGES = ("/", "/attractions/magdala/", "/attractions/mount-precipice/", "/attractions/mount-of-beatitudes/", "/attractions/old-city-jerusalem/", "/attractions/masada/")


class Resources(HTMLParser):
    def __init__(self):
        super().__init__()
        self.urls = set()

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag in ("script", "img", "source", "iframe"):
            self.add(attrs.get("src", ""))
        if tag in ("img", "source", "link"):
            for item in attrs.get("srcset", attrs.get("imagesrcset", "")).split(","):
                if item.strip():
                    self.add(item.strip().split()[0])
        if tag == "link" and set(attrs.get("rel", "").split()) & {"stylesheet", "modulepreload", "preload", "icon"}:
            self.add(attrs.get("href", ""))

    def add(self, value):
        if not value or value.startswith(("data:", "blob:", "#")):
            return
        self.urls.add(value)


def get(path):
    with tempfile.TemporaryDirectory() as tmp:
        body, header = Path(tmp) / "body", Path(tmp) / "headers"
        p = subprocess.run(["curl", "-sS", "--compressed", "--proto", "=https",
                            "--connect-timeout", "5", "--max-time", "12",
                            "--max-filesize", "12582912", "-D", str(header),
                            "-o", str(body), "-w", "%{json}", ORIGIN + path],
                           capture_output=True, text=True, check=False, timeout=16)
        try:
            m = json.loads(p.stdout)
        except json.JSONDecodeError:
            m = {}
        h = {}
        if header.exists():
            for line in header.read_text(errors="replace").splitlines():
                if line.startswith("HTTP/"):
                    h = {}
                elif ":" in line:
                    k, v = line.split(":", 1)
                    k = k.lower()
                    h[k] = h.get(k, "") + (", " if k in h else "") + v.strip()
        row = {"path": path, "status": m.get("http_code", 0), "curl_exit": p.returncode,
               "ttfb_ms": round(m.get("time_starttransfer", 0) * 1000, 1),
               "wire_bytes": m.get("size_download", 0), "error": p.stderr.strip()[:200],
               **{k: h.get(k, "") for k in HEADERS}}
        time.sleep(0.25)
        return row, body.read_bytes() if body.exists() else b""


def classify(path):
    clean = urlsplit(path).path
    if HASHED.fullmatch(clean):
        return "hashed", 31536000
    if clean in ("/robots.txt", "/sitemap.xml"):
        return "discovery", 3600
    if clean.startswith("/data/") and clean.endswith(".json"):
        return "data", 300
    if clean.endswith((".html", "/")) or clean == "/consent-embed.js":
        return "revalidate", 0
    if re.search(r"\.(?:webp|avif|png|jpe?g|svg|gif|woff2?|ttf|otf|ico)$", clean, re.I):
        return "stable-media", 2592000
    return "other", None


def evaluate(row):
    kind, expected = classify(row["path"])
    cc = row["cache-control"].lower()
    matches = re.findall(r"(?:^|,)\s*max-age\s*=\s*\"?(\d+)", cc)
    age = int(matches[0]) if len(matches) == 1 else None
    row.update(kind=kind, expected_max_age=expected, observed_max_age=age)
    if row["curl_exit"] or row["status"] != 200:
        result = "HTTP/transport error"
    elif len(matches) > 1:
        result = "review duplicate max-age"
    elif kind == "revalidate":
        result = "pass" if re.search(r"(?:^|,)\s*(?:no-cache|no-store)(?:\s*,|\s*$)", cc) or age == 0 else "review revalidation"
    elif expected is None:
        result = "informational"
    elif kind == "hashed":
        result = "pass" if age == expected and "immutable" in cc and "no-cache" not in cc and "no-store" not in cc and "private" not in cc else "review hashed policy"
    else:
        result = "pass" if age == expected and "no-cache" not in cc and "no-store" not in cc else "review TTL"
    row["result"] = result
    return row


def local_path(value, page):
    url = urlsplit(urljoin(ORIGIN + page, value))
    if (url.scheme, url.netloc) != ("https", "www.israel-taxi.com"):
        return None
    if url.path.startswith("/api/") or not url.path.startswith("/") or "\\" in url.path:
        return None
    return url.path + ("?" + url.query if url.query else "")


def main():
    folder = Path("static-cache-report")
    folder.mkdir(exist_ok=True)
    rows = []
    resources = set()
    homepage = set()
    external = set()
    for page in PAGES:
        row, data = get(page)
        rows.append(evaluate(row))
        if row["status"] != 200 or "text/html" not in row["content-type"].lower():
            continue
        parser = Resources()
        parser.feed(data.decode("utf-8", errors="replace"))
        for url in parser.urls:
            path = local_path(url, page)
            if path:
                resources.add(path)
                if page == "/":
                    homepage.add(path)
            else:
                host = urlsplit(urljoin(ORIGIN + page, url)).netloc
                if host and host != "www.israel-taxi.com":
                    external.add(host)
    resources.update(("/robots.txt", "/sitemap.xml", "/consent-embed.js", "/favicon.ico", "/data/boi-exchange-rates.json"))
    # Prioritize homepage references; bound requests; never follow redirects or load APIs.
    ordered = sorted(homepage) + sorted(resources - homepage)
    checked = {r["path"] for r in rows}
    for path in ordered[:350]:
        if path not in checked:
            row, _ = get(path)
            rows.append(evaluate(row))
            checked.add(path)
    for row in rows:
        row["homepage_reference"] = row["path"] in homepage or row["path"] == "/"
    (folder / "samples.json").write_text(json.dumps(rows, indent=2) + "\n")
    with (folder / "samples.csv").open("w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0]))
        w.writeheader()
        w.writerows(rows)
    lines = ["# Live static resource cache audit", "",
             f"Pages sampled: {len(PAGES)}; distinct local references discovered: {len(resources)}; homepage references: {len(homepage)}; HTTP requests: {len(rows)}.",
             "External resource hosts (not tested): " + ", ".join(sorted(external)),
             "These are public CDN responses from a single runner, not a complete browser waterfall or direct origin measurements.",
             "", "## Policy results"]
    for kind, count in sorted(Counter(r["kind"] for r in rows).items()):
        group = [r for r in rows if r["kind"] == kind]
        lines.append(f"- {kind}: {count}; pass={sum(r['result'] == 'pass' for r in group)}; results={dict(Counter(r['result'] for r in group))}; max-age={dict(Counter(str(r['observed_max_age']) for r in group))}")
    lines += ["", "## Homepage resource policy", "", "| Path | HTTP | max-age seconds | Cache-Control | Result |", "|---|---:|---:|---|---|"]
    for row in rows:
        if row["homepage_reference"]:
            lines.append(f"| {row['path']} | {row['status']} | {row['observed_max_age']} | {row['cache-control']} | {row['result']} |")
    lines += ["", "## Other policy exceptions", ""]
    for row in rows:
        if not row["homepage_reference"] and row["result"] not in ("pass", "informational"):
            lines.append(f"- {row['path']}: HTTP {row['status']}; {row['cache-control']}; {row['result']}")
    lines += ["", "CDN nodes observed: " + ", ".join(sorted({r["x-qc-pop"] for r in rows if r["x-qc-pop"]})), ""]
    summary = "\n".join(lines)
    (folder / "report.md").write_text(summary)
    print(summary, flush=True)


if __name__ == "__main__":
    main()
