import json,csv,statistics as st
from pathlib import Path
from collections import defaultdict
rows=[]; expected=set()
for p in Path('collected').glob('hero-local-*/pages.json'):expected.update(json.loads(p.read_text()))
for p in Path('collected').glob('hero-local-*/samples.json'):rows.extend(json.loads(p.read_text()))
groups=defaultdict(list)
for r in rows:
    if r['status']=='ok':groups[(r['path'],r['variant'])].append(r)
fields=['lcpMs','fcpMs','cls','firstStyleEnd','hydrationObservedMs','jsRequestedBytes','earlyRequests','longTaskMs','h1MissingAfterSeen']
def summarize(g):
    d={}
    for k in fields:
        vals=[r.get(k) for r in g if isinstance(r.get(k),(int,float))]
        d[k]=round(st.median(vals),2) if len(vals)==3 else None
    d['lcpSpreadMs']=max(r['lcpMs'] for r in g)-min(r['lcpMs'] for r in g)
    d['errors']=sum(r['errors'] for r in g)
    d['lcpElements']=sorted(set(str((r.get('lcpTag'),r.get('lcpText'),r.get('lcpUrl'))) for r in g))
    d['heroAction']=g[0].get('heroAction')
    d['matchingHero']=sum(bool(r.get('lcpMatchesHero')) for r in g)
    d['lcpRequests']=g[0].get('lcpNetwork')
    d['candidateRequests']=g[0].get('candidateImageRequests')
    d['titles']=sorted(set(r['title'] for r in g))
    return d
report=[]
for p in sorted(expected):
    if any(len(groups[p,v])!=3 or {r['pass'] for r in groups[p,v]}!={1,2,3} for v in ['baseline','hero-first']):continue
    b=summarize(groups[p,'baseline'])
    for v in ['hero-first']:
        c=summarize(groups[p,v])
        item={'path':p,'variant':v,'baseline':b,'candidate':c,'deltaLcpMs':round(c['lcpMs']-b['lcpMs'],2),'sameLcp':b['lcpElements']==c['lcpElements'],'sameTitle':b['titles']==c['titles']}
        report.append(item);print('HERO_RESULT '+json.dumps(item))
print('Complete variant comparisons:',len(report),'/',len(expected))
for v in ['hero-first']:
    rr=[r for r in report if r['variant']==v]
    if rr:print(v,'median delta LCP:',st.median(r['deltaLcpMs'] for r in rr),'improved >=100ms:',sum(r['deltaLcpMs']<=-100 for r in rr),'regressed >=100ms:',sum(r['deltaLcpMs']>=100 for r in rr))
Path('summary/comparison.json').write_text(json.dumps(report,indent=2))
if not expected or len(report)!=len(expected):raise SystemExit('Incomplete experiment')
