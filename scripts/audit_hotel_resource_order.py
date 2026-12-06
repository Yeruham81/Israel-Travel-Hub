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

OUT = Path("hotel-resource-order-report")
OUT.mkdir(exist_ok=True)
PAGES = ["/accommodation/eilat/", "/accommodation/eilat/family/",
         "/accommodation/eilat/luxury/", "/accommodation/eilat/all-inclusive/",
         "/travel-blog/best-hotels-in-eilat/"]
class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass
def serve(root, variant):
    class VariantHandler(QuietHandler):
        def do_GET(self):
            path=urlsplit(self.path).path
            if path in PAGES and variant!="baseline":
                data=(Path("hotel-resource-order-html")/variant/path.strip("/")/"index.html").read_bytes()
                self.send_response(200)
                self.send_header("Content-Type","text/html; charset=utf-8")
                self.send_header("Content-Length",str(len(data)))
                self.end_headers()
                self.wfile.write(data)
                return
            super().do_GET()
    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(VariantHandler, directory=str(root.resolve())))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return server

INIT = """() => {
  window.__lcpEntries = [];
  window.__layoutShifts = [];
  window.__longTasks = [];
  window.__readyAt = null;
  new MutationObserver(() => { if (window.__readyAt === null && document.querySelector('[data-testid="regional-hotel-browser"][data-controls-ready="true"]')) window.__readyAt = performance.now(); }).observe(document,{childList:true,subtree:true,attributes:true,attributeFilter:["data-controls-ready"]});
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
  shifts:window.__layoutShifts,tasks:window.__longTasks,readyAt:window.__readyAt,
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
        if path=="/accommodation/eilat/":
            page.locator('[data-testid="regional-hotel-browser"][data-controls-ready="true"]').wait_for(timeout=60000)
            d["readyAt"]=page.evaluate("() => window.__readyAt ?? performance.now()")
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
                 "cls":round(sum(x["value"] for x in d["shifts"]),5),"controls_ready_ms":d["readyAt"],
                 "hero":d["hero"],"critical_tail":[{"url":urlsplit(r["url"]).path,"type":r["type"],"end_ms":round(r["end"],1),"bytes":r["bytes"]} for r in critical[:8]]}
        print("LCP_PHASE",json.dumps(summary,ensure_ascii=False),flush=True)
        return summary,d
    finally:
        ctx.close()
VARIANTS=("baseline","ordered")
servers={v:serve(Path(".output/public"),v) for v in VARIANTS}
rows=[]
def qa(browser,version,path,width,height):
    origin="http://127.0.0.1:"+str(servers[version].server_port)
    ctx=browser.new_context(viewport={"width":width,"height":height},device_scale_factor=1,
                            is_mobile=width<500,has_touch=width<500,service_workers="block",
                            reduced_motion="reduce")
    ctx.route("**/*",lambda r:r.continue_() if r.request.url.startswith(origin+"/") else r.abort())
    page=ctx.new_page()
    errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    try:
        response=page.goto(origin+path,wait_until="networkidle",timeout=45000)
        assert response and response.ok
        page.evaluate("() => document.fonts.ready")
        page.get_by_test_id("guide-hero-media").locator("img").evaluate("img=>img.decode()")
        # Wait for the same completed hydration and font state in both variants.
        # Do not relax the geometry or screenshot acceptance thresholds.
        page.wait_for_load_state("networkidle",timeout=45000)
        page.evaluate("() => document.fonts.ready")
        page.wait_for_function("""() => {
          const img=document.querySelector('[data-testid="guide-hero-media"] img');
          return !!img && img.complete && img.naturalWidth>0 &&
            [...document.fonts].filter(f=>f.status==='loading').length===0;
        }""")
        page.evaluate("""async () => {
          const signature=()=>JSON.stringify([...document.querySelectorAll('h1,[data-guide-intro],[data-testid="guide-hero-media"],header')].map(e=>{const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height]}));
          let previous="", stable=0;
          for(let i=0;i<40;i++){
            await new Promise(r=>setTimeout(r,100));
            const next=signature();
            stable=next===previous?stable+1:0;
            if(stable>=8)return;
            previous=next;
          }
          throw new Error("Layout did not stabilize");
        }""")
        shot=OUT/("viewport-"+path.strip("/").replace("/","-")+f"-{width}-{version}.png")
        page.screenshot(path=str(shot),animations="disabled")
        layout=page.evaluate("""() => {
            const hero=document.querySelector('[data-testid="guide-hero-media"] img');
            const box=e=>{const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height].map(x=>Math.round(x*10)/10)};
            return {title:document.querySelector('h1').textContent,heading:box(document.querySelector('h1')),
              hero:box(hero),src:new URL(hero.currentSrc).pathname,
              scrollWidth:document.documentElement.scrollWidth,innerWidth:innerWidth,
              styles:[getComputedStyle(document.querySelector('h1')).fontFamily,getComputedStyle(document.querySelector('h1')).fontSize],
              booking:[...document.querySelectorAll('a[href*="expedia.tpk.lv"]')].map(a=>a.getAttribute("href"))};
        }""")
        assert layout["scrollWidth"]<=layout["innerWidth"]+1, (version,path,width,layout)
        if path=="/accommodation/eilat/":
            browser_ui=page.get_by_test_id("regional-hotel-browser")
            page.locator('[data-testid="regional-hotel-browser"][data-controls-ready="true"]').wait_for(timeout=15000)
            cards=browser_ui.get_by_test_id("hotel-recommendation")
            assert cards.count()==6
            browser_ui.get_by_test_id("regional-hotel-expand").click()
            assert cards.count()==15
            browser_ui.get_by_role("button",name="All-inclusive",exact=True).click()
            browser_ui.get_by_role("button",name="Coral Beach & South Coast",exact=True).click()
            assert cards.count()==2
            browser_ui.get_by_role("button",name="View all Eilat hotels",exact=True).click()
            assert cards.count()==6
            browser_ui.get_by_label("Sort hotels").select_option("name")
            assert cards.count()==15
        faq=page.locator("#faq details").first
        if faq.count():
            faq.locator("summary").click()
            assert faq.get_attribute("open") is not None
        assert not errors,(version,path,width,errors)
        print("FUNCTIONAL_QA",version,path,width,"PASS",flush=True)
        return layout,shot
    finally:
        ctx.close()
try:
    with sync_playwright() as p:
        browser=p.chromium.launch(headless=True)
        for round_no in range(1,4):
            for i,path in enumerate(PAGES):
                offset=(round_no+i)%len(VARIANTS)
                order=VARIANTS[offset:]+VARIANTS[:offset]
                for version in order:
                    summary,raw=collect(browser,servers[version],version,path,round_no)
                    rows.append(summary)
                    name=path.strip("/").replace("/","-")
                    (OUT/f"{name}-{version}-{round_no}.json").write_text(json.dumps(raw,indent=2)+"\n")
        browser.close()
    assert len(rows)==len(PAGES)*len(VARIANTS)*3
    metrics=("lcp_ms","ttfb_ms","resource_delay_ms","resource_duration_ms","render_delay_ms",
             "font_end_ms","css_end_ms","long_task_ms_before_lcp","cls")
    medians={}
    for path in PAGES:
        for version in VARIANTS:
            group=[r for r in rows if r["page"]==path and r["version"]==version]
            assert len(group)==3
            result={k:round(statistics.median(r[k] for r in group),1 if k!="cls" else 5) for k in metrics}
            ready=[r["controls_ready_ms"] for r in group if r["controls_ready_ms"] is not None]
            result["controls_ready_ms"]=round(statistics.median(ready),1) if ready else None
            result.update(page=path,version=version,candidates=[r["candidate_tag"] for r in group])
            medians[(path,version)]=result
            print("ORDER_MEDIAN",json.dumps(result),flush=True)
    for path in PAGES:
        baseline=medians[(path,"baseline")]
        for version in VARIANTS[1:]:
            candidate=medians[(path,version)]
            saving=baseline["lcp_ms"]-candidate["lcp_ms"]
            print("ORDER_COMPARISON",json.dumps({"page":path,"variant":version,"lcp_saving_ms":round(saving,1),
                 "lcp_saving_pct":round(saving/baseline["lcp_ms"]*100,1),
                 "css_saving_ms":round(baseline["css_end_ms"]-candidate["css_end_ms"],1),
                 "controls_ready_delay_ms":round(candidate["controls_ready_ms"]-baseline["controls_ready_ms"],1) if baseline["controls_ready_ms"] is not None and candidate["controls_ready_ms"] is not None else None,
                 "cls_change":round(candidate["cls"]-baseline["cls"],5)}),flush=True)
    (OUT/"medians.json").write_text(json.dumps(list(medians.values()),indent=2)+"\n")
    with sync_playwright() as p:
        browser=p.chromium.launch(headless=True)
        from PIL import Image,ImageChops
        for path in PAGES:
            for width,height in ((390,844),(1440,900)):
                baseline,base_shot=qa(browser,"baseline",path,width,height)
                for variant in VARIANTS[1:]:
                    current,shot=qa(browser,variant,path,width,height)
                    assert current==baseline,(path,width,variant,"layout/content mismatch",baseline,current)
                    diff=ImageChops.difference(Image.open(base_shot).convert("RGB"),Image.open(shot).convert("RGB"))
                    # Record visual deviations; reject changes over 1% of the viewport
                    # (small rasterization/animation noise is allowed).
                    fraction=sum(1 for px in diff.getdata() if max(px)>12)/(width*height)
                    print("VISUAL_QA",path,width,variant,round(fraction,6),flush=True)
                    assert fraction<=.01,(path,width,variant,"visual mismatch",fraction)
        browser.close()
finally:
    (OUT/"samples.json").write_text(json.dumps(rows,indent=2,ensure_ascii=False)+"\n")
    for server in servers.values():
        server.shutdown()
