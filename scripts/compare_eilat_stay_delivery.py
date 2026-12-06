#!/usr/bin/env python3
"""Compare the same page/profile/slot, not just aggregate bytes."""
import json
from collections import defaultdict
from pathlib import Path

before = json.loads(Path("baseline-image-report/samples.json").read_text())
after = json.loads(Path("sitewide-image-report/samples.json").read_text())
def relevant(r):
    return r["in_main"] and r["observed_visible"] and r["file_bytes"] is not None
def key(r):
    return (r["page"], r["profile"], r["index"], r["alt"])
old = {key(r): r for r in before if relevant(r)}
new = {key(r): r for r in after if relevant(r)}
assert old and new
stats = defaultdict(lambda: [0,0,0])
regressions = []
for k, b in old.items():
    a = new.get(k)
    if not a or not a["loaded"]:
        regressions.append((k, "missing or unloaded"))
        continue
    if b["loaded"] and a["file_width"] < min(b["file_width"], a["required_width"] or 0)*.8:
        regressions.append((k, "material sharpness regression", b["file_width"], a["file_width"], a["required_width"], a["css_width"], a["css_height"], a["sizes"]))
    if abs(a["css_width"]-b["css_width"]) > 3 or abs(a["css_height"]-b["css_height"]) > 3:
        regressions.append((k, "layout changed"))
    s = stats[(k[0],k[1])]
    s[0]+=b["file_bytes"]
    s[1]+=a["file_bytes"]
    s[2]+=1
for (page,profile),(b,a,n) in sorted(stats.items()):
    print("DELIVERY_QA",page,profile,n,b,a,round((b-a)/b*100,1) if b else 0,flush=True)
assert not regressions, regressions[:25]
assert sum(x[1] for x in stats.values()) < sum(x[0] for x in stats.values()), "No measured aggregate improvement"
print("Measured full-page selected raster bytes, not network transfer or LCP. No material resolution or layout regressions.",flush=True)
