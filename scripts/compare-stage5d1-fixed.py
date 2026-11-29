#!/usr/bin/env python3
import json
import statistics
from pathlib import Path

out=Path("stage5d1-fixed-report")
rows=[json.loads(line) for line in (out/"measurements.jsonl").read_text().splitlines()]
assert len(rows)==21 and len({(r["policy"],r["method"],r["round"]) for r in rows})==21
assert {r["version"] for r in rows}=={"12.8.2"}
policies=("lazy","three","hybrid")
profiles=("mobile-2x","mobile-3x","desktop-1x","desktop-2x")
metrics=("score","accessibility","lcp","fcp","si","cls","tbt","bytes","imageBytes")
groups=[]
safety=[]
for method in ("simulate","desktop","devtools"):
    subset=[r for r in rows if r["method"]==method]
    assert len({json.dumps([r["settings"],r["screen"]],sort_keys=True) for r in subset})==1
    for policy in policies:
        g=[r for r in subset if r["policy"]==policy]
        assert len(g)==(1 if method=="devtools" else 3)
        med={k:statistics.median(r[k] for r in g) for k in metrics}
        row={"policy":policy,"method":method,"median":med,"lcpRange":[min(r["lcp"] for r in g),max(r["lcp"] for r in g)],"benchmarkRange":[min(r["benchmark"] for r in g),max(r["benchmark"] for r in g)],"nodes":[r["node"] for r in g]}
        groups.append(row)
        print("FIXED_COMPARISON",json.dumps(row),flush=True)
for profile in profiles:
    base=json.loads((out/("lazy-"+profile+".json")).read_text())
    a={r["href"]:r for r in base["observed"]}
    for policy in policies[1:]:
        doc=json.loads((out/(policy+"-"+profile+".json")).read_text())
        b={r["href"]:r for r in doc["observed"]}
        assert list(a)==list(b) and len(a)==42
        assert base["viewport"]==doc["viewport"]
        assert base["filtered"]==doc["filtered"]
        assert all(a[k]["alt"]==b[k]["alt"] for k in a)
        geometry=[]
        sharpness=[]
        for k in a:
            x,y=a[k],b[k]
            if abs(x["width"]-y["width"])>1 or abs(x["height"]-y["height"])>1:
                geometry.append(k)
            if x.get("fileWidth") and y.get("fileWidth") and y["fileWidth"]<x["fileWidth"] and y["fileWidth"]<y["requiredWidth"]:
                sharpness.append(k)
        row={"profile":profile,"policy":policy,"geometryDifferences":geometry,"newResolutionFlags":sharpness,"initialBytesBefore":sum(r.get("fileBytes",0) for r in base["initial"]),"initialBytesAfter":sum(r.get("fileBytes",0) for r in doc["initial"]),"firstThreeBefore":[{k:r.get(k) for k in ("href","selected","fileWidth","requiredWidth","fileBytes")} for r in base["observed"][:3]],"firstThreeAfter":[{k:r.get(k) for k in ("href","selected","fileWidth","requiredWidth","fileBytes")} for r in doc["observed"][:3]]}
        if policy == "hybrid":
            assert not geometry and not sharpness, row
            assert all(a[k]["selected"]==b[k]["selected"] for k in a), (profile,policy)
        safety.append(row)
        print("FIXED_SAFETY",json.dumps(row),flush=True)
(out/"comparison.json").write_text(json.dumps({"metrics":groups,"safety":safety},indent=2))
report=["# Stage 5d2: desktop-only responsive image preload","","21 Lighthouse measurements, 12 full card/profile browser checks. Local gzip over HTTP/1.1 TLS, not live CDN or field measurements. Hybrid adds media-qualified preloads for the first three images at widths of 1280px and above; all img loading attributes remain lazy. Three is the unconditional control.","","| Method | Policy | Score | LCP ms | FCP ms | TBT ms | CLS | Image bytes | Total bytes |","|---|---|---:|---:|---:|---:|---:|---:|---:|"]
for r in groups:
    m=r["median"]
    report.append(f"| {r['method']} | {r['policy']} | {m['score']:.0f} | {m['lcp']:.0f} | {m['fcp']:.0f} | {m['tbt']:.0f} | {m['cls']:.3f} | {m['imageBytes']:.0f} | {m['bytes']:.0f} |")
report += ["","Geometry and selected resolution differences are retained in comparison.json. No candidate is automatically deployed."]
(out/"report.md").write_text("\n".join(report)+"\n")
print("\n".join(report),flush=True)
