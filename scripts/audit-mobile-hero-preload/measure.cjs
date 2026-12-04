const fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const origin=process.env.ORIGIN,shard=Number(process.env.SHARD);
const all=JSON.parse(fs.readFileSync('evidence/pages.json'));
const pages=all.filter((_,i)=>i%4===shard),rows=[];
const group=p=>p==='/'?'home':p.split('/')[1];
const round=x=>Math.round(x);
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,args:['--no-sandbox'],headless:true});
  try{
    for(let pass=1;pass<=3;pass++){
      for(const p of (pass%2===1?pages:pages.slice().reverse())){
        const variants=['baseline','hero-first'];
        const offset=(pass-1+all.indexOf(p))%2;
        for(const variant of variants.slice(offset).concat(variants.slice(0,offset))){
        const ctx=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true,serviceWorkers:'block',extraHTTPHeaders:{'X-Audit-Variant':variant}});
        const page=await ctx.newPage(),errors=[],requests=[];
        const row={path:p,group:group(p),pass,shard,variant,status:'failed'};
        try{
          await ctx.route('**/*',route=>{
            const u=new URL(route.request().url());
            if(u.origin!==origin||u.pathname.startsWith('/api/')||!['GET','HEAD'].includes(route.request().method()))return route.abort();
            return route.continue();
          });
          page.on('pageerror',e=>errors.push(String(e)));
          const cdp=await ctx.newCDPSession(page);
          await cdp.send('Network.enable');
          await cdp.send('Network.setCacheDisabled',{cacheDisabled:true});
          await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
          await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:150,downloadThroughput:200000,uploadThroughput:93750});
          const ids=new Map();
          cdp.on('Network.requestWillBeSent',e=>{
            if(!e.request.url.startsWith(origin+'/'))return;
            const r={url:e.request.url,type:e.type,priority:e.request.initialPriority,start:e.timestamp,initiator:e.initiator?.type};
            ids.set(e.requestId,r);requests.push(r);
          });
          cdp.on('Network.resourceChangedPriority',e=>{const r=ids.get(e.requestId);if(r)r.finalPriority=e.newPriority;});
          cdp.on('Network.responseReceived',e=>{const r=ids.get(e.requestId);if(r){r.http=e.response.status;r.headers=e.response.headers;}});
          cdp.on('Network.loadingFinished',e=>{const r=ids.get(e.requestId);if(r){r.end=e.timestamp;r.wireBytes=e.encodedDataLength;}});
          await page.addInitScript(()=>{
            window.__audit={lcp:[],longtasks:[],shifts:[],h1MissingAfterSeen:0,hydrationObservedMs:null};
            let seen=false;
            const monitor=()=>{const h=document.querySelector('h1');if(h){seen=true;if(window.__audit.hydrationObservedMs===null&&Object.keys(h).some(k=>k.startsWith('__reactFiber$')))window.__audit.hydrationObservedMs=performance.now();}else if(seen)window.__audit.h1MissingAfterSeen++;requestAnimationFrame(monitor);};requestAnimationFrame(monitor);
            new PerformanceObserver(list=>{for(const e of list.getEntries()){
              const el=e.element,r=el?.getBoundingClientRect();
              window.__audit.lcp.push({time:e.startTime,url:e.url,tag:el?.tagName,text:el?.tagName==='IMG'?el.alt:el?.textContent?.trim().slice(0,140),size:e.size,selected:el?.currentSrc,loading:el?.loading,priority:el?.fetchPriority,rect:r?{x:r.x,y:r.y,w:r.width,h:r.height}:null});
            }}).observe({type:'largest-contentful-paint',buffered:true});
            new PerformanceObserver(list=>{for(const e of list.getEntries())window.__audit.longtasks.push({start:e.startTime,duration:e.duration});}).observe({type:'longtask',buffered:true});
            new PerformanceObserver(list=>{for(const e of list.getEntries())if(!e.hadRecentInput)window.__audit.shifts.push({time:e.startTime,value:e.value});}).observe({type:'layout-shift',buffered:true});
          });
          const resp=await page.goto(origin+p,{waitUntil:'domcontentloaded',timeout:90000});
          if(resp?.headers()['x-audit-variant']!==variant)throw Error('Wrong variant');
          if(resp?.status()!==200||page.url()!==origin+p)throw Error('Unexpected page/status '+resp?.status());
          await page.waitForFunction(()=>performance.now()>=15000,{},{timeout:35000});
          const data=await page.evaluate(()=>({
            ...window.__audit,observedUntil:performance.now(),title:document.querySelector('h1')?.textContent,
            nav:performance.getEntriesByType('navigation')[0]?.toJSON(),
            paints:performance.getEntriesByType('paint').map(e=>e.toJSON()),
            resources:performance.getEntriesByType('resource').map(e=>e.toJSON()),
            preloads:[...document.querySelectorAll('link[rel="preload"],link[rel="modulepreload"],link[rel="stylesheet"]')].map(l=>({rel:l.rel,as:l.as,href:l.getAttribute('href'),media:l.media,imagesrcset:l.getAttribute('imagesrcset'),imagesizes:l.getAttribute('imagesizes')})),
            images:[...document.images].filter(i=>{const r=i.getBoundingClientRect();return r.top<innerHeight&&r.bottom>0&&r.width>0;}).map(i=>({url:i.currentSrc,loading:i.loading,priority:i.fetchPriority,sizes:i.sizes,srcset:i.srcset}))
          }));
          if(!data.title||!data.nav||!data.lcp.length)throw Error('Missing content or LCP');
          const lcp=data.lcp.at(-1),nav=data.nav,rs=data.resources;
          const resource=lcp.url?rs.find(r=>r.name===lcp.url):null;
          const ttfb=nav.responseStart;
          const phases=resource&&resource.responseEnd<=lcp.time+5?{ttfb,loadDelay:Math.max(0,resource.startTime-ttfb),loadDuration:Math.max(0,resource.responseEnd-Math.max(ttfb,resource.startTime)),renderDelay:Math.max(0,lcp.time-Math.max(ttfb,resource.responseEnd))}:!lcp.url?{ttfb,loadDelay:0,loadDuration:0,renderDelay:Math.max(0,lcp.time-ttfb)}:null;
          const early=rs.filter(r=>r.startTime<=lcp.time);
          const css=rs.filter(r=>/\.css(?:$|\?)/.test(r.name));
          const styleLinks=data.preloads.filter(l=>l.rel==='stylesheet').map(l=>new URL(l.href,origin).href);
          const firstStyleEnd=Math.max(0,...styleLinks.map(url=>rs.find(r=>r.name===url)?.responseEnd??0));
          const scripts=early.filter(r=>/\.m?js(?:$|\?)/.test(r.name));
          const fonts=rs.filter(r=>/\.woff2?(?:$|\?)/.test(r.name));
          const sum=(a,k)=>a.reduce((s,r)=>s+(r[k]||0),0);
          let cls=0,start=0,last=0,total=0;
          for(const s of data.shifts){if(s.time-last>1000||s.time-start>5000){start=s.time;total=0;}total+=s.value;last=s.time;cls=Math.max(cls,total);}
          Object.assign(row,{status:'ok',title:data.title,h1MissingAfterSeen:data.h1MissingAfterSeen,hydrationObservedMs:data.hydrationObservedMs,firstStyleEnd:round(firstStyleEnd),initialJsPriorities:requests.filter(r=>r.type==='Script').slice(0,12).map(r=>({url:r.url,priority:r.priority,finalPriority:r.finalPriority})),lcpMs:round(lcp.time),fcpMs:round(data.paints.find(x=>x.name==='first-contentful-paint')?.startTime??0),cls,lcpTag:lcp.tag,lcpText:lcp.text,lcpUrl:lcp.url,lcpBytes:resource?.encodedBodySize??null,lcpLoading:lcp.loading,lcpPriority:lcp.priority,phases:phases&&Object.fromEntries(Object.entries(phases).map(([k,v])=>[k,round(v)])),htmlBytes:nav.encodedBodySize,htmlDecodedBytes:nav.decodedBodySize,cssBytes:sum(css,'encodedBodySize'),cssDecodedBytes:sum(css,'decodedBodySize'),cssEnd:round(Math.max(0,...css.map(r=>r.responseEnd))),fontBytes:sum(fonts,'encodedBodySize'),fontEnd:round(Math.max(0,...fonts.map(r=>r.responseEnd))),jsRequestedBytes:sum(scripts,'encodedBodySize'),earlyRequests:early.length,modulePreloads:data.preloads.filter(l=>l.rel==='modulepreload').length,preloadFonts:data.preloads.filter(l=>l.as==='font').length,longTaskMs:round(data.longtasks.filter(t=>t.start<lcp.time).reduce((s,t)=>s+t.duration,0)),lcpCandidates:data.lcp.length,observedUntil:round(data.observedUntil),errors:errors.length});
          const heroRequests=requests.filter(r=>r.url===lcp.url);
          row.lcpNetwork=heroRequests.map(r=>({priority:r.priority,finalPriority:r.finalPriority,initiator:r.initiator,start:r.start,end:r.end,wireBytes:r.wireBytes}));
          const info=JSON.parse(fs.readFileSync('evidence/hero-inspection.json'))[p];
          row.heroAction=info.action;
          row.lcpMatchesHero=(info.candidates||[]).some(u=>new URL(u,origin).href===lcp.url);
          row.candidateImageRequests=requests.filter(r=>(info.candidates||[]).some(u=>new URL(u,origin).href===r.url)).map(r=>({url:r.url,priority:r.priority,finalPriority:r.finalPriority,initiator:r.initiator}));
          const name=p==='/'?'home':p.replace(/^\/|\/$/g,'').replaceAll('/','--');
          fs.writeFileSync('evidence/'+name+'-'+variant+'-'+pass+'.json',JSON.stringify({row,data,requests,errors},null,2));
        }catch(e){row.error=String(e);}
        finally{rows.push(row);console.log('SITEWIDE_SAMPLE '+JSON.stringify(row));fs.writeFileSync('evidence/samples.json',JSON.stringify(rows,null,2));await ctx.close();}
        }
      }
    }
  }finally{await browser.close();}
  console.log('Coverage '+rows.filter(r=>r.status==='ok').length+'/'+pages.length*6);
  if(rows.some(r=>r.status!=='ok'))process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=1;});
