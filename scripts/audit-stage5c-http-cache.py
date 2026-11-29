#!/usr/bin/env python3
"""Inspect public cache headers without changing the origin or CDN."""
import csv
import hashlib
import statistics
import json
import re
import subprocess
import tempfile
import time
from collections import Counter
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin, urlsplit
from urllib.error import HTTPError

ORIGIN = "https://www.israel-taxi.com"
HASHED = re.compile(r"^/assets/[^/]+-[A-Za-z0-9_-]{8}\.(?:js|mjs|css|webp|avif|png|jpe?g|svg|gif|woff2?|ttf|otf|ico)$", re.I)
HEADERS = ("cache-control", "expires", "age", "etag", "last-modified", "vary", "content-encoding", "content-type", "x-qc-cache", "x-qc-pop", "x-litespeed-cache", "server", "content-length", "strict-transport-security", "content-security-policy", "x-content-type-options", "x-frame-options", "referrer-policy", "permissions-policy", "access-control-allow-origin", "via", "x-cache", "server-timing")
PAGES = ("/", "/attractions/magdala/", "/attractions/mount-precipice/", "/attractions/mount-of-beatitudes/", "/attractions/old-city-jerusalem/", "/attractions/masada/", "/airport-transfers/", "/travel-blog/", "/tours/golan-heights/", "/accommodation/")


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


def get(path, encoding=None, extra=()):
    with tempfile.TemporaryDirectory() as tmp:
        body, header = Path(tmp) / "body", Path(tmp) / "headers"
        args = ["curl", "-sS", "--compressed", "--proto", "=https",
                "--user-agent", "IsraelTravelHub-CacheAudit/1.0",
                *([] if encoding is None else ["-H", "Accept-Encoding: " + encoding]),
                *[part for value in extra for part in ("-H", value)],
                            "--connect-timeout", "5", "--max-time", "12",
                            "--max-filesize", "12582912", "-D", str(header),
                            "-o", str(body), "-w", "%{json}", ORIGIN + path]
        p = subprocess.run(args,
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
        data = body.read_bytes() if body.exists() else b""
        row.update(decoded_bytes=len(data), sha256=hashlib.sha256(data).hexdigest(),
                   requested_encoding=encoding or "curl default", conditional=list(extra))
        time.sleep(0.4)
        return row, data


def classify(path):
    clean = urlsplit(path).path
    if HASHED.fullmatch(clean):
        return "hashed", 31536000
    if re.fullmatch(r"/images/[^/]+-responsive/[^/]+-[0-9a-f]{10}-\d+-[0-9a-f]{12}\.webp", clean):
        return "content-versioned-media", 2592000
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
    baseline_files = list(Path("historical-cache").rglob("samples.json"))
    if len(baseline_files) != 1:
        raise RuntimeError("Historical raw cache audit missing or ambiguous")
    baseline = json.loads(baseline_files[0].read_text())
    baseline_by_path = {r["path"]: r for r in baseline}
    def record(path, encoding=None, extra=()):
        row, data = get(path, encoding, extra)
        if row["status"] == 429:
            (folder / "rate-limit.json").write_text(json.dumps(row, indent=2))
            raise RuntimeError("HTTP 429: stopped audit to protect live service")
        return row, data
    homepage = set()
    external = set()
    for page in PAGES:
        row, data = record(page)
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
    # Include the stage 4 inventory, not only variants referenced by the sampled pages.
    inventory = json.loads(Path("docs/HEAVY_IMAGE_REPORT.json").read_text())
    heavy = {"/"+v["path"].removeprefix("public/") for item in inventory["sources"] for v in item["variants"]
             if v["path"].startswith("public/images/heavy-responsive/")}
    resources.update(heavy)
    common = resources & baseline_by_path.keys()
    ordered = list(dict.fromkeys(sorted(heavy) + sorted(homepage) + sorted(common) + sorted(resources)))
    checked = {r["path"] for r in rows}
    for path in ordered[:450]:
        if path not in checked:
            row, _ = record(path)
            rows.append(evaluate(row))
            checked.add(path)
    for row in rows:
        row["homepage_reference"] = row["path"] in homepage or row["path"] == "/"
    # Keep CSV fields consistent across the first-pass records.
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

    # Comparison of identical public URLs; changed hashes are new URLs, not regressions.
    now = {r["path"]:r for r in rows}
    matched = sorted(now.keys() & baseline_by_path.keys())
    fields = ("status","cache-control","observed_max_age","content-encoding","vary","etag","last-modified")
    changes = [{"path":p,"changes":{k:{"before":baseline_by_path[p].get(k),"after":now[p].get(k)}
                for k in fields if baseline_by_path[p].get(k)!=now[p].get(k)}} for p in matched]
    (folder/"historical-comparison.json").write_text(json.dumps({"matched":len(matched),
        "historicalOnly":sorted(baseline_by_path.keys()-now.keys()),"currentOnly":sorted(now.keys()-baseline_by_path.keys()),
        "changed":[c for c in changes if c["changes"]]},indent=2)+"\n")
    lines += ["", "## Historical comparison",
              f"Matched exact URLs: {len(matched)}; historical only: {len(baseline_by_path.keys()-now.keys())}; current only: {len(now.keys()-baseline_by_path.keys())}.",
              f"Matched URLs passing current policy: {sum(now[p]['result']=='pass' for p in matched)}.",
              f"Stage 4 new files checked: {sum(p in now for p in heavy)}/{len(heavy)}.",
              f"Resource coverage: {sum(p in now for p in resources)}/{len(resources)} discovered references; bounded sample, not all site files."]
    # Compare actual wire bytes with explicit Accept-Encoding, without forcing CDN purges.
    text_paths = ["/","/travel-blog/","/airport-transfers/","/robots.txt","/sitemap.xml","/consent-embed.js","/data/boi-exchange-rates.json"]
    for suffix in (".js",".css",".svg",".woff2",".webp"):
        candidates = [r for r in rows if r["status"]==200 and r["path"].endswith(suffix) and r["homepage_reference"]]
        if candidates:
            text_paths.append(max(candidates,key=lambda r:r["decoded_bytes"])["path"])
    probes=[]
    lines += ["","## Actual compression","| Path | Identity bytes | gzip bytes / encoding | br bytes / encoding | decoded bodies identical | Vary |","|---|---:|---|---|---|---|"]
    for p in dict.fromkeys(text_paths):
        group=[]
        for enc in ("identity","gzip","br"):
            row,_=record(p,enc)
            group.append(row)
        probes.extend(group)
        a,b,c=group
        same=all(r["status"]==200 and not r["curl_exit"] and r["sha256"]==a["sha256"] for r in group)
        lines.append(f"| {p} | {a['wire_bytes']} | {b['wire_bytes']} / {b['content-encoding'] or 'identity'} | {c['wire_bytes']} / {c['content-encoding'] or 'identity'} | {same} | {b['vary']} |")
    (folder/"compression.json").write_text(json.dumps(probes,indent=2)+"\n")
    # Identical URL/encoding twice, followed by conditional GET with an actual validator.
    repeated=[]
    lines += ["","## Repeat requests and validators","| Path | cache first → second | age first → second | TTFB ms first → second | conditional HTTP |","|---|---|---|---|---|"]
    for p in dict.fromkeys(text_paths):
        first,_=record(p,"gzip")
        second,_=record(p,"gzip")
        validator=("If-None-Match: "+second["etag"]) if second["etag"] else ("If-Modified-Since: "+second["last-modified"]) if second["last-modified"] else None
        conditional=record(p,"gzip",(validator,))[0] if validator and second["status"]==200 else None
        repeated.append(dict(path=p,first=first,second=second,conditional=conditional))
        lines.append(f"| {p} | {first['x-qc-cache'] or first['x-cache']} → {second['x-qc-cache'] or second['x-cache']} | {first['age']} → {second['age']} | {first['ttfb_ms']} → {second['ttfb_ms']} | {conditional['status'] if conditional else 'no validator'} |")
    (folder/"repeat-requests.json").write_text(json.dumps(repeated,indent=2)+"\n")
    security=("strict-transport-security","content-security-policy","x-content-type-options","x-frame-options","referrer-policy","permissions-policy")
    lines += ["","## Document response headers","| Header | Present in sampled HTML documents | Distinct values |","|---|---:|---|"]
    docs=[now[p] for p in PAGES if p in now and now[p]["status"]==200]
    for header in security:
        vals=sorted({r[header] for r in docs if r[header]})
        lines.append(f"| {header} | {sum(bool(r[header]) for r in docs)}/{len(docs)} | {'; '.join(vals) or 'not observed'} |")
    lines += ["","No origin bypass, no cache purge, no API calls, no server configuration writes.",
              "TTFB and CDN hit indicators are one-runner observations, not real-user measurements. A missing conditional 304 is a diagnostic, not automatically an error.",
              "Content-versioned media with a 30-day TTL meet the prior policy; a longer TTL is a separate optional change, not assumed necessary."]
    summary = "\n".join(lines)
    (folder / "report.md").write_text(summary)
    print(summary, flush=True)


if __name__ == "__main__":
    main()
