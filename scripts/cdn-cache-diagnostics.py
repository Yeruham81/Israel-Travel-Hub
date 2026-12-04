#!/usr/bin/env python3
"""Bounded, read-only HTTP diagnostics for the Hostinger public site."""
import argparse
from collections import Counter, defaultdict
import csv
import gzip
from html.parser import HTMLParser
import io
import json
from pathlib import Path
import re
import statistics
import time
from urllib.error import HTTPError, URLError
from urllib.parse import urljoin, urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener
import xml.etree.ElementTree as ET

ORIGIN = "https://www.israel-taxi.com"
HOSTS = {"www.israel-taxi.com", "israel-taxi.com"}
HASHED = re.compile(r"^/assets/[^/]+-[A-Za-z0-9_-]{8}\.(js|mjs|css|webp|avif|png|jpe?g|gif|svg|ico|woff2?|ttf|otf)$")
MEDIA = re.compile(r"^/(images/[^?]+\.(webp|avif|png|jpe?g|gif|svg|ico)|fonts/[^?]+\.(woff2?|ttf|otf)|favicon[^/]*\.ico)$", re.I)
HTML = re.compile(r"^/(about-me|privacy-policy|terms-of-use|airport-transfers|accommodation|attractions|car-rental|private-driver-in-israel|shore-excursions|tours|travel-blog)(/[A-Za-z0-9_-]+)*/?(index\.html)?$")
DATA = re.compile(r"^/data/[^?]+\.json$", re.I)
EMBED = re.compile(r"^/(maps|widgets)/[^?]+\.html$", re.I)
ASSET = re.compile(r"\.(?:js|mjs|css|webp|avif|png|jpe?g|gif|svg|ico|woff2?|ttf|otf)$", re.I)
FONTS = re.compile(r"\.(?:woff2?|ttf|otf)$", re.I)
PAGES = ["/", "/airport-transfers/", "/airport-transfers/jerusalem/", "/travel-blog/ben-gurion-airport-to-jerusalem/", "/travel-blog/", "/attractions/", "/accommodation/", "/tours/", "/shore-excursions/", "/private-driver-in-israel/"]
LEGACY = ["/popular-destinations/dead-sea-attractions/", "/travel-blog/masada/", "/travel-blog/category/guides/", "/services/ben-gurion-airport-taxi/"]
MAX_BYTES = 12 * 1024 * 1024
MAX_REQUESTS = 220


def expected_policy(path):
    if HASHED.fullmatch(path):
        return "immutable", 31536000, {"public", "immutable"}
    if MEDIA.fullmatch(path):
        return "media", 2592000, {"public"}
    if path in ("/robots.txt", "/sitemap.xml"):
        return "discovery", 3600, {"public"}
    if DATA.fullmatch(path):
        return "data", 300, {"public", "must-revalidate"}
    if path in ("/", "/index.html", "/consent-embed.js") or HTML.fullmatch(path) or EMBED.fullmatch(path):
        return "revalidate", 0, {"no-cache", "must-revalidate"}
    return "unclassified", None, set()


def policy_result(path, values):
    label, expected, required = expected_policy(path)
    if expected is None:
        return label, "not evaluated"
    tokens = [s.strip().lower() for v in values for s in v.split(",")]
    ages = [s.split("=", 1)[1].strip('"') for s in tokens if s.startswith("max-age=")]
    okay = ages == [str(expected)] and required.issubset(tokens)
    if label != "revalidate":
        okay = okay and not {"no-cache", "no-store", "private"}.intersection(tokens)
    return label, "match" if okay else "review"


def safe_url(value, base=ORIGIN, redirects=False):
    if not isinstance(value, str) or len(value) > 2000:
        return None
    url = urljoin(base, value)
    try:
        p = urlsplit(url)
        if p.scheme not in (("http", "https") if redirects else ("https",)):
            return None
        if p.hostname not in HOSTS or p.username or p.password or p.port is not None:
            return None
        if not redirects and p.hostname != "www.israel-taxi.com":
            return None
        if p.query or p.fragment or not p.path.startswith("/") or p.path.startswith("//"):
            return None
        return url
    except ValueError:
        return None


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


class Probe:
    def __init__(self, delay=0.5):
        self.delay = delay
        self.opener = build_opener(NoRedirect())
        self.rows = []
        self.stopped = ""
        self.started = time.monotonic()
        self.network_errors = 0

    def get(self, url, kind, attempt=1, keep_body=False):
        if self.stopped:
            return None, b""
        if time.monotonic() - self.started > 480:
            self.stopped = "Elapsed time budget reached"
            return None, b""
        if len(self.rows) >= MAX_REQUESTS:
            self.stopped = "Request budget reached"
            return None, b""
        if not safe_url(url, redirects=True):
            raise ValueError("URL outside public audit scope")
        if self.rows:
            time.sleep(self.delay)
        row = {"url": url, "kind": kind, "attempt": attempt,
               "elapsed_s": round(time.monotonic() - self.started, 3)}
        start = time.monotonic()
        body = b""
        response = None
        try:
            req = Request(url, headers={"User-Agent": "IsraelTaxi-CDN-Diagnostics/1.0",
                                        "Accept-Encoding": "gzip", "Accept": "*/*"})
            try:
                response = self.opener.open(req, timeout=12)
            except HTTPError as exc:
                response = exc
            row["ttfb_ms"] = round((time.monotonic() - start) * 1000, 1)
            row["http"] = response.code
            self.network_errors = 0
            headers = response.headers
            for name in ("cache-control", "age", "etag", "last-modified", "expires", "vary",
                         "content-type", "content-encoding", "x-hcdn-cache-status",
                         "x-hcdn-request-id", "x-hcdn-upstream-rt", "x-litespeed-cache",
                         "retry-after", "server"):
                row[name.replace("-", "_")] = ", ".join(headers.get_all(name, []))
            request_id = row["x_hcdn_request_id"]
            edge = re.search(r"-([A-Za-z0-9]+-edge[A-Za-z0-9]+)$", request_id)
            row["edge"] = edge.group(1) if edge else ""
            location = headers.get("Location")
            row["location"] = safe_url(location, url, redirects=True) if location else ""
            row["external_or_unsupported_location"] = bool(location and not row["location"])
            if response.code == 200:
                raw = response.read(MAX_BYTES + 1)
                row["transfer_bytes"] = len(raw)
                if len(raw) > MAX_BYTES:
                    row["error"] = "Response exceeded byte budget"
                elif keep_body:
                    if headers.get("Content-Encoding", "").lower() == "gzip":
                        with gzip.GzipFile(fileobj=io.BytesIO(raw)) as stream:
                            body = stream.read(MAX_BYTES + 1)
                    else:
                        body = raw
                    if len(body) > MAX_BYTES:
                        body = b""
                        row["error"] = "Decoded response exceeded byte budget"
                row["policy"], row["policy_result"] = policy_result(
                    urlsplit(url).path, headers.get_all("Cache-Control", []))
            if response.code == 429:
                self.stopped = "HTTP 429 received; stopped to avoid increasing load"
        except (OSError, URLError, ValueError) as exc:
            row["error"] = type(exc).__name__
            self.network_errors += 1
            if self.network_errors >= 3:
                self.stopped = "Three consecutive network errors"
        finally:
            if response is not None:
                response.close()
            row["total_ms"] = round((time.monotonic() - start) * 1000, 1)
            self.rows.append(row)
        return row, body


class Resources(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.items = []

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag in ("img", "source", "script"):
            if a.get("src"):
                self.items.append(a["src"])
            if a.get("srcset"):
                self.items.extend(x.strip().split()[0] for x in a["srcset"].split(",") if x.strip())
        elif tag == "link" and a.get("href"):
            if set(a.get("rel", "").lower().split()) & {"stylesheet", "preload", "modulepreload", "icon"}:
                self.items.append(a["href"])
                if a.get("imagesrcset"):
                    self.items.extend(x.strip().split()[0] for x in a["imagesrcset"].split(",") if x.strip())


def asset_kind(url):
    p = urlsplit(url).path.lower()
    if not p.startswith(("/assets/", "/images/", "/fonts/")) and p != "/consent-embed.js" and not re.fullmatch(r"/favicon[^/]*\.ico", p):
        return None
    if FONTS.search(p):
        return "font"
    if p.endswith(".css"):
        return "css"
    if p.endswith((".js", ".mjs")):
        return "js"
    if ASSET.search(p):
        return "hashed_image" if HASHED.fullmatch(urlsplit(url).path) else "fixed_image"
    return None


def select_pages(sitemap):
    pages = list(PAGES)
    try:
        root = ET.fromstring(sitemap)
        extra = []
        for loc in root.findall(".//{*}loc"):
            u = safe_url(loc.text)
            if u:
                p = urlsplit(u).path
                if p not in pages and HTML.fullmatch(p):
                    extra.append(p)
        extra = sorted(set(extra))
        if extra:
            for i in range(min(4, len(extra))):
                p = extra[i * len(extra) // min(4, len(extra))]
                pages.append(p)
    except ET.ParseError:
        pass
    return pages


def discover(body, page, counts):
    parser = Resources()
    parser.feed(body.decode("utf-8", errors="replace"))
    urls = {safe_url(value, page) for value in parser.items}
    for url in urls:
        if url and asset_kind(url):
            counts[url] += 1


def redirect_chain(probe, start):
    chain = []
    url = start
    seen = set()
    for hop in range(6):
        if url in seen:
            return {"start": start, "hops": chain, "result": "loop"}
        seen.add(url)
        row, _ = probe.get(url, "redirect", hop + 1)
        if not row:
            return {"start": start, "hops": chain, "result": "stopped"}
        chain.append({"url": url, "http": row.get("http"), "location": row.get("location"),
                      "cache": row.get("x_hcdn_cache_status")})
        if row.get("http") not in (301, 302, 303, 307, 308):
            return {"start": start, "hops": chain, "result": "final"}
        url = row.get("location")
        if not url:
            return {"start": start, "hops": chain, "result": "unsupported destination"}
    return {"start": start, "hops": chain, "result": "hop limit"}


def aggregate(rows):
    grouped = defaultdict(list)
    for row in rows:
        grouped[row["kind"]].append(row)
    result = {}
    for kind, items in sorted(grouped.items()):
        statuses = Counter(r.get("x_hcdn_cache_status") or "missing" for r in items)
        timings = [r["ttfb_ms"] for r in items if r.get("http") == 200 and "ttfb_ms" in r]
        repeated = [r for r in items if r["attempt"] > 1 and r.get("http") == 200 and kind != "redirect"]
        same_edge = []
        for r in repeated:
            prior = next((p for p in items if p["url"] == r["url"] and p["attempt"] == r["attempt"] - 1), None)
            if prior and prior.get("http") == 200 and r.get("edge") and r["edge"] == prior.get("edge"):
                same_edge.append(r)
        first = [r for r in items if r["attempt"] == 1 and kind != "redirect"]
        timing_by_status = {}
        for status in ("HIT", "MISS", "DYNAMIC"):
            matching = [r["ttfb_ms"] for r in items if r.get("http") == 200 and r.get("x_hcdn_cache_status", "").upper() == status and "ttfb_ms" in r]
            timing_by_status[status] = round(statistics.median(matching), 1) if matching else None
        result[kind] = {
            "requests": len(items), "cache_status": dict(statuses),
            "first_status": dict(Counter(r.get("x_hcdn_cache_status") or "missing" for r in first)),
            "repeat_status": dict(Counter(r.get("x_hcdn_cache_status") or "missing" for r in repeated)),
            "median_ttfb_by_status_ms": timing_by_status,
            "encoded_transfer_bytes": sum(r.get("transfer_bytes", 0) for r in items),
            "http": dict(Counter(str(r.get("http", "error")) for r in items)),
            "policy_review": sum(r.get("policy_result") == "review" for r in items),
            "median_ttfb_ms": round(statistics.median(timings), 1) if timings else None,
            "same_edge_repeats": len(same_edge),
            "same_edge_repeat_hits": sum(r.get("x_hcdn_cache_status", "").upper() == "HIT" for r in same_edge),
        }
    return result


def write_reports(output, report):
    output.mkdir(parents=True, exist_ok=True)
    (output / "cdn-diagnostics.json").write_text(json.dumps(report, indent=2, ensure_ascii=False) + "\n")
    rows = report["requests"]
    fields = sorted({k for row in rows for k in row})
    with (output / "cdn-requests.csv").open("w", newline="") as stream:
        if fields:
            writer = csv.DictWriter(stream, fieldnames=fields)
            writer.writeheader()
            writer.writerows(rows)
    lines = ["# CDN & Cache Diagnostics", "", f"Requests: {len(rows)}; stop: {report['stop'] or 'none'}",
             "", "Samples are ordinary GETs from one runner location; first request is not proven cold.",
             "TTFB includes connection and TLS time. HIT ratios here are sample ratios, not site-wide traffic.",
             "", "| Kind | Requests | Cache status | Policy review | Median TTFB ms | Same-edge repeat HITs |",
             "|---|---:|---|---:|---:|---|"]
    for kind, s in report["summary"].items():
        statuses = ", ".join(f"{k}: {v}" for k, v in sorted(s["cache_status"].items()))
        lines.append(f"| {kind} | {s['requests']} | {statuses} | {s['policy_review']} | {s['median_ttfb_ms']} | {s['same_edge_repeat_hits']}/{s['same_edge_repeats']} |")
    lines.extend(["", "## Repeat requests still MISS at the same edge", ""])
    for row in rows:
        if row["kind"] == "redirect" or row["attempt"] < 2 or row.get("http") != 200 or row.get("x_hcdn_cache_status", "").upper() != "MISS":
            continue
        prior = next((p for p in rows if p["kind"] == row["kind"] and p["url"] == row["url"] and p["attempt"] == row["attempt"] - 1), None)
        if prior and prior.get("http") == 200 and row.get("edge") and prior.get("edge") == row["edge"]:
            lines.append(f"- {row['url']} attempt {row['attempt']} ({row['edge']}): {row.get('cache_control', '')}")
    lines.extend(["", "## Redirects", ""])
    for chain in report["redirects"]:
        desc = " -> ".join(f"{h['http']} {h['url']}" for h in chain["hops"])
        lines.append(f"- {desc or chain['start']} ({chain['result']})")
    lines.extend(["", "## Policy mismatches / errors", ""])
    for row in rows:
        if row.get("policy_result") == "review" or row.get("error") or row.get("http", 0) >= 400:
            lines.append(f"- {row['url']} attempt {row['attempt']}: HTTP {row.get('http', 'error')}, {row.get('cache_control', '')}, {row.get('error', '')}")
    (output / "cdn-summary.md").write_text("\n".join(lines) + "\n")


def focused_summary(rows):
    history = {}
    pairs = []
    per_url = defaultdict(list)
    for row in rows:
        if not row["kind"].startswith("focused_"):
            continue
        per_url[row["url"]].append(row)
        if row.get("http") != 200 or not row.get("edge") or row.get("error"):
            continue
        key = (row["url"], row["edge"])
        previous = history.get(key)
        if previous:
            pairs.append({"url": row["url"], "edge": row["edge"],
                          "from_attempt": previous["attempt"], "to_attempt": row["attempt"],
                          "gap_s": round(row["elapsed_s"] - previous["elapsed_s"], 3),
                          "previous_status": previous.get("x_hcdn_cache_status") or "missing",
                          "status": row.get("x_hcdn_cache_status") or "missing",
                          "previous_age": previous.get("age", ""), "age": row.get("age", ""),
                          "etag_changed": bool(previous.get("etag") and row.get("etag") and previous["etag"] != row["etag"])})
        history[key] = row
    summaries = []
    for url, items in per_url.items():
        successful = [r for r in items if r.get("http") == 200 and not r.get("error")]
        url_pairs = [r for r in pairs if r["url"] == url]
        # A previous successful MISS/HIT/EXPIRED may have populated cache.
        # Do not use dynamic or bypassed requests as proof of warm cache.
        eligible = [r for r in url_pairs if r["previous_status"].upper() in ("MISS", "HIT", "EXPIRED")
                    and not r["etag_changed"]]
        timings = {}
        for status in ("HIT", "MISS", "EXPIRED", "DYNAMIC"):
            subset = [r for r in successful if r.get("x_hcdn_cache_status", "").upper() == status]
            upstream = []
            for row in subset:
                try:
                    upstream.append(float(row.get("x_hcdn_upstream_rt", "")) * 1000)
                except (TypeError, ValueError):
                    pass
            timings[status] = {"count": len(subset),
                               "ttfb_ms": round(statistics.median(r["ttfb_ms"] for r in subset), 1) if subset else None,
                               "total_ms": round(statistics.median(r["total_ms"] for r in subset), 1) if subset else None,
                               "upstream_ms": round(statistics.median(upstream), 1) if upstream else None}
        summaries.append({"url": url, "kind": items[0]["kind"], "requests": len(items),
                          "successful": len(successful), "edges": sorted({r["edge"] for r in successful if r.get("edge")}),
                          "missing_edge": sum(not r.get("edge") for r in successful),
                          "statuses": dict(Counter(r.get("x_hcdn_cache_status") or "missing" for r in successful)),
                          "same_edge_revisits": len(url_pairs), "warm_candidates": len(eligible),
                          "warm_hits": sum(r["status"].upper() == "HIT" for r in eligible),
                          "warm_misses": sum(r["status"].upper() == "MISS" for r in eligible),
                          "timings": timings})
    return {"resources": summaries, "pairs": pairs}


def write_focused(output, rows):
    report = focused_summary(rows)
    (output / "focused-cache.json").write_text(json.dumps(report, indent=2) + "\n")
    with (output / "focused-pairs.csv").open("w", newline="") as stream:
        fields = ["url", "edge", "from_attempt", "to_attempt", "gap_s", "previous_status", "status",
                  "previous_age", "age", "etag_changed"]
        writer = csv.DictWriter(stream, fieldnames=fields)
        writer.writeheader()
        writer.writerows(report["pairs"])
    lines = ["# Focused CDN repeat evidence", "",
             "Revisits compare the same exact URL and edge to its most recent successful observation, even if other edges intervened.",
             "Warm candidates follow MISS, HIT or EXPIRED with no detected ETag change; prior cache population is not guaranteed.",
             "Age is reported only when supplied; this short experiment cannot measure the full eviction TTL.",
             "", "| Resource | Requests | Edges | HIT/MISS/EXPIRED | Warm HITs / candidates | Warm MISS | HIT TTFB ms | MISS TTFB ms |",
             "|---|---:|---:|---|---:|---:|---:|---:|"]
    for r in report["resources"]:
        states = "/".join(str(r["statuses"].get(k, 0)) for k in ("HIT", "MISS", "EXPIRED"))
        hit = r["timings"]["HIT"]["ttfb_ms"]
        miss = r["timings"]["MISS"]["ttfb_ms"]
        lines.append(f"| {r['url']} | {r['requests']} | {len(r['edges'])} | {states} | {r['warm_hits']}/{r['warm_candidates']} | {r['warm_misses']} | {hit} | {miss} |")
    lines.extend(["", "## Per-resource timing by observed cache status", "",
                  "| Resource | Status | N | Median TTFB ms | Median total ms | Median upstream ms |",
                  "|---|---|---:|---:|---:|---:|"])
    for r in report["resources"]:
        for status, t in r["timings"].items():
            if t["count"]:
                lines.append(f"| {r['url']} | {status} | {t['count']} | {t['ttfb_ms']} | {t['total_ms']} | {t['upstream_ms']} |")
    lines.extend(["", "## Same-edge repeat MISS observations", ""])
    for p in report["pairs"]:
        if p["status"].upper() == "MISS":
            lines.append(f"- {p['url']} ({p['edge']}), {p['previous_status']} -> MISS, gap {p['gap_s']} s, Age {p['previous_age']} -> {p['age']}, ETag changed: {p['etag_changed']}")
    (output / "focused-cache.md").write_text("\n".join(lines) + "\n")
    print((output / "focused-cache.md").read_text())


def run_focused(output):
    # Serial requests, same headers, no cache-busting and no cookies.
    # 7 resources * 16 requests, plus at most 5 discovery GETs.
    probe = Probe(delay=1.0)
    counts = Counter()
    for path in ("/", "/airport-transfers/jerusalem/", "/travel-blog/"):
        _, body = probe.get(ORIGIN + path, "focused_discovery", keep_body=True)
        if body:
            discover(body, ORIGIN + path, counts)
    css = sorted((u for u in counts if asset_kind(u) == "css"), key=lambda u: (-counts[u], u))
    if css:
        _, body = probe.get(css[0], "discovery_css", keep_body=True)
        for value in re.findall(r"url\(\s*['\"]?([^'\"\s)]+)", body.decode("utf-8", errors="replace")):
            u = safe_url(value, css[0])
            if u and asset_kind(u) == "font":
                counts[u] += 1
    selected = []
    for kind, cap in (("css", 1), ("js", 2), ("hashed_image", 1), ("fixed_image", 2), ("font", 1)):
        candidates = sorted((u for u in counts if asset_kind(u) == kind
                             and expected_policy(urlsplit(u).path)[0] in ("immutable", "media")),
                            key=lambda u: (-counts[u], u))
        selected.extend((kind, u) for u in candidates[:cap])
    for kind, url in selected:
        for attempt in range(1, 17):
            probe.get(url, "focused_" + kind, attempt)
            if probe.stopped:
                break
        if probe.stopped:
            break
    # Discovery rows are not part of the repeat experiment.
    report = {"origin": ORIGIN, "collected_at_utc": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
              "selected_assets": selected, "stop": probe.stopped, "requests": probe.rows,
              "summary": aggregate(probe.rows), "redirects": []}
    write_reports(output, report)
    print((output / "cdn-summary.md").read_text())
    write_focused(output, [r for r in probe.rows if r["kind"] != "focused_discovery"])


def run(output):
    probe = Probe()
    counts = Counter()
    _, sitemap = probe.get(ORIGIN + "/sitemap.xml", "discovery", keep_body=True)
    pages = select_pages(sitemap)
    for path in pages:
        _, body = probe.get(ORIGIN + path, "html", keep_body=True)
        if body:
            discover(body, ORIGIN + path, counts)
    # Choose frequent shared resources first, plus distinct less-common URLs.
    selected = {}
    for kind in ("css", "js", "hashed_image", "fixed_image", "font"):
        candidates = sorted((u for u in counts if asset_kind(u) == kind), key=lambda u: (-counts[u], u))
        selected[kind] = candidates[:4] + (candidates[-2:] if len(candidates) > 6 else candidates[4:])
    # Discover fonts referenced from the sampled CSS (not necessarily present in HTML).
    for url in selected["css"]:
        _, body = probe.get(url, "css", 1, keep_body=True)
        for value in re.findall(r"url\(\s*['\"]?([^'\"\s)]+)", body.decode("utf-8", errors="replace")):
            u = safe_url(value, url)
            if u and asset_kind(u) == "font" and u not in selected["font"] and len(selected["font"]) < 6:
                selected["font"].append(u)
        for attempt in (2, 3):
            probe.get(url, "css", attempt)
    for kind, urls in selected.items():
        if kind == "css":
            continue
        for url in urls:
            for attempt in (1, 2, 3):
                probe.get(url, kind, attempt)
    for path in pages:
        for attempt in (2, 3):
            probe.get(ORIGIN + path, "html", attempt)
    for path, kind in [("/sitemap.xml", "discovery"), ("/robots.txt", "robots"),
                       ("/data/boi-exchange-rates.json", "data"), ("/consent-embed.js", "fixed_script"),
                       ("/api/exchange-rates/", "public_read_api")]:
        for attempt in ((2, 3) if path == "/sitemap.xml" else (1, 2, 3)):
            probe.get(ORIGIN + path, kind, attempt)
    redirects = []
    for url in ["http://israel-taxi.com/", "https://israel-taxi.com/", "http://www.israel-taxi.com/",
                ORIGIN + "/airport-transfers", ORIGIN + "/airport-transfers/index.html",
                "https://israel-taxi.com" + LEGACY[0]] + [ORIGIN + p for p in LEGACY]:
        if probe.stopped:
            break
        redirects.append(redirect_chain(probe, url))
    report = {"origin": ORIGIN, "collected_at_utc": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
              "sample_pages": pages, "discovered_assets": len(counts), "selected_assets": selected,
              "stop": probe.stopped, "requests": probe.rows, "summary": aggregate(probe.rows), "redirects": redirects}
    write_reports(output, report)
    print((output / "cdn-summary.md").read_text())


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--focused", action="store_true")
    args = parser.parse_args()
    (run_focused if args.focused else run)(args.output)
