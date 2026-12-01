#!/usr/bin/env python3
"""Measure the actual public homepage, never altering requests to evade rate limits."""
import hashlib
import json
import os
import statistics
import subprocess
import time
from collections import Counter
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit

URL = "https://www.israel-taxi.com/"
OUT = Path("homepage-live-report")
LH = "/tmp/homepage-live-tools/node_modules/.bin/lighthouse"
INTERVAL = 120
SEQUENCE = ("desktop", "mobile", "mobile", "desktop", "desktop", "mobile")


class Head(HTMLParser):
    def __init__(self):
        super().__init__()
        self.inside = False
        self.links = []
        self.done = False

    def handle_starttag(self, tag, attrs):
        if tag == "head":
            self.inside = True
        if self.inside and tag == "link":
            self.links.append(dict(attrs))

    def handle_endtag(self, tag):
        if tag == "head":
            self.inside = False
            self.done = True


def save(name, value):
    (OUT / name).write_text(json.dumps(value, indent=2, ensure_ascii=False) + "\n")


def same_origin(url):
    u = urlsplit(url)
    return (u.scheme, u.netloc) == ("https", "www.israel-taxi.com")


def probe():
    body, headers = OUT / "homepage.html", OUT / "headers.txt"
    cmd = ["curl", "--silent", "--show-error", "--compressed", "--proto", "=https",
           "--connect-timeout", "8", "--max-time", "25", "--max-filesize", "8388608",
           "--dump-header", str(headers), "--output", str(body), "--write-out", "%{json}", URL]
    proc = subprocess.run(cmd, capture_output=True, text=True, timeout=30)
    m = json.loads(proc.stdout)
    record = {"status": m.get("http_code"), "curlExit": proc.returncode,
              "ttfbMs": round(m.get("time_starttransfer", 0) * 1000, 1),
              "httpVersion": m.get("http_version"), "wireBytes": m.get("size_download"),
              "error": proc.stderr[:400], "headPolicy": "unknown"}
    if proc.returncode == 0 and m.get("http_code") == 200:
        raw = body.read_bytes()
        parser = Head()
        parser.feed(raw.decode("utf-8", errors="replace"))
        links = parser.links
        modules = [i for i, a in enumerate(links) if a.get("rel") == "modulepreload"]
        hero = [i for i, a in enumerate(links) if a.get("rel") == "preload"
                and a.get("as") == "image" and "hero-refresh-tel-aviv-coastline" in a.get("href", "")]
        canonical = [a.get("href") for a in links if a.get("rel") == "canonical"]
        fonts = [i for i, a in enumerate(links) if a.get("rel") == "preload" and a.get("as") == "font"]
        policy = "unknown"
        if parser.done and len(hero) == 3 and len(fonts) == 3 and canonical == [URL]:
            if not modules:
                policy = "none"
            elif min(modules) > max(hero + fonts):
                policy = "late"
            elif max(modules) < min(hero + fonts):
                policy = "baseline"
            else:
                policy = "mixed"
        record.update(headPolicy=policy, moduleCount=len(modules), modulePositions=modules,
                      heroPositions=hero, fontPositions=fonts, htmlSha256=hashlib.sha256(raw).hexdigest(),
                      headLinks=links, heroHrefs=[links[i]["href"] for i in hero])
    save("preflight.json", record)
    print("LIVE_PREFLIGHT", json.dumps({k: v for k, v in record.items() if k != "headLinks"}), flush=True)
    return record


def lighthouse(profile, index, preflight):
    path = OUT / f"{index:02d}-{profile}.json"
    args = [LH, URL, "--output=json", "--output-path=" + str(path),
            "--only-categories=performance", "--throttling-method=simulate",
            "--chrome-flags=--headless --no-sandbox --disable-dev-shm-usage",
            "--max-wait-for-load=45000", "--quiet"]
    if profile == "desktop":
        args.append("--preset=desktop")
    started = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
    proc = subprocess.run(args, capture_output=True, text=True, timeout=180)
    (OUT / f"{index:02d}-{profile}.stderr.txt").write_text(proc.stderr)
    row = {"profile": profile, "sample": index, "startedUtc": started, "exit": proc.returncode,
           "valid": False, "errors": [], "rateLimited": False}
    if not path.exists():
        row["errors"].append("No Lighthouse JSON: " + proc.stderr[-500:])
        return row
    report = json.loads(path.read_text())
    a = report.get("audits", {})
    net = a.get("network-requests", {}).get("details", {}).get("items", [])
    local = [r for r in net if same_origin(r.get("url", ""))]
    critical = [r for r in local if r.get("resourceType") in
                ("Document", "Script", "Stylesheet", "Font", "Image")]
    failures = [r for r in local if r.get("statusCode", 0) >= 400]
    incomplete = [r for r in critical if not r.get("finished") or r.get("statusCode", 0) not in (200, 304)]
    documents = [r for r in local if r.get("resourceType") == "Document" and r.get("url") == URL]
    heroes = [r for r in local if r.get("resourceType") == "Image" and "hero-refresh-tel-aviv-coastline" in r.get("url", "")]
    expected_heroes = set(preflight.get("heroHrefs", []))
    expected = [r for r in heroes if urlsplit(r["url"]).path in expected_heroes]
    row.update(httpErrors=[{"url": r["url"], "status": r.get("statusCode")} for r in failures],
               incomplete=[{"url": r["url"], "status": r.get("statusCode")} for r in incomplete],
               rateLimited=any(r.get("statusCode") == 429 for r in local),
               heroRequests=heroes, protocol=documents[0].get("protocol") if documents else None,
               chrome=report.get("environment", {}).get("hostUserAgent"),
               lighthouse=report.get("lighthouseVersion"),
               benchmark=report.get("environment", {}).get("benchmarkIndex"),
               config=report.get("configSettings"))
    if proc.returncode or report.get("runtimeError"):
        row["errors"].append(str(report.get("runtimeError") or proc.stderr[-500:]))
    if failures or incomplete:
        row["errors"].append("Local HTTP or incomplete resource")
    if len(documents) != 1 or documents[0].get("statusCode") != 200:
        row["errors"].append("Missing valid homepage document")
    if report.get("finalDisplayedUrl", report.get("finalUrl")) != URL:
        row["errors"].append("Unexpected final URL")
    if len(expected) != 1 or expected[0].get("statusCode") != 200 or not expected[0].get("isLinkPreload"):
        row["errors"].append("Missing or duplicate expected first hero preload")
    if len(expected) == 1:
        row["firstHero"] = {k: expected[0].get(k) for k in
                            ("url", "resourceSize", "transferSize", "priority", "isLinkPreload", "mimeType")}
        expected_variant = "v3-mobile" if profile == "mobile" else "v2-medium"
        if expected_variant not in expected[0]["url"]:
            row["errors"].append("Unexpected responsive hero variant for " + profile)
    if row["errors"]:
        return row
    metrics = {"lcp": "largest-contentful-paint", "fcp": "first-contentful-paint",
               "tbt": "total-blocking-time", "cls": "cumulative-layout-shift",
               "speedIndex": "speed-index", "bytes": "total-byte-weight"}
    row.update({k: a[v]["numericValue"] for k, v in metrics.items()})
    row["score"] = round(report["categories"]["performance"]["score"] * 100)
    row["valid"] = True
    row["resourceCounts"] = dict(Counter(r.get("resourceType") for r in local))
    row["resourceTransferBytes"] = {kind: sum(r.get("transferSize", 0) or 0 for r in local
                                    if r.get("resourceType") == kind)
                                    for kind in row["resourceCounts"]}
    row["scripts"] = sorted([{"url": r["url"], "transferSize": r.get("transferSize"),
                              "resourceSize": r.get("resourceSize")} for r in local
                             if r.get("resourceType") == "Script"],
                            key=lambda r: r["transferSize"] or 0, reverse=True)
    row["insights"] = {k: a[k].get("details") for k in
                       ("lcp-breakdown-insight", "lcp-discovery-insight",
                        "largest-contentful-paint-element", "network-dependency-tree-insight",
                        "render-blocking-insight", "unused-javascript") if k in a}
    return row


def publish(preflight, rows, stopped):
    valid = [r for r in rows if r["valid"]]
    summary = {"preflight": preflight, "samples": rows, "stopReason": stopped,
               "runner": os.environ.get("RUNNER_OS"), "runnerImage": os.environ.get("ImageVersion"),
               "chromeVersion": subprocess.check_output(["google-chrome", "--version"], text=True).strip(),
               "gitSha": os.environ.get("GITHUB_SHA"), "runId": os.environ.get("GITHUB_RUN_ID")}
    save("index.json", summary)
    lines = ["# Live homepage performance — before/after", "",
             "Production CDN, normal cold Lighthouse browser loads, no proxy overrides, no cache busting or consent interaction.",
             "Same Lighthouse 12.8.2 and simulated throttling as the isolated comparison; 120 seconds between visits.",
             "One runner per execution. Runner hardware, CDN node, Chrome version and traffic can differ after deployment.",
             "Post-change measurement: Stage 5d3e.3a lightweight data modules (ced3e2c). Prior live baseline: deployed 6b34c74, run 46315508048.",
             "Stop on first failed sample. Never retry a blocked request or relax site security.", "",
             f"Head policy: {preflight.get('headPolicy')}; modulepreload count: {preflight.get('moduleCount')}; preflight HTTP {preflight.get('status')}; TTFB {preflight.get('ttfbMs')} ms.",
             f"Chrome: {summary['chromeVersion']}; valid samples: {len(valid)}/6.", "",
             "| Profile | n | Score | LCP ms | LCP range | FCP ms | TBT ms | CLS | Bytes |",
             "|---|---:|---:|---:|---|---:|---:|---:|---:|"]
    for p in ("mobile", "desktop"):
        g = [r for r in valid if r["profile"] == p]
        if not g:
            continue
        m = lambda key: statistics.median(r[key] for r in g)
        lines.append(f"| {p} | {len(g)} | {m('score'):.0f} | {m('lcp'):.0f} | "
                     f"{min(r['lcp'] for r in g):.0f}–{max(r['lcp'] for r in g):.0f} | "
                     f"{m('fcp'):.0f} | {m('tbt'):.0f} | {m('cls'):.3f} | {m('bytes'):.0f} |")
    lines += ["", "## Comparison with previous live baseline (run 46315508048)", "",
              "| Profile | LCP before ms | LCP after ms | Change | FCP before ms | FCP after ms | JS requests before | JS requests after | JS transfer bytes before | JS transfer bytes after | Total bytes before | Total bytes after |",
              "|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|"]
    for p, old_lcp, old_fcp, old_js, old_bytes in (("mobile", 3162.137, 2338.019, 398166, 765676), ("desktop", 794.636, 501.087, 398126, 1208307)):
        g = [r for r in valid if r["profile"] == p]
        if len(g) == 3:
            lcp = statistics.median(r["lcp"] for r in g)
            fcp = statistics.median(r["fcp"] for r in g)
            requests = statistics.median(r["resourceCounts"].get("Script", 0) for r in g)
            js_bytes = statistics.median(r["resourceTransferBytes"].get("Script", 0) for r in g)
            lines.append(f"| {p} | {old_lcp:.0f} | {lcp:.0f} | {(lcp / old_lcp - 1) * 100:+.1f}% | {old_fcp:.0f} | {fcp:.0f} | 104 | {requests:.0f} | {old_js} | {js_bytes:.0f} | {old_bytes} | {statistics.median(r['bytes'] for r in g):.0f} |")
    lines += ["", "Stop reason: " + (stopped or "none"),
              "", "Full raw Lighthouse reports, response headers, preflight HTML and per-sample metrics are retained."]
    report = "\n".join(lines) + "\n"
    (OUT / "report.md").write_text(report)
    print(report, flush=True)


def main():
    OUT.mkdir(exist_ok=True)
    preflight, rows, stopped = {}, [], None
    try:
        preflight = probe()
        if preflight.get("headPolicy") != "late":
            stopped = "Preflight failed or unexpected head policy; no browser requests sent."
        else:
            for i, profile in enumerate(SEQUENCE, 1):
                time.sleep(INTERVAL)
                try:
                    row = lighthouse(profile, i, preflight)
                except Exception as exc:
                    row = {"profile": profile, "sample": i, "valid": False, "errors": [str(exc)]}
                rows.append(row)
                print("LIVE_SAMPLE", json.dumps({k: v for k, v in row.items() if k not in
                     ("insights", "config", "incomplete", "httpErrors", "scripts")}), flush=True)
                save("sample-" + str(i) + ".json", row)
                if not row["valid"]:
                    stopped = "Sample failed; stopped without further requests: " + "; ".join(row["errors"])
                    break
    except Exception as exc:
        stopped = "Preflight exception: " + str(exc)
    finally:
        publish(preflight, rows, stopped)
    if stopped or len(rows) != 6:
        raise SystemExit("Incomplete live comparison; retain only valid samples.")


if __name__ == "__main__":
    main()
