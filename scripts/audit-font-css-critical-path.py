#!/usr/bin/env python3
"""Check whole-page Newsreader italic use and real font requests, before/after removal."""
import argparse
import json
import mimetypes
import re
import threading
import xml.etree.ElementTree as ET
from collections import Counter
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit

from playwright.sync_api import sync_playwright

ROOT = Path(".output/public").resolve()
OUT = Path("font-css-report")
ORIGIN = "https://www.israel-taxi.com"
NORMAL = ("instrument-sans-latin-wght-normal", "newsreader-latin-400", "newsreader-latin-600")
ITALIC = "newsreader-latin-400-italic"
PROFILES = (("mobile", 390, 844, 3), ("desktop", 1440, 900, 1))
SCAN = """() => {
  const rows = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let node;
  while ((node = walker.nextNode())) {
    const text = node.textContent.trim(), el = node.parentElement;
    if (!text || !el || el.closest('script,style,noscript,template,[hidden],.sr-only')) continue;
    const css = getComputedStyle(el);
    if (css.visibility !== 'visible' || css.display === 'none') continue;
    const family = css.fontFamily.split(',')[0].replace(/["']/g,'').trim().toLowerCase();
    if (family !== 'newsreader' || !/^(italic|oblique)/.test(css.fontStyle)) continue;
    const range = document.createRange(); range.selectNodeContents(node);
    const rects = Array.from(range.getClientRects()).filter(r => r.width>0 && r.height>0);
    if (!rects.length) continue;
    if (el.checkVisibility && !el.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})) continue;
    const link = el.closest('a');
    const logo = Boolean(link?.querySelector('[data-testid="wordmark-byline"]')) && ['i','&'].includes(text);
    rows.push({text:text.slice(0,160),characters:text.length,tag:el.tagName,
      className:String(el.className).slice(0,180),weight:css.fontWeight,style:css.fontStyle,
      logo,above:rects.some(r=>r.bottom>0 && r.top<innerHeight && r.right>0 && r.left<innerWidth)});
  }
  return rows;
}"""
LOGO = """() => {
  const byline = document.querySelector('[data-testid="wordmark-byline"]');
  const link = byline?.closest('a');
  if(!link) return null;
  const glyphs = [...link.querySelectorAll('span')].filter(e=>e.children.length===0 && ['i','&'].includes(e.textContent.trim()));
  const box = link.getBoundingClientRect();
  const title = byline.previousElementSibling;
  return {text:link.textContent.replace(/\\s+/g,' ').trim(),width:box.width,height:box.height,
    title:title?.textContent.replace(/\\s+/g,' ').trim(),titleStyle:title && getComputedStyle(title).fontStyle,
    glyphs:glyphs.map(e=>({text:e.textContent.trim(),style:getComputedStyle(e).fontStyle,
      family:getComputedStyle(e).fontFamily}))};
}"""


def font_name(url):
    name = Path(urlsplit(url).path).name
    for face in (ITALIC, *NORMAL):
        if name == face + ".woff2" or re.fullmatch(re.escape(face) + r"-[^/]+\.woff2", name):
            return face
    return None


def exported_fonts():
    return sorted("/" + str(p.relative_to(ROOT)) for p in ROOT.rglob("*")
                  if p.is_file() and p.suffix.lower() in (".woff2", ".woff", ".ttf", ".otf"))


class StaticHandler(BaseHTTPRequestHandler):
    def log_message(self, *_):
        pass

    def do_GET(self):
        try:
            path = (ROOT / unquote(urlsplit(self.path).path).lstrip("/")).resolve()
            if not path.is_relative_to(ROOT):
                self.send_error(404)
                return
            if path.is_dir():
                path = path / "index.html"
            if not path.is_file():
                self.send_error(404)
                return
            data = path.read_bytes()
            if path.suffix == ".html":
                data = data.replace(ORIGIN.encode(), self.server.origin.encode())
        except (OSError, ValueError):
            self.send_error(404)
            return
        mime = "text/javascript" if path.suffix in (".js", ".mjs") else (
            mimetypes.guess_type(path.name)[0] or "application/octet-stream")
        self.send_response(200)
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        try:
            self.wfile.write(data)
        except (BrokenPipeError, ConnectionResetError):
            pass


def guard(route, origin):
    req = route.request
    if req.url.startswith(origin + "/") and req.method == "GET" and not urlsplit(req.url).path.startswith("/api/"):
        route.continue_()
    else:
        route.abort()


def measure(browser, origin, path, profile, variant):
    label,w,h,dpr = profile
    context = browser.new_context(viewport={"width":w,"height":h}, device_scale_factor=dpr,
                                  is_mobile=label=="mobile",has_touch=label=="mobile",
                                  service_workers="block",reduced_motion="reduce")
    context.route("**/*",lambda route:guard(route,origin))
    page = context.new_page()
    requested, responses, failed = [], {}, []
    def is_font(req):
        return req.resource_type == "font" or bool(re.search(r"\.(woff2?|ttf|otf)(?:$|\?)", req.url, re.I))
    context.on("request",lambda req:requested.append(req.url) if is_font(req) else None)
    context.on("response",lambda res:responses.update({res.url:res.status}) if is_font(res.request) else None)
    context.on("requestfailed",lambda req:failed.append(req.url) if is_font(req) else None)
    try:
        response = page.goto(origin+path,wait_until="domcontentloaded",timeout=35000)
        if not response or response.status!=200:
            raise RuntimeError("Missing HTTP 200 document")
        page.wait_for_function("document.readyState === 'complete' || document.fonts.status === 'loaded'",timeout=12000)
        page.wait_for_timeout(250)
        first = page.evaluate(SCAN)
        logo = page.evaluate(LOGO)
        initial_requests = sorted(set(requested))
        # Force offscreen content-visibility:auto sections to lay out, without revealing hidden UI.
        page.evaluate("""() => {
          for (const el of document.querySelectorAll('body *')) {
            if (getComputedStyle(el).contentVisibility === 'auto') el.style.contentVisibility = 'visible';
          }
        }""")
        page.evaluate("() => document.fonts.ready")
        page.wait_for_timeout(150)
        whole = page.evaluate(SCAN)
        preloads = page.locator('link[rel=preload][as=font]').evaluate_all("els=>els.map(e=>e.href)")
        faces = page.evaluate("() => [...document.fonts].map(f=>({family:f.family,style:f.style,weight:f.weight,status:f.status}))")
        urls = sorted(set(requested))
        if path == "/":
            # Capture actual wordmark and full initial viewport for review.
            wordmark = page.locator('a').filter(has=page.locator('[data-testid="wordmark-byline"]')).first
            wordmark.screenshot(path=str(OUT/f"wordmark-{variant}-{label}.png"),timeout=10000)
        return dict(page=path,profile=label,logo=logo,initial_italic=first,whole_page_italic=whole,
                    initial_requests=initial_requests,requests=urls,responses=responses,failed=failed,
                    preloads=preloads,faces=faces)
    finally:
        context.close()


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--variant",choices=("baseline","candidate"),required=True)
    parser.add_argument("--font-state", choices=("legacy", "current"),
                        help="Expected font contract, independent of the comparison label")
    args=parser.parse_args()
    variant=args.variant
    legacy=args.font_state=="legacy" if args.font_state else variant=="baseline"
    OUT.mkdir(exist_ok=True)
    paths=sorted({urlsplit(x.text or "").path for x in ET.parse(ROOT/"sitemap.xml").findall(".//{*}loc")
                  if urlsplit(x.text or "").netloc=="www.israel-taxi.com"})
    if not 50<=len(paths)<=250 or "/" not in paths:
        raise RuntimeError("Unexpected sitemap coverage")
    expected=set(NORMAL) | ({ITALIC} if legacy else set())
    exported=exported_fonts()
    hashed=[p for p in exported if p.startswith("/assets/")]
    failures=[]
    if set(map(font_name,hashed))!=expected or len(hashed)!=len(expected):
        failures.append("Unexpected build-managed font inventory: "+str(hashed))
    if not legacy and any(font_name(p)==ITALIC for p in exported):
        failures.append("Dedicated italic font still present in static export")
    # Files can exist without being requested; assert both inventory and network below.
    rows=[]
    server=ThreadingHTTPServer(("127.0.0.1",0),StaticHandler)
    server.origin=f"http://127.0.0.1:{server.server_port}"
    threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch(headless=True,args=["--disable-background-networking"])
            for profile in PROFILES:
                for index,path in enumerate(paths):
                    try:
                        row=measure(browser,server.origin,path,profile,variant)
                        rows.append(row)
                        label=f"{path} {profile[0]}"
                        actual=set(map(font_name,row["requests"]))
                        if actual!=expected or len(row["requests"])!=len(expected):
                            failures.append(f"{label}: unexpected requests {row['requests']}")
                        if any(row["responses"].get(u)!=200 for u in row["requests"]) or row["failed"]:
                            failures.append(f"{label}: unsuccessful font response")
                        if set(map(font_name,row["preloads"]))!=set(NORMAL) or len(row["preloads"])!=3:
                            failures.append(f"{label}: unexpected font preload inventory")
                        other=[x for x in row["whole_page_italic"] if not x["logo"]]
                        if other:
                            failures.append(f"{label}: non-wordmark Newsreader italic: {other[:5]}")
                        logo=row["logo"]
                        # The current wordmark no longer wraps the final i in its own span.
                        # Verify the complete title and its remaining styled ampersand instead.
                        expected_glyphs = ["&", "i"] if legacy else ["&"]
                        if not logo or sorted(x["text"] for x in logo["glyphs"]) != expected_glyphs:
                            failures.append(f"{label}: wordmark glyph inventory mismatch")
                        elif any(x["style"] != ("italic" if legacy else "normal") for x in logo["glyphs"]):
                            failures.append(f"{label}: unexpected wordmark style")
                        if not legacy and (not logo or logo["title"] != "Israel Taxi & Travel"
                                           or logo["titleStyle"] != "normal"):
                            failures.append(f"{label}: unexpected current wordmark title or style")
                        if not legacy and any(f["family"].strip('"')=="Newsreader" and f["style"]=="italic" for f in row["faces"]):
                            failures.append(f"{label}: italic font face still defined")
                        print(f"{variant} {profile[0]} {index+1}/{len(paths)} {path}: {len(row['requests'])} fonts, {len(other)} other italic nodes",flush=True)
                    except Exception as exc:
                        failures.append(f"{path} {profile[0]}: {str(exc).splitlines()[0][:250]}")
            browser.close()
    finally:
        server.shutdown()
        server.server_close()
    if len(rows)!=len(paths)*len(PROFILES):
        failures.append("Incomplete page/profile coverage")
    (OUT/"mapping.json").write_text(json.dumps(rows,ensure_ascii=False,indent=2)+"\n")
    (OUT/"failures.json").write_text(json.dumps(failures,ensure_ascii=False,indent=2)+"\n")
    (OUT/"assets.json").write_text(json.dumps(exported,indent=2)+"\n")
    counts=Counter(font_name(u) or u for row in rows for u in row["requests"])
    first_counts=Counter(font_name(u) or u for row in rows for u in row["initial_requests"])
    lines=[f"# Font inventory and whole-page audit: {variant}","",
           f"Expected font contract: {'legacy' if legacy else 'current'}.",
           f"Complete page/profile observations: {len(rows)}/{len(paths)*len(PROFILES)}.",
           f"Build-managed fonts: {len(hashed)}; bytes: {sum((ROOT/p.lstrip('/')).stat().st_size for p in hashed)}.",
           f"Whole-page Newsreader italic nodes outside wordmark: {sum(sum(not x['logo'] for x in r['whole_page_italic']) for r in rows)}.",
           f"Whole-page italic wordmark nodes: {sum(sum(x['logo'] for x in r['whole_page_italic']) for r in rows)}.",
           "Offscreen content-visibility:auto sections were laid out. Closed menus, interactive states and blocked third-party frames are not exhaustively tested.",
           "", "| Font | Initial request observations | Full-page request observations |", "|---|---:|---:|"]
    for face in sorted(counts):
        lines.append(f"| {face} | {first_counts[face]} | {counts[face]} |")
    lines+=["","## Failures"]+([f"- {x}" for x in failures[:50]] if failures else ["None."])
    summary="\n".join(lines)+"\n"
    (OUT/"report.md").write_text(summary)
    print(summary,flush=True)
    if failures:
        raise RuntimeError(f"{len(failures)} audit failures; review the retained report")


if __name__=="__main__":
    main()
