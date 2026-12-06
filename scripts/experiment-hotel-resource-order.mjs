// Apply the homepage's exact modulepreload-only ordering strategy to the five Eilat routes.
// Preserve every original byte apart from moving complete modulepreload tags.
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
];
function transform(html) {
  const dom = new JSDOM(html, { includeNodeLocations: true });
  try {
    const doc = dom.window.document;
    const modules = [...doc.head.querySelectorAll('link[rel="modulepreload"]')];
    const viewport = doc.head.querySelector('meta[name="viewport"]');
    assert(viewport && modules.length);
    const end = dom.nodeLocation(doc.head).endTag.startOffset;
    const positions = modules.map(link=>{
      const loc=dom.nodeLocation(link);
      assert(link.parentElement===doc.head && loc.startOffset>=dom.nodeLocation(viewport).endOffset && loc.endOffset<=end);
      return loc;
    });
    const hints=positions.map(loc=>html.slice(loc.startOffset,loc.endOffset));
    let cursor=0, head="";
    for(const loc of positions){
      head+=html.slice(cursor,loc.startOffset);
      cursor=loc.endOffset;
    }
    head+=html.slice(cursor,end);
    const result=head+hints.join("")+html.slice(end);
    assert.equal(result.length,html.length);
    const after=new JSDOM(result);
    try{
      const nd=after.window.document;
      const moduleTags=d=>[...d.head.querySelectorAll('link[rel="modulepreload"]')].map(e=>e.outerHTML);
      const otherTags=d=>[...d.head.children].filter(e=>!e.matches('link[rel="modulepreload"]')).map(e=>e.outerHTML);
      assert.deepEqual(moduleTags(nd),moduleTags(doc));
      assert.deepEqual(otherTags(nd),otherTags(doc),"CSS, font and image hints changed");
      assert.equal(nd.body.innerHTML,doc.body.innerHTML);
      assert.deepEqual([...nd.head.children].slice(-modules.length).map(e=>e.outerHTML),moduleTags(doc));
      assert.equal(transformIdempotence(result,modules.length),true);
      console.log("HOME_ORDER",JSON.stringify({modules:modules.length,changed:result!==html,original:[...doc.head.querySelectorAll('link[rel="stylesheet"],link[rel="modulepreload"],link[rel="preload"]')].map(x=>x.rel+":"+(x.getAttribute("as")||""))}));
      return result;
    } finally {after.window.close();}
  } finally {dom.window.close();}
}
function transformIdempotence(html,count){
  const dom=new JSDOM(html,{includeNodeLocations:true});
  try{
    const doc=dom.window.document;
    const links=[...doc.head.querySelectorAll('link[rel="modulepreload"]')];
    const spans=links.map(e=>dom.nodeLocation(e));
    return links.length===count && spans.at(-1).endOffset===dom.nodeLocation(doc.head).endTag.startOffset && spans.every((s,i)=>i===0||spans[i-1].endOffset===s.startOffset);
  }finally{dom.window.close();}
}
for(const path of paths){
  const html=readFileSync(join(".output/public",path,"index.html"),"utf8");
  const output=join("hotel-resource-order-html","ordered",path,"index.html");
  mkdirSync(dirname(output),{recursive:true});
  console.log(path);
  writeFileSync(output,transform(html));
}
