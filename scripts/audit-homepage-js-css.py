#!/usr/bin/env python3
"""Compare head modulepreload policies in a completely isolated static homepage lab."""
import json
import os
import re
import sys
import gzip
import tempfile
import signal
from html.parser import HTMLParser
from urllib.parse import urljoin
from urllib.request import urlopen
import statistics
import subprocess
import time
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

URL = "https://www.israel-taxi.com/"
OUT = Path("homepage-lcp-report")
POLICIES = ("baseline", "candidate")
VARIANTS = Path("/tmp/homepage-js-css-variants")
ACTIVE = Path("/tmp/homepage-js-css-active")
CURRENT = "baseline"
LH = "/tmp/homepage-lcp-tools/node_modules/.bin/lighthouse"
CHROME_FLAGS = ["--headless", "--no-sandbox", "--disable-dev-shm-usage",
                "--ignore-certificate-errors", "--no-proxy-server", "--disable-quic",
                "--host-resolver-rules=MAP www.israel-taxi.com 127.0.0.1:8443, MAP * ~NOTFOUND, EXCLUDE localhost"]
PROFILES = [
    ("mobile-2x", 390, 844, 2, True),
    ("desktop-1x", 1440, 900, 1, False),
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
    name = CURRENT + "-" + name
    browser = p.chromium.launch(channel="chrome", headless=True,
                                args=CHROME_FLAGS[1:])
    context = browser.new_context(viewport={"width": width, "height": height},
                                  device_scale_factor=dpr, is_mobile=mobile,
                                  has_touch=mobile, service_workers="block", ignore_https_errors=True)
    page = context.new_page()
    page.add_init_script(OBSERVE)
    # Normal fresh visitor: no scrolling, consent changes, clicks or form submissions.
    # CDP timing uses the document request as a common monotonic origin.
    cdp = context.new_cdp_session(page)
    cdp.send("Network.enable")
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
                   "x-qc-pop", "x-qc-cache", "x-litespeed-cache", "etag", "vary", "x-homepage-lab"}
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
        assert doc.headers.get("x-homepage-lab") == "local", "Not the isolated static export"
        assert doc.headers.get("x-homepage-policy") == CURRENT, "Incorrect policy"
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
                    and "hero-refresh-tel-aviv-coastline" in l["href"]]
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
        assert not compact["failedLocal"], compact["failedLocal"]
        assert not errors, errors
        assert first and first["complete"] and first["naturalWidth"] > 0, "Missing first hero"
        assert final["observed"]["lcp"], "No LCP candidate"
        assert final["styles"] and all(any(r["url"] == url and r.get("status") == 200 for r in rows) for url in final["styles"]), "Missing stylesheet"
        assert len(expected) == 1 and expected[0]["href"] == first["url"], "Incorrect hero preload"
        assert sum(r["url"] == first["url"] and r.get("status") == 200 for r in hero) == 1, "Duplicate hero response"
        # Functional checks are after the measurement window, so interaction does not alter LCP.
        # A carousel click must hydrate and render the requested slide, not just SSR markup.
        target = page.get_by_role("button", name="Show Masada above the Dead Sea", exact=True)
        target.click(timeout=15000)
        page.wait_for_function("""() => {
          const slide = document.querySelector('[aria-roledescription="slide"][aria-hidden="false"]');
          return slide?.getAttribute('aria-label')?.includes('Masada above the Dead Sea') &&
                 slide.querySelector('img')?.naturalWidth > 0;
        }""", timeout=20000)
        assert not errors, errors
        # First interaction with each deferred section must work without a second click.
        for group in ("Choose a TripAdvisor review", "Choose testimonial"):
            buttons = page.get_by_role("group", name=group, exact=True).get_by_role("button")
            assert buttons.count() >= 2, group
            target = buttons.nth(1)
            target.scroll_into_view_if_needed(timeout=15000)
            target.click(timeout=15000)
            target.evaluate("(el) => el.blur()")
            page.wait_for_function(
                "(label) => Array.from(document.querySelectorAll('button')).some(b => b.getAttribute('aria-label') === label && b.getAttribute('aria-pressed') === 'true')",
                arg=target.get_attribute("aria-label"), timeout=10000)
        # Route the synthetic valid submission entirely inside Playwright.
        # Never send a real inquiry or any production request.
        received = []
        def mock_quote(route):
            assert route.request.method == "POST"
            data = route.request.post_data_json
            received.append(data)
            route.fulfill(status=200, json={"accepted": True, "requestId": data["requestId"]})
        page.route("**/api/quote-request/", mock_quote)
        form = page.get_by_role("form", name="Homepage contact message")
        form.scroll_into_view_if_needed(timeout=15000)
        form.get_by_role("button", name="Send message", exact=True).click(timeout=15000)
        form.get_by_role("alert").wait_for(timeout=10000)
        form.locator('[name="name"]').fill("Local Audit")
        form.locator('[name="email"]').fill("audit@example.invalid")
        form.locator('[name="subject"]').fill("Local hydration test")
        form.locator('[name="message"]').fill("Synthetic test message for the isolated hydration experiment.")
        form.locator('[name="consent"]').check()
        form.get_by_role("button", name="Send message", exact=True).click(timeout=15000)
        form.get_by_text("Thank you for your message", exact=True).wait_for(timeout=15000)
        assert len(received) == 1, "Expected one mocked submission"
        assert received[0]["request"]["fields"]["name"] == "Local Audit"
        assert received[0]["request"]["fields"]["consent"] is True
        assert not errors, errors
        print("HYDRATION_INTERACTION", json.dumps({"policy": CURRENT, "profile": name, "reviewFirstClicks": True, "formValidation": True, "mockSubmission": True, "pageErrors": errors}), flush=True)
        # Internal navigation should hydrate the destination and preserve canonical links.
        link = page.locator('a[href="/travel-blog/"]:visible').first
        link.click(timeout=15000)
        page.wait_for_url("**/travel-blog/", timeout=20000)
        page.wait_for_function("""() => document.querySelector('link[rel=canonical]')?.href ===
          'https://www.israel-taxi.com/travel-blog/' && !!document.querySelector('h1')""", timeout=20000)
        assert not errors, errors
        print("HOME_FUNCTIONAL", json.dumps({"policy": CURRENT, "profile": name,
                                             "carousel": True, "guideNavigation": True}), flush=True)
        return summary
    finally:
        context.close()
        browser.close()


def lighthouse_case(profile, round_no):
    output = OUT / f"lh-{CURRENT}-{profile}-{round_no}.json"
    args = [LH, URL, "--output=json", "--output-path=" + str(output),
            "--only-categories=performance", "--throttling-method=simulate",
            "--max-wait-for-load=45000", "--quiet"]
    if profile == "desktop":
        args.append("--preset=desktop")
    # Launch Chrome ourselves so resolver rules are passed as one exact argument.
    with tempfile.TemporaryDirectory(prefix="homepage-lh-") as temp:
        chrome = subprocess.Popen([os.environ.get("CHROME_PATH", "/usr/bin/google-chrome"),
                                   *CHROME_FLAGS, "--remote-debugging-port=0",
                                   "--user-data-dir=" + temp, "about:blank"],
                                  stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                                  start_new_session=True)
        try:
            portfile = Path(temp) / "DevToolsActivePort"
            for _ in range(100):
                if portfile.exists():
                    port = portfile.read_text().splitlines()[0]
                    with urlopen("http://127.0.0.1:" + port + "/json/version", timeout=3):
                        pass
                    break
                if chrome.poll() is not None:
                    raise RuntimeError("Chrome exited before DevTools was available")
                time.sleep(0.1)
            else:
                raise RuntimeError("Chrome DevTools startup timed out")
            before = Path("homepage-lcp-report/local-server.log").read_text().count('"GET / HTTP')
            subprocess.run(args + ["--port=" + port], check=True, timeout=180)
            after = Path("homepage-lcp-report/local-server.log").read_text().count('"GET / HTTP')
            assert after > before, "Lighthouse did not reach the isolated homepage"
        finally:
            if chrome.poll() is None:
                os.killpg(chrome.pid, signal.SIGTERM)
                try:
                    chrome.wait(timeout=10)
                except subprocess.TimeoutExpired:
                    os.killpg(chrome.pid, signal.SIGKILL)
                    chrome.wait()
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
    row = {"policy": CURRENT, "profile": profile, "round": round_no, "score": round(report["categories"]["performance"]["score"] * 100),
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
    # Compare actual trace network timings separately from simulated Lighthouse metrics.
    hero_end = min(r["networkEndTime"] for r in row["heroRequests"]
                   if "hero-refresh-tel-aviv-coastline" in r["url"] and r.get("statusCode") == 200)
    kinds = {}
    for kind in ("Script", "Stylesheet", "Font", "Image", "Document"):
        selected = [r for r in net if local(r["url"]) and r.get("resourceType") == kind]
        kinds[kind] = {"requests": len(selected), "bytes": sum(r.get("transferSize", 0) for r in selected),
                       "startedBeforeHeroEnd": sum(r.get("networkRequestTime", 1e9) < hero_end for r in selected),
                       "finishedBeforeHeroEnd": sum(r.get("networkEndTime", 1e9) <= hero_end for r in selected)}
    row["networkKinds"] = kinds
    row["auditSavings"] = {k: {f: v.get(f) for f in ("numericValue", "displayValue", "score", "metricSavings")}
                           for k, v in relevant.items()}
    row["heroNetworkEndMs"] = hero_end
    save(f"lh-summary-{CURRENT}-{profile}-{round_no}.json", row)
    print("HOME_LH", json.dumps({k: v for k, v in row.items() if k not in ("diagnostics", "lcpNode", "lcpInsight")}), flush=True)
    assert not row["localHttpErrors"], row["localHttpErrors"]
    assert any(r.get("statusCode") == 200 and "hero-refresh-tel-aviv-coastline" in r["url"] for r in row["heroRequests"]), "Missing first hero request"
    assert all(r.get("finished") and r.get("statusCode", 0) in (200, 304) for r in net if local(r["url"]) and r.get("resourceType") in ("Document", "Image", "Script", "Stylesheet", "Font")), "Incomplete critical local resource"
    return row


def med(rows, key):
    return statistics.median(r[key] for r in rows)


class LinkTag(HTMLParser):
    def __init__(self, tag):
        super().__init__()
        self.attrs = {}
        self.feed(tag)

    def handle_starttag(self, tag, attrs):
        if tag == "link":
            self.attrs = dict(attrs)


def prepare():
    OUT.mkdir(exist_ok=True)
    for policy in POLICIES:
        root = VARIANTS / policy
        source = (root / "index.html").read_text()
        tags = re.findall(r"<link\b[^>]*>", source.split("</head>", 1)[0], re.I)
        inventory = []
        for i, tag in enumerate(tags):
            attrs = LinkTag(tag).attrs
            href = attrs.get("href", "")
            path = root / urlsplit(href).path.lstrip("/")
            row = {"order": i, "rel": attrs.get("rel"), "as": attrs.get("as"),
                   "href": href, "media": attrs.get("media"), "priority": attrs.get("fetchpriority")}
            if href and path.is_file():
                data = path.read_bytes()
                row["bytes"] = len(data)
                if path.suffix in (".js", ".mjs", ".css"):
                    row["gzipBytes"] = len(gzip.compress(data, compresslevel=6, mtime=0))
            inventory.append(row)
        save(policy + "-head-inventory.json", inventory)
        modules = [r for r in inventory if r["rel"] == "modulepreload"]
        print("HOME_HINTS", json.dumps({"policy": policy, "count": len(modules),
              "gzipBytes": sum(r.get("gzipBytes", 0) for r in modules)}), flush=True)
    ACTIVE.write_text("baseline")


def select(policy):
    global CURRENT
    assert policy in POLICIES
    ACTIVE.write_text(policy)
    CURRENT = policy


def publish(browser_rows, lh_rows, failures):
    lines = ["# Stage 5d3e.4a — deferred hydration", "",
             "Two static exports from the same source commit on one runner; identical editorial content and images.",
             "Baseline: deployed MAIN (46afea2). Candidate: three visible hydration boundaries, 800px root margin, default splitting and no prefetch. Both retain late modulepreload ordering.",
             "Loopback HTTPS, HTTP/1.1, gzip, external hosts blocked; no production traffic or deployment.",
             "Fresh Chrome profiles. Simulated Lighthouse mobile and desktop. Not field data or PSI.", "",
             "| Policy | Profile | n | Score | LCP ms | LCP range | FCP ms | TBT ms | CLS | Bytes |",
             "|---|---|---:|---:|---:|---|---:|---:|---:|---:|"]
    for policy in POLICIES:
        for profile in ("mobile", "desktop"):
            g = [r for r in lh_rows if r["policy"] == policy and r["profile"] == profile]
            if g:
                lines.append(f"| {policy} | {profile} | {len(g)} | {med(g,'score'):.0f} | {med(g,'lcp'):.0f} | "
                             f"{min(r['lcp'] for r in g):.0f}–{max(r['lcp'] for r in g):.0f} | "
                             f"{med(g,'fcp'):.0f} | {med(g,'tbt'):.0f} | {med(g,'cls'):.3f} | {med(g,'bytes'):.0f} |")
    lines += ["", "## Browser checks", ""]
    for row in browser_rows:
        p = row["phases"] or {}
        print("HOME_PHASES", json.dumps({"profile": row["profile"], "phases": p}), flush=True)
        lines.append(f"- {row['profile']}: LCP {p.get('lcp',{}).get('start')} ms; carousel, first review clicks, mocked form submission and guide navigation passed.")
    lines += ["", "## Evidence", "",
              "Per-build head inventories contain ordered hints and exact compressed JS/CSS sizes.",
              "Lighthouse JSON includes unused JS/CSS, render-blocking resources, LCP and dependency insights.",
              "Network-kind counts are trace timings, not simulated-LCP timings.",
              "", "## Measurement failures", ""]
    lines.extend(f"- {f}" for f in failures)
    if not failures:
        lines.append("None.")
    save("index.json", {"browserProfiles": [r["profile"] for r in browser_rows],
                        "lighthouse": [{k: v for k, v in r.items() if k not in ("diagnostics", "lcpNode", "lcpInsight")} for r in lh_rows],
                        "failures": failures})
    report = "\n".join(lines) + "\n"
    (OUT / "report.md").write_text(report)
    print(report, flush=True)


def main():
    if "--prepare" in sys.argv:
        prepare()
        return
    OUT.mkdir(exist_ok=True)
    browser_rows, lh_rows, failures = [], [], []
    with sync_playwright() as p:
        for policy in POLICIES:
            select(policy)
            for profile in PROFILES:
                try:
                    browser_rows.append(browser_case(p, profile))
                except Exception as exc:
                    failures.append(f"{policy} {profile[0]}: {exc}")
                    print("BROWSER_FAILURE", failures[-1], flush=True)
                time.sleep(1)
    for round_no in (1, 2, 3):
        order = POLICIES[round_no - 1:] + POLICIES[:round_no - 1]
        profiles = ("mobile", "desktop") if round_no % 2 else ("desktop", "mobile")
        for profile in profiles:
            for policy in order:
                select(policy)
                try:
                    lh_rows.append(lighthouse_case(profile, round_no))
                except Exception as exc:
                    failures.append(f"Lighthouse {policy} {profile} {round_no}: {exc}")
                    print("LH_FAILURE", failures[-1], flush=True)
                time.sleep(2)
    publish(browser_rows, lh_rows, failures)
    if failures or len(browser_rows) != 4 or len(lh_rows) != 12:
        raise SystemExit("Incomplete comparison; see retained evidence.")


if __name__ == "__main__":
    main()
