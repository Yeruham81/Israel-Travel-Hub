#!/usr/bin/env python3
import json,statistics
from pathlib import Path
out=Path("stage5d1-report")
rows=[json.loads(l) for l in (out/"measurements.jsonl").read_text().splitlines()]
assert len(rows)==30 and len({(r["order"],r["policy"],r["method"],r["round"]) for r in rows})==30
assert {r["version"] for r in rows}=={"12.8.2"}
metrics=("score","lcp","fcp","si","cls","tbt","bytes","imageBytes")
report=["# Controlled Travel Blog loading experiment","","Synthetic local TLS test; no direct comparison to live CDN latency. Same photos and ordering within each order cohort.","Two orderings, three policies, three simulated-mobile rounds plus one DevTools and one desktop sample per policy.","","| Order | Policy | Method | Score | LCP ms | FCP ms | TBT ms | CLS | Image bytes | Total bytes |","|---|---|---|---:|---:|---:|---:|---:|---:|---:|"]
groups=[]
for order in ("current","rotated"):
    for policy in ("lazy","eager","high"):
        for method in ("simulate","devtools","desktop"):
            group=[r for r in rows if (r["order"],r["policy"],r["method"])==(order,policy,method)]
            assert len(group)==(3 if method=="simulate" else 1)
            med={k:statistics.median(r[k] for r in group) for k in metrics}
            result=dict(order=order,policy=policy,method=method,median=med,lcpRange=[min(r["lcp"] for r in group),max(r["lcp"] for r in group)],nodes=[r["node"] for r in group])
            groups.append(result)
            print("CARD_COMPARISON",json.dumps(result),flush=True)
            report.append(f"| {order} | {policy} | {method} | "+" | ".join(f"{med[k]:.3f}" if k=="cls" else f"{med[k]:.0f}" for k in ("score","lcp","fcp","tbt","cls","imageBytes","bytes"))+" |")
checks=[]
for order in ("current","rotated"):
    for profile in ("mobile-2x","mobile-3x","desktop-1x","desktop-2x"):
        base=json.loads((out/order/"lazy"/(profile+".json")).read_text())
        a={r["href"]:r for r in base["observed"]}
        for policy in ("eager","high"):
            bdoc=json.loads((out/order/policy/(profile+".json")).read_text())
            b={r["href"]:r for r in bdoc["observed"]}
            assert list(a)==list(b),"Card order differs inside cohort"
            assert all(a[k]["alt"]==b[k]["alt"] and a[k]["src"]==b[k]["src"] for k in a),"Original photo or alt changed"
            regressions=[]
            for k in a:
                x,y=a[k],b[k]
                if x.get("fileWidth") and y.get("fileWidth") and y["fileWidth"]<x["fileWidth"] and y["fileWidth"]<y["requiredWidth"]:
                    regressions.append(k)
                if abs(x["width"]-y["width"])>1 or abs(x["height"]-y["height"])>1:
                    regressions.append(k+":layout")
            row=dict(order=order,policy=policy,profile=profile,count=len(a),first=base["first"],filteredFirst=bdoc["filteredFirst"],regressions=regressions,errors=bdoc["pageErrors"],initialBefore=sum(r.get("fileBytes",0) for r in base["initial"] if r.get("loaded")),initialAfter=sum(r.get("fileBytes",0) for r in bdoc["initial"] if r.get("loaded")))
            checks.append(row)
            print("CARD_SAFETY",json.dumps(row),flush=True)
assert json.loads((out/"current/lazy/mobile-2x.json").read_text())["first"]!=json.loads((out/"rotated/lazy/mobile-2x.json").read_text())["first"],"Rotation did not change first guide"
(out/"comparison.json").write_text(json.dumps({"metrics":groups,"safety":checks},indent=2))
report += ["","Responsive selection, geometry and filter checks are recorded in comparison.json. No candidate automatically deployed."]
(out/"report.md").write_text("\n".join(report)+"\n")
print("\n".join(report),flush=True)
