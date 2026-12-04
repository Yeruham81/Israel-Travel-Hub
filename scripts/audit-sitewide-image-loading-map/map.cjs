const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { JSDOM } = require("jsdom");
const { chromium } = require("playwright");
const origin = process.env.ORIGIN;
const all = JSON.parse(fs.readFileSync("evidence/pages.json", "utf8"));
const pages = all.filter((_, i) => i % 4 === Number(process.env.SHARD));
const root = path.resolve(".output/public");
const rows = [];
// Parse srcset without splitting the comma inside a data URL. Descriptors and
// their original order are retained; browser currentSrc is authoritative.
function srcset(value) {
  const out = [];
  let i = 0;
  const ws = c => /[\t\n\f\r ]/.test(c || "");
  while (i < value.length) {
    while (i < value.length && (ws(value[i]) || value[i] === ",")) i++;
    if (i >= value.length) break;
    const start = i;
    while (i < value.length && !ws(value[i])) i++;
    let url = value.slice(start, i);
    let desc = "";
    if (url.endsWith(",")) url = url.replace(/,+$/, "");
    else {
      const d = i;
      let parens = 0;
      while (i < value.length) {
        if (value[i] === "," && parens === 0) break;
        if (value[i] === "(") parens++;
        if (value[i] === ")") parens--;
        i++;
      }
      desc = value.slice(d, i).trim();
      if (value[i] === ",") i++;
    }
    if (url) out.push({ url, desc });
  }
  return out;
}
assert.equal(srcset("data:image/webp;base64,AAAA 240w, /x.webp 755w").length, 2);
assert.equal(srcset("/x.webp 240w, /y.webp 755w")[1].url, "/y.webp");
function inlineBytes(u) {
  if (!u || !u.startsWith("data:")) return 0;
  const i = u.indexOf(",");
  if (i < 0) return 0;
  return /;base64$/i.test(u.slice(0, i)) ? Buffer.from(u.slice(i + 1), "base64").length : Buffer.byteLength(u.slice(i + 1));
}
function safe(u) {
  if (!u) return null;
  return u.startsWith("data:") ? "data:image (" + inlineBytes(u) + " decoded bytes)" : u;
}
function setInfo(value) {
  return srcset(value || "").map(c => ({url:c.url,desc:c.desc,inlineBytes:inlineBytes(c.url)}));
}
function describe(el, index, dom) {
  const pic = el.closest("picture");
  const src = el.getAttribute("src") || "";
  const sets = setInfo(el.getAttribute("srcset"));
  const sources = pic ? [...pic.querySelectorAll("source")].map(s => ({
    media:s.getAttribute("media") || "",type:s.getAttribute("type") || "",
    sizes:s.getAttribute("sizes") || "",set:setInfo(s.getAttribute("srcset"))
  })) : [];
  const hero = Boolean(el.closest('[data-testid="guide-hero-media"]'));
  const card = Boolean(el.closest('[data-testid="guide-directory-card"]'));
  const carousel = Boolean(el.closest('[aria-roledescription="carousel"]'));
  return {index,alt:el.getAttribute("alt") || "",src,sets,sources,hero,card,carousel,
    offset:dom?.nodeLocation(el)?.startOffset ?? null,loading:el.getAttribute("loading") || "default",
    priority:el.getAttribute("fetchpriority") || "auto",sizes:el.getAttribute("sizes") || "",
    width:el.getAttribute("width"),height:el.getAttribute("height"),decoding:el.getAttribute("decoding") || "auto"};
}
function candidates(i) {return [i.src,...i.sets.map(c=>c.url),...i.sources.flatMap(s=>s.set.map(c=>c.url))].filter(Boolean);}
function mechanism(i) {
  if (!i) return "unmatched";
  if (i.sources.length) return "picture";
  if (i.sets.length) return "srcset";
  if (i.src.startsWith("data:")) return "inline-src";
  return "single-src";
}
function cleanImage(i) {
  if (!i) return null;
  return {...i,src:safe(i.src),sets:i.sets.map(c=>({...c,url:safe(c.url)})),sources:i.sources.map(s=>({...s,set:s.set.map(c=>({...c,url:safe(c.url)}))}))};
}
function resolve(u) {
  if (!u) return "";
  try{return new URL(u,origin).href;}catch{return u;}
}
function fileSize(u) {
  if (!u || u.startsWith("data:")) return null;
  const url = new URL(u,origin);
  if (url.origin!==origin) return null;
  try {return fs.statSync(path.join(root,decodeURIComponent(url.pathname))).size;}catch{return null;}
}
function staticPage(p) {
  const html=fs.readFileSync(path.join(root,p,"index.html"),"utf8");
  const dom=new JSDOM(html,{includeNodeLocations:true});
  try {
    const d=dom.window.document;
    const imgs=[...d.querySelectorAll("img")].map((i,n)=>describe(i,n,dom));
    const firstModule=dom.nodeLocation(d.head.querySelector('link[rel="modulepreload"]') || d.head)?.startOffset ?? null;
    const hints=[...d.head.querySelectorAll('link[rel="preload"][as="image"]')].map(l=>({
      href:l.getAttribute("href")||"",set:setInfo(l.getAttribute("imagesrcset")),sizes:l.getAttribute("imagesizes")||"",
      media:l.getAttribute("media")||"",priority:l.getAttribute("fetchpriority")||"auto",
      offset:dom.nodeLocation(l)?.startOffset??null
    }));
    const hero=imgs.find(i=>i.hero)|| (p==="/travel-blog/"?imgs.find(i=>i.card):p==="/"?imgs.find(i=>i.carousel):null);
    return {imgs,hints,hero,firstModule,htmlBytes:Buffer.byteLength(html),h1:d.querySelector("h1")?.textContent||""};
  } finally {dom.window.close();}
}
function cleanHint(h){return {...h,href:safe(h.href),set:h.set.map(c=>({...c,url:safe(c.url)}))};}
function matchImage(imgs,lcp){
  if(lcp?.tag!=="IMG"||!lcp.selected)return null;
  const matches=imgs.filter(i=>candidates(i).some(u=>resolve(u)===resolve(lcp.selected)));
  return matches.find(i=>i.alt===lcp.alt)||matches[0]||null;
}
function matchesHint(h,u){return !!u && [h.href,...h.set.map(c=>c.url)].some(x=>x&&resolve(x)===resolve(u));}
function sameSet(a,b){return a.length===b.length && a.every((c,i)=>c.url===b[i].url&&c.desc===b[i].desc);}
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,args:["--no-sandbox"],headless:true});
  try{
    for(const p of pages){
      const row={path:p,group:p==="/"?"home":p.split("/")[1],status:"failed"};
      let ctx;
      try{
        const st=staticPage(p);
        assert(st.h1,p+" missing static H1");
        ctx=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true,serviceWorkers:"block"});
        const page=await ctx.newPage(), errors=[],requests=[],ids=new Map();
        await ctx.route("**/*",r=>{
          const u=new URL(r.request().url());
          if(u.origin!==origin||u.pathname.startsWith("/api/")||!["GET","HEAD"].includes(r.request().method()))return r.abort();
          return r.continue();
        });
        page.on("pageerror",e=>errors.push(String(e)));
        const cdp=await ctx.newCDPSession(page);
        await cdp.send("Network.enable");
        await cdp.send("Network.setCacheDisabled",{cacheDisabled:true});
        await cdp.send("Emulation.setCPUThrottlingRate",{rate:4});
        await cdp.send("Network.emulateNetworkConditions",{offline:false,latency:150,downloadThroughput:200000,uploadThroughput:93750});
        cdp.on("Network.requestWillBeSent",e=>{
          if(!e.request.url.startsWith(origin+"/"))return;
          const r={url:e.request.url,type:e.type,priority:e.request.initialPriority,start:e.timestamp,initiator:e.initiator?.type};
          ids.set(e.requestId,r);requests.push(r);
        });
        cdp.on("Network.resourceChangedPriority",e=>{const r=ids.get(e.requestId);if(r)r.finalPriority=e.newPriority;});
        cdp.on("Network.loadingFinished",e=>{const r=ids.get(e.requestId);if(r){r.end=e.timestamp;r.wireBytes=e.encodedDataLength;}});
        await page.addInitScript(()=>{
          window.__imageAudit=[];
          new PerformanceObserver(list=>{for(const e of list.getEntries()){
            const el=e.element;
            window.__imageAudit.push({time:e.startTime,tag:el?.tagName,url:e.url||"",selected:el?.currentSrc||e.url||"",alt:el?.alt||"",loading:el?.getAttribute("loading"),priority:el?.getAttribute("fetchpriority"),text:el?.tagName==="IMG"?"":el?.textContent?.trim().slice(0,120)});
          }}).observe({type:"largest-contentful-paint",buffered:true});
        });
        const resp=await page.goto(origin+p,{waitUntil:"domcontentloaded",timeout:90000});
        assert.equal(resp?.status(),200,p);
        assert.equal(page.url(),origin+p);
        await page.waitForFunction(()=>performance.now()>=15000,{},{timeout:35000});
        const data=await page.evaluate(media=>({
          lcp:window.__imageAudit,resources:performance.getEntriesByType("resource").map(e=>e.toJSON()),
          nav:performance.getEntriesByType("navigation")[0]?.toJSON(),
          media:Object.fromEntries(media.map(m=>[m,!m||matchMedia(m).matches])),
          visible:[...document.images].filter(i=>{const r=i.getBoundingClientRect();return r.bottom>0&&r.top<innerHeight&&r.width>0;}).map(i=>({alt:i.alt,src:i.currentSrc,loading:i.loading,priority:i.fetchPriority})),
          h1:document.querySelector("h1")?.textContent
        }),[...new Set([...st.hints.map(h=>h.media),...st.imgs.flatMap(i=>i.sources.map(s=>s.media))])]);
        assert(data.lcp.length,p+" missing LCP");
        assert(data.h1,p+" missing H1");
        const lcp=data.lcp.at(-1);
        const i=matchImage(st.imgs,lcp);
        const selected=lcp.selected||lcp.url;
        const matching=st.hints.filter(h=>matchesHint(h,selected));
        const applicable=matching.filter(h=>data.media[h.media]===true);
        const early=applicable.filter(h=>h.offset!==null&&st.firstModule!==null&&h.offset<st.firstModule);
        const exact=applicable.some(h=>i&&(!h.set.length||sameSet(h.set,i.sets)&&h.sizes===i.sizes||i.sources.some(s=>data.media[s.media]&&sameSet(h.set,s.set)&&h.sizes===s.sizes)));
        const preloadStatus=!selected?"not-image":!applicable.length?(matching.length?"media-mismatch":"missing"):early.some(h=>h.priority==="high")?"early-high":early.length?"early-not-high":"late";
        const res=data.resources.find(r=>r.name===lcp.url);
        const lcpRequests=requests.filter(r=>r.url===lcp.url);
        const inlineImgs=st.imgs.filter(i=>candidates(i).some(u=>u.startsWith("data:")));
        const inlineSet=st.imgs.filter(i=>[...i.sets,...i.sources.flatMap(s=>s.set)].some(c=>c.inlineBytes>0));
        const flags=[];
        if(lcp.tag==="IMG"&&!i)flags.push("runtime-image-unmatched");
        if(lcp.tag==="IMG"&&preloadStatus==="missing")flags.push("no-matching-mobile-preload");
        if(preloadStatus==="media-mismatch")flags.push("preload-media-mismatch");
        if(preloadStatus==="late"||preloadStatus==="early-not-high")flags.push("preload-priority-review");
        if(i?.loading==="lazy"||lcp.loading==="lazy")flags.push("lazy-lcp");
        if(i&&[i.sizes,...i.sources.map(s=>s.sizes)].some(s=>s.startsWith("auto")))flags.push("auto-sizes-lcp");
        if(i&&[...i.sets,...i.sources.flatMap(s=>s.set)].some(c=>c.inlineBytes>0))flags.push("inline-srcset-lcp");
        if(selected?.startsWith("data:"))flags.push("inline-selected-lcp");
        if(applicable.length>1)flags.push("multiple-matching-preloads");
        if(lcpRequests.length>1)flags.push("multiple-lcp-requests");
        if(p==="/"&&data.lcp.length>1)flags.push("carousel-late-candidate-review");
        Object.assign(row,{status:"ok",h1:st.h1,lcpMs:Math.round(lcp.time),lcpTag:lcp.tag,lcpUrl:safe(selected),lcpAlt:lcp.alt,lcpLoading:lcp.loading||"default",lcpPriority:lcp.priority||"auto",
          lcpMechanism:mechanism(i),lcpPreload:preloadStatus,lcpExactSetMatch:exact,lcpResourceBytes:res?.encodedBodySize??fileSize(selected),
          lcpLoadDelay:res?Math.round(Math.max(0,res.startTime-data.nav.responseStart)):null,
          lcpLoadDuration:res?Math.round(res.responseEnd-res.startTime):null,
          lcpInitialPriority:lcpRequests[0]?.priority??null,lcpFinalPriority:lcpRequests[0]?.finalPriority??null,
          lcpRequestCount:lcpRequests.length,lcpCandidates:data.lcp.length,htmlBytes:st.htmlBytes,
          images:st.imgs.length,pictures:st.imgs.filter(i=>i.sources.length).length,responsive:st.imgs.filter(i=>i.sets.length||i.sources.length).length,
          lazy:st.imgs.filter(i=>i.loading==="lazy").length,high:st.imgs.filter(i=>i.priority==="high").length,inlineImages:inlineImgs.length,inlineSrcsetImages:inlineSet.length,
          inlineCandidateBytes:st.imgs.reduce((sum,i)=>sum+inlineBytes(i.src)+[...i.sets,...i.sources.flatMap(s=>s.set)].reduce((s,c)=>s+c.inlineBytes,0),0),
          imagePreloads:st.hints.length,applicablePreloads:st.hints.filter(h=>data.media[h.media]).length,matchingPreloads:applicable.length,
          heroMechanism:st.hero?mechanism(st.hero):"none",heroLoading:st.hero?.loading??null,heroHasInline:st.hero?candidates(st.hero).some(u=>u.startsWith("data:")):false,
          heroMatchesLcp:Boolean(st.hero&&i&&st.hero.index===i.index),errors:errors.length,flags});
        const name=p==="/"?"home":p.replace(/^\/|\/$/g,"").replaceAll("/","--");
        fs.writeFileSync("evidence/"+name+".json",JSON.stringify({row,images:st.imgs.map(cleanImage),hero:cleanImage(st.hero),lcpImage:cleanImage(i),preloads:st.hints.map(h=>({...cleanHint(h),mobileMatch:data.media[h.media]})),lcpCandidates:data.lcp.map(c=>({...c,selected:safe(c.selected),url:safe(c.url)})),lcpRequests,visible:data.visible.map(x=>({...x,src:safe(x.src)})),errors},null,2));
      }catch(e){row.error=String(e);}
      finally{
        rows.push(row);
        console.log("IMAGE_MAP "+JSON.stringify(row));
        fs.writeFileSync("evidence/samples.json",JSON.stringify(rows,null,2));
        if(ctx)await ctx.close();
      }
    }
  }finally{await browser.close();}
  console.log("Coverage "+rows.filter(r=>r.status==="ok").length+"/"+pages.length);
  if(rows.some(r=>r.status!=="ok"))process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=1;});
