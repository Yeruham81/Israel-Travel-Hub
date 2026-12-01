#!/usr/bin/env python3
"""Exercise contact validation and local mocked submission; never send email."""
import json
from pathlib import Path
from playwright.sync_api import sync_playwright

OUT = Path("homepage-lcp-report")
ACTIVE = Path("/tmp/homepage-js-css-active")
URL = "https://www.israel-taxi.com/"
FLAGS = ["--no-sandbox","--disable-dev-shm-usage","--ignore-certificate-errors","--no-proxy-server",
         "--disable-quic","--host-resolver-rules=MAP www.israel-taxi.com 127.0.0.1:8443, MAP * ~NOTFOUND, EXCLUDE localhost"]

def measure(pw, policy, mobile):
    ACTIVE.write_text(policy)
    browser = pw.chromium.launch(channel="chrome", headless=True,args=FLAGS)
    context = browser.new_context(viewport={"width":390 if mobile else 1440,"height":844 if mobile else 900},
                                  device_scale_factor=2 if mobile else 1,is_mobile=mobile,has_touch=mobile,
                                  ignore_https_errors=True,service_workers="block")
    page = context.new_page()
    calls, errors = [], []
    page.on("pageerror",lambda e: errors.append(str(e)))
    def mock(route):
        assert route.request.method == "POST"
        payload = route.request.post_data_json
        calls.append(payload)
        route.fulfill(status=200,json={"accepted":True,"requestId":payload["requestId"]})
    page.route("**/api/quote-request/",mock)
    try:
        response=page.goto(URL,wait_until="load",timeout=60000)
        assert response.headers.get("x-homepage-lab")=="local"
        page.wait_for_timeout(2500)
        # Cookie selection is local and does not enable third-party analytics.
        essential=page.get_by_role("button",name="Accept essential",exact=False)
        if essential.count() and essential.first.is_visible():
            essential.first.click()
        form=page.get_by_role("form",name="Homepage contact message")
        form.scroll_into_view_if_needed()
        submit=form.get_by_role("button",name="Send message",exact=True)
        fields=["name","email","subject","message"]
        snapshot=form.evaluate("""f => [...f.querySelectorAll('input[name=name],input[name=email],input[name=subject],textarea[name=message]')].map(e=>({name:e.name,tag:e.tagName,classes:e.className,type:e.getAttribute('type'),styles:Object.fromEntries(['height','background-color','border-color','border-radius','font-size','padding-top','padding-left','margin-top'].map(p=>[p,getComputedStyle(e).getPropertyValue(p)]))}))""")
        assert len(snapshot)==4
        submit.click()
        form.get_by_role("alert").wait_for(state="visible")
        assert not calls
        values={"name":"Local audit","email":"audit@example.com","subject":"Local test only","message":"This is a local browser test of contact form behavior."}
        for field in fields:
            form.locator('[name="'+field+'"]').fill(values[field])
        form.locator('[name="consent"]').check()
        submit.click()
        form.get_by_text("Thank you for your message",exact=True).wait_for(timeout=15000)
        assert len(calls)==1
        assert calls[0]["request"]=={"kind":"contact","fields":{**values,"consent":True}},calls
        assert calls[0]["sourcePath"]=="/"
        assert not errors,errors
        row={"policy":policy,"mobile":mobile,"fields":snapshot,"validation":True,"mockSubmission":True}
        (OUT/f"contact-{policy}-{mobile}.json").write_text(json.dumps(row,indent=2))
        print("CONTACT_BROWSER",json.dumps(row),flush=True)
        return snapshot
    finally:
        context.close()
        browser.close()

with sync_playwright() as pw:
    for mobile in (True,False):
        a=measure(pw,"baseline",mobile)
        b=measure(pw,"candidate",mobile)
        assert a==b, (a,b)
print("CONTACT_BROWSER_PARITY_COMPLETE",flush=True)
