const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),z=require('node:zlib');
const root=path.resolve('.output/public');
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.xml':'application/xml','.svg':'image/svg+xml','.webp':'image/webp','.avif':'image/avif','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.woff2':'font/woff2','.ico':'image/x-icon','.txt':'text/plain'};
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
    if(!['baseline','low-priority','no-hints'].includes(variant)){res.writeHead(400).end();return;}
    if(type.startsWith('text/html')&&variant!=='baseline'){
      const html=raw.toString('utf8');
      const headEnd=html.indexOf('</head>');
      if(headEnd<0)throw Error('Missing head');
      const head=html.slice(0,headEnd);
      const pattern=/<link\b[^>]*\brel=(?:"modulepreload"|'modulepreload')[^>]*>/gi;
      const hints=[...head.matchAll(pattern)];
      if(!hints.length)throw Error('No modulepreload hints found');
      const updated=head.replace(pattern,tag=>variant==='no-hints'?'':tag.replace(/\sfetchpriority=(?:"[^"]*"|'[^']*')/gi,'').replace(/\/?>$/,' fetchpriority="low"$&'));
      raw=Buffer.from(updated+html.slice(headEnd));
    }
    const cacheKey=file+'|'+(type.startsWith('text/html')?variant:'shared');
    const zip=/^text\/|json|xml|svg/.test(type)&&raw.length>1024&&/\bgzip\b/.test(req.headers['accept-encoding']||'');
    let body=raw;
    if(zip){if(!compressed.has(cacheKey))compressed.set(cacheKey,z.gzipSync(raw,{level:6}));body=compressed.get(cacheKey);}
    const headers={'Content-Type':type,'Content-Length':body.length,'Vary':'Accept-Encoding, X-Audit-Variant','Cache-Control':'no-store','X-Audit-Variant':variant};
    if(zip)headers['Content-Encoding']='gzip';
    res.writeHead(200,headers);res.end(req.method==='HEAD'?undefined:body);
  }catch{res.writeHead(404).end('Not found');}
}).listen(4173,'127.0.0.1');
