#!/usr/bin/env python3
"""Create a deterministic registry from the measured stage 4 candidate inventory."""
import hashlib
import json
import shutil
from pathlib import Path

REPORT = Path("heavy-image-report")
OUT = Path("public/images/heavy-responsive")
MODULE = Path("src/lib/heavy-image-variants.ts")
def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

items = json.loads((REPORT/"candidates.json").read_text())
exclude = Path("heavy-exclusions.json")
blocked = set(json.loads(exclude.read_text())) if exclude.exists() else set()
if OUT.exists():
    shutil.rmtree(OUT)
OUT.mkdir(parents=True)
imports, rows, inventory = {}, [], []
for item in items:
    if item["selected"] in blocked:
        continue
    options = item["reuse"] + item["trials"]
    if not options:
        continue
    source = Path(item["source"])
    if sha(source) != item["sourceSha256"]:
        raise RuntimeError("Original changed: " + str(source))
    best = {}
    for v in sorted(options, key=lambda v:(v["bytes"], "existingPath" not in v)):
        best.setdefault(v["width"], v)
    entries, recorded = [], []
    for width,v in sorted(best.items()):
        if not (v["psnr"] >= 32 and v["ssim"] >= .96 and
                item["selectedBytes"]-v["bytes"] >= 20000 and
                v["bytes"] <= item["selectedBytes"]*.8 and width <= item["selectedWidth"]):
            raise RuntimeError("Invalid candidate")
        if "existingPath" in v:
            p = Path(v["existingPath"])
            if sha(p) != v["sha256"]:
                raise RuntimeError("Existing variant changed")
        else:
            p = OUT / Path(v["file"]).name
            shutil.copyfile(REPORT/v["file"],p)
            if not p.stem.endswith("-"+sha(p)[:12]):
                raise RuntimeError("Generated hash mismatch")
        if p.stat().st_size != v["bytes"]:
            raise RuntimeError("Candidate bytes mismatch")
        if p.parts[0]=="src":
            if str(p) not in imports:
                imports[str(p)] = f"asset{len(imports)}"
            url = imports[str(p)]
        else:
            url = json.dumps("/"+p.relative_to("public").as_posix())
        entries.append(f"{{url:{url},width:{width},bytes:{v['bytes']}}}")
        recorded.append(dict(v,path=str(p),sha256=sha(p)))
    rows.append(f"[{json.dumps(item['selected'])},{{width:{item['selectedWidth']},candidates:[{','.join(entries)}]}}]")
    inventory.append(dict(selected=item["selected"],selectedBytes=item["selectedBytes"],selectedWidth=item["selectedWidth"],
                          source=item["source"],sourceSha256=item["sourceSha256"],variants=recorded))
if not inventory:
    raise RuntimeError("No heavy candidates remain")
header='\n'.join(f'import {alias} from "@/{Path(p).relative_to("src").as_posix()}";' for p,alias in imports.items())
MODULE.write_text(header+'\nexport type HeavyImage = { width: number; candidates: {url:string;width:number;bytes:number}[] };\n'
                  +'export const heavyImages = new Map<string, HeavyImage>([\n'+',\n'.join(rows)+'\n]);\n')
Path("docs/HEAVY_IMAGE_REPORT.json").write_text(json.dumps(dict(sources=inventory,blocked=sorted(blocked)),indent=2)+"\n")
print("Installed heavy selections:",len(inventory),"new files:",len(list(OUT.glob("*.webp"))),"excluded:",len(blocked))
