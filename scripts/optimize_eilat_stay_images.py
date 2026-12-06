#!/usr/bin/env python3
"""Create only useful, exact-source Eilat stay derivatives with the existing fidelity gate."""
import hashlib
import io
import json
import math
import re
from pathlib import Path
from urllib.parse import unquote, urlsplit
from PIL import Image, ImageOps
from optimize_home_card_responsive import fidelity

OUT = Path("public/images/eilat-stay-responsive")
MODULE = Path("src/lib/eilat-stay-variants.ts")
SOURCES = [
    *sorted(Path("public/images/eilat-stays").glob("*.webp")),
    *[Path("public/images/attractions") / (name + ".webp") for name in (
        "eilat", "eilat-at-dusk", "eilat-birdwatching-park", "eilat-botanical-garden",
        "eilat-coral-beach", "eilat-glass-bottom-boat", "eilat-mountains-tour",
        "eilat-snorkeling-coral", "eilat-underwater-observatory", "eilat-water-sports",
    )],
    Path("src/assets/eilat/waterfront.webp"),
    Path("src/assets/eilat/coral-reef.webp"),
    Path("src/assets/home/timna-park-feature-optimized.webp"),
]
ROOT = Path(".output/public")
REPORT = Path("docs/EILAT_STAY_IMAGE_REPORT.json")

def digest(raw):
    return hashlib.sha256(raw).hexdigest()

def local(value):
    if not value or value.startswith("data:"):
        return None
    parsed = urlsplit(value)
    if parsed.netloc not in ("", "www.israel-taxi.com"):
        return None
    p = ROOT / unquote(parsed.path).lstrip("/")
    return p if p.is_file() else None

def main():
    rows = json.loads(Path("sitewide-image-report/samples.json").read_text())
    hashed = {}
    for p in ROOT.glob("assets/*"):
        if p.is_file() and p.suffix == ".webp":
            hashed.setdefault(digest(p.read_bytes()), []).append(p)
    OUT.mkdir(parents=True, exist_ok=True)
    imports, entries, report = [], [], []
    mountain_factor, guide_card_sizes = None, None
    for source in SOURCES:
        raw = source.read_bytes()
        source_hash = digest(raw)
        with Image.open(io.BytesIO(raw)) as opened:
            if getattr(opened, "is_animated", False) or "A" in opened.getbands():
                raise RuntimeError("Unexpected non-opaque photo: " + str(source))
            original = ImageOps.exif_transpose(opened).convert("RGB")
        if source.parts[0] == "public":
            exported = {ROOT / source.relative_to("public")}
        else:
            exported = set(hashed.get(source_hash, []))
        observations = [row for row in rows if row["loaded"] and row["observed_visible"]
                        and row["required_width"] and local(row["src"]) in exported]
        # Compensate for crop height using original dimensions and observed geometry.
        if source.name == "eilat-mountains-tour.webp":
            mountain_factor = math.ceil(max(1, original.width / original.height * 9 / 16) * 1.05 * 100) / 100
            print("Mountain crop factor:", mountain_factor, "native:", original.size, flush=True)
        if source.name == "marina-overview.webp":
            slot = [r for r in observations if r["page"] == "/accommodation/eilat/"
                    and r["alt"] == "Eilat marina and northern resort district seen from above"]
            wide = [r["required_width"] / r["dpr"] for r in slot if not r["profile"].startswith("mobile")]
            assert wide, "Missing measured editorial guide promo slot"
            wide_width = math.ceil(max(wide) * 1.10)
            mobile_factor = math.ceil(max(1, original.width / original.height * 10 / 16) * 1.05 * 100) / 100
            guide_card_sizes = f"(min-width: 640px) {wide_width}px, calc({100*mobile_factor:.2f}vw - {34*mobile_factor:.2f}px)"
            print("Guide card sizes:", guide_card_sizes, "native:", original.size, flush=True)
        # Preserve existing derivatives; add measured width gaps and native fallback
        # only for the known Eilat photographs. No unrelated assets are changed.
        candidate_widths = set()
        for row in observations:
            need = min(original.width, max(192, math.ceil(row["required_width"] / 64) * 64))
            candidate_widths.add(need)
        if not observations:
            # A photo may only be exposed by expanding the catalog, or be rewritten
            # by the heavy image resolver. Include useful grid and hero slot sizes.
            candidate_widths.update(min(original.width, w) for w in (192, 320, 384, 512, 640, 768))
        if "eilat-stays" in source.parts:
            candidate_widths.update(min(original.width, w) for w in (192, 256, 384, 512, 640, 768))
        existing = {}
        for row in observations:
            for match in re.finditer(r"(?:^|,\s*)(\S+)\s+(\d+)w\s*(?=,|$)", row["srcset"]):
                p = local(match.group(1))
                if p:
                    existing[int(match.group(2))] = p.stat().st_size
        variants = []
        for width in sorted(candidate_widths):
            if width >= original.width or width < 64:
                continue
            if any(width <= w <= width * 1.12 and n < len(raw) for w, n in existing.items()):
                continue
            height = round(original.height * width / original.width)
            reference = original.resize((width, height), Image.Resampling.LANCZOS)
            for quality in (76, 82, 88, 94):
                buf = io.BytesIO()
                reference.save(buf, "WEBP", quality=quality, method=6)
                binary = buf.getvalue()
                if len(binary) >= len(raw) * .90:
                    continue
                with Image.open(io.BytesIO(binary)) as decoded:
                    assert decoded.size == reference.size
                    psnr, ssim = fidelity(reference, decoded.convert("RGB"))
                if psnr < 32 or ssim < .96:
                    continue
                dest = OUT / f"{source.stem}-{source_hash[:10]}-{width}-{digest(binary)[:12]}.webp"
                dest.write_bytes(binary)
                variants.append({"width": width, "height": height, "bytes": len(binary),
                                 "quality": quality, "psnr": round(psnr, 3), "ssim": round(ssim, 5),
                                 "path": str(dest)})
                break
        assert source.read_bytes() == raw
        if not variants:
            continue
        if source.parts[0] == "src":
            key = f"source{len(imports)}"
            imports.append(f'import {key} from "@/{source.relative_to("src").as_posix()}";')
        else:
            key = json.dumps("/" + source.relative_to("public").as_posix())
        pieces = [json.dumps("/" + Path(v["path"]).relative_to("public").as_posix() + f' {v["width"]}w') for v in variants]
        pieces.append(key + ' + " ' + str(original.width) + 'w"')
        entries.append("  [" + key + ", " + ' + ", " + '.join(pieces) + "],")
        report.append({"source": str(source), "sha256": source_hash, "nativeWidth": original.width,
                       "nativeHeight": original.height, "bytes": len(raw),
                       "observations": len(observations), "variants": variants})
        print("QUALITY", source, len(raw), [(v["width"],v["bytes"],v["psnr"],v["ssim"]) for v in variants], flush=True)
    assert report and any("marina-overview" in s["source"] for s in report), "No qualified editorial hero variants"
    template = MODULE.read_text()
    start = template.index("const variants = ")
    end = template.index("\n\nexport function", start)
    assert mountain_factor and guide_card_sizes
    constants = f'\nconst mountainCropFactor: number = {mountain_factor};\nexport const eilatGuideCardSizes = {json.dumps(guide_card_sizes)};'
    MODULE.write_text(template[:start] + "\n".join(imports) + "\n\nconst variants = new Map<string, string>([\n" + "\n".join(entries) + "\n]);" + constants + template[end:])
    REPORT.write_text(json.dumps({"minPSNR":32,"minSSIM":.96,"sources":report}, indent=2)+"\n")
    print("Generated",sum(len(s["variants"]) for s in report),"quality-verified responsive files",flush=True)

if __name__ == "__main__":
    main()
