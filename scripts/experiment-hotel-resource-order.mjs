import assert from "node:assert/strict";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { JSDOM } from "jsdom";
const paths = [
  "/accommodation/eilat/",
  "/accommodation/eilat/family/",
  "/accommodation/eilat/luxury/",
  "/accommodation/eilat/all-inclusive/",
  "/travel-blog/best-hotels-in-eilat/",
  "/travel-blog/best-hotels-in-haifa/",
  "/accommodation/tiberias/family/",
];
function transform(html, low) {
  const dom = new JSDOM(html, { includeNodeLocations: true });
  try {
    const doc = dom.window.document;
    const styles = [...doc.head.querySelectorAll('link[rel="stylesheet"]')];
    const modules = [...doc.head.querySelectorAll('link[rel="modulepreload"]')];
    const viewport = doc.head.querySelector('meta[name="viewport"]');
    const end = dom.nodeLocation(doc.head).endTag.startOffset;
    const insertion = dom.nodeLocation(viewport).endOffset;
    assert(styles.length && modules.length && viewport);
    const locate = (el) => {
      const loc = dom.nodeLocation(el);
      assert(el.parentElement === doc.head && loc.startOffset >= insertion && loc.endOffset <= end);
      return loc;
    };
    const styleSpans = styles.map(locate);
    const moduleSpans = modules.map(locate);
    const spans = [...styleSpans, ...moduleSpans].sort((a,b)=>a.startOffset-b.startOffset);
    const styleHtml = styleSpans.map(l=>html.slice(l.startOffset,l.endOffset)).join("");
    const moduleHtml = moduleSpans.map(l=>{
      const raw=html.slice(l.startOffset,l.endOffset);
      if (!low) return raw;
      assert(!/\bfetchpriority\s*=/i.test(raw));
      return raw.replace(/\s*\/?>$/, ' fetchpriority="low">');
    }).join("");
    let cursor=insertion, inner="";
    for(const loc of spans) {
      inner+=html.slice(cursor,loc.startOffset);
      cursor=loc.endOffset;
    }
    inner+=html.slice(cursor,end);
    const result=html.slice(0,insertion)+styleHtml+inner+moduleHtml+html.slice(end);
    const next=new JSDOM(result);
    try {
      const nd=next.window.document;
      assert.equal(nd.body.innerHTML,doc.body.innerHTML,"Body modified");
      const unchanged=d=>[...d.head.children].filter(e=>!e.matches('link[rel="stylesheet"],link[rel="modulepreload"]')).map(e=>e.outerHTML);
      assert.deepEqual(unchanged(nd),unchanged(doc),"Non-target head nodes modified");
      const hrefs=(d,rel)=>[...d.head.querySelectorAll('link[rel="'+rel+'"]')].map(e=>e.getAttribute("href"));
      assert.deepEqual(hrefs(nd,"stylesheet"),hrefs(doc,"stylesheet"));
      assert.deepEqual(hrefs(nd,"modulepreload"),hrefs(doc,"modulepreload"));
      if (!low) assert.equal(result.length,html.length);
      console.log("ORDER_HTML",JSON.stringify({styles:styles.length,modules:modules.length,low,original: [...doc.head.querySelectorAll('link[rel="stylesheet"],link[rel="modulepreload"],link[rel="preload"]')].map(x=>x.rel+":"+ (x.getAttribute("as")||""))}));
      return result;
    } finally { next.window.close(); }
  } finally { dom.window.close(); }
}
for(const path of paths) {
  const html=readFileSync(join(".output/public",path,"index.html"),"utf8");
  for(const variant of ["ordered","ordered-low"]) {
    const output=join("hotel-resource-order-html",variant,path,"index.html");
    mkdirSync(dirname(output),{recursive:true});
    console.log(path,variant);
    writeFileSync(output,transform(html,variant==="ordered-low"));
  }
}
