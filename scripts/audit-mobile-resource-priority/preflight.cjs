const assert=require('node:assert/strict'),fs=require('node:fs');
const pages=JSON.parse(fs.readFileSync('evidence/pages.json'));
const re=/<link\b[^>]*\brel=(?:"modulepreload"|'modulepreload')[^>]*>/gi;
const inspect=html=>{
  const end=html.indexOf('</head>');
  assert(end>=0,'missing head');
  const head=html.slice(0,end);
  return {hints:[...head.matchAll(re)].map(m=>m[0]),other:head.replace(re,'')+html.slice(end)};
};
(async()=>{
  for(const p of pages){
    const samples={};
    for(const v of ['baseline','low-priority','no-hints']){
      const r=await fetch(process.env.ORIGIN+p,{headers:{'X-Audit-Variant':v}});
      assert.equal(r.status,200,p+' '+v);
      assert.equal(r.headers.get('x-audit-variant'),v);
      samples[v]=inspect(await r.text());
    }
    assert(samples.baseline.hints.length>0,p);
    assert.equal(samples['low-priority'].hints.length,samples.baseline.hints.length,p);
    assert(samples['low-priority'].hints.every(h=>/fetchpriority="low"/.test(h)),p);
    assert.equal(samples['no-hints'].hints.length,0,p);
    for(const v of ['low-priority','no-hints'])assert.equal(samples[v].other,samples.baseline.other,p+' '+v+' changed non-module markup');
  }
  console.log('Verified exact non-module HTML equality across all '+pages.length+' pages and three variants.');
})().catch(e=>{console.error(e);process.exitCode=1});
