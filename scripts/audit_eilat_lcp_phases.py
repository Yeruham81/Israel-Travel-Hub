#!/usr/bin/env python3
"""Read-only, paired local lab LCP attribution for Eilat accommodation pages."""
import json
import statistics
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

OUT = Path("eilat-lcp-report")
OUT.mkdir(exist_ok=True)
PAGES = ["/accommodation/eilat/", "/accommodation/eilat/family/",
         "/accommodation/eilat/luxury/", "/accommodation/eilat/all-inclusive/",
         "/travel-blog/best-hotels-in-eilat/"]
PEERS = {
    "hub": ["/accommodation/haifa/", "/accommodation/tiberias/", "/accommodation/dead-sea/"],
    "family": ["/accommodation/haifa/family/", "/accommodation/tiberias/family/", "/accommodation/dead-sea/family/"],
    "luxury": ["/accommodation/tiberias/luxury/", "/accommodation/dead-sea/spa/"],
    "editorial": ["/travel-blog/best-hotels-in-haifa/", "/travel-blog/best-hotels-in-tiberias/", "/travel-blog/best-dead-sea-hotels/"],
}
EILAT_TYPES = dict(zip(PAGES, ["hub", "family", "luxury", "all-inclusive", "editorial"]))
ALL_PAGES = PAGES + [path for group in PEERS.values() for path in group]
class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass
def serve(root):
    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=str(root.resolve())))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return server

INIT = """() => {
  window.__lcpEntries = [];
  window.__layoutShifts = [];
  window.__longTasks = [];
  performance.setResourceTimingBufferSize(2000);
  new PerformanceObserver(list => {
    for (const e of list.getEntries()) {
      const el = e.element;
      window.__lcpEntries.push({
        startTime: e.startTime, renderTime: e.renderTime, loadTime: e.loadTime,
        size: e.size, url: e.url, tag: el?.tagName || "",
        selector: el ? (el.id ? "#" + el.id : el.tagName + "." + String(el.className).slice(0,160)) : "",
        text: el?.tagName === "IMG" ? el.alt : el?.textContent?.trim().slice(0,100),
        src: el?.currentSrc || "",
      });
    }
  }).observe({type:"largest-contentful-paint", buffered:true});
  new PerformanceObserver(list => {
    for (const e of list.getEntries()) if (!e.hadRecentInput) window.__layoutShifts.push({value:e.value,start:e.startTime});
  }).observe({type:"layout-shift", buffered:true});
  new PerformanceObserver(list => {
    for (const e of list.getEntries()) window.__longTasks.push({start:e.startTime,duration:e.duration});
  }).observe({type:"longtask", buffered:true});
}"""
COLLECT = """() => ({
  navigation: performance.getEntriesByType("navigation")[0]?.toJSON(),
  candidates: window.__lcpEntries,
  resources: performance.getEntriesByType("resource").map(e=>({
    url:e.name, type:e.initiatorType, start:e.startTime, fetchStart:e.fetchStart,
    requestStart:e.requestStart,responseStart:e.responseStart,end:e.responseEnd,
    bytes:e.encodedBodySize, transfer:e.transferSize, duration:e.duration,
  })),
  shifts:window.__layoutShifts,tasks:window.__longTasks,
  hero:[...document.querySelectorAll('[data-testid="guide-hero-media"] img')].map(img=>({
    src:img.currentSrc,alt:img.alt,width:img.getBoundingClientRect().width,
    priority:img.fetchPriority,loading:img.loading,
  })),
  preloads:[...document.querySelectorAll('link[rel=preload]')].map(e=>({
    as:e.as,href:e.href,srcset:e.getAttribute("imagesrcset"),sizes:e.getAttribute("imagesizes")
  }))
})"""
def collect(browser, server, version, path, round_no):
    origin = "http://127.0.0.1:" + str(server.server_port)
    ctx = browser.new_context(viewport={"width":390,"height":844},device_scale_factor=2,
                              is_mobile=True,has_touch=True,service_workers="block")
    ctx.route("**/*", lambda r: r.continue_() if r.request.url.startswith(origin+"/") else r.abort())
    page=ctx.new_page()
    cdp=ctx.new_cdp_session(page)
    cdp.send("Network.enable")
    cdp.send("Network.emulateNetworkConditions",{"offline":False,"latency":150,
              "downloadThroughput":200000,"uploadThroughput":93750})
    cdp.send("Emulation.setCPUThrottlingRate",{"rate":4})
    page.add_init_script("(" + INIT + ")()")
    try:
        response=page.goto(origin+path,wait_until="load",timeout=60000)
        assert response and response.ok, (path,version,"HTTP")
        page.evaluate("() => document.fonts.ready")
        page.wait_for_timeout(2500)
        d=page.evaluate(COLLECT)
        assert d["candidates"], (path,version,"no LCP candidate")
        last=d["candidates"][-1]
        nav=d["navigation"]
        lcp=last["startTime"]
        ttfb=nav["responseStart"]
        resource=next((r for r in d["resources"] if r["url"]==(last["url"] or last["src"])),None) if last["url"] or last["src"] else None
        if resource:
            delay=max(0,resource["start"]-ttfb)
            duration=max(0,resource["end"]-max(ttfb,resource["start"]))
            render=max(0,lcp-max(ttfb,resource["end"]))
        else:
            delay=duration=0
            render=max(0,lcp-ttfb)
        critical=[r for r in d["resources"] if r["start"]<lcp and
                  (r["type"] in ("css","script","link") or ".css" in r["url"] or ".woff" in r["url"])]
        critical.sort(key=lambda r:r["end"],reverse=True)
        summary={"version":version,"page":path,"round":round_no,"lcp_ms":round(lcp,1),
                 "ttfb_ms":round(ttfb,1),"resource_delay_ms":round(delay,1),
                 "resource_duration_ms":round(duration,1),"render_delay_ms":round(render,1),
                 "candidate_tag":last["tag"],"candidate_text":last["text"],
                 "candidate_url":urlsplit(last["url"] or last["src"]).path,
                 "matched_resource":resource is not None,
                 "font_end_ms":round(max((r["end"] for r in d["resources"] if ".woff" in r["url"]),default=0),1),
                 "css_end_ms":round(max((r["end"] for r in d["resources"] if ".css" in r["url"]),default=0),1),
                 "long_task_ms_before_lcp":round(sum(max(0,min(t["duration"],lcp-t["start"])) for t in d["tasks"] if t["start"]<lcp),1),
                 "hero":d["hero"],"critical_tail":[{"url":urlsplit(r["url"]).path,"type":r["type"],"end_ms":round(r["end"],1),"bytes":r["bytes"]} for r in critical[:8]]}
        print("LCP_PHASE",json.dumps(summary,ensure_ascii=False),flush=True)
        return summary,d
    finally:
        ctx.close()
server=serve(Path(".output/public"))
rows=[]
try:
    with sync_playwright() as p:
        browser=p.chromium.launch(headless=True)
        for round_no in range(1,4):
            # Rotate the order so that the same destination is not always first.
            offset=(round_no-1)*5
            ordered=ALL_PAGES[offset:]+ALL_PAGES[:offset]
            if round_no==2:
                ordered.reverse()
            for path in ordered:
                summary,raw=collect(browser,server,"candidate" if path in PAGES else "peer",path,round_no)
                rows.append(summary)
                name=path.strip("/").replace("/","-")
                (OUT/f"{name}-{round_no}.json").write_text(json.dumps(raw,indent=2)+"\n")
        browser.close()
    assert len(rows)==len(ALL_PAGES)*3
    metrics=("lcp_ms","ttfb_ms","resource_delay_ms","resource_duration_ms","render_delay_ms","font_end_ms","css_end_ms","long_task_ms_before_lcp")
    medians={}
    for path in ALL_PAGES:
        group=[r for r in rows if r["page"]==path]
        assert len(group)==3
        result={k:round(statistics.median(r[k] for r in group),1) for k in metrics}
        result.update(page=path,candidates=[(r["candidate_tag"],r["candidate_text"]) for r in group])
        medians[path]=result
        print("PEER_MEDIAN",json.dumps(result,ensure_ascii=False),flush=True)
    comparisons=[]
    for path,kind in EILAT_TYPES.items():
        # Eilat has no equivalent all-inclusive page elsewhere. Compare family
        # resort pages as a clearly labelled, less exact structural reference.
        candidates=PEERS["family" if kind=="all-inclusive" else kind]
        ranked=sorted(candidates,key=lambda p:medians[p]["lcp_ms"])
        fast=ranked[0]
        eilat=medians[path]
        peer=medians[fast]
        comparison={"page":path,"type":kind,"fastest_peer":fast,
                    "eilat_lcp_ms":eilat["lcp_ms"],"peer_lcp_ms":peer["lcp_ms"],
                    "difference_ms":round(eilat["lcp_ms"]-peer["lcp_ms"],1),
                    "phase_differences_ms":{k:round(eilat[k]-peer[k],1) for k in metrics[1:]},
                    "peer_is_faster":peer["lcp_ms"]<eilat["lcp_ms"],
                    "peer_candidates":ranked}
        comparisons.append(comparison)
        print("PEER_COMPARISON",json.dumps(comparison,ensure_ascii=False),flush=True)
    (OUT/"medians.json").write_text(json.dumps(medians,indent=2,ensure_ascii=False)+"\n")
    (OUT/"comparisons.json").write_text(json.dumps(comparisons,indent=2,ensure_ascii=False)+"\n")
finally:
    (OUT/"samples.json").write_text(json.dumps(rows,indent=2,ensure_ascii=False)+"\n")
    server.shutdown()
