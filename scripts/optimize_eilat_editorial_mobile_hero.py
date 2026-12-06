#!/usr/bin/env python3
"""Native-width center crop of the existing marina hero; no upscaling."""
import hashlib
import io
import json
from pathlib import Path
from PIL import Image, ImageOps
from optimize_home_card_responsive import fidelity

SOURCE=Path("public/images/eilat-stays/marina-overview.webp")
DEST=Path("public/images/eilat-stays/marina-overview-mobile-v1.webp")
raw=SOURCE.read_bytes()
with Image.open(io.BytesIO(raw)) as im:
    original=ImageOps.exif_transpose(im).convert("RGB")
assert original.size==(755,503),original.size
height=round(original.width*9/16)
top=(original.height-height)//2
crop=original.crop((0,top,original.width,top+height))
chosen=None
for quality in (76,82,88,94):
    buf=io.BytesIO()
    crop.save(buf,"WEBP",quality=quality,method=6)
    data=buf.getvalue()
    with Image.open(io.BytesIO(data)) as decoded:
        assert decoded.size==crop.size
        psnr,ssim=fidelity(crop,decoded.convert("RGB"))
    print("HERO_QUALITY_CANDIDATE",quality,len(data),psnr,ssim,flush=True)
    if psnr>=32 and ssim>=.96 and len(data)<=98000 and len(data)<len(raw)*.9:
        chosen=data,quality,psnr,ssim
        break
assert chosen,"No quality-preserving mobile savings; retain original"
data,quality,psnr,ssim=chosen
DEST.write_bytes(data)
assert SOURCE.read_bytes()==raw
report={"source":str(SOURCE),"sha256":hashlib.sha256(raw).hexdigest(),
        "sourceSize":list(original.size),"sourceBytes":len(raw),"mobile":str(DEST),
        "mobileSize":list(crop.size),"mobileBytes":len(data),"crop":[0,top,755,top+height],
        "quality":quality,"psnr":round(psnr,3),"ssim":round(ssim,5)}
Path("docs/EILAT_EDITORIAL_MOBILE_HERO_REPORT.json").write_text(json.dumps(report,indent=2)+"\n")
print("HERO_QUALITY",json.dumps(report),flush=True)
