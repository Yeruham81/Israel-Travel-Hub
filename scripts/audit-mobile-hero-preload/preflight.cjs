const assert=require('node:assert/strict'),fs=require('node:fs');
const {JSDOM}=require('jsdom');
const pages=JSON.parse(fs.readFileSync('evidence/pages.json'));
function inspect(html){
  const dom=new JSDOM(html);
  try{
    const d=dom.window.document;
    return {body:d.body.innerHTML,modules:[...d.head.querySelectorAll('link[rel="modulepreload"]')].map(x=>x.outerHTML),styles:[...d.head.querySelectorAll('link[rel="stylesheet"]')].map(x=>x.outerHTML),other:[...d.head.children].filter(x=>!x.matches('link[rel="preload"][as="image"]')).map(x=>x.outerHTML)};
  }finally{dom.window.close();}
}
(async()=>{
  const all={};
  for(const p of pages){
    const info=await fetch(process.env.ORIGIN+p,{headers:{'X-Audit-Inspect':'1'}});
    assert.equal(info.status,200,p);
    all[p]=await info.json();
    console.log('HERO_INSPECT '+JSON.stringify({path:p,...all[p]}));
    const b=await fetch(process.env.ORIGIN+p);
    const c=await fetch(process.env.ORIGIN+p,{headers:{'X-Audit-Variant':'hero-first'}});
    assert.equal(b.status,200,p);assert.equal(c.status,200,p);
    const base=await b.text(),candidate=await c.text();
    assert.equal(base.slice(base.indexOf('</head>')),candidate.slice(candidate.indexOf('</head>')),p+' body bytes changed');
    assert.deepEqual(inspect(base),inspect(candidate),p+' non-image markup changed');
    const meta=all[p];
    if(meta.action==='add-responsive-preload'){
      const dom=new JSDOM(candidate);
      try{
        const links=[...dom.window.document.head.querySelectorAll('link[rel="preload"][as="image"][fetchpriority="high"]')];
        assert.equal(links.filter(l=>l.outerHTML===meta.expectedPreload).length,1,p+' missing or duplicate new image preload');
        const link=links.find(l=>l.outerHTML===meta.expectedPreload);
        assert.equal(link.getAttribute('media'),'(max-width: 480px)');
        if(meta.fixedUrl){
          assert.equal(link.getAttribute('href'),meta.fixedUrl);
          assert.equal(link.hasAttribute('imagesrcset'),false);
        }else assert(link.getAttribute('imagesrcset'),p+' responsive preload missing srcset');
        const first=dom.window.document.head.querySelector('link[rel="modulepreload"]');
        if(first)assert(link.compareDocumentPosition(first)&4,p+' preload must precede module hints');
      }finally{dom.window.close();}
    }
  }
  fs.writeFileSync('evidence/hero-inspection.json',JSON.stringify(all,null,2));
})().catch(e=>{console.error(e);process.exitCode=1;});
