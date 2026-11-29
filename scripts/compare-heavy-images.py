#!/usr/bin/env python3
"""Compare the same measured page/profile slots, not an estimate of PSI."""
import json
import sys
from collections import Counter, defaultdict
from pathlib import Path

before,after = [json.loads(Path(x).read_text()) for x in sys.argv[1:3]]
out = Path("heavy-image-comparison")
out.mkdir(exist_ok=True)
def eligible(r):
    return r["loaded"] and r["observed_visible"] and r["file_bytes"] is not None
def key(r):
    return r["page"],r["profile"],r["index"],r["alt"]
a = {key(r):r for r in before if eligible(r)}
b = {key(r):r for r in after if eligible(r)}
common = a.keys() & b.keys()
missing = a.keys()-b.keys()
new = b.keys()-a.keys()
profiles = sorted({k[1] for k in common})
lines = ["# Sitewide heavy image comparison","",
         f"Matched visible local raster observations: {len(common)}; baseline-only: {len(missing)}; candidate-only: {len(new)}.",
         "Encoded file bytes per matched observation, not a deduplicated network transfer or PSI score.","",
         "| Profile | Matched | Before bytes | After bytes | Before oversized | After oversized | Before sharpness flags | After sharpness flags |",
         "|---|---:|---:|---:|---:|---:|---:|---:|"]
regressions=[]
for p in profiles:
    keys = [k for k in common if k[1]==p]
    aa,bb=[a[k] for k in keys],[b[k] for k in keys]
    ca,cb=Counter(r["status"] for r in aa),Counter(r["status"] for r in bb)
    lines.append(f"| {p} | {len(keys)} | {sum(r['file_bytes'] for r in aa)} | {sum(r['file_bytes'] for r in bb)} | {ca['oversized']} | {cb['oversized']} | {ca['check high-density sharpness']} | {cb['check high-density sharpness']} |")
    for k in keys:
        x,y=a[k],b[k]
        if x["selected"] != y["selected"] and y["file_width"] < y["required_width"] and y["file_width"] < x["file_width"]:
            regressions.append({"key":k,"beforeSrc":x["src"],"before":x["selected"],"after":y["selected"],"beforeRatio":x["oversize_ratio"],"afterRatio":y["oversize_ratio"]})
        elif y["status"]=="check high-density sharpness" and x["status"]!="check high-density sharpness":
            regressions.append({"key":k,"beforeSrc":x["src"],"before":x["selected"],"after":y["selected"],"beforeRatio":x["oversize_ratio"],"afterRatio":y["oversize_ratio"]})
        elif y["status"]=="check high-density sharpness" and (y["oversize_ratio"] or 0)<(x["oversize_ratio"] or 0)-.05:
            regressions.append({"key":k,"beforeSrc":x["src"],"before":x["selected"],"after":y["selected"],"beforeRatio":x["oversize_ratio"],"afterRatio":y["oversize_ratio"]})
before_bytes=sum(a[k]["file_bytes"] for k in common)
after_bytes=sum(b[k]["file_bytes"] for k in common)
lines+=["",f"Matched total encoded bytes: {before_bytes} -> {after_bytes}.",
        f"New or worsened sharpness flags: {len(regressions)}.",
        "Unmatched observations require review; no claim of savings for those observations."]
bad=[r for r in after if r["observed_visible"] and r["status"]=="not loaded"]
lines.append(f"Visible local images not loaded: {len(bad)}.")
(out/"regressions.json").write_text(json.dumps(regressions,indent=2)+"\n")
print("Sharpness regression details:", json.dumps(regressions,ensure_ascii=False),flush=True)
(out/"unmatched.json").write_text(json.dumps({"beforeOnly":[a[k] for k in sorted(missing)],"afterOnly":[b[k] for k in sorted(new)]},indent=2)+"\n")
summary="\n".join(lines)+"\n"
(out/"report.md").write_text(summary)
print(summary,flush=True)
if not common or len(common)<.95*len(a) or regressions or bad or after_bytes>=before_bytes:
    raise RuntimeError("Comparison did not pass the safety and savings gate")
