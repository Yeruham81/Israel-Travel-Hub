#!/usr/bin/env python3
"""Extract a conservative, ordered CSSOM subset for the initial viewport.
Only the disposable lab export is edited. Never deploy this script's output.
"""
import gzip
import json
import re
import shutil
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

VARIANTS = Path("/tmp/homepage-js-css-variants")
OUT = Path("css-critical-path-report")
ACTIVE = Path("/tmp/homepage-js-css-active")
URL = "https://www.israel-taxi.com/"
BASE = VARIANTS / "baseline"
CANDIDATE = VARIANTS / "candidate"
PROFILES = [(360,800,True),(390,844,True),(430,932,True),(768,1024,True),
            (1024,768,False),(1440,900,False),(1920,1080,False)]
FLAGS = ["--no-sandbox","--disable-dev-shm-usage","--ignore-certificate-errors",
         "--no-proxy-server","--disable-quic",
         "--host-resolver-rules=MAP www.israel-taxi.com 127.0.0.1:8443, MAP * ~NOTFOUND, EXCLUDE localhost"]
# CSSOM keeps nested grouping rules and cascade layers intact.
# Selectors that cannot safely be classified are kept, not discarded.
COLLECT = """(href) => {
  const sheet = [...document.styleSheets].find(s=>s.href===href);
  if (!sheet) throw Error('Missing stylesheet: '+href);
  const elements = new Set([document.documentElement, document.body]);
  for (const el of document.body.querySelectorAll('*')) {
    const r = el.getBoundingClientRect(), s = getComputedStyle(el);
    if (r.width>0 && r.height>0 && r.bottom>=-4 && r.top<=innerHeight+180 &&
        r.right>=0 && r.left<=innerWidth && s.display!=='none' && s.visibility!=='hidden') {
      for(let p=el;p;p=p.parentElement) elements.add(p);
    }
  }
  // Include descendants of the persistent header and hero, including hidden
  // menu/slide elements. Their state may change before the full sheet arrives.
  for(const root of document.querySelectorAll('header, section[aria-labelledby="home-title"]')) {
    elements.add(root);
    for(const el of root.querySelectorAll('*')) elements.add(el);
  }
  const candidates = [...elements];
  function relevant(sel) {
    if (!sel) return true;
    // CSS nesting, functional pseudo classes, and dynamic states are handled
    // conservatively. Dropping them based on one viewport is unsafe.
    if (sel.includes('&')) return true;
    const relaxed=sel.replace(/::[\\w-]+(?:\\([^)]*\\))?/g,'')
      .replace(/:(?:hover|active|focus-visible|focus-within|focus|visited|link|target)(?![\\w-])/g,'');
    if (!relaxed.trim()) return true;
    try { return candidates.some(e=>e.matches(relaxed)); } catch { return true; }
  }
  function walk(rules,prefix='') {
    return [...rules].map((r,i)=>{
      const id=prefix+i, text=r.cssText, name=r.constructor.name;
      if (name==='CSSStyleRule') {
        return {id,text,keep:relevant(r.selectorText)||Boolean(r.cssRules?.length)};
      }
      if (name==='CSSMediaRule'||name==='CSSSupportsRule'||name==='CSSLayerBlockRule'||
          name==='CSSContainerRule'||name==='CSSScopeRule'||name==='CSSStartingStyleRule') {
        return {id,head:text.slice(0,text.indexOf('{')),children:walk(r.cssRules,id+'.')};
      }
      // Preserve all layer declarations, @property, @font-face, keyframes,
      // and unknown at-rules, including their original order.
      return {id,text,keep:true};
    });
  }
  return {rules:walk(sheet.cssRules),elements:candidates.length};
}"""
# Snapshot every visible above-fold element with stable DOM indexes, computed
# geometry and representative style properties. Ignore timestamps and images
# loading state; capture static SSR state with app JS blocked for both policies.
SNAP = """() => {
  const props=['display','position','visibility','opacity','color','background-color','background-image',
    'font-family','font-size','font-weight','font-style','line-height','letter-spacing','text-align',
    'padding-top','padding-right','padding-bottom','padding-left','margin-top','margin-right',
    'margin-bottom','margin-left','border-radius','border-width','box-shadow','object-fit','object-position',
    'overflow','transform','align-items','justify-content','gap','grid-template-columns'];
  const nodes=[document.documentElement,document.body,...document.body.querySelectorAll('*')];
  const rows={};
  for(let i=0;i<nodes.length;i++) {
    const e=nodes[i], r=e.getBoundingClientRect(), s=getComputedStyle(e);
    if(r.width<=0||r.height<=0||r.bottom<0||r.top>=innerHeight||r.right<0||r.left>=innerWidth||
       s.display==='none'||s.visibility==='hidden') continue;
    rows[i]={tag:e.tagName,rect:[r.x,r.y,r.width,r.height].map(x=>Math.round(x*10)/10),
      style:Object.fromEntries(props.map(p=>[p,s.getPropertyValue(p)]))};
  }
  return rows;
}"""
class Links(HTMLParser):
    def __init__(self):
        super().__init__()
        self.styles=[]
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if tag=="link" and a.get("rel")=="stylesheet":
            self.styles.append((self.get_starttag_text(),a))

def save(name,obj):
    (OUT/name).write_text(json.dumps(obj,indent=2)+"\n")

def size(s):
    b=s.encode()
    return {"raw":len(b),"gzip":len(gzip.compress(b,compresslevel=6,mtime=0))}

def page_for(browser,w,h,mobile,policy,block_full=False):
    ACTIVE.write_text(policy)
    ctx=browser.new_context(viewport={"width":w,"height":h},device_scale_factor=2 if mobile else 1,
        is_mobile=mobile,has_touch=mobile,ignore_https_errors=True,service_workers="block",reduced_motion="reduce")
    page=ctx.new_page()
    def intercept(route):
        path=urlsplit(route.request.url).path
        if route.request.resource_type=="script" or (block_full and path==HREF):
            route.abort()
        else:
            route.continue_()
    page.route("**/*",intercept)
    page.goto(URL,wait_until="load",timeout=60000)
    page.evaluate("document.fonts.ready")
    page.wait_for_timeout(300)
    assert page.locator("h1#home-title").is_visible()
    return ctx,page

def flatten(rules):
    for r in rules:
        if "children" in r:
            yield from flatten(r["children"])
        else:
            yield r

def emit(rules,keep):
    out=[]
    for r in rules:
        if "children" in r:
            body=emit(r["children"],keep)
            # Even empty named layers matter to cascade precedence.
            if body or r["head"].lstrip().startswith("@layer"):
                out.append(r["head"]+"{"+body+"}")
        elif r["id"] in keep:
            out.append(r["text"])
    return "\n".join(out)

OUT.mkdir(exist_ok=True)
html=(BASE/"index.html").read_text()
head,tail=html.split("</head>",1)
p=Links()
p.feed(head)
assert len(p.styles)==1,p.styles
tag,attrs=p.styles[0]
HREF=attrs["href"]
assert HREF.startswith("/assets/") and HREF.endswith(".css")
assert not attrs.get("media") and not attrs.get("disabled")
full=(BASE/HREF.lstrip("/")).read_text()
assert not re.search(r"@import\b|</style",full,re.I)
# Prior full-inline experiment confirmed absolute asset URLs. Fail on a new
# relative URL rather than silently break font/image resolution in an inline sheet.
for m in re.finditer(r"""url\(\s*(["']?)(.*?)\1\s*\)""",full,re.I):
    assert m.group(2).strip().startswith(("/","#","data:","blob:","https:","http:")),m.group(0)
shutil.copytree(BASE,CANDIDATE)
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel="chrome",headless=True,args=FLAGS)
    keep=set()
    tree=None
    baselines={}
    for w,h,mobile in PROFILES:
        ctx,page=page_for(browser,w,h,mobile,"baseline")
        data=page.evaluate(COLLECT,URL.rstrip("/")+HREF)
        if tree is None: tree=data["rules"]
        else:
            assert [(r["id"],r["text"]) for r in flatten(tree)]==[(r["id"],r["text"]) for r in flatten(data["rules"])],"CSSOM changed"
        selected={r["id"] for r in flatten(data["rules"]) if r["keep"]}
        keep.update(selected)
        baselines[(w,h)]=page.evaluate(SNAP)
        page.screenshot(path=str(OUT/f"critical-baseline-{w}.png"),animations="disabled")
        print("CRITICAL_SELECTION",json.dumps({"width":w,"height":h,"elements":data["elements"],"selectedRules":len(selected)}),flush=True)
        ctx.close()
    critical=emit(tree,keep)
    assert critical and not re.search(r"</style",critical,re.I)
    # The link is requested asynchronously at low priority, with a no-JS
    # fallback. This is an audit-only head transform; the app's existing
    # stylesheet ownership remains unchanged.
    async_link='<link rel="stylesheet" href="'+HREF+'" media="print" fetchpriority="low" onload="this.media=\'all\'">'
    replacement='<style data-audit-inline-css="true">'+critical+'</style>'+async_link+'<noscript>'+tag+'</noscript>'
    head=head.replace(tag,"",1)
    pos=re.search(r'<link\b[^>]*rel="modulepreload"[^>]*>',head,re.I)
    assert pos
    changed=head[:pos.start()]+replacement+head[pos.start():]+"</head>"+tail
    (CANDIDATE/"index.html").write_text(changed)
    (OUT/"critical-css.css").write_text(critical)
    assert changed.split("</head>",1)[1]==tail
    summary={"fullCss":size(full),"criticalCss":size(critical),"baselineHtml":size(html),
             "candidateHtml":size(changed),"selectedRules":len(keep),"allRules":len(list(flatten(tree))),
             "targetGzipBytes":6144,"withinTarget":size(critical)["gzip"]<=6144}
    save("critical-css-size.json",summary)
    print("CRITICAL_CSS_SIZE",json.dumps(summary),flush=True)
    results=[]
    for w,h,mobile in PROFILES:
        ctx,page=page_for(browser,w,h,mobile,"candidate",True)
        current=page.evaluate(SNAP)
        original=baselines[(w,h)]
        missing=sorted(set(original)-set(current),key=int)
        extra=sorted(set(current)-set(original),key=int)
        differences=[]
        for k in original.keys()&current.keys():
            a,b=original[k],current[k]
            if a["style"]!=b["style"] or max(abs(x-y) for x,y in zip(a["rect"],b["rect"]))>1:
                differences.append({"index":k,"before":a,"after":b})
        page.screenshot(path=str(OUT/f"critical-only-{w}.png"),animations="disabled")
        ctx.close()
        row={"width":w,"height":h,"baselineElements":len(original),"criticalElements":len(current),
             "missing":missing,"extra":extra,"differences":differences}
        results.append(row)
        print("CRITICAL_VISUAL_PARITY",json.dumps({"width":w,"height":h,"missing":len(missing),"extra":len(extra),"differences":len(differences)}),flush=True)
    browser.close()
    save("critical-visual-parity.json",results)
    # Do not stop performance measurements on an imperfect prototype.
    # Report every difference explicitly; never treat this as deployable.
    print("CRITICAL_VISUAL_COMPLETE",json.dumps({"profiles":len(results),"allExact":all(not(r["missing"] or r["extra"] or r["differences"]) for r in results)}),flush=True)
