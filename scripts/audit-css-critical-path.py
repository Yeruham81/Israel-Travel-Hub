#!/usr/bin/env python3
"""Observe real CSS rule usage and paint timing separately; no production changes."""
import gzip
import json
import os
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

OUT = Path("css-critical-path-report")
ROOT = Path(".output/public")
URL = "https://www.israel-taxi.com/"
PROFILES = {
    "mobile": {"width": 390, "height": 844, "mobile": True, "scale": 2},
    "desktop": {"width": 1440, "height": 900, "mobile": False, "scale": 1},
}
ARGS = [
    "--no-sandbox", "--disable-dev-shm-usage", "--ignore-certificate-errors",
    "--no-proxy-server", "--disable-quic",
    "--host-resolver-rules=MAP www.israel-taxi.com 127.0.0.1:8443, MAP * ~NOTFOUND, EXCLUDE localhost",
]
OBSERVERS = """() => {
  window.__paintAudit = {lcp: [], shifts: [], longtasks: []};
  for (const [type, key] of [['largest-contentful-paint','lcp'],
      ['layout-shift','shifts'], ['longtask','longtasks']]) {
    if (!PerformanceObserver.supportedEntryTypes.includes(type)) continue;
    new PerformanceObserver(list => {
      for (const e of list.getEntries()) {
        window.__paintAudit[key].push({...e.toJSON(),
          tag:e.element?.tagName, id:e.element?.id, image:e.element?.currentSrc,
          className:e.element?.getAttribute('class'), hadRecentInput:e.hadRecentInput});
      }
    }).observe({type, buffered:true});
  }
}"""
TIMING = """() => ({
  audit: window.__paintAudit,
  navigation: performance.getEntriesByType('navigation')[0]?.toJSON(),
  paints: performance.getEntriesByType('paint').map(e => e.toJSON()),
  resources: performance.getEntriesByType('resource').map(e => e.toJSON()),
  stylesheetLinks: [...document.querySelectorAll('link[rel=stylesheet]')].map(e => e.href),
  fonts: [...document.fonts].map(f => ({family:f.family,weight:f.weight,status:f.status})),
  firstHero: (() => {
    const e = document.querySelector('[aria-roledescription="slide"][aria-label^="1 of "] img');
    return e ? {src:e.currentSrc, decoding:e.getAttribute('decoding'), complete:e.complete} : null;
  })(),
  hero: [...document.querySelectorAll('[aria-roledescription="slide"][aria-hidden="false"] img')].map(e=>({
      src:e.currentSrc, complete:e.complete, naturalWidth:e.naturalWidth
  }))
})"""


def save(name, data):
    (OUT / name).write_text(json.dumps(data, indent=2) + "\n")


def local_path(url):
    u = urlsplit(url)
    if u.hostname != "www.israel-taxi.com":
        return None
    return u.path.lstrip("/")


def launch(pw, profile, throttled=False):
    p = PROFILES[profile]
    browser = pw.chromium.launch(channel="chrome", headless=True, args=ARGS)
    context = browser.new_context(viewport={"width": p["width"], "height": p["height"]},
                                  device_scale_factor=p["scale"], is_mobile=p["mobile"],
                                  has_touch=p["mobile"], service_workers="block",
                                  ignore_https_errors=True)
    page = context.new_page()
    cdp = context.new_cdp_session(page)
    cdp.send("Network.enable")
    cdp.send("Network.setCacheDisabled", {"cacheDisabled": True})
    if throttled:
        # Real applied throttling, not Lighthouse's simulated network.
        cdp.send("Network.emulateNetworkConditions", {
            "offline": False, "latency": 150,
            "downloadThroughput": 1638.4 * 1024 / 8,
            "uploadThroughput": 750 * 1024 / 8,
            "connectionType": "cellular4g",
        })
        cdp.send("Emulation.setCPUThrottlingRate", {"rate": 4})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    return browser, context, page, cdp, errors


def union(ranges):
    result = []
    for start, end in sorted(ranges):
        if result and start <= result[-1][1]:
            result[-1] = (result[-1][0], max(result[-1][1], end))
        else:
            result.append((start, end))
    return result


def coverage(pw, profile):
    browser, context, page, cdp, errors = launch(pw, profile)
    sheets, used = {}, {}
    cdp.on("CSS.styleSheetAdded", lambda e: sheets.update({e["header"]["styleSheetId"]: e["header"]}))
    cdp.send("DOM.enable")
    cdp.send("CSS.enable")
    cdp.send("CSS.startRuleUsageTracking")
    results = []

    def snap(stage):
        delta = cdp.send("CSS.takeCoverageDelta")["coverage"]
        for row in delta:
            if row["used"]:
                used.setdefault(row["styleSheetId"], []).append((row["startOffset"], row["endOffset"]))
        result = []
        for sid, header in sheets.items():
            url = header.get("sourceURL", "")
            path = local_path(url)
            if not path or not path.endswith(".css"):
                continue
            text = cdp.send("CSS.getStyleSheetText", {"styleSheetId": sid})["text"]
            units = len(text.encode("utf-16-le")) // 2
            spans = union(used.get(sid, []))
            assert all(0 <= a <= b <= units for a,b in spans), (url, units, spans[-3:])
            covered = sum(b-a for a,b in spans)
            raw = (ROOT / path).read_bytes()
            result.append({"url":url,"rawBytes":len(raw),
                           "gzipBytes":len(gzip.compress(raw, compresslevel=6, mtime=0)),
                           "totalUnits":units,"usedRuleUnits":covered,
                           "usedRulePercent":round(100*covered/units,2) if units else 0,
                           "matchedRanges":spans})
        assert result, "No external stylesheet coverage"
        results.append({"profile":profile,"stage":stage,"stylesheets":result})
        save(profile+"-coverage.json",results)
        print("CSS_COVERAGE",json.dumps({"profile":profile,"stage":stage,
              "stylesheets":[{k:v for k,v in row.items() if k!="matchedRanges"} for row in result]}),flush=True)

    try:
        page.goto(URL, wait_until="load", timeout=60000)
        page.wait_for_timeout(2500)
        assert page.locator("h1#home-title").is_visible()
        snap("initial")
        page.evaluate("window.scrollTo(0, document.body.scrollHeight)")
        page.wait_for_timeout(1800)
        snap("footer")
        page.evaluate("window.scrollTo(0,0)")
        page.get_by_role("button",name="Show Masada above the Dead Sea",exact=True).click(timeout=15000)
        page.wait_for_function("""() => document.querySelector('[aria-roledescription="slide"][aria-hidden="false"]')?.getAttribute('aria-label')?.includes('Masada above the Dead Sea')""")
        snap("carousel")
        page.evaluate("window.__cssAuditDocument = true")
        page.locator('a[href="/travel-blog/"]:visible').first.click(timeout=15000)
        page.wait_for_url("**/travel-blog/",timeout=20000)
        page.wait_for_function("""() => document.querySelector('link[rel=canonical]')?.href === 'https://www.israel-taxi.com/travel-blog/' && !!document.querySelector('h1')""")
        page.wait_for_timeout(1500)
        assert page.evaluate("window.__cssAuditDocument === true"), "Unexpected document reload"
        snap("guide-navigation")
        assert not errors, errors
    finally:
        context.close()
        browser.close()


def timing(pw, profile, throttled, round_no, policy):
    Path("/tmp/homepage-js-css-active").write_text(policy)
    browser, context, page, cdp, errors = launch(pw, profile, throttled)
    label = policy + "-" + profile + ("-throttled" if throttled else "-native") + "-" + str(round_no)
    try:
        page.add_init_script("(" + OBSERVERS + ")()")
        page.goto(URL, wait_until="load", timeout=90000)
        # Freeze neither timers nor carousel: measure the real page; no interaction.
        page.wait_for_timeout(2500)
        data = page.evaluate(TIMING)
        assert data["audit"]["lcp"], "No LCP entries"
        assert not errors, errors
        first = data["firstHero"]
        assert first and first["decoding"] == ("sync" if policy == "candidate" else "async"), first
        first_entries = [e for e in data["audit"]["lcp"] if (e.get("url") or e.get("image")) == first["src"]]
        lcp = data["audit"]["lcp"][-1]
        nav = data["navigation"]
        resources = data["resources"]
        image_url = lcp.get("url") or lcp.get("image")
        hero = next((e for e in resources if e["name"] == image_url), None)
        css = [e for e in resources if e["name"] in data["stylesheetLinks"]]
        # The initial stylesheet may be reinserted by React hydration; retain
        # that evidence rather than assuming an inline build has no CSS request.
        all_css = [e for e in resources if urlsplit(e["name"]).path.endswith(".css")]
        assert css, "Missing external stylesheet timing"
        # Only partition LCP when the candidate is an image and timing is available.
        phases = None
        if hero and hero["responseEnd"] <= lcp["startTime"]:
            phases = {
                "ttfb": nav["responseStart"],
                "resourceLoadDelay": max(0,hero["startTime"]-nav["responseStart"]),
                "resourceLoadDuration": hero["responseEnd"]-hero["startTime"],
                "elementRenderDelay": lcp["startTime"]-hero["responseEnd"],
            }
        summary = {"policy":policy,"profile":profile,"throttled":throttled,"round":round_no,
                   "lcp":lcp["startTime"],"lcpTag":lcp.get("tag"),
                   "lcpUrl":image_url, "firstHero":first,
                   "firstHeroLcp":first_entries[-1]["startTime"] if first_entries else None,
                   "lcpIsFirstHero":image_url == first["src"],
                   "lcpCandidates":data["audit"]["lcp"],
                   "fcp":next((e["startTime"] for e in data["paints"] if e["name"]=="first-contentful-paint"),None),
                   "phases":phases,
                   "css":[{"url":e["name"],"start":e["startTime"],"end":e["responseEnd"],
                           "transferBytes":e["transferSize"],"blocking":e.get("renderBlockingStatus")} for e in css],
                   "heroResponseEnd":hero["responseEnd"] if hero else None,
                   "allCssRequests":all_css,
                   "htmlTransferBytes":nav.get("transferSize"),
                   "htmlResponseEnd":nav.get("responseEnd"),
                   "scriptRequestsBeforeHeroEnd":sum(1 for e in resources if urlsplit(e["name"]).path.endswith(".js") and hero and e["startTime"] < hero["responseEnd"]),
                   "fontRequestsBeforeHeroEnd":sum(1 for e in resources if urlsplit(e["name"]).path.endswith(".woff2") and hero and e["startTime"] < hero["responseEnd"]),
                   "localJsTransferBytes":sum(e["transferSize"] for e in resources if urlsplit(e["name"]).path.endswith(".js")),
                   "cls":sum(e["value"] for e in data["audit"]["shifts"] if not e.get("hadRecentInput")),
                   "longTaskCount":len(data["audit"]["longtasks"]),
                   "longTaskDuration":sum(e["duration"] for e in data["audit"]["longtasks"])}
        save(label+"-timings.json",{"summary":summary,"raw":data})
        page.screenshot(path=str(OUT/(label+".png")), animations="allow")
        print("CSS_PAINT_TIMING",json.dumps(summary),flush=True)
    finally:
        context.close()
        browser.close()


if __name__ == "__main__":
    OUT.mkdir(exist_ok=True)
    with sync_playwright() as pw:
        # Interleaved fresh-profile measurements with real throttling.
        for n in range(1,4):
            policies = ("baseline", "candidate") if n % 2 else ("candidate", "baseline")
            for policy in policies:
                timing(pw,"mobile",True,n,policy)
                timing(pw,"mobile",False,n,policy)
                timing(pw,"desktop",False,n,policy)
    print("CSS_CRITICAL_PATH_COMPLETE",flush=True)
