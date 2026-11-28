#!/usr/bin/env python3
"""Generate homepage-only, uncropped responsive derivatives with fidelity checks."""
import hashlib
import io
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageOps

SOURCES = [
    "public/images/home/transfer-jerusalem-tower-of-david.webp",
    "public/images/home/transfer-tel-aviv-beach-skyline.webp",
    "public/images/home/transfer-haifa-bahai-gardens.webp",
    "public/images/home/transfer-ein-bokek-aerial.webp",
    "public/images/attractions/jerusalem.webp",
    "src/assets/home/hero-tel-aviv-large.webp",
    "public/images/tours/masada-ruins.webp",
    "src/assets/guides/2026-10/jerusalem-to-bethlehem.webp",
    "public/images/attractions/sea-of-galilee.webp",
    "public/images/attractions/haifa-coast.webp",
    "src/assets/shore-excursions/ashdod-shore-excursions.webp",
    "src/assets/shore-excursions/haifa-shore-excursions.webp",
    "public/images/home/accommodation-jerusalem-ai.webp",
    "public/images/home/accommodation-tel-aviv-jaffa-ai.webp",
    "public/images/home/accommodation-tiberias-galilee-ai.webp",
    "public/images/home/accommodation-dead-sea-ai.webp",
    "public/images/home/accommodation-haifa-ai.webp",
    "src/assets/guides/rosh-hanikra.jpg",
    "src/assets/negev/ramon-panorama.webp",
    "src/assets/guides/capernaum.jpg",
    "src/assets/guides/mount-tabor.jpg",
    "public/images/attractions/mount-of-olives.webp",
    "src/assets/eilat/waterfront.webp",
    "public/images/home/uber-in-israel-phone-question.webp",
    "src/assets/guides/esim-israel.jpeg",
    "public/images/travel-blog/featured-ben-gurion-arrival.webp",
    "public/images/travel-blog/featured-getting-around-israel.webp",
    "src/assets/guides/israel-travel-tips-hero.webp",
    "public/images/travel-blog/featured-airport-jerusalem.webp"
]
OUT = Path("src/assets/home-card-responsive")
MODULE = Path("src/lib/home-card-variants.ts")
REPORT = Path("docs/HOME_CARD_RESPONSIVE_REPORT.json")
WIDTHS = (240, 320, 480, 640, 960)


def fidelity(reference, decoded):
    a = np.asarray(reference, dtype=np.float64)
    b = np.asarray(decoded, dtype=np.float64)
    mse = np.mean((a-b)**2)
    psnr = 99.0 if mse == 0 else 10*np.log10(255**2/mse)
    # Local luminance SSIM over complete 8x8 blocks, plus RGB PSNR.
    def blocks(image):
        gray = np.asarray(image.convert("L"), dtype=np.float64)
        h, w = gray.shape
        return gray[:h//8*8, :w//8*8].reshape(h//8, 8, w//8, 8).transpose(0,2,1,3).reshape(-1,64)
    x, y = blocks(reference), blocks(decoded)
    mx, my = x.mean(1), y.mean(1)
    vx, vy = x.var(1), y.var(1)
    cov = ((x-mx[:,None])*(y-my[:,None])).mean(1)
    c1, c2 = (0.01*255)**2, (0.03*255)**2
    ssim = ((2*mx*my+c1)*(2*cov+c2)/((mx**2+my**2+c1)*(vx+vy+c2))).mean()
    return float(psnr), float(ssim)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    imports, entries, report = [], [], []
    for index, filename in enumerate(SOURCES):
        source = Path(filename)
        original_bytes = source.read_bytes()
        source_digest = hashlib.sha256(original_bytes).hexdigest()
        with Image.open(source) as opened:
            original = ImageOps.exif_transpose(opened).convert("RGB")
        source_width, source_height = original.size
        if min(original.size) < 32:
            raise ValueError(f"Invalid card source: {source}")
        variants = []
        for width in sorted({min(w, source_width) for w in WIDTHS}):
            reference = original.resize((width, round(source_height*width/source_width)), Image.Resampling.LANCZOS)
            selected = None
            for quality in (76, 82, 88, 94):
                output = io.BytesIO()
                reference.save(output, "WEBP", quality=quality, method=6)
                binary = output.getvalue()
                with Image.open(io.BytesIO(binary)) as check:
                    assert check.size == reference.size and check.format == "WEBP"
                    psnr, ssim = fidelity(reference, check.convert("RGB"))
                if psnr >= 32 and ssim >= .96:
                    selected = (binary, quality, psnr, ssim)
                    break
            if selected is None:
                # Never force a low-fidelity copy to satisfy an arbitrary budget.
                continue
            binary, quality, psnr, ssim = selected
            if len(binary) >= len(original_bytes):
                continue
            digest = hashlib.sha256(binary).hexdigest()[:12]
            dest = OUT / f"{index:02d}-{source.stem}-{width}-{digest}.webp"
            dest.write_bytes(binary)
            alias = f"variant{index}_{width}"
            imports.append(f'import {alias} from "@/{dest.relative_to("src").as_posix()}";')
            variants.append({"width": width, "height": reference.height, "bytes": len(binary),
                             "quality": quality, "psnr": round(psnr, 3), "ssim": round(ssim, 5),
                             "file": str(dest), "alias": alias})
        assert source.read_bytes() == original_bytes
        if filename.startswith("src/"):
            key = f"source{index}"
            imports.append(f'import {key} from "@/{source.relative_to("src").as_posix()}";')
        else:
            key = json.dumps("/" + source.relative_to("public").as_posix())
        if variants:
            pieces = [v["alias"] + ' + " ' + str(v["width"]) + 'w"' for v in variants]
            if variants[-1]["width"] < source_width:
                pieces.append(key + ' + " ' + str(source_width) + 'w"')
            entries.append("  [" + key + ", " + ' + ", " + '.join(pieces) + "],")
        report.append({"source": filename, "sourceWidth": source_width, "sourceHeight": source_height,
                       "sourceBytes": len(original_bytes), "sourceSha256": source_digest,
                       "variants": [{k:v for k,v in x.items() if k!="alias"} for x in variants]})
    MODULE.write_text("// Generated by scripts/optimize_home_card_responsive.py; originals remain authoritative.\n"+
                      "\n".join(imports)+"\n\nconst variants = new Map<string, string>([\n"+
                      "\n".join(entries)+"\n]);\n\nexport function homeCardSrcSet(src: string): string | undefined {\n  return variants.get(src);\n}\n")
    REPORT.write_text(json.dumps({"sources": report, "minPSNR":32, "minSSIM":.96}, indent=2)+"\n")
    for item in report:
        print(item["source"], item["sourceBytes"], [(v["width"],v["bytes"],v["quality"],v["ssim"]) for v in item["variants"]])
    print("Sources:", len(report), "with variants:", sum(bool(x["variants"]) for x in report),
          "generated:", sum(len(x["variants"]) for x in report))


if __name__ == "__main__":
    main()
