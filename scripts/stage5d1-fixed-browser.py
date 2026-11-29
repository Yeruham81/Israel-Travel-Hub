#!/usr/bin/env python3
"""Cold browser contexts, verified viewport/geometry, card selections and category filter."""
import json
import math
from pathlib import Path
from urllib.parse import unquote, urlsplit
from PIL import Image
from bs4 import BeautifulSoup
from playwright.sync_api import sync_playwright

BASE = Path("/tmp/stage5d1-fixed-builds")
OUT = Path("stage5d1-fixed-report")
ORIGIN = "https://www.israel-taxi.com"
ORDER = json.loads(Path("scripts/stage5d1-fixed-order.json").read_text())
PROFILES = [("mobile-2x",390,844,2),("mobile-3x",390,844,3),("desktop-1x",1440,900,1),("desktop-2x",1440,900,2)]
POLICIES = ["lazy","three","hybrid"]
SNAP = """() => Array.from(document.querySelectorAll('[data-testid="guide-directory-card"]')).map(card => {
 const i=card.querySelector('img'), r=i?.getBoundingClientRect();
 return {href:new URL(card.querySelector('a').href).pathname, title:card.querySelector('h2,h3')?.textContent, alt:i?.alt, src:i?.getAttribute('src'), selected:i?.currentSrc, srcset:i?.getAttribute('srcset'), sizes:i?.getAttribute('sizes'), loading:i?.getAttribute('loading'), priority:i?.getAttribute('fetchpriority'), loaded:!!i?.complete&&i.naturalWidth>0, width:r?.width, height:r?.height, top:r?.top};
})"""

def verify_attributes(rows, policy):
    images = [r for r in rows if r.get("src")]
    assert images
    for n, r in enumerate(images):
        expected = "eager" if (n < 3 and policy == "three") else "lazy"
        assert r["loading"] == expected, (policy, n, r)
        assert r.get("priority") == ("high" if n == 0 and policy == "three" else None), (policy,n,r)

def enrich(r, policy, dpr):
    u = urlsplit(r.get("selected") or "")
    if u.scheme == "data":
        return r
    assert u.netloc == "www.israel-taxi.com", r
    root = (BASE / policy).resolve()
    path = (root / unquote(u.path).lstrip("/")).resolve()
    assert path.is_relative_to(root) and path.is_file(), r
    with Image.open(path) as im:
        w,h = im.size
        if im.getexif().get(274,1) in (5,6,7,8):
            w,h = h,w
    r.update(fileWidth=w,fileHeight=h,fileBytes=path.stat().st_size,requiredWidth=math.ceil(max(r["width"],r["height"]*w/h)*dpr))
    return r

with sync_playwright() as p:
    for profile,w,h,dpr in PROFILES:
        for policy in POLICIES:
            (BASE/"active").write_text(policy)
            # A new browser process per case avoids stale connection pools and
            # resources from the previous policy when switching the local root.
            browser = p.chromium.launch(channel="chrome",headless=True,args=["--no-proxy-server","--host-resolver-rules=MAP www.israel-taxi.com 127.0.0.1:8443, MAP * ~NOTFOUND, EXCLUDE localhost"])
            context = browser.new_context(ignore_https_errors=True,viewport={"width":w,"height":h},device_scale_factor=dpr,is_mobile=profile.startswith("mobile"),has_touch=profile.startswith("mobile"),service_workers="block",reduced_motion="reduce")
            page = context.new_page()
            errors = []
            page.on("pageerror",lambda e:errors.append(str(e)))
            responses = []
            failed = []
            page.on("response",lambda r: responses.append({"url":r.url,"status":r.status,"type":r.request.resource_type,"policy":r.headers.get("x-stage5d1-fixed")}) if r.url.startswith(ORIGIN+"/") else None)
            page.on("requestfailed",lambda r: failed.append({"url":r.url,"type":r.resource_type,"failure":r.failure}) if r.url.startswith(ORIGIN+"/") else None)
            try:
                response = page.goto(ORIGIN+"/travel-blog/",wait_until="load",timeout=45000)
                assert response.status == 200 and response.headers.get("x-stage5d1-fixed")==policy
                html = BeautifulSoup(response.text(), "html.parser")
                preloads = html.select('link[data-stage5d2-preload]')
                assert len(preloads) == (3 if policy == "hybrid" else 0), (policy,profile)
                if policy == "hybrid":
                    assert all(link.get("media") == "(min-width: 1280px)" and link.get("as") == "image" and link.get("imagesrcset") and link.get("imagesizes") == "360px" for link in preloads)
                    assert [link.get("fetchpriority") for link in preloads] == ["high","auto","auto"]
                page.evaluate("() => document.fonts.ready")
                page.wait_for_function("""() => {const card=document.querySelector('[data-testid=guide-directory-card]'); return card && getComputedStyle(card.parentElement).display==='grid';}""",timeout=30000)
                css = [r for r in responses if r["type"]=="stylesheet"]
                assert css and all(r["status"]==200 and r["policy"]==policy for r in css), css
            except Exception:
                details={"policy":policy,"profile":profile,"responses":responses,"failed":failed,"errors":errors,"url":page.url}
                (OUT/(policy+"-"+profile+"-failure.json")).write_text(json.dumps(details,indent=2))
                print("FIXED_BROWSER_FAILURE",json.dumps(details),flush=True)
                page.screenshot(path=str(OUT/(policy+"-"+profile+"-failure.png")),timeout=10000)
                raise
            page.evaluate("() => window.scrollTo(0,0)")
            viewport = page.evaluate("() => ({width:innerWidth,height:innerHeight,dpr:devicePixelRatio,grid:getComputedStyle(document.querySelector('[data-testid=guide-directory-card]').parentElement).gridTemplateColumns})")
            assert abs(viewport["width"]-w)<=1 and abs(viewport["height"]-h)<=1 and abs(viewport["dpr"]-dpr)<.01, viewport
            rows = page.evaluate(SNAP)
            assert [r["href"] for r in rows] == ORDER, (policy,profile)
            verify_attributes(rows,policy)
            if policy == "hybrid":
                assert page.evaluate("matchMedia('(min-width: 1280px)').matches") == (w >= 1280)
            for r in rows:
                assert r["width"] > (300 if w==390 else 200) and r["width"] < (390 if w==390 else 450), (profile,r)
                assert abs(r["width"]/r["height"]-1.5)<.02, (profile,r)
            initial=[enrich(r,policy,dpr) for r in rows if r["loaded"]]
            observed=[]
            cards=page.locator('[data-testid="guide-directory-card"]')
            for i in range(cards.count()):
                img=cards.nth(i).locator("img")
                assert img.count()==1
                img.scroll_into_view_if_needed(timeout=10000)
                img.evaluate("(img) => img.decode()")
                r=page.evaluate(SNAP)[i]
                assert r["loaded"], r
                observed.append(enrich(r,policy,dpr))
            first_urls = [r["selected"] for r in observed[:3]]
            timing = page.evaluate("urls => performance.getEntriesByType('resource').filter(r => urls.includes(r.name)).map(r => ({url:r.name,initiator:r.initiatorType,bytes:r.transferSize,start:r.startTime}))",first_urls)
            if policy == "hybrid":
                for url in first_urls:
                    entries = [r for r in timing if r["url"] == url]
                    assert entries, (profile,url,timing)
                    assert any(r["initiator"] == "link" for r in entries) == (w >= 1280), (profile,url,timing)
                    assert sum(r["bytes"] > 0 for r in entries) <= 1, (profile,url,timing)
                candidate_urls = {ORIGIN + item.strip().split()[0] for link in preloads for item in link["imagesrcset"].split(",")}
                image_responses = [r for r in responses if r["url"] in candidate_urls and r["type"] == "image"]
                assert all(sum(r["url"] == url for r in image_responses) <= 1 for url in first_urls), (profile,image_responses)
                print("DESKTOP_PRELOAD_TIMING",json.dumps({"profile":profile,"timing":timing,"responses":image_responses}),flush=True)
            page.evaluate("() => window.scrollTo(0,0)")
            page.screenshot(path=str(OUT/(policy+"-"+profile+".png")),timeout=15000)
            nav=page.get_by_role("navigation",name="Filter guides by topic")
            nav.get_by_role("link",name="Attractions",exact=True).click()
            page.wait_for_function("() => new URL(location.href).searchParams.get('topic')==='attractions' && document.querySelectorAll('[data-testid=guide-directory-card]').length<42",timeout=15000)
            filtered=page.evaluate(SNAP)
            assert filtered and [r["href"] for r in filtered]==[url for url in ORDER if url in {r["href"] for r in filtered}]
            verify_attributes(filtered,policy)
            assert not errors, errors
            data={"policy":policy,"profile":profile,"viewport":viewport,"initial":initial,"observed":observed,"filtered":[r["href"] for r in filtered],"errors":errors,"firstImageTiming":timing}
            (OUT/(policy+"-"+profile+".json")).write_text(json.dumps(data,indent=2))
            print("FIXED_BROWSER",json.dumps({"policy":policy,"profile":profile,"viewport":viewport,"cards":len(observed),"filtered":len(filtered),"firstThree":[{"href":r["href"],"width":r.get("fileWidth"),"bytes":r.get("fileBytes"),"required":r.get("requiredWidth"),"selected":r["selected"]} for r in observed[:3]]}),flush=True)
            context.close()
            browser.close()
