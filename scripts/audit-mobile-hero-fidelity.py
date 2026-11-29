#!/usr/bin/env python3
"""Compare only quality-qualified mobile hero encodings in the isolated production export."""
import json
import os
import sys
import hashlib
import io
import numpy as np
from PIL import Image, ImageOps, ImageDraw, features
from optimize_home_card_responsive import fidelity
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
OUT = Path("mobile-hero-fidelity-report")
ACTIVE = Path("/tmp/mobile-hero-fidelity-active")
CURRENT = "baseline"
MOBILE = Path("src/assets/home/hero-jerusalem-psi-mobile.webp")
PARENT = MOBILE.with_name("hero-jerusalem-sm-optimized.webp")
EARLIER = MOBILE.with_name("hero-jerusalem-sm.webp")
LH = "/tmp/homepage-lcp-tools/node_modules/.bin/lighthouse"
CHROME_FLAGS = ["--headless", "--no-sandbox", "--disable-dev-shm-usage",
                "--ignore-certificate-errors", "--no-proxy-server", "--disable-quic",
                "--host-resolver-rules=MAP www.israel-taxi.com 127.0.0.1:8443, MAP * ~NOTFOUND, EXCLUDE localhost"]
PROFILES = [
    ("mobile-2x", 390, 844, 2, True),
    ("mobile-3x", 390, 844, 3, True),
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
        assert doc.headers.get("x-hero-policy") == CURRENT, "Wrong lab policy"
        page.wait_for_selector('[aria-roledescription="carousel"] img', timeout=20000)
        initial = page.evaluate(SNAP)
        assert initial["canonical"] == URL and "Discover Israel" in initial["h1"]
        assert abs(initial["viewport"]["width"] - width) <= 1, initial["viewport"]
        # Observe normal autoplay and first-paint candidates without interaction.
        page.wait_for_timeout(max(0, int(3000 - initial["elapsed"])))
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
        assert not compact["failedLocal"], compact["failedLocal"]
        assert not errors, errors
        assert first and first["complete"] and first["naturalWidth"] > 0, "Missing first hero"
        assert final["observed"]["lcp"], "No LCP candidate"
        assert final["styles"] and all(any(r["url"] == url and r.get("status") == 200 for r in rows) for url in final["styles"]), "Missing stylesheet"
        assert len(expected) == 1 and expected[0]["href"] == first["url"], "Unexpected hero selection"
        selected = [r for r in hero if r["url"] == first["url"] and r.get("status") == 200]
        assert len(selected) == 1, "Missing or duplicate first hero download"
        mime = selected[0]["headers"].get("content-type")
        assert mime == ("image/avif" if mobile and CURRENT == "avif" else "image/webp"), mime
        if mobile:
            assert first["naturalWidth"] == 720
            assert selected[0]["url"].endswith(".webp")
        else:
            assert "hero-jerusalem-medium-" in selected[0]["url"]
        summary["selectedMime"] = mime
        print("HERO_BROWSER_CHECK", json.dumps({"policy": CURRENT, "profile": name, "mime": mime,
              "image": first, "lcp": final["observed"]["lcp"][-1]["start"],
              "transferBytes": selected[0].get("encodedBytes")}), flush=True)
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
            before = Path("mobile-hero-fidelity-report/local-server.log").read_text().count('"GET / HTTP')
            subprocess.run(args + ["--port=" + port], check=True, timeout=180)
            after = Path("mobile-hero-fidelity-report/local-server.log").read_text().count('"GET / HTTP')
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
    selected = [r for r in row["heroRequests"] if "hero-jerusalem-psi-mobile-" in r["url"] and r.get("statusCode") == 200]
    assert len(selected) == 1, "Missing or duplicate mobile hero"
    expected_path = MOBILE if CURRENT == "baseline" else OUT / ("best." + CURRENT)
    assert selected[0]["resourceSize"] == expected_path.stat().st_size, "Incorrect candidate bytes"
    assert selected[0]["mimeType"] == ("image/avif" if CURRENT == "avif" else "image/webp")
    row["heroBytes"] = selected[0]["resourceSize"]
    save(f"lh-summary-{CURRENT}-{profile}-{round_no}.json", row)
    print("HOME_LH", json.dumps({k: v for k, v in row.items() if k not in ("diagnostics", "lcpNode", "lcpInsight")}), flush=True)
    assert not row["localHttpErrors"], row["localHttpErrors"]
    assert any(r.get("statusCode") == 200 and "hero-jerusalem" in r["url"] for r in row["heroRequests"]), "Missing first hero request"
    assert all(r.get("finished") and r.get("statusCode", 0) in (200, 304) for r in net if local(r["url"]) and r.get("resourceType") in ("Document", "Image", "Script", "Stylesheet", "Font")), "Incomplete critical local resource"
    return row


def med(rows, key):
    return statistics.median(r[key] for r in rows)


def load_rgb(path):
    with Image.open(path) as im:
        return ImageOps.exif_transpose(im).convert("RGB")


def gradient_metrics(a, b):
    # Compare paired luminance gradients at reference-defined high-detail pixels.
    # Ratio alone is not enough: ringing can increase apparent edge energy.
    x = np.asarray(a.convert("L"), dtype=np.float64)
    y = np.asarray(b.convert("L"), dtype=np.float64)
    def gradients(z):
        dy, dx = np.gradient(z)
        return dx, dy, np.hypot(dx, dy)
    ax, ay, am = gradients(x)
    bx, by, bm = gradients(y)
    mask = am >= max(8, np.percentile(am, 80))
    assert mask.any()
    ratio = float(bm[mask].mean() / am[mask].mean())
    aa = np.concatenate((ax[mask], ay[mask]))
    bb = np.concatenate((bx[mask], by[mask]))
    corr = float(np.dot(aa, bb) / max(1e-12, np.linalg.norm(aa) * np.linalg.norm(bb)))
    return ratio, corr


def compare(reference, decoded):
    p, s = fidelity(reference, decoded)
    ratio, corr = gradient_metrics(reference, decoded)
    return {"psnr": p, "ssim": s, "edgeRatio": ratio, "edgeCorrelation": corr}


def quality_ok(m):
    return m["psnr"] >= 35 and m["ssim"] >= .98 and .90 <= m["edgeRatio"] <= 1.10 and m["edgeCorrelation"] >= .95


def sheet(images, path, size, crop=False):
    # Lossless contact sheets for visual review at native resolution and a
    # magnified central detail. Browser screenshots also show the actual CSS crop.
    panels = []
    for title, img in images:
        if crop:
            w, h = img.size
            img = img.crop((w//4, h//3, 3*w//4, 2*h//3))
        img = ImageOps.contain(img, size, Image.Resampling.LANCZOS) if not crop else img.resize(size, Image.Resampling.NEAREST)
        panels.append((title, img))
    canvas = Image.new("RGB", (size[0]*len(panels), size[1]+34), "white")
    draw = ImageDraw.Draw(canvas)
    for i, (title, img) in enumerate(panels):
        draw.text((i*size[0]+5, 8), title, fill="black")
        canvas.paste(img, (i*size[0], 34))
    canvas.save(path)


def prepare():
    OUT.mkdir(exist_ok=True)
    for codec in ("webp", "avif"):
        assert features.check(codec), "Missing Pillow encoder: " + codec
    baseline = load_rgb(MOBILE)
    assert baseline.width == 720 and MOBILE.stat().st_size == 89606, "Unexpected current mobile hero"
    direct = load_rgb(PARENT)
    earlier = load_rgb(EARLIER)
    assert direct.width >= baseline.width
    assert abs(direct.height / direct.width - baseline.height / baseline.width) <= .003
    direct_ref = direct.resize(baseline.size, Image.Resampling.LANCZOS)
    # The directly documented parent was resized without cropping. Prefer the
    # earlier mobile asset only if its alignment/fidelity to that parent is verified.
    early_aligned = earlier.width >= baseline.width and abs(earlier.height / earlier.width - direct.height / direct.width) <= .003
    alignment = None
    if early_aligned:
        early_ref = earlier.resize(baseline.size, Image.Resampling.LANCZOS)
        alignment = compare(direct_ref, early_ref)
        early_aligned = alignment["ssim"] >= .96 and alignment["psnr"] >= 32 and alignment["edgeCorrelation"] >= .95
    reference, source = (early_ref, EARLIER) if early_aligned else (direct_ref, PARENT)
    reference.save(OUT / "reference.png")
    baseline.save(OUT / "baseline.png")
    initial = compare(reference, baseline)
    print("HERO_REFERENCE", json.dumps({"source": str(source), "dimensions": baseline.size,
          "directParent": str(PARENT), "earlierAlignment": alignment,
          "baselineBytes": MOBILE.stat().st_size, "baselineMetrics": initial}), flush=True)
    original_hashes = {str(p): hashlib.sha256(p.read_bytes()).hexdigest() for p in (MOBILE, PARENT, EARLIER)}
    rows, winners = [], {}
    for codec, qualities in (("webp", range(60, 101)), ("avif", range(35, 101))):
        for quality in qualities:
            buf = io.BytesIO()
            opts = {"quality": quality, "method": 6} if codec == "webp" else {"quality": quality, "speed": 4, "subsampling": "4:4:4"}
            reference.save(buf, format=codec.upper(), **opts)
            data = buf.getvalue()
            with Image.open(io.BytesIO(data)) as im:
                assert im.format.lower() == codec and im.size == baseline.size
                decoded = im.convert("RGB")
            m = compare(reference, decoded)
            old = compare(baseline, decoded)
            saving = MOBILE.stat().st_size - len(data)
            passed = quality_ok(m) and saving >= 20000 and len(data) <= MOBILE.stat().st_size * .8
            row = {"codec": codec, "quality": quality, "bytes": len(data), "savedBytes": saving,
                   "savingPct": 100 * saving / MOBILE.stat().st_size, "referenceMetrics": m,
                   "againstCurrent": old, "pass": passed}
            rows.append(row)
            if passed and (codec not in winners or len(data) < winners[codec]["bytes"]):
                (OUT / ("best." + codec)).write_bytes(data)
                decoded.save(OUT / ("best-" + codec + ".png"))
                winners[codec] = row
    assert all(hashlib.sha256(Path(p).read_bytes()).hexdigest() == h for p, h in original_hashes.items())
    report = {"source": str(source), "alignment": alignment, "dimensions": baseline.size,
              "baselineBytes": MOBILE.stat().st_size, "baselineMetrics": initial, "originalHashes": original_hashes,
              "thresholds": {"ssim": .98, "psnr": 35, "savingPct": 20, "savedBytes": 20000,
                             "edgeRatioMin": .90, "edgeRatioMax": 1.10, "edgeCorrelation": .95},
              "candidates": rows, "winners": winners}
    save("quality.json", report)
    for row in rows:
        print("HERO_QUALITY", json.dumps(row), flush=True)
    print("HERO_WINNERS", json.dumps(winners), flush=True)
    images = [("Reference", reference), ("Current", baseline)] + [
        (f"{codec} q{row['quality']} {row['bytes']} B", load_rgb(OUT / ("best." + codec)))
        for codec, row in winners.items()]
    sheet(images, OUT / "native-comparison.png", baseline.size)
    sheet(images, OUT / "detail-comparison.png", (720, 600), crop=True)
    ACTIVE.write_text("baseline")


def select(policy):
    global CURRENT
    CURRENT = policy
    ACTIVE.write_text(policy)


def publish(browser_rows, lh_rows, failures, quality):
    lines = ["# Stage 5d3b — mobile hero fidelity and performance", "",
             "No deployed changes; source images untouched. Same static export with Late modulepreload policy.",
             "Only the mobile hero response is substituted in the lab; actual codec MIME is checked. AVIF production fallback is not tested here.",
             "Local HTTPS/HTTP1.1 with external hosts blocked. Simulated mobile Lighthouse, not real-user data.",
             "", f"Reference: {quality['source']}; dimensions: {quality['dimensions']}; current: {quality['baselineBytes']} B.",
             "", "| Codec | Quality | Bytes | Saved bytes | PSNR | SSIM | Edge ratio | Edge correlation |",
             "|---|---:|---:|---:|---:|---:|---:|---:|"]
    for codec, row in quality["winners"].items():
        m = row["referenceMetrics"]
        lines.append(f"| {codec} | {row['quality']} | {row['bytes']} | {row['savedBytes']} | {m['psnr']:.2f} | {m['ssim']:.5f} | {m['edgeRatio']:.4f} | {m['edgeCorrelation']:.4f} |")
    if not quality["winners"]:
        lines += ["", "No candidate satisfied all quality and savings thresholds; retain baseline."]
    lines += ["", "| Policy | Samples | Score | LCP ms | LCP range | FCP ms | TBT ms | CLS | Hero bytes |",
              "|---|---:|---:|---:|---|---:|---:|---:|---:|"]
    for policy in ("baseline", *quality["winners"]):
        g = [r for r in lh_rows if r["policy"] == policy]
        if g:
            lines.append(f"| {policy} | {len(g)} | {med(g,'score'):.0f} | {med(g,'lcp'):.0f} | "
                         f"{min(r['lcp'] for r in g):.0f}–{max(r['lcp'] for r in g):.0f} | "
                         f"{med(g,'fcp'):.0f} | {med(g,'tbt'):.0f} | {med(g,'cls'):.3f} | {med(g,'heroBytes'):.0f} |")
    lines += ["", "## Browser checks", ""]
    for row in browser_rows:
        lines.append(f"- {row['profile']}: {row['selectedMime']}, first hero {row['firstHero']['naturalWidth']}px; LCP {row['phases']['lcp']['start']}ms.")
    lines += ["", "## Failures", ""] + (failures or ["None."])
    lines += ["", "Visual review remains required. Contact sheets and actual DPR 2/3 screenshots are retained with all candidate metrics."]
    save("index.json", {"quality": quality, "browserProfiles": [r["profile"] for r in browser_rows],
                        "lighthouse": [{k: v for k, v in r.items() if k not in ("diagnostics", "lcpNode", "lcpInsight")} for r in lh_rows],
                        "failures": failures})
    report = "\n".join(lines) + "\n"
    (OUT / "report.md").write_text(report)
    print(report, flush=True)


def main():
    if "--prepare" in sys.argv:
        prepare()
        return
    quality = json.loads((OUT / "quality.json").read_text())
    policies = ("baseline", *quality["winners"])
    browser_rows, lh_rows, failures = [], [], []
    with sync_playwright() as p:
        for policy in policies:
            select(policy)
            for profile in PROFILES:
                try:
                    browser_rows.append(browser_case(p, profile))
                except Exception as exc:
                    failures.append(f"{policy} {profile[0]}: {exc}")
                    print("BROWSER_FAILURE", failures[-1], flush=True)
    for round_no in (1, 2, 3):
        shift = (round_no - 1) % len(policies)
        for policy in policies[shift:] + policies[:shift]:
            select(policy)
            try:
                lh_rows.append(lighthouse_case("mobile", round_no))
            except Exception as exc:
                failures.append(f"{policy} Lighthouse {round_no}: {exc}")
                print("LH_FAILURE", failures[-1], flush=True)
            time.sleep(2)
    publish(browser_rows, lh_rows, failures, quality)
    if failures or len(browser_rows) != 3*len(policies) or len(lh_rows) != 3*len(policies):
        raise SystemExit("Incomplete comparison; retain evidence.")


if __name__ == "__main__":
    main()
