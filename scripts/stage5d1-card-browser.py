#!/usr/bin/env python3
"""Verify card ordering, first-image priority, filtering and responsive selection."""
import json,os,math
from pathlib import Path
from urllib.parse import urlsplit,unquote
from PIL import Image
from playwright.sync_api import sync_playwright

order=os.environ["VITE_STAGE5D1_ORDER"]
policy=os.environ["VITE_STAGE5D1_POLICY"]
out=Path("stage5d1-report")/order/policy
out.mkdir(parents=True,exist_ok=True)
root=Path(".output/public").resolve()
origin="https://www.israel-taxi.com"
snap="""() => Array.from(document.querySelectorAll('[data-testid="guide-directory-card"]')).map(card=>{
 const img=card.querySelector('img'), rect=img?.getBoundingClientRect();
 return {href:card.querySelector('a')?.getAttribute('href'),title:card.querySelector('h2,h3')?.textContent,alt:img?.alt,src:img?.getAttribute('src'),selected:img?.currentSrc,srcset:img?.getAttribute('srcset'),sizes:img?.getAttribute('sizes'),loading:img?.getAttribute('loading'),priority:img?.getAttribute('fetchpriority'),loaded:!!img?.complete&&img.naturalWidth>0,width:rect?.width,height:rect?.height,top:rect?.top};
})"""
def check(rows):
    assert rows,"No guide cards"
    photos=[r for r in rows if r.get("src")]
    assert photos,"No photo cards"
    assert photos[0]["loading"]==("lazy" if policy=="lazy" else "eager"), photos[0]
    assert photos[0].get("priority")==("high" if policy=="high" else None), photos[0]
    assert all(r["loading"]=="lazy" and r.get("priority") is None for r in photos[1:])
    return photos
def enrich(r,dpr):
    u=urlsplit(r.get("selected") or "")
    if u.netloc=="www.israel-taxi.com":
        path=(root/unquote(u.path).lstrip("/")).resolve()
        if path.is_relative_to(root) and path.is_file():
            with Image.open(path) as im:
                w,h=im.size
                ratio=w/h
            r.update(fileWidth=w,fileHeight=h,fileBytes=path.stat().st_size,requiredWidth=math.ceil(max(r["width"],r["height"]*ratio)*dpr))
    return r
with sync_playwright() as p:
    browser=p.chromium.launch(headless=True,args=["--no-proxy-server","--host-resolver-rules=MAP www.israel-taxi.com 127.0.0.1:8443, MAP * ~NOTFOUND, EXCLUDE localhost"])
    for name,w,h,dpr in [("mobile-2x",390,844,2),("mobile-3x",390,844,3),("desktop-1x",1440,900,1),("desktop-2x",1440,900,2)]:
        context=browser.new_context(ignore_https_errors=True,viewport={"width":w,"height":h},device_scale_factor=dpr,is_mobile=name.startswith("mobile"),has_touch=name.startswith("mobile"),service_workers="block")
        page=context.new_page()
        errors=[]
        page.on("pageerror",lambda e:errors.append(str(e)))
        response=page.goto(origin+"/travel-blog/",wait_until="load",timeout=30000)
        assert response.status==200 and response.headers.get("x-stage5d1-local")=="true","Not the local experiment server"
        page.wait_for_timeout(800)
        rows=page.evaluate(snap)
        photos=check(rows)
        initial=[enrich(r,dpr) for r in photos]
        # Scroll card-by-card to verify all selected images, including those below the fold.
        cards=page.locator('[data-testid="guide-directory-card"]')
        observed=[]
        for i in range(cards.count()):
            card=cards.nth(i)
            img=card.locator("img")
            if not img.count():continue
            card.scroll_into_view_if_needed(timeout=10000)
            img.evaluate("(img) => img.decode().catch(()=>{})")
            r=page.evaluate(snap)[i]
            assert r["loaded"],r
            observed.append(enrich(r,dpr))
        page.evaluate("window.scrollTo(0,0)")
        page.screenshot(path=str(out/(name+".png")))
        # Exercise a different category through the actual client-side filter.
        links=page.locator('a[href*="/travel-blog/?topic="]')
        assert links.count()>0,"No topic filters"
        target=links.first.get_attribute("href")
        links.first.click()
        page.wait_for_url("**"+target,timeout=15000)
        page.wait_for_function("(count) => document.querySelectorAll('[data-testid=guide-directory-card]').length < count",arg=len(rows),timeout=15000)
        filtered=page.evaluate(snap)
        check(filtered)
        assert len(filtered)<len(rows),"Filter did not change result"
        # Browser errors are retained, not silently hidden; third-party traffic is blocked.
        data=dict(order=order,policy=policy,profile=name,count=len(rows),first=photos[0]["title"],initial=initial,observed=observed,filteredFirst=filtered[0]["title"],filteredCount=len(filtered),pageErrors=errors)
        (out/(name+".json")).write_text(json.dumps(data,indent=2))
        print("CARD_BROWSER",json.dumps({k:v for k,v in data.items() if k not in ("initial","observed")}),flush=True)
        context.close()
    browser.close()
