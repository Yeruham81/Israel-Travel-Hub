import csv, json, statistics
from pathlib import Path
from collections import Counter, defaultdict
rows=[]; expected=set()
for p in Path('collected').glob('image-map-local-*/pages.json'): expected.update(json.loads(p.read_text()))
for p in Path('collected').glob('image-map-local-*/samples.json'): rows.extend(json.loads(p.read_text()))
ok=sorted((r for r in rows if r['status']=='ok'),key=lambda r:r['path'])
assert len(expected)==120 and len(rows)==120 and len(ok)==120 and {r['path'] for r in ok}==expected,'Incomplete or duplicate page coverage'
def counts(key,rs=ok): return dict(Counter(str(r.get(key)) for r in rs))
images=[r for r in ok if r['lcpTag']=='IMG']
flags=Counter(f for r in ok for f in r['flags'])
groups=defaultdict(list)
for r in ok: groups[r['group']].append(r)
stats={'pages':len(ok),'imageLcp':len(images),'lcpTags':counts('lcpTag'),'lcpMechanisms':counts('lcpMechanism',images),'lcpPreload':counts('lcpPreload',images),'heroMechanisms':counts('heroMechanism'),'flags':dict(flags),'pagesWithInlineSrcset':sum(r['inlineSrcsetImages']>0 for r in ok),'pagesWithInlineImages':sum(r['inlineImages']>0 for r in ok),'totalImageTags':sum(r['images'] for r in ok),'totalLazyImages':sum(r['lazy'] for r in ok),'totalInlineCandidateBytes':sum(r['inlineCandidateBytes'] for r in ok),'byGroup':{g:{'pages':len(rs),'flags':dict(Counter(f for r in rs for f in r['flags'])),'preload':counts('lcpPreload',[r for r in rs if r['lcpTag']=='IMG'])} for g,rs in groups.items()}}
Path('summary/image-loading-map.json').write_text(json.dumps(ok,indent=2))
Path('summary/statistics.json').write_text(json.dumps(stats,indent=2))
with open('summary/image-loading-map.csv','w',encoding='utf-8-sig',newline='') as f:
    w=csv.DictWriter(f,fieldnames=list(ok[0]))
    w.writeheader()
    for r in ok:w.writerow({**r,'flags':'; '.join(r['flags'])})
print('IMAGE_MAP_SUMMARY '+json.dumps(stats))
for r in ok:
    print('PAGE_MAP '+json.dumps({k:r[k] for k in ['path','lcpMs','lcpTag','lcpUrl','lcpMechanism','lcpPreload','lcpLoading','lcpInitialPriority','heroMechanism','heroMatchesLcp','inlineSrcsetImages','flags','errors']}))
