#!/usr/bin/env python3
"""Read-only homepage diagnosis on the public CDN, with no consent clicks or cache busting."""
import json
import statistics
import subprocess
import time
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

URL = "https://www.israel-taxi.com/"
OUT = Path("homepage-lcp-report")
LH = "/tmp/homepage-lcp-tools/node_modules/.bin/lighthouse"
PROFILES = [
    ("mobile-2x", 390, 844, 2, True),
    ("mobile-3x", 390, 844, 3, True),
    ("desktop-1x", 1440, 900, 1, False),
    ("wide-desktop", 1920, 1080, 1, False),
]
OBSERVE = """
(() => {
  window.__homeAudit = { lcp: [], paint: [], longtask: [], shifts: [] };
  const capture = (type, key, map) => {
    try {
      new PerformanceObserver(list => {
        for (const e of list.getEntries()) window.__homeAudit[key].push(map(e));
      }).observe({type, buffered: true});
    } catch (_) {}
  };
  capture('largest-contentful-paint','lcp', e => ({
    start:e.startTime, render:e.renderTime, load:e.loadTime, size:e.size,
    url:e.url, tag:e.element?.tagName, id:e.element?.id,
    snippet:e.element?.outerHTML.slice(0,500),
    slide:e.element?.closest('[aria-roledescription="slide"]')?.getAttribute('aria-label')
  }));
  capture('paint','paint', e => ({name:e.name,start:e.startTime}));
  capture('longtask','longtask', e => ({start:e.startTime,duration:e.duration}));
  capture('layout-shift','shifts', e => ({start:e.startTime,value:e.value,input:e.hadRecentInput}));
})();
"""
SNAP = """
() => {
  const carousel = document.querySelector('[aria-roledescription="carousel"]');
  const slides = [...(carousel?.querySelectorAll('[aria-roledescription="slide"]') || [])];
  const active = slides.find(s => s.getAttribute('aria-hidden') === 'false');
  const imgs = slides.flatMap(slide => [...slide.querySelectorAll('img')].map(img => ({
    slide:slide.getAttribute('aria-label'), hidden:slide.getAttribute('aria-hidden'),
    url:img.currentSrc, src:img.getAttribute('src'), loading:img.getAttribute('loading'),
    priority:img.getAttribute('fetchpriority'), complete:img.complete,
    naturalWidth:img.naturalWidth, width:img.getBoundingClientRect().width,
    height:img.getBoundingClientRect().height
  })));
  return {
    elapsed:performance.now(), viewport:{width:innerWidth,height:innerHeight,dpr:devicePixelRatio},
    title:document.title, h1:document.querySelector('h1')?.textContent,
    canonical:document.querySelector('link[rel=canonical]')?.href,
    active:active?.getAttribute('aria-label'), images:imgs,
    preloads:[...document.querySelectorAll('link[rel=preload]')].map(l=>({
      href:l.href,as:l.as,media:l.media,matches:!l.media||matchMedia(l.media).matches,
      priority:l.getAttribute('fetchpriority'),srcset:l.getAttribute('imagesrcset')
    })),
    styles:[...document.querySelectorAll('link[rel=stylesheet]')].map(l=>l.href),
    fonts:[...document.fonts].map(f=>({family:f.family,weight:f.weight,status:f.status})),
    observed:window.__homeAudit,
    navigation:performance.getEntriesByType('navigation')[0]?.toJSON(),
    resources:performance.getEntriesByType('resource').map(r=>r.toJSON())
  };
}
"""


def save(name, obj):
    (OUT / name).write_text(json.dumps(obj, indent=2, ensure_ascii=False) + "\n")


def local(url):
    return urlsplit(url).netloc == "www.israel-taxi.com"


def phase_breakdown(snap):
    candidates = snap["observed"]["lcp"]
    if not candidates:
        return None
    lcp = candidates[-1]
    ttfb = snap["navigation"]["responseStart"]
    # Match actual selected URL. A text LCP has no image download phase.
    resource = next((r for r in snap["resources"] if r["name"] == lcp.get("url")), None)
    if not resource:
        return {"ttfb": ttfb, "renderAfterTtfb": max(0, lcp["start"] - ttfb),
                "imageResourceMatched": False, "lcp": lcp}
    start = max(ttfb, resource["startTime"])
    end = max(start, resource["responseEnd"])
    return {"ttfb": ttfb, "resourceDelay": start - ttfb, "resourceDuration": end - start,
            "renderDelay": max(0, lcp["start"] - end), "imageResourceMatched": True,
            "resource": resource, "lcp": lcp}


def browser_case(p, profile):
    name, width, height, dpr, mobile = profile
    browser = p.chromium.launch(channel="chrome", headless=True,
                                args=["--no-sandbox", "--disable-dev-shm-usage"])
    context = browser.new_context(viewport={"width": width, "height": height},
                                  device_scale_factor=dpr, is_mobile=mobile,
                                  has_touch=mobile, service_workers="block")
    page = context.new_page()
    page.add_init_script(OBSERVE)
    # Normal fresh visitor: no scrolling, consent changes, clicks or form submissions.
    # CDP timing uses the document request as a common monotonic origin.
    cdp = context.new_cdp_session(page)
    cdp.send("Network.enable")
    cdp.send("Network.setCacheDisabled", {"cacheDisabled": True})
    requests = {}
    errors = []
    page.on("pageerror", lambda err: errors.append(str(err)))

    def request(e):
        req = e["request"]
        requests[e["requestId"]] = {
            "url": req["url"], "method": req["method"], "start": e["timestamp"],
            "type": e.get("type"), "priority": req.get("initialPriority"),
            "initiator": e.get("initiator", {}).get("type"), "changes": [],
        }

    def priority(e):
        row = requests.get(e["requestId"])
        if row is not None:
            row["changes"].append({"time": e["timestamp"], "priority": e["newPriority"]})

    def response(e):
        row = requests.get(e["requestId"])
        if row is None:
            return
        res = e["response"]
        allowed = {"cache-control", "age", "content-encoding", "content-type", "server-timing",
                   "x-qc-pop", "x-qc-cache", "x-litespeed-cache", "etag", "vary"}
        row.update(status=res["status"], response=e["timestamp"], protocol=res.get("protocol"),
                   diskCache=res.get("fromDiskCache"), timing=res.get("timing"),
                   headers={k.lower(): v for k, v in res.get("headers", {}).items()
                            if k.lower() in allowed})

    def finished(e):
        row = requests.get(e["requestId"])
        if row is not None:
            row.update(end=e["timestamp"], encodedBytes=e.get("encodedDataLength"))

    def failed(e):
        row = requests.get(e["requestId"])
        if row is not None:
            row["failure"] = e.get("errorText")

    cdp.on("Network.requestWillBeSent", request)
    cdp.on("Network.resourceChangedPriority", priority)
    cdp.on("Network.responseReceived", response)
    cdp.on("Network.loadingFinished", finished)
    cdp.on("Network.loadingFailed", failed)
    try:
        doc = page.goto(URL, wait_until="domcontentloaded", timeout=45000)
        assert doc and doc.status == 200 and page.url == URL, "Homepage HTTP/canonical redirect error"
        page.wait_for_selector('[aria-roledescription="carousel"] img', timeout=20000)
        initial = page.evaluate(SNAP)
        assert initial["canonical"] == URL and "Discover Israel" in initial["h1"]
        assert abs(initial["viewport"]["width"] - width) <= 1, initial["viewport"]
        # Observe normal autoplay and first-paint candidates without interaction.
        page.wait_for_timeout(max(0, int(9000 - initial["elapsed"])))
        final = page.evaluate(SNAP)
        page.screenshot(path=str(OUT / (name + ".png")), timeout=15000)
        doc_row = next((r for r in requests.values() if r["type"] == "Document" and r["url"] == URL), None)
        assert doc_row, "Missing CDP document request"
        t0 = doc_row["start"]
        rows = list(requests.values())
        for row in rows:
            for k in ("start", "response", "end"):
                if k in row:
                    row[k + "Ms"] = round((row[k] - t0) * 1000, 1)
            for change in row["changes"]:
                change["ms"] = round((change["time"] - t0) * 1000, 1)
        hero = [r for r in rows if r["type"] == "Image" and "/hero-" in r["url"]]
        expected = [l for l in initial["preloads"] if l["as"] == "image" and l["matches"]
                    and "hero-jerusalem" in l["href"]]
        first = next((img for img in final["images"] if img["slide"].startswith("1 of ")), None)
        summary = {"profile": name, "document": doc_row, "viewport": final["viewport"],
                   "initial": initial, "final": final, "phases": phase_breakdown(final),
                   "heroRequests": hero, "firstHero": first, "matchingPreloads": expected,
                   "errors": errors, "network": rows}
        save(name + ".json", summary)
        compact = {"profile": name, "ttfb": final["navigation"]["responseStart"],
                   "firstHero": first, "matchingPreloads": expected,
                   "heroRequests": [{k: r.get(k) for k in ("url", "startMs", "endMs", "priority", "status", "encodedBytes", "initiator")} for r in hero],
                   "lcpCandidates": final["observed"]["lcp"], "errors": errors,
                   "failedLocal": [r["url"] for r in rows if local(r["url"]) and
                                   (r.get("status", 0) >= 400 or r.get("failure"))]}
        print("HOME_BROWSER", json.dumps(compact, ensure_ascii=False), flush=True)
        return summary
    finally:
        context.close()
        browser.close()


def lighthouse_case(profile, round_no):
    output = OUT / f"lh-{profile}-{round_no}.json"
    args = [LH, URL, "--output=json", "--output-path=" + str(output),
            "--only-categories=performance", "--throttling-method=simulate",
            "--chrome-flags=--headless --no-sandbox --disable-dev-shm-usage",
            "--max-wait-for-load=45000", "--quiet"]
    if profile == "desktop":
        args.append("--preset=desktop")
    subprocess.run(args, check=True, timeout=180)
    report = json.loads(output.read_text())
    a = report["audits"]
    net = a["network-requests"]["details"]["items"]
    assert not report.get("runtimeError"), report.get("runtimeError")
    assert any(r["url"] == URL and r.get("statusCode") == 200 and
               r.get("resourceType") == "Document" for r in net), "Missing valid homepage response"
    metric = lambda key: a[key]["numericValue"]
    insight = a.get("lcp-breakdown-insight", a.get("lcp-breakdown", {}))
    node = a.get("largest-contentful-paint-element", {})
    relevant = {key: a[key] for key in (
        "lcp-discovery-insight", "lcp-breakdown-insight", "network-dependency-tree-insight",
        "render-blocking-insight", "render-blocking-resources", "font-display-insight",
        "third-parties-insight", "third-party-summary", "unused-javascript", "unused-css-rules",
        "mainthread-work-breakdown", "bootup-time", "server-response-time",
        "image-delivery-insight", "largest-contentful-paint-element",
    ) if key in a}
    row = {"profile": profile, "round": round_no, "score": round(report["categories"]["performance"]["score"] * 100),
           "lcp": metric("largest-contentful-paint"), "fcp": metric("first-contentful-paint"),
           "tbt": metric("total-blocking-time"), "cls": metric("cumulative-layout-shift"),
           "speedIndex": metric("speed-index"), "bytes": metric("total-byte-weight"),
           "lcpInsight": insight.get("details"), "lcpNode": node.get("details"),
           "screen": report["configSettings"]["screenEmulation"],
           "throttling": report["configSettings"]["throttling"],
           "benchmark": report["environment"]["benchmarkIndex"],
           "version": report["lighthouseVersion"],
           "localHttpErrors": [r for r in net if local(r["url"]) and r.get("statusCode", 0) >= 400],
           "heroRequests": [r for r in net if "/hero-" in r["url"] and r.get("resourceType") == "Image"],
           "diagnostics": relevant}
    save(f"lh-summary-{profile}-{round_no}.json", row)
    print("HOME_LH", json.dumps({k: v for k, v in row.items() if k not in ("diagnostics", "lcpNode", "lcpInsight")}), flush=True)
    return row


def med(rows, key):
    return statistics.median(r[key] for r in rows)


def publish(browser_rows, lh_rows, failures):
    lines = ["# Stage 5d2 — public homepage LCP diagnosis", "",
             "Live CDN, single GitHub-hosted runner, fresh browser contexts; not field data or PSI scores.",
             "Browser waterfall: unthrottled network, normal autoplay, no consent clicks. Lighthouse: simulated throttling.",
             "Repeated requests may warm the CDN; only browser cache is cold. Browser and Lighthouse timelines are separate.",
             "", "## Lighthouse results", "",
             "| Profile | Valid samples | Score | LCP ms | LCP range ms | FCP ms | TBT ms | CLS | Bytes |",
             "|---|---:|---:|---:|---|---:|---:|---:|---:|"]
    for profile in ("mobile", "desktop"):
        g = [r for r in lh_rows if r["profile"] == profile]
        if g:
            lines.append(f"| {profile} | {len(g)} | {med(g,'score'):.0f} | {med(g,'lcp'):.0f} | "
                         f"{min(r['lcp'] for r in g):.0f}–{max(r['lcp'] for r in g):.0f} | "
                         f"{med(g,'fcp'):.0f} | {med(g,'tbt'):.0f} | {med(g,'cls'):.3f} | {med(g,'bytes'):.0f} |")
    lines += ["", "## Browser LCP and first hero", "",
              "| Profile | TTFB ms | LCP ms | LCP element | First hero request ms | Preload match |",
              "|---|---:|---:|---|---:|---|"]
    for row in browser_rows:
        p = row["phases"] or {}
        lcp = p.get("lcp", {})
        first = row["firstHero"] or {}
        first_requests = [r for r in row["heroRequests"] if r["url"] == first.get("url")]
        start = min((r["startMs"] for r in first_requests), default=None)
        matched = len(row["matchingPreloads"]) == 1 and row["matchingPreloads"][0]["href"] == first.get("url")
        lines.append(f"| {row['profile']} | {row['final']['navigation']['responseStart']:.0f} | "
                     f"{lcp.get('start', 'n/a')} | {lcp.get('tag', 'n/a')} | {start} | {matched} |")
        print("HOME_PHASES", json.dumps({"profile": row["profile"], "phases": p}, ensure_ascii=False), flush=True)
    lines += ["", "## Evidence", "",
              "Raw Lighthouse JSON contains the LCP breakdown, LCP discovery, network dependency and render-blocking insights.",
              "Browser JSON includes request priorities and changes, cache headers, actual selected images, LCP candidates, "
              "font state, long tasks, resource waterfall, and carousel request times. Screenshots are taken after observation.",
              "A text LCP is not assigned fictional image-download phases. Browser image phase values are approximations.",
              "", "## Measurement failures", ""]
    lines.extend(f"- {f}" for f in failures)
    if not failures:
        lines.append("None.")
    save("index.json", {"browserProfiles": [r["profile"] for r in browser_rows],
                        "lighthouse": [{k: v for k, v in r.items() if k not in ("diagnostics", "lcpNode", "lcpInsight")} for r in lh_rows],
                        "failures": failures})
    text = "\n".join(lines) + "\n"
    (OUT / "report.md").write_text(text)
    print(text, flush=True)


def main():
    OUT.mkdir(exist_ok=True)
    browser_rows, lh_rows, failures = [], [], []
    with sync_playwright() as p:
        for profile in PROFILES:
            try:
                browser_rows.append(browser_case(p, profile))
            except Exception as exc:
                failures.append(f"{profile[0]}: {exc}")
                print("BROWSER_FAILURE", failures[-1], flush=True)
            time.sleep(2)
    for round_no in (1, 2, 3):
        profiles = ("mobile", "desktop") if round_no % 2 else ("desktop", "mobile")
        for profile in profiles:
            try:
                lh_rows.append(lighthouse_case(profile, round_no))
            except Exception as exc:
                failures.append(f"Lighthouse {profile} {round_no}: {exc}")
                print("LH_FAILURE", failures[-1], flush=True)
            time.sleep(3)
    publish(browser_rows, lh_rows, failures)
    if failures or len(browser_rows) != 4 or len(lh_rows) != 6:
        raise SystemExit("Incomplete audit; see retained evidence.")


if __name__ == "__main__":
    main()
