#!/usr/bin/env python3
"""Read-only font discovery and critical-path diagnostics in an isolated static build."""
import csv
import gzip
import json
import mimetypes
import re
import statistics
import threading
import xml.etree.ElementTree as ET
from collections import Counter, defaultdict
from functools import lru_cache
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit

from playwright.sync_api import sync_playwright

ROOT = Path(".output/public").resolve()
OUT = Path("font-css-report")
CANONICAL = "https://www.israel-taxi.com"
PROFILES = (("mobile", 390, 844, 3), ("desktop", 1440, 900, 1))
FACES = ("instrument-sans", "newsreader-latin-400", "newsreader-latin-600", "newsreader-latin-400-italic")
INIT = """() => {
  window.__fontAudit = {fcp:null,lcp:null,cls:0,shifts:[]};
  for (const [type, handler] of [
    ['paint', e => {if(e.name==='first-contentful-paint') window.__fontAudit.fcp=e.startTime}],
    ['largest-contentful-paint', e => {window.__fontAudit.lcp={time:e.startTime,tag:e.element?.tagName, url:e.url||'',text:e.element?.textContent?.trim().slice(0,100)||''}}],
    ['layout-shift', e => {if(!e.hadRecentInput) window.__fontAudit.shifts.push({time:e.startTime,value:e.value})}]
  ]) {
    try {new PerformanceObserver(list=>list.getEntries().forEach(handler)).observe({type,buffered:true})}catch{}
  }
}"""
SNAPSHOT = """() => {
  const faces = {};
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let node;
  while ((node = walker.nextNode())) {
    const text = node.textContent.trim();
    const el = node.parentElement;
    if (!text || !el || el.closest('script,style,noscript,template,[hidden]')) continue;
    const css = getComputedStyle(el);
    if (css.visibility !== 'visible' || css.display === 'none' || Number(css.opacity) === 0) continue;
    const first = css.fontFamily.split(',')[0].replace(/["']/g,'').trim().toLowerCase();
    if (!['newsreader','instrument sans'].includes(first)) continue;
    const range = document.createRange(); range.selectNodeContents(node);
    if (!Array.from(range.getClientRects()).some(r => r.width>0 && r.height>0 &&
      r.bottom>0 && r.top<innerHeight && r.right>0 && r.left<innerWidth)) continue;
    const face = first === 'instrument sans' ? 'instrument-sans' :
      css.fontStyle === 'italic' ? 'newsreader-latin-400-italic' :
      Number(css.fontWeight)>=500 ? 'newsreader-latin-600' : 'newsreader-latin-400';
    const item = faces[face] ||= {nodes:0,characters:0,examples:[]};
    item.nodes++;item.characters+=text.length;
    if(item.examples.length<5) item.examples.push({tag:el.tagName,text:text.slice(0,100),weight:css.fontWeight,style:css.fontStyle});
  }
  const preloads = [...document.querySelectorAll('link[rel=preload][as=font]')].map(e=>({
    href:e.href,type:e.type,crossorigin:e.getAttribute('crossorigin')
  }));
  const fonts = [...document.fonts].map(f=>({family:f.family,style:f.style,weight:f.weight,status:f.status,display:f.display}));
  const resources = performance.getEntriesByType('resource').filter(e=>/\\.woff2(?:$|\\?)|\\.css(?:$|\\?)/i.test(e.name)).map(e=>({
    url:e.name,initiator:e.initiatorType,start:Math.round(e.startTime),end:Math.round(e.responseEnd),
    transfer:e.transferSize,encoded:e.encodedBodySize,decoded:e.decodedBodySize
  }));
  const state = window.__fontAudit || {};
  let max=0,sum=0,start=0,last=0;
  for(const shift of state.shifts||[]){
    if(!sum||shift.time-last>1000||shift.time-start>5000){sum=shift.value;start=shift.time;}
    else sum+=shift.value;
    last=shift.time;max=Math.max(max,sum);
  }
  const navigation=performance.getEntriesByType('navigation')[0];
  return {faces,preloads,fonts,resources,metrics:{fcp:state.fcp??null,lcp:state.lcp??null,cls:max,
    ttfb:navigation?.responseStart??null,dcl:navigation?.domContentLoadedEventEnd??null}};
}"""


def face_name(url):
    name = Path(urlsplit(url).path).name
    for face in sorted(FACES, key=len, reverse=True):
        if name.startswith(face + "-") and name.endswith(".woff2"):
            return face
    return None


def asset_map():
    result = {}
    for path in (ROOT / "assets").glob("*.woff2"):
        face = face_name(path.name)
        if face:
            if face in result:
                raise RuntimeError("Ambiguous exported font: " + face)
            result[face] = "/assets/" + path.name
    if set(result) != set(FACES):
        raise RuntimeError("Expected four exported font faces")
    return result


@lru_cache(maxsize=64)
def encoded_text(path, local_origin, variant, italic):
    data = Path(path).read_bytes()
    if path.endswith(".html"):
        text = data.decode("utf-8").replace(CANONICAL, local_origin)
        if variant:
            hint = f'<link rel="preload" href="{italic}" as="font" type="font/woff2" crossorigin="anonymous">'
            text, count = re.subn(r"<head(?:\s[^>]*)?>", lambda m: m.group(0)+hint, text, count=1)
            if count != 1:
                raise RuntimeError("Cannot inject experimental preload")
        data = text.encode("utf-8")
    return data, gzip.compress(data, compresslevel=5, mtime=0)


class StaticHandler(BaseHTTPRequestHandler):
    def log_message(self, *_):
        pass

    def do_GET(self):
        parsed = urlsplit(self.path)
        relative = unquote(parsed.path).lstrip("/")
        path = (ROOT / relative).resolve()
        if not path.is_relative_to(ROOT) or parsed.path.startswith("/api/"):
            self.send_error(404)
            return
        if path.is_dir():
            path = path / "index.html"
        if not path.is_file():
            self.send_error(404)
            return
        mime = mimetypes.guess_type(path.name)[0] or "application/octet-stream"
        if path.suffix in (".js", ".mjs"):
            mime = "text/javascript"
        compressed = path.suffix in (".html", ".css", ".js", ".mjs", ".json", ".svg", ".xml")
        if compressed:
            data, zipped = encoded_text(str(path), self.server.origin,
                                        parsed.query == "font_audit=italic", self.server.italic)
        else:
            data = path.read_bytes()
            zipped = None
        use_gzip = zipped is not None and "gzip" in self.headers.get("Accept-Encoding", "")
        payload = zipped if use_gzip else data
        self.send_response(200)
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(len(payload)))
        self.send_header("Cache-Control", "no-store")
        if use_gzip:
            self.send_header("Content-Encoding", "gzip")
        self.end_headers()
        try:
            self.wfile.write(payload)
        except (BrokenPipeError, ConnectionResetError):
            pass


def network_guard(route, origin):
    url = route.request.url
    if url.startswith(origin + "/") and route.request.method in ("GET", "HEAD"):
        if urlsplit(url).path.startswith("/api/"):
            route.abort()
        else:
            route.continue_()
    else:
        route.abort()


def coverage_summary(cdp, sheets):
    result = cdp.send("CSS.stopRuleUsageTracking")["ruleUsage"]
    groups = defaultdict(list)
    for rule in result:
        if rule["used"]:
            groups[rule["styleSheetId"]].append((rule["startOffset"], rule["endOffset"]))
    rows = []
    for sid, meta in sheets.items():
        if not urlsplit(meta.get("sourceURL", "")).path.endswith(".css"):
            continue
        try:
            text = cdp.send("CSS.getStyleSheetText", {"styleSheetId": sid})["text"]
        except Exception:
            continue
        spans = sorted(groups.get(sid, []))
        merged = []
        for start,end in spans:
            if merged and start <= merged[-1][1]:
                merged[-1][1] = max(merged[-1][1],end)
            else:
                merged.append([start,end])
        used = sum(end-start for start,end in merged)
        rows.append({"url":meta["sourceURL"],"characters":len(text),"used_rule_characters":used,
                     "unobserved_characters":max(0,len(text)-used)})
    return rows


def measure(browser, origin, path, profile, variant=False, throttled=False):
    label,w,h,dpr = profile
    context = browser.new_context(viewport={"width":w,"height":h},device_scale_factor=dpr,
                                  is_mobile=label=="mobile",has_touch=label=="mobile",
                                  reduced_motion="reduce",service_workers="block")
    context.route("**/*",lambda route: network_guard(route,origin))
    context.add_init_script("(" + INIT + ")()")
    page = context.new_page()
    cdp = context.new_cdp_session(page)
    requests, sheets = [], {}
    try:
        cdp.send("Network.enable")
        cdp.send("Network.setCacheDisabled",{"cacheDisabled":True})
        cdp.on("Network.requestWillBeSent", lambda e: requests.append({
            "url":e["request"]["url"],"type":e.get("type",""),
            "initiator":e.get("initiator",{}).get("type",""),
            "initiator_url":e.get("initiator",{}).get("url",""),
            "priority":e["request"].get("initialPriority",""),
            "timestamp":e["timestamp"]
        }) if re.search(r"\.(woff2|css)(?:$|\?)",e["request"]["url"],re.I) else None)
        if throttled:
            cdp.send("Network.emulateNetworkConditions",{
                "offline":False,"latency":150 if label=="mobile" else 40,
                "downloadThroughput":200000 if label=="mobile" else 1250000,
                "uploadThroughput":93750 if label=="mobile" else 500000,
                "connectionType":"cellular4g" if label=="mobile" else "wifi"
            })
            if label=="mobile":
                cdp.send("Emulation.setCPUThrottlingRate",{"rate":4})
            cdp.send("DOM.enable")
            cdp.on("CSS.styleSheetAdded",lambda e:sheets.update({e["header"]["styleSheetId"]:e["header"]}))
            cdp.send("CSS.enable")
            cdp.send("CSS.startRuleUsageTracking")
        response = page.goto(origin+path+("?font_audit=italic" if variant else ""),
                             wait_until="domcontentloaded",timeout=35000)
        if not response or response.status!=200:
            raise RuntimeError("Page response was not HTTP 200")
        page.wait_for_function("document.readyState === 'complete' || document.fonts.status === 'loaded'",timeout=12000)
        # Fixed observation window: no scrolling or clicking. A/B timing is not a PSI score.
        page.wait_for_timeout(4000 if throttled else 200)
        snapshot = page.evaluate(SNAPSHOT)
        snapshot.update(page=path,profile=label,variant="italic-preload" if variant else "baseline",
                        requests=requests,css_coverage=coverage_summary(cdp,sheets) if throttled else [])
        return snapshot
    finally:
        context.close()


def write_results(mapping, trials, errors, paths, assets):
    OUT.mkdir(exist_ok=True)
    for filename,data in (("mapping.json",mapping),("trials.json",trials),("errors.json",errors),("assets.json",assets)):
        (OUT/filename).write_text(json.dumps(data,ensure_ascii=False,indent=2)+"\n")
    lines=["# Font and CSS Critical Path Audit","",
           f"Sitemap pages: {len(paths)}; successful first-viewport observations: {len(mapping)}/{len(paths)*len(PROFILES)}.",
           "Local static production export only. No live requests or production configuration changes.",
           "Computed font family/style and visible text geometry indicate requested faces, not proof of actual glyph rendering.",
           "A/B uses fresh browser contexts, synthetic CDP throttling and a fixed observation window; not PSI or field data.",
           "CSS coverage is rule usage during this window only; unobserved rules are not safe-to-delete CSS.",
           "", "## Exported faces and baseline preload coverage",
           "| Face | Bytes | Preloaded observations | Requested above fold | Requested over network |",
           "|---|---:|---:|---:|---:|"]
    for face,url in assets.items():
        pre=sum(any(face_name(p["href"])==face for p in r["preloads"]) for r in mapping)
        visible=sum(face in r["faces"] for r in mapping)
        requested=sum(any(face_name(q["url"])==face for q in r["requests"]) for r in mapping)
        lines.append(f"| {face} | {(ROOT/url.lstrip('/')).stat().st_size} | {pre} | {visible} | {requested} |")
    lines+=["","## Pages requesting italic above the fold"]
    italic_rows=[r for r in mapping if "newsreader-latin-400-italic" in r["faces"]]
    lines += [f"- {r['page']} ({r['profile']}): {r['faces']['newsreader-latin-400-italic']['characters']} characters"
              for r in italic_rows] or ["None observed."]
    lines+=["","## A/B medians (milliseconds unless CLS)","",
            "| Page/profile | Variant | n | FCP | LCP observed | CLS | Italic start | Italic end |",
            "|---|---|---:|---:|---:|---:|---:|---:|"]
    groups=defaultdict(list)
    for r in trials:
        groups[(r["page"],r["profile"],r["variant"])].append(r)
    def median(values):
        values=[v for v in values if isinstance(v,(int,float))]
        return f"{statistics.median(values):.3f}" if values else "n/a"
    for (path,profile,variant),group in sorted(groups.items()):
        fonts=[q for r in group for q in r["resources"] if face_name(q["url"])=="newsreader-latin-400-italic"]
        lines.append(f"| {path} {profile} | {variant} | {len(group)} | "
                     f"{median([r['metrics']['fcp'] for r in group])} | "
                     f"{median([(r['metrics']['lcp'] or {}).get('time') for r in group])} | "
                     f"{median([r['metrics']['cls'] for r in group])} | "
                     f"{median([q['start'] for q in fonts])} | {median([q['end'] for q in fonts])} |")
    lines+=["","## Homepage CSS initial-window coverage"]
    for r in trials:
        if r["page"]=="/" and r["variant"]=="baseline" and r.get("repeat")==1:
            for s in r["css_coverage"]:
                lines.append(f"- {r['profile']}: {urlsplit(s['url']).path} — used-rule characters "
                             f"{s['used_rule_characters']}/{s['characters']}.")
    lines+=["","## Errors / incomplete observations"]
    lines += [f"- {e['page']} {e['profile']} {e['phase']}: {e['error']}" for e in errors] or ["None."]
    summary="\n".join(lines)+"\n"
    (OUT/"report.md").write_text(summary)
    print(summary,flush=True)


def main():
    assets=asset_map()
    urls=[urlsplit(x.text or "") for x in ET.parse(ROOT/"sitemap.xml").findall(".//{*}loc")]
    paths=sorted({u.path for u in urls if u.scheme=="https" and u.netloc=="www.israel-taxi.com"})
    if len(paths)!=len(urls) or not 50<=len(paths)<=250 or "/" not in paths:
        raise RuntimeError("Unexpected sitemap coverage")
    server=ThreadingHTTPServer(("127.0.0.1",0),StaticHandler)
    server.origin=f"http://127.0.0.1:{server.server_port}"
    server.italic=assets["newsreader-latin-400-italic"]
    threading.Thread(target=server.serve_forever,daemon=True).start()
    mapping,trials,errors=[],[],[]
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch(headless=True,args=["--disable-background-networking"])
            for profile in PROFILES:
                for index,path in enumerate(paths):
                    try:
                        mapping.append(measure(browser,server.origin,path,profile))
                        print(f"map {profile[0]} {index+1}/{len(paths)} {path} ok",flush=True)
                    except Exception as exc:
                        errors.append({"page":path,"profile":profile[0],"phase":"map","error":str(exc).splitlines()[0][:250]})
                        print(f"map {profile[0]} {path} error",flush=True)
            # Homepage in both profiles; up to two other mobile pages with visible italic,
            # and one mobile control without visible italic.
            mobile=[r for r in mapping if r["profile"]=="mobile" and r["page"]!="/"]
            ranked=sorted((r for r in mobile if "newsreader-latin-400-italic" in r["faces"]),
                          key=lambda r:r["faces"]["newsreader-latin-400-italic"]["characters"],reverse=True)
            controls=[r for r in mobile if "newsreader-latin-400-italic" not in r["faces"]]
            cases=[("/",PROFILES[0]),("/",PROFILES[1])]+[(r["page"],PROFILES[0]) for r in ranked[:2]]
            if controls:
                cases.append((controls[0]["page"],PROFILES[0]))
            for path,profile in cases:
                for repeat in (1,2,3):
                    for variant in ((False,True) if repeat%2 else (True,False)):
                        try:
                            row=measure(browser,server.origin,path,profile,variant,True)
                            row["repeat"]=repeat
                            trials.append(row)
                            print(f"trial {path} {profile[0]} {row['variant']} {repeat} ok",flush=True)
                        except Exception as exc:
                            errors.append({"page":path,"profile":profile[0],"phase":"trial","error":str(exc).splitlines()[0][:250]})
            browser.close()
    finally:
        server.shutdown()
        server.server_close()
        write_results(mapping,trials,errors,paths,assets)
    if not mapping or not trials:
        raise RuntimeError("No usable mapping or A/B observations")


if __name__=="__main__":
    main()
