#!/usr/bin/env python3
"""Quality and performance: original, mobile-only crop, existing lighter beach."""
import json
import base64
import hashlib
import statistics
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
from PIL import Image
from playwright.sync_api import sync_playwright
from optimize_home_card_responsive import fidelity

OUT=Path("eilat-mobile-hero-audit")
OUT.mkdir(exist_ok=True)
PAGE="/travel-blog/best-hotels-in-eilat/"
MOBILE_PREFIX="/images/eilat-stays/marina-overview-mobile-v2-"
PROFILES=[(320,740,1),(360,800,2),(390,844,1),(390,844,2),(390,844,3),(480,900,2),(481,900,2),(768,1024,2),(1440,900,1),(1440,900,2)]
class Handler(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
def serve(root):
    server=ThreadingHTTPServer(("127.0.0.1",0),partial(Handler,directory=str(root.resolve())))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    return server
def measure(browser,server,version,profile,throttled=False):
    w,h,dpr=profile
    origin="http://127.0.0.1:"+str(server.server_port)
    ctx=browser.new_context(viewport={"width":w,"height":h},device_scale_factor=dpr,
        is_mobile=w<600,has_touch=w<600,service_workers="block",reduced_motion="reduce")
    ctx.route("**/*",lambda r:r.continue_() if r.request.url.startswith(origin+"/") and r.request.method=="GET" else r.abort())
    page=ctx.new_page()
    requests=[]
    page.on("request",lambda r:requests.append(urlsplit(r.url).path) if r.resource_type=="image" else None)
    page.add_init_script("""window.__lcp=[];window.__cls=0;
      new PerformanceObserver(l=>{for(const e of l.getEntries())window.__lcp.push({ms:e.startTime,tag:e.element?.tagName,url:e.url||e.element?.currentSrc||''})}).observe({type:'largest-contentful-paint',buffered:true});
      new PerformanceObserver(l=>{for(const e of l.getEntries())if(!e.hadRecentInput)window.__cls+=e.value}).observe({type:'layout-shift',buffered:true});""")
    if throttled:
        cdp=ctx.new_cdp_session(page)
        cdp.send("Network.enable")
        cdp.send("Network.emulateNetworkConditions",{"offline":False,"latency":150,"downloadThroughput":200000,"uploadThroughput":93750})
        cdp.send("Emulation.setCPUThrottlingRate",{"rate":4})
    try:
        response=page.goto(origin+PAGE,wait_until="load",timeout=90000)
        assert response and response.ok
        hero=page.get_by_test_id("guide-hero-media").locator("img")
        hero.evaluate("img=>img.decode()")
        page.evaluate("() => document.fonts.ready")
        page.wait_for_timeout(2500 if throttled else 1200)
        info=hero.evaluate("""img=>{
          const path=s=>new URL(s,location.href).pathname;
          const r=img.getBoundingClientRect();
          const source=img.closest('picture')?.querySelector('source');
          const candidates=[img.getAttribute('src'),...(img.getAttribute('srcset')||'').split(',').map(s=>s.trim().split(/\s+/)[0]),...(source?.getAttribute('srcset')||'').split(',').map(s=>s.trim().split(/\\s+/)[0])].filter(Boolean).map(path);
          const others=[...document.images].filter(x=>x!==img&&x.complete&&x.naturalWidth>0).map(x=>path(x.currentSrc));
          return {src:path(img.currentSrc),fallback:path(img.src),srcset:img.getAttribute('srcset'),
            width:r.width,height:r.height,priority:img.fetchPriority,loading:img.loading,
            source:source?.getAttribute('srcset')||null,sourceSizes:source?.getAttribute('sizes')||null,media:source?.media||null,
            candidates:[...new Set(candidates)],others,lcp:window.__lcp.at(-1),cls:window.__cls,
            preloads:[...document.head.querySelectorAll('link[rel=preload][as=image]')].map(e=>({href:e.getAttribute('href'),srcset:e.getAttribute('imagesrcset'),sizes:e.getAttribute('imagesizes'),media:e.media,priority:e.getAttribute('fetchpriority')})),
            resources:performance.getEntriesByType('resource').filter(e=>path(e.name)===path(img.currentSrc)).map(e=>({bytes:e.encodedBodySize,end:e.responseEnd,start:e.startTime}))};
        }""")
        selected=sorted(set(requests).intersection(info["candidates"])-(set(info["others"])-{info["src"]}))
        assert info["src"] in requests and info["priority"]=="high" and info["loading"]!="lazy",info
        assert info["lcp"] and info["lcp"]["ms"]>0,info
        assert len(info["resources"])==1,(version,profile,info["resources"])
        if version=="crop":
            assert len(selected)==1,(profile,selected)
            assert info["media"]=="(max-width: 480px)" and info["sourceSizes"]=="calc(100vw - 34px)",info
            mobile_candidates=[s.strip().split()[0] for s in info["source"].split(",")]
            if w<=480:
                assert info["src"] in mobile_candidates,(profile,info)
            else:
                assert not info["src"].startswith(MOBILE_PREFIX),(profile,info)
            hints=[p for p in info["preloads"] if p["srcset"]==info["source"]]
            assert len(hints)==1 and hints[0]["media"]=="(max-width: 480px)" and hints[0]["priority"]=="high" and hints[0]["sizes"]==info["sourceSizes"],info
        row={"version":version,"profile":profile,"src":info["src"],"srcset":info["srcset"],
             "width":info["width"],"height":info["height"],"hero_requests":selected,
             "bytes":info["resources"][0]["bytes"],"image_end_ms":round(info["resources"][0]["end"],1),
             "lcp_ms":info["lcp"]["ms"],"lcp_tag":info["lcp"]["tag"],"cls":info["cls"],"throttled":throttled}
        print("HERO_MEASURE",json.dumps(row),flush=True)
        if not throttled:
            # Decode the exact selected asset as a bitmap at its encoded pixel
            # dimensions. HTMLImageElement.naturalWidth is density-corrected for
            # srcset, and must not be used to calculate bitmap crop coordinates.
            asset=({"before":Path("baseline-static"),"crop":Path("crop-static"),"beach":Path(".output/public")}[version]/info["src"].lstrip("/")).read_bytes()
            row["sha256"]=hashlib.sha256(asset).hexdigest()
            render=hero.evaluate("""async (img,encoded)=>{
              const style=getComputedStyle(img),r=img.getBoundingClientRect();
              if(style.objectFit!=="cover" || style.objectPosition!=="50% 50%")
                throw Error("Unexpected hero crop: "+style.objectFit+" "+style.objectPosition);
              const bytes=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));
              const bitmap=await createImageBitmap(new Blob([bytes],{type:"image/webp"}));
              const canvas=document.createElement('canvas');
              canvas.width=Math.round(r.width);
              canvas.height=Math.round(r.height);
              const ctx=canvas.getContext('2d');
              ctx.imageSmoothingQuality="high";
              const scale=Math.max(r.width/bitmap.width,r.height/bitmap.height);
              const sw=r.width/scale,sh=r.height/scale;
              ctx.drawImage(bitmap,(bitmap.width-sw)/2,(bitmap.height-sh)/2,sw,sh,0,0,canvas.width,canvas.height);
              const result={png:canvas.toDataURL('image/png').split(',')[1],fit:style.objectFit,
                            position:style.objectPosition,classes:img.className,
                            encoded:[bitmap.width,bitmap.height],natural:[img.naturalWidth,img.naturalHeight]};
              bitmap.close();
              return result;
            }""",base64.b64encode(asset).decode("ascii"))
            (OUT/f"render-{w}-{dpr}-{version}.png").write_bytes(base64.b64decode(render.pop("png")))
            row["render"]=render
            print("HERO_RENDER",version,profile,json.dumps(render),flush=True)
            # Retain viewport evidence as well; it is not the image-fidelity metric.
            hero.scroll_into_view_if_needed()
            page.wait_for_timeout(500)
            hero.screenshot(path=str(OUT/f"hero-{w}-{dpr}-{version}.png"),animations="disabled",scale="css")
            assert page.get_by_test_id("hotel-recommendation").count()==15
            assert page.locator("h1").count()==1
        return row
    finally:
        ctx.close()
servers={"before":serve(Path("baseline-static")),"crop":serve(Path("crop-static")),"beach":serve(Path(".output/public"))}
rows=[]
samples=[]
visual_failures=[]
try:
    with sync_playwright() as p:
        browser=p.chromium.launch(headless=True)
        versions=("before","crop","beach")
        for round_no in range(6):
            for version in versions[round_no%3:]+versions[:round_no%3]:
                samples.append(measure(browser,servers[version],version,(390,844,2),True))
        browser.close()
    for version in ("before","crop","beach"):
        subset=[r for r in samples if r["version"]==version]
        result={m:round(statistics.median(r[m] for r in subset),2) for m in ("lcp_ms","image_end_ms","bytes","cls")}
        print("HERO_MEDIAN",version,json.dumps(result),flush=True)
    with sync_playwright() as p:
        browser=p.chromium.launch(headless=True)
        for profile in PROFILES:
            b=measure(browser,servers["before"],"before",profile)
            rows.append(b)
            a=measure(browser,servers["crop"],"crop",profile)
            rows.append(a)
            w,h,dpr=profile
            assert abs(b["width"]-a["width"])<=1 and abs(b["height"]-a["height"])<=1,(profile,b,a)
            assert a["bytes"]<=b["bytes"],(profile,"mobile payload regression",b["bytes"],a["bytes"])
            assert all(a["render"][key]==b["render"][key] for key in ("fit","position","classes")),(profile,b,a)
            if w>480:
                assert a["src"]==b["src"] and a["srcset"]==b["srcset"] and a["sha256"]==b["sha256"],(profile,b,a)
            with Image.open(OUT/f"render-{w}-{dpr}-before.png") as img:
                before=img.convert("RGB")
            with Image.open(OUT/f"render-{w}-{dpr}-crop.png") as img:
                after=img.convert("RGB")
            assert before.size==after.size,(profile,before.size,after.size)
            psnr,ssim=fidelity(before,after)
            print("HERO_VISUAL",profile,round(psnr,3),round(ssim,5),flush=True)
            if psnr<27 or ssim<.94 or (w>480 and (psnr!=99.0 or ssim<.99999)):
                visual_failures.append({"profile":profile,"psnr":psnr,"ssim":ssim,"before":b["render"],"after":a["render"]})
        rows.append(measure(browser,servers["beach"],"beach",(390,844,2)))
        browser.close()
    (OUT/"visual-failures.json").write_text(json.dumps(visual_failures,indent=2)+"\n")
    assert not visual_failures,visual_failures
finally:
    (OUT/"network.json").write_text(json.dumps(rows,indent=2)+"\n")
    (OUT/"performance.json").write_text(json.dumps(samples,indent=2)+"\n")
    for server in servers.values():server.shutdown()
