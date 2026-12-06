#!/usr/bin/env python3
"""Fresh browser contexts: verify hero request matches selected source, then compare lab LCP."""
import json
import statistics
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

OUT = Path("eilat-network-report")
OUT.mkdir(exist_ok=True)
PAGES = ["/accommodation/eilat/", "/accommodation/eilat/family/",
         "/accommodation/eilat/luxury/", "/accommodation/eilat/all-inclusive/",
         "/travel-blog/best-hotels-in-eilat/"]
PROFILES = [("mobile-2x",390,844,2),("mobile-3x",390,844,3),
            ("tablet-1x",768,1024,1),("tablet-2x",768,1024,2),
            ("desktop-1x",1440,900,1),("desktop-2x",1440,900,2)]
class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

def serve(root):
    server = ThreadingHTTPServer(("127.0.0.1",0), partial(QuietHandler,directory=str(root.resolve())))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    return server

def run(browser, server, variant, path, profile, throttled=False):
    label,w,h,dpr = profile
    origin = "http://127.0.0.1:" + str(server.server_port)
    context = browser.new_context(viewport={"width":w,"height":h},device_scale_factor=dpr,
                                  is_mobile=label.startswith("mobile"),has_touch=label.startswith("mobile"),
                                  service_workers="block")
    # No production or third-party requests; local static export only.
    context.route("**/*",lambda route: route.continue_() if route.request.url.startswith(origin+"/") else route.abort())
    page = context.new_page()
    if throttled:
        cdp = context.new_cdp_session(page)
        cdp.send("Network.enable")
        cdp.send("Network.emulateNetworkConditions",{"offline":False,"latency":150,
                 "downloadThroughput":200000,"uploadThroughput":93750})
        cdp.send("Emulation.setCPUThrottlingRate",{"rate":4})
    requests = []
    page.on("request",lambda request: requests.append(request.url) if request.resource_type == "image" else None)
    page.add_init_script("""window.__lcp=0; new PerformanceObserver(list=>{for(const e of list.getEntries())window.__lcp=e.startTime}).observe({type:'largest-contentful-paint',buffered:true});""")
    try:
        response = page.goto(origin+path,wait_until="load",timeout=60000)
        assert response and response.ok, (variant,path,"HTTP")
        page.evaluate("() => document.fonts.ready")
        hero = page.get_by_test_id("guide-hero-media").locator("img")
        hero.evaluate("img=>img.decode()")
        page.wait_for_timeout(1200 if not throttled else 2200)
        info = hero.evaluate("""img=>{
          const abs = s=>new URL(s,location.href).href;
          const urls = (img.srcset||'').split(',').map(x=>x.trim().split(/\s+/)[0]).filter(Boolean).map(abs);
          return {current:img.currentSrc, candidates:[...new Set([img.src,...urls])],
            loading:img.loading, priority:img.fetchPriority,
            others:[...document.images].filter(x=>x!==img&&x.complete&&x.naturalWidth>0).map(x=>x.currentSrc),
            lcp:window.__lcp};
        }""")
        # Same photograph may also appear in a lower tile with its own legitimate
        # size. Exclude variants actually selected by those other elements.
        hero_requests = sorted(set(requests).intersection(info["candidates"]) - (set(info["others"])-{info["current"]}))
        assert info["current"] in requests, (variant,path,label,"missing selected hero",info)
        assert info["priority"]=="high" and info["loading"]!="lazy", (variant,path,label,"hero priority")
        row = {"version":variant,"page":path,"profile":label,"hero":urlsplit(info["current"]).path,
               "hero_requests":len(hero_requests),"other_hero_candidates":[urlsplit(u).path for u in hero_requests if u!=info["current"]],
               "lcp_ms":round(info["lcp"],1),"throttled":throttled}
        if not throttled:
            print("NETWORK_QA",json.dumps(row),flush=True)
            if variant=="after":
                assert len(hero_requests)==1, row
        else:
            assert info["lcp"]>0, row
            print("LAB_LCP",json.dumps(row),flush=True)
        return row
    finally:
        context.close()

servers = {"before":serve(Path("baseline-static")),"after":serve(Path(".output/public"))}
rows, samples = [], []
try:
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        for path in PAGES:
            for profile in PROFILES:
                for variant in ("before","after"):
                    rows.append(run(browser,servers[variant],variant,path,profile))
        # Three paired rounds, fresh page/context each time; order alternates.
        for round_no in range(3):
            for path in PAGES:
                for variant in (("before","after") if round_no%2==0 else ("after","before")):
                    samples.append(run(browser,servers[variant],variant,path,PROFILES[0],True))
        browser.close()
    for path in PAGES:
        b,a = (statistics.median(r["lcp_ms"] for r in samples if r["page"]==path and r["version"]==v) for v in ("before","after"))
        print("LCP_MEDIAN",path,b,a,round((b-a)/b*100,1),flush=True)
finally:
    (OUT/"network.json").write_text(json.dumps(rows,indent=2)+"\n")
    (OUT/"lcp.json").write_text(json.dumps(samples,indent=2)+"\n")
    for s in servers.values():
        s.shutdown()
