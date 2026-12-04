const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),z=require('node:zlib');
const root=path.resolve('.output/public');
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.xml':'application/xml','.svg':'image/svg+xml','.webp':'image/webp','.avif':'image/avif','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.woff2':'font/woff2','.ico':'image/x-icon','.txt':'text/plain'};

const assert=require('node:assert/strict');
const {JSDOM}=require(require.resolve('jsdom',{paths:[process.cwd()]}));
const mobile='(max-width: 480px)';
const variants=new Map();
function normalize(s){return (s||'').trim().replace(/\s+/g,' ').replace(/\s*,\s*/g,', ');}
function applies(media){
  if(!media)return true;
  if(media.trim()===mobile)return true;
  if(/^\(min-width: \d+px\)$/.test(media))return Number(media.match(/\d+/)[0])<=390;
  if(/^\(max-width: \d+px\)$/.test(media))return Number(media.match(/\d+/)[0])>=390;
  return false;
}
function inspectHero(html,pathname){
  const dom=new JSDOM(html,{includeNodeLocations:true});
  try{
    const d=dom.window.document;
    const img=d.querySelector('[data-testid="guide-hero-media"] img')||
      (pathname==='/travel-blog/'?d.querySelector('[data-testid="guide-directory-card"] img'):null);
    if(!img)return {html,info:{action:'no-hero'}};
    const modules=[...d.head.querySelectorAll('link[rel="modulepreload"]')];
    const viewport=d.head.querySelector('meta[name="viewport"]');
    const end=dom.nodeLocation(d.head)?.endTag?.startOffset;
    assert(Number.isInteger(end),'missing head');
    const firstModule=modules.length?dom.nodeLocation(modules[0]).startOffset:end;
    const insert=firstModule;
    if(viewport)assert(insert>=dom.nodeLocation(viewport).endOffset,'module before viewport');
    const picture=img.closest('picture');
    const sources=picture?[...picture.querySelectorAll('source')]:[];
    const source=sources.find(s=>applies(s.getAttribute('media')));
    // Do not guess an ambiguous media/type source. The trial is confined to 390 CSS px.
    if(sources.length&&!source&&sources.some(s=>!s.getAttribute('media')||!/^(\(min-width: \d+px\)|\(max-width: \d+px\))$/.test(s.getAttribute('media')))){
      return {html,info:{action:'unsupported-picture',sources:sources.map(s=>s.outerHTML)}};
    }
    const srcset=source?.getAttribute('srcset')||img.getAttribute('srcset')||'';
    const sizes=source?source.getAttribute('sizes')||'':img.getAttribute('sizes')||'';
    const src=img.getAttribute('src')||'';
    // A sole URL (without a width/density descriptor) is a fixed source.
    const fixedUrl=srcset && /^\S+$/.test(srcset.trim()) && !srcset.includes(',') ? srcset.trim() : !srcset ? src : '';
    const responsive=!fixedUrl && Boolean(srcset);
    if(!srcset&&!src)return {html,info:{action:'missing-image'}};
    if(srcset.includes('data:')||sizes.startsWith('auto'))return {html,info:{action:'unsupported-srcset',srcset,sizes}};
    const candidates=srcset?srcset.split(',').map(x=>x.trim().split(/\s+/)[0]):[src];
    assert(candidates.every(x=>x.startsWith('/')&&!x.startsWith('//')&&!x.includes('..')),'nonlocal image');
    const hints=[...d.head.querySelectorAll('link[rel="preload"][as="image"]')];
    const matches=hints.filter(h=>applies(h.getAttribute('media'))&&(responsive?
      normalize(h.getAttribute('imagesrcset'))===normalize(srcset)&&normalize(h.getAttribute('imagesizes'))===normalize(sizes):
      (!h.getAttribute('imagesrcset')&&h.getAttribute('href')===fixedUrl || normalize(h.getAttribute('imagesrcset'))===fixedUrl)));
    assert(matches.length<=1,'duplicate matching preload');
    const link=d.createElement('link');
    link.setAttribute('rel','preload');
    link.setAttribute('as','image');
    link.setAttribute('fetchpriority','high');
    link.setAttribute('media',mobile);
    if(responsive){link.setAttribute('imagesrcset',srcset);if(sizes)link.setAttribute('imagesizes',sizes);}
    else link.setAttribute('href',fixedUrl);
    if(source?.getAttribute('type'))link.setAttribute('type',source.getAttribute('type'));
    assert(link.matches('link[rel="preload"][as="image"][fetchpriority="high"]'));
    assert(responsive ? link.hasAttribute('imagesrcset') : link.getAttribute('href')===fixedUrl);
    const serialized=new JSDOM('<head>'+link.outerHTML+'</head>');
    try{
      const parsed=serialized.window.document.querySelector('link[rel="preload"][as="image"][fetchpriority="high"]');
      assert(parsed,'serialized image preload lost required attributes');
      assert.equal(parsed.getAttribute('href'),link.getAttribute('href'));
      assert.equal(parsed.getAttribute('imagesrcset'),link.getAttribute('imagesrcset'));
    }finally{serialized.window.close();}
    let changed=html,action='add-responsive-preload';
    if(matches.length){
      const h=matches[0],loc=dom.nodeLocation(h);
      if(loc.startOffset<insert&&h.getAttribute('fetchpriority')==='high'){
        action='already-early'; 
      }else{
        // Preserve all original hints outside mobile. Reorder the existing matching hint
        // without changing media or source selection; this is a local-only trial.
        const original=html.slice(loc.startOffset,loc.endOffset);
        const moved=original.replace(/\sfetchpriority=(?:"[^"]*"|'[^']*')/gi,'').replace(/\/?>$/,m=>' fetchpriority="high"'+m);
        const removed=html.slice(0,loc.startOffset)+html.slice(loc.endOffset);
        const at=insert-(loc.startOffset<insert?loc.endOffset-loc.startOffset:0);
        changed=removed.slice(0,at)+moved+removed.slice(at);
        action='move-matching-preload';
      }
    }else changed=html.slice(0,insert)+link.outerHTML+html.slice(insert);
    const info={action,expectedPreload:link.outerHTML,fixedUrl,responsive,img:img.outerHTML,sources:sources.map(s=>s.outerHTML),chosenSource:source?.outerHTML||null,candidates,sizes,existing:hints.map(h=>({html:h.outerHTML,offset:dom.nodeLocation(h).startOffset,applies:applies(h.getAttribute('media'))})),firstModule:insert,moduleCount:modules.length};
    return {html:changed,info};
  }finally{dom.window.close();}
}

const compressed=new Map();
http.createServer((req,res)=>{
  try{
    if(!['GET','HEAD'].includes(req.method)){res.writeHead(405).end();return;}
    const u=new URL(req.url,'http://localhost');
    const name=decodeURIComponent(u.pathname);
    let file=path.resolve(root,'.'+name);
    if(file!==root&&!file.startsWith(root+path.sep)){res.writeHead(403).end();return;}
    if(fs.statSync(file).isDirectory())file=path.join(file,'index.html');
    const type=types[path.extname(file)]||'application/octet-stream';
    let raw=fs.readFileSync(file);
    const variant=String(req.headers['x-audit-variant']||'baseline');
    if(!['baseline','hero-first'].includes(variant)){res.writeHead(400).end();return;}
    if(type.startsWith('text/html')){
      if(!variants.has(file)){
        const result=inspectHero(raw.toString('utf8'),u.pathname);
        variants.set(file,result);
      }
      if(variant==='hero-first')raw=Buffer.from(variants.get(file).html);
      if(req.headers['x-audit-inspect']==='1'){
        const info=Buffer.from(JSON.stringify(variants.get(file).info));
        res.writeHead(200,{'Content-Type':'application/json','Content-Length':info.length});
        res.end(info);return;
      }
    }
    const cacheKey=file+'|'+(type.startsWith('text/html')?variant:'shared');
    const zip=/^text\/|json|xml|svg/.test(type)&&raw.length>1024&&/\bgzip\b/.test(req.headers['accept-encoding']||'');
    let body=raw;
    if(zip){if(!compressed.has(cacheKey))compressed.set(cacheKey,z.gzipSync(raw,{level:6}));body=compressed.get(cacheKey);}
    const headers={'Content-Type':type,'Content-Length':body.length,'Vary':'Accept-Encoding, X-Audit-Variant','Cache-Control':'no-store','X-Audit-Variant':variant};
    if(zip)headers['Content-Encoding']='gzip';
    res.writeHead(200,headers);res.end(req.method==='HEAD'?undefined:body);
  }catch(e){console.error(String(e));res.writeHead(404).end('Not found');}
}).listen(4173,'127.0.0.1');
