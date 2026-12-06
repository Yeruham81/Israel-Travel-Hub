#!/usr/bin/env python3
"""Compare emitted head hints, browser request ordering and actual Chromium priorities.
Read-only. All traffic is isolated to a single production-equivalent local export.
"""
import json
import threading
from html.parser import HTMLParser
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

ROOT=Path(".output/public")
OUT=Path("resource-priority-report")
OUT.mkdir(exist_ok=True)
PAGES=[
    "/", "/airport-transfers/", "/attractions/", "/attractions/masada/",
    "/travel-blog/", "/private-driver-in-israel/",
    "/accommodation/jerusalem/", "/accommodation/tel-aviv/",
    "/travel-blog/where-to-stay-in-jerusalem/", "/travel-blog/where-to-stay-in-tel-aviv/",
    "/travel-blog/best-hotels-in-haifa/", "/accommodation/tiberias/family/",
    "/accommodation/eilat/", "/accommodation/eilat/family/",
    "/accommodation/eilat/luxury/", "/accommodation/eilat/all-inclusive/",
    "/travel-blog/best-hotels-in-eilat/",
]
PROFILES=[("mobile-2x",390,844,2),("desktop-1x",1440,900,1)]
class Handler(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
class HeadParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.in_head=False
        self.items=[]
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if tag=="head": self.in_head=True
        if not self.in_head:return
        if tag=="link" and a.get("rel") in ("stylesheet","preload","modulepreload"):
            self.items.append({"tag":tag,**a})
        elif tag=="script" and a.get("src"):
            self.items.append({"tag":tag,**a})
    def handle_endtag(self,tag):
        if tag=="head":self.in_head=False

def short(url):
    if not url:return ""
    if url.startswith("data:"):return "[inline data]"
    return urlsplit(url).path

def kind(item):
    rel=item.get("rel","")
    return rel+(":"+item["as"] if item.get("as") else "") if rel else item["tag"]

def inspect_head(path):
    parser=HeadParser()
    parser.feed((ROOT/path.strip("/")/"index.html").read_text())
    hints=parser.items
    assert any(x.get("rel")=="stylesheet" for x in hints),path
    counts={}
    for x in hints:counts[kind(x)]=counts.get(kind(x),0)+1
    # Collapse consecutive modulepreloads; retain their complete positions separately.
    order=[]
    for x in hints:
        k=kind(x)
        if order and order[-1]["kind"]==k:order[-1]["count"]+=1
        else:order.append({"kind":k,"count":1})
    print("HEAD_ORDER",json.dumps({"page":path,"counts":counts,"order":order,
          "image_hints":[{k:v for k,v in x.items() if k in ("href","media","fetchpriority","imagesizes")} for x in hints if x.get("as")=="image"]}),flush=True)
    return hints

INIT="""() => {
  window.__lcpEntries=[];
  window.__cls=0;
  new PerformanceObserver(l=>{for(const e of l.getEntries())window.__lcpEntries.push({
    time:e.startTime,tag:e.element?.tagName||"",url:e.url||e.element?.currentSrc||"",
    text:e.element?.tagName==="IMG"?e.element.alt:e.element?.textContent?.trim().slice(0,100)
  })}).observe({type:"largest-contentful-paint",buffered:true});
  new PerformanceObserver(l=>{for(const e of l.getEntries())if(!e.hadRecentInput)window.__cls+=e.value})
    .observe({type:"layout-shift",buffered:true});
  performance.setResourceTimingBufferSize(2000);
}"""
COLLECT="""() => {
  const nav=performance.getEntriesByType("navigation")[0];
  const images=[...document.images].map(img=>{
    const r=img.getBoundingClientRect();
    return {alt:img.alt,src:img.currentSrc,loading:img.loading,priority:img.fetchPriority,
      visible:r.width>0&&r.height>0&&r.top<innerHeight&&r.bottom>0&&getComputedStyle(img).visibility!=="hidden",
      x:r.x,y:r.y,w:r.width,h:r.height,
      complete:img.complete&&img.naturalWidth>0};
  });
  return {lcp:window.__lcpEntries,cls:window.__cls,ttfb:nav.responseStart,images,
    resources:performance.getEntriesByType("resource").map(e=>({
      url:e.name,start:e.startTime,end:e.responseEnd,type:e.initiatorType,
      bytes:e.encodedBodySize,transfer:e.transferSize
    }))};
}"""
def measure(browser,origin,path,profile):
    label,w,h,dpr=profile
    ctx=browser.new_context(viewport={"width":w,"height":h},device_scale_factor=dpr,
                            is_mobile=label.startswith("mobile"),has_touch=label.startswith("mobile"),
                            service_workers="block")
    ctx.route("**/*",lambda r:r.continue_() if r.request.url.startswith(origin+"/") and r.request.method=="GET" else r.abort())
    page=ctx.new_page()
    cdp=ctx.new_cdp_session(page)
    reqs={}
    priorities={}
    def request(e):
        url=e["request"]["url"]
        if not url.startswith(origin+"/"):return
        reqs[e["requestId"]]={"url":url,"timestamp":e["timestamp"],
            "type":e.get("type",""),"initial_priority":e["request"].get("initialPriority"),
            "initiator":e.get("initiator",{}).get("type","")}
    def change(e):
        priorities.setdefault(e["requestId"],[]).append({"priority":e["newPriority"],"timestamp":e["timestamp"]})
    cdp.on("Network.requestWillBeSent",request)
    cdp.on("Network.resourceChangedPriority",change)
    cdp.send("Network.enable")
    cdp.send("Network.emulateNetworkConditions",{"offline":False,"latency":150,
             "downloadThroughput":200000,"uploadThroughput":93750})
    cdp.send("Emulation.setCPUThrottlingRate",{"rate":4})
    page.add_init_script("("+INIT+")()")
    try:
        response=page.goto(origin+path,wait_until="load",timeout=90000)
        assert response and response.ok,(path,label,"HTTP")
        page.evaluate("() => document.fonts.ready")
        page.wait_for_timeout(1800)
        d=page.evaluate(COLLECT)
        assert d["lcp"],(path,label,"no LCP")
        lcp=d["lcp"][-1]
        resource_by_url={r["url"]:r for r in d["resources"]}
        first=min(r["timestamp"] for r in reqs.values())
        network=[]
        for id,r in reqs.items():
            entry=resource_by_url.get(r["url"],{})
            network.append({**r,"url":short(r["url"]),"start_ms":round((r["timestamp"]-first)*1000,1),
              "priority_changes":[{"priority":x["priority"],"at_ms":round((x["timestamp"]-first)*1000,1)} for x in priorities.get(id,[])],
              "end_ms":round(entry["end"],1) if entry.get("end") else None,
              "bytes":entry.get("bytes")})
        network.sort(key=lambda r:r["timestamp"])
        early=[r for r in network if r["type"]!="Document"]
        css=[r for r in early if r["type"]=="Stylesheet"]
        js=[r for r in early if r["type"]=="Script"]
        fonts=[r for r in early if r["type"]=="Font"]
        lcp_url=short(lcp["url"])
        image=[r for r in early if lcp_url and r["url"]==lcp_url]
        def brief(r):
            if not r:return None
            return {"url":r["url"],"start_ms":r["start_ms"],"end_ms":r["end_ms"],
               "initial":r["initial_priority"],"changes":r["priority_changes"],"bytes":r["bytes"]}
        first_css=css[0] if css else None
        lcp_img=image[0] if image else None
        summary={"page":path,"profile":label,"lcp_ms":round(lcp["time"],1),"lcp_tag":lcp["tag"],
                 "lcp_text":lcp["text"],"lcp_url":lcp_url,"ttfb_ms":round(d["ttfb"],1),"cls":round(d["cls"],5),
                 "first_css":brief(first_css),"lcp_image":brief(lcp_img),"first_js":brief(js[0] if js else None),
                 "first_font":brief(fonts[0] if fonts else None),
                 "js_started_before_css":sum(r["timestamp"]<first_css["timestamp"] for r in js) if first_css else None,
                 "js_started_before_lcp_image":sum(r["timestamp"]<lcp_img["timestamp"] for r in js) if lcp_img else None,
                 "first_requests":[{"type":r["type"],"path":r["url"],"priority":r["initial_priority"],"ms":r["start_ms"]} for r in early[:10]],
                 "visible_images":[{"alt":x["alt"],"src":short(x["src"]),"priority":x["priority"],"loading":x["loading"],"w":round(x["w"],1),"h":round(x["h"],1)} for x in d["images"] if x["visible"]]}
        print("PRIORITY_COMPARE",json.dumps(summary,ensure_ascii=False),flush=True)
        return summary,{"network":network,"performance":d}
    finally:
        ctx.close()
server=ThreadingHTTPServer(("127.0.0.1",0),partial(Handler,directory=str(ROOT.resolve())))
threading.Thread(target=server.serve_forever,daemon=True).start()
origin="http://127.0.0.1:"+str(server.server_port)
rows=[]
try:
    heads={p:inspect_head(p) for p in PAGES}
    (OUT/"heads.json").write_text(json.dumps(heads,indent=2)+"\n")
    with sync_playwright() as p:
        browser=p.chromium.launch(headless=True)
        for profile in PROFILES:
            for path in PAGES:
                summary,raw=measure(browser,origin,path,profile)
                rows.append(summary)
                name=path.strip("/").replace("/","-") or "homepage"
                (OUT/f"{name}-{profile[0]}.json").write_text(json.dumps(raw,indent=2,ensure_ascii=False)+"\n")
        browser.close()
    assert len(rows)==len(PAGES)*len(PROFILES)
    print("PRIORITY_COVERAGE",len(rows),"of",len(PAGES)*len(PROFILES),flush=True)
finally:
    (OUT/"summary.json").write_text(json.dumps(rows,indent=2,ensure_ascii=False)+"\n")
    server.shutdown()
