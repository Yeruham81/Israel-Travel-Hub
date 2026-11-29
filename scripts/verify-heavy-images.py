#!/usr/bin/env python3
"""Recheck committed stage 4 inventory against actual image bytes and original pixels."""
import hashlib
import json
from pathlib import Path
from PIL import Image, ImageOps
from optimize_home_card_responsive import fidelity

def sha(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()

report = json.loads(Path("docs/HEAVY_IMAGE_REPORT.json").read_text())
registry = Path("src/lib/heavy-image-variants.ts").read_text()
assert report["sources"]
seen = set()
generated = set()
for item in report["sources"]:
    selected = item["selected"]
    assert selected not in seen and selected not in report["blocked"]
    seen.add(selected)
    assert json.dumps(selected) in registry
    source = Path(item["source"])
    assert sha(source) == item["sourceSha256"], source
    with Image.open(source) as opened:
        original = ImageOps.exif_transpose(opened).convert("RGB")
    assert item["selectedBytes"] >= 100000
    widths = set()
    for v in item["variants"]:
        p = Path(v["path"])
        assert sha(p) == v["sha256"] and p.stat().st_size == v["bytes"], p
        assert item["selectedBytes"] - v["bytes"] >= 20000
        assert v["bytes"] <= item["selectedBytes"] * .8
        assert v["width"] not in widths
        widths.add(v["width"])
        assert v["width"] <= min(original.width, item["selectedWidth"])
        assert abs(v["height"] - round(original.height * v["width"] / original.width)) <= 1
        with Image.open(p) as opened:
            decoded = ImageOps.exif_transpose(opened).convert("RGB")
        assert decoded.size == (v["width"], v["height"]), p
        psnr, ssim = fidelity(original.resize(decoded.size, Image.Resampling.LANCZOS), decoded)
        assert psnr >= 32 and ssim >= .96, (p, psnr, ssim)
        assert v["psnr"] >= 32 and v["ssim"] >= .96
        assert p.name in registry, p
        if "file" in v:
            generated.add(p)
assert generated == set(Path("public/images/heavy-responsive").glob("*.webp"))
print("Verified", len(seen), "selections and", len(generated), "new files")
