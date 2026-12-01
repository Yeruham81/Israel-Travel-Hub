#!/usr/bin/env python3
"""Private source-map attribution of V8 coverage; no source maps are published."""
import bisect
import collections
import gzip
import hashlib
import heapq
import json
import re
import sys
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

OUT = Path("entry-coverage-report")
ROOT = Path(".output/public")
URL = "https://www.israel-taxi.com/"
BASE64 = {c: i for i, c in enumerate("ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/")}


def save(name, value):
    (OUT / name).write_text(json.dumps(value, indent=2) + "\n")


def units(s):
    return len(s.encode("utf-16-le")) // 2


def entry():
    # The main entry is the largest index chunk and contains the root router.
    files = list((ROOT / "assets").glob("index-*.js"))
    assert files
    return max(files, key=lambda p: p.stat().st_size)


def fingerprint(p):
    raw = p.read_bytes()
    return {"file": p.name, "bytes": len(raw), "gzip": len(gzip.compress(raw, mtime=0)),
            "sha256": hashlib.sha256(raw).hexdigest(), "utf16": units(raw.decode("utf-8"))}


def vlq(s):
    out, v, shift = [], 0, 0
    for c in s:
        d = BASE64[c]
        v |= (d & 31) << shift
        if d & 32:
            shift += 5
        else:
            out.append(-(v >> 1) if v & 1 else v >> 1)
            v, shift = 0, 0
    assert shift == 0
    return out


def source_spans(code, sm):
    # Generated columns and CDP offsets both use UTF-16 code units.
    lines = code.split("\n")
    line_units = [units(line) for line in lines]
    points = [(0, None)]
    offset = 0
    src = original_line = original_col = name = 0
    for i, mapping in enumerate(sm["mappings"].split(";")):
        assert i < len(lines)
        col = 0
        for seg in mapping.split(","):
            if not seg:
                continue
            fields = vlq(seg)
            col += fields[0]
            assert 0 <= col <= line_units[i]
            source = None
            if len(fields) >= 4:
                src += fields[1]
                original_line += fields[2]
                original_col += fields[3]
                source = sm["sources"][src]
                if len(fields) == 5:
                    name += fields[4]
            points.append((offset + col, source))
        offset += line_units[i] + 1
        # Don't attribute unmapped prefix on a new generated line.
        if i + 1 < len(lines):
            points.append((offset, None))
    points.append((units(code), None))
    return [(a, b, source) for (a, source), (b, _) in zip(points, points[1:]) if b > a]


def group(source):
    if not source:
        return "(unmapped)"
    if "/node_modules/" in source:
        tail = source.rsplit("/node_modules/", 1)[1].split("/")
        return "/".join(tail[:2]) if tail[0].startswith("@") else tail[0]
    if "routeTree.gen.ts" in source:
        return "site: route tree"
    if "/src/routes/" in source:
        return "site: route definitions"
    if "/src/" in source:
        return "site: other"
    return "(other)"


def used_ranges(ranges, length):
    # A nested zero-count block overrides its parent function's count.
    starts, ends = collections.defaultdict(list), set()
    for i, r in enumerate(ranges):
        a, b = r["startOffset"], r["endOffset"]
        assert 0 <= a <= b <= length, (a, b, length)
        if a < b:
            starts[a].append((b - a, -a, b, i, r["count"]))
            ends.add(b)
    bounds = sorted(set(starts) | ends | {0, length})
    heap = []
    result = []
    for a, b in zip(bounds, bounds[1:]):
        for x in starts[a]:
            heapq.heappush(heap, x)
        while heap and heap[0][2] <= a:
            heapq.heappop(heap)
        if heap and heap[0][4] > 0:
            result.append((a, b))
    return union(result)


def union(ranges):
    result = []
    for a, b in sorted(ranges):
        if result and a <= result[-1][1]:
            result[-1] = (result[-1][0], max(b, result[-1][1]))
        else:
            result.append((a, b))
    return result


def attribute(spans, used):
    totals = collections.defaultdict(lambda: [0, 0])
    files = collections.defaultdict(lambda: [0, 0])
    j = 0
    for a, b, source in spans:
        while j < len(used) and used[j][1] <= a:
            j += 1
        k, hit = j, 0
        while k < len(used) and used[k][0] < b:
            hit += max(0, min(b, used[k][1]) - max(a, used[k][0]))
            k += 1
        for target in (totals[group(source)], files[source or "(unmapped)"]):
            target[0] += b - a
            target[1] += hit
    def rows(data):
        return [{"name": n, "totalUnits": v[0], "usedUnits": v[1],
                 "unusedUnits": v[0]-v[1]} for n,v in sorted(data.items(), key=lambda x: x[1][0]-x[1][1], reverse=True)]
    return {"groups": rows(totals), "sources": rows(files)}


def measure():
    p = entry()
    fp = fingerprint(p)
    reference = json.loads((OUT / "reference.json").read_text())
    sm = json.loads(Path(str(p) + ".map").read_text())
    assert any("react-dom-client.production.js" in x for x in sm["sources"]), "Wrong entry"
    assert any("routeTree.gen.ts" in x for x in sm["sources"]), "Missing route tree"
    code = p.read_text()
    spans = source_spans(code, sm)
    length = units(code)
    assert sum(b-a for a,b,_ in spans) == length
    print("ENTRY_FINGERPRINT", json.dumps({"reference": reference, "mapped": fp,
          "byteIdentical": reference["sha256"] == fp["sha256"]}), flush=True)
    assert reference["sha256"] == fp["sha256"], "Mapped entry differs from unmapped production build"
    assert reference["file"] == "index-CrMO_j90.js", "Reference differs from the deployed PSI entry"
    assert not any("/node_modules/seroval/" in x or "/node_modules/seroval-plugins/" in x or "/client-rpc/" in x for x in sm["sources"]), "Removed RPC/Seroval returned"

    results = []
    with sync_playwright() as pw:
        for profile, width, height, mobile in [("mobile",390,844,True), ("desktop",1440,900,False)]:
            browser = pw.chromium.launch(channel="chrome", headless=True, args=[
                "--no-sandbox","--disable-dev-shm-usage","--ignore-certificate-errors",
                "--no-proxy-server","--disable-quic",
                "--host-resolver-rules=MAP www.israel-taxi.com 127.0.0.1:8443, MAP * ~NOTFOUND, EXCLUDE localhost"])
            context = browser.new_context(viewport={"width":width,"height":height},
                device_scale_factor=2 if mobile else 1, is_mobile=mobile, has_touch=mobile,
                service_workers="block", ignore_https_errors=True)
            page = context.new_page()
            page.on("pageerror", lambda e: errors.append(str(e)))
            errors = []
            cdp = context.new_cdp_session(page)
            cdp.send("Profiler.enable")
            cdp.send("Profiler.startPreciseCoverage", {"callCount":True,"detailed":True})
            accumulated = []
            seen = False
            def snap(stage):
                nonlocal accumulated, seen
                data = cdp.send("Profiler.takePreciseCoverage")["result"]
                scripts = [r for r in data if urlsplit(r["url"]).path == "/assets/" + p.name]
                if scripts:
                    seen = True
                assert seen, "Entry has not executed"
                for script in scripts:
                    ranges = [r for f in script["functions"] for r in f["ranges"]]
                    accumulated = union(accumulated + used_ranges(ranges, length))
                row = {"profile":profile, "stage":stage,
                       "entry":fp["file"],"totalUnits":length,
                       "usedUnits":sum(b-a for a,b in accumulated),
                       **attribute(spans,accumulated)}
                results.append(row)
                save("coverage.json",results)
                print("ENTRY_COVERAGE", json.dumps({k:v for k,v in row.items() if k!="sources"}),flush=True)
            try:
                page.goto(URL, wait_until="load", timeout=45000)
                page.wait_for_timeout(3000)
                assert page.locator("h1#home-title").is_visible()
                snap("initial")
                page.wait_for_timeout(5000)
                snap("idle")
                page.get_by_role("button", name="Show Masada above the Dead Sea", exact=True).click(timeout=15000)
                page.wait_for_function("""() => {
                    const slide = document.querySelector('[aria-roledescription="slide"][aria-hidden="false"]');
                    return slide?.getAttribute('aria-label')?.includes('Masada above the Dead Sea') &&
                           slide.querySelector('img')?.naturalWidth > 0;
                }""", timeout=20000)
                snap("carousel")
                page.evaluate("window.__entryAuditDocument = true")
                page.locator('a[href="/travel-blog/"]:visible').first.click(timeout=15000)
                page.wait_for_url("**/travel-blog/", timeout=20000)
                page.wait_for_function("""() => document.querySelector('link[rel=canonical]')?.href ===
                    'https://www.israel-taxi.com/travel-blog/' && !!document.querySelector('h1')""", timeout=20000)
                page.wait_for_timeout(1500)
                assert page.evaluate("window.__entryAuditDocument === true"), "Navigation reloaded document"
                snap("guide-navigation")
                assert not errors, errors
            finally:
                context.close()
                browser.close()
    print("ENTRY_AUDIT_COMPLETE", len(results), flush=True)


if __name__ == "__main__":
    OUT.mkdir(exist_ok=True)
    if sys.argv[1:] == ["reference"]:
        save("reference.json", fingerprint(entry()))
    elif sys.argv[1:] == ["measure"]:
        measure()
    else:
        raise SystemExit("reference or measure")
