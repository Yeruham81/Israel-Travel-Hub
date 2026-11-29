#!/usr/bin/env python3
"""Generate exact-source, quality-gated responsive variants from measured travel guide slots."""
import argparse
import hashlib
import io
import json
import math
import re
from collections import defaultdict
from pathlib import Path
from urllib.parse import unquote, urljoin, urlsplit

from PIL import Image, ImageOps
from optimize_home_card_responsive import fidelity

OUT = Path("public/images/guide-responsive")
MODULE = Path("src/lib/guide-variants.ts")
REPORT = Path("docs/GUIDE_IMAGE_REPORT.json")
ORIGIN = "https://www.israel-taxi.com"
FORMATS = {".jpg", ".jpeg", ".png", ".webp"}
FLAGGED = {"oversized", "existing smaller candidate", "check high-density sharpness"}


def digest(data):
    return hashlib.sha256(data).hexdigest()


def resolve_export(root, src):
    u = urlsplit(urljoin(ORIGIN, src))
    if u.scheme != "https" or u.netloc != "www.israel-taxi.com":
        return None
    p = (root / unquote(u.path).lstrip("/")).resolve()
    try:
        return p if p.is_relative_to(root) and p.suffix.lower() in FORMATS and p.is_file() else None
    except OSError:
        return None


def original_keys(path, hashes, root):
    # Public files and imported Vite originals are identified by exact bytes.
    rel = path.relative_to(root).as_posix()
    public = Path("public") / rel
    raw = path.read_bytes()
    if public.is_file() and public.read_bytes() == raw:
        return [public]
    if rel.startswith("assets/"):
        return hashes.get(digest(raw), [])
    return []


def make_variant(original, width, source_bytes):
    height = round(original.height * width / original.width)
    if min(width, height) < 32 or width > original.width:
        return None
    reference = original.resize((width, height), Image.Resampling.LANCZOS)
    for quality in (76, 82, 88, 94):
        buf = io.BytesIO()
        reference.save(buf, "WEBP", quality=quality, method=6)
        raw = buf.getvalue()
        if len(raw) >= len(source_bytes):
            continue
        with Image.open(io.BytesIO(raw)) as decoded:
            psnr, ssim = fidelity(reference, decoded.convert("RGB"))
            if decoded.size != reference.size:
                raise RuntimeError("Unexpected dimensions")
        if psnr >= 32 and ssim >= .96:
            return raw, quality, psnr, ssim, height
    return None


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--baseline-root", type=Path, required=True)
    parser.add_argument("--samples", type=Path, required=True)
    parser.add_argument("--exclusions", type=Path)
    args = parser.parse_args()
    root = args.baseline_root.resolve()
    rows = json.loads(args.samples.read_text())
    hashes = defaultdict(list)
    for path in sorted(Path("src/assets").rglob("*")):
        if path.is_file() and path.suffix.lower() in FORMATS:
            # Never make another generation from an earlier generated derivative.
            if any("responsive" in part or part.endswith("-hub") for part in path.parts):
                continue
            hashes[digest(path.read_bytes())].append(path)
    groups, skipped = defaultdict(list), []
    for row in rows:
        if not row["loaded"] or not row["observed_visible"] or not row["required_width"]:
            continue
        path = resolve_export(root, row["src"])
        if not path:
            continue
        keys = original_keys(path, hashes, root)
        if not keys:
            if row["status"] in FLAGGED:
                skipped.append({"page":row["page"],"src":row["src"],"reason":"No exact non-derived source"})
            continue
        for key in keys:
            if any("responsive" in part or part.endswith("-hub") for part in key.parts):
                continue
            groups[key].append(row)
    # Reuse all previously generated exact-source widths. Only fill measured gaps.
    prior_widths = defaultdict(set)
    for name in ("TEL_AVIV_STAY_IMAGE_REPORT.json", "JERUSALEM_STAY_IMAGE_REPORT.json", "ATTRACTION_IMAGE_REPORT.json", "TOUR_IMAGE_REPORT.json", "SHORE_IMAGE_REPORT.json"):
        for item in json.loads((Path("docs") / name).read_text())["sources"]:
            prior_widths[item["sourceSha256"]].update(v["width"] for v in item["variants"])
    blocked_sources = set()
    if args.exclusions and args.exclusions.is_file():
        for src in json.loads(args.exclusions.read_text()):
            path = resolve_export(root, src)
            if path:
                blocked_sources.update(original_keys(path, hashes, root))
    OUT.mkdir(parents=True, exist_ok=True)
    report, entries, imports, blocked_keys = [], [], [], []
    for source in sorted(blocked_sources):
        if str(source).startswith("src/"):
            alias = f"source{len(imports)}"
            imports.append(f'import {alias} from "@/{source.relative_to("src").as_posix()}";')
            blocked_keys.append(alias)
        else:
            blocked_keys.append(json.dumps("/"+source.relative_to("public").as_posix()))
    print("Conservative source fallbacks:", [str(p) for p in sorted(blocked_sources)], flush=True)
    for source, observations in sorted(groups.items()):
        if source in blocked_sources:
            continue
        flags = [r for r in observations if r["status"] in FLAGGED]
        if not flags:
            continue
        raw = source.read_bytes()
        with Image.open(io.BytesIO(raw)) as opened:
            # Do not drop transparency or animation to optimize photographs.
            if getattr(opened,"is_animated",False) or "A" in opened.getbands() or "transparency" in opened.info:
                skipped.append({"src":str(source),"reason":"Transparency or animation"})
                continue
            original = ImageOps.exif_transpose(opened).convert("RGB")
        native_width = original.width
        if min(original.size) < 32:
            continue
        requested = defaultdict(list)
        for r in flags:
            need = r["required_width"]
            if need > native_width:
                if r["status"] == "check high-density sharpness":
                    need = native_width
                else:
                    continue
            width = min(native_width, max(192, math.ceil(need/64)*64))
            if width in prior_widths[digest(raw)]:
                continue
            # Only create a new size if an existing exact-source candidate
            # cannot already satisfy the measured requirement economically.
            candidates = []
            for match in re.finditer(r"(?:^|,\s*)(\S+)\s+(\d+)w\s*(?=,|$)",r["srcset"] or ""):
                p = resolve_export(root,match.group(1))
                if not p:
                    continue
                w = int(match.group(2))
                try:
                    with Image.open(p) as img:
                        iw,ih = ImageOps.exif_transpose(img).size
                    if iw == w and abs(iw/ih - original.width/original.height) < .03:
                        candidates.append((w,p.stat().st_size))
                except (OSError,ValueError):
                    pass
            if any(need <= w <= width*1.12 and n < r["file_bytes"] for w,n in candidates):
                continue
            requested[width].append(r)
        if not requested:
            continue
        widths = sorted(requested,key=lambda w:(-len(requested[w]),w))[:5]
        variants = []
        for width in sorted(widths):
            result = make_variant(original,width,raw)
            if not result:
                continue
            binary,quality,psnr,ssim,height = result
            # Accept only useful savings for an oversize observation, or
            # a genuinely higher-resolution candidate for a sharpness flag.
            useful = any((r["status"] == "check high-density sharpness" and width > r["file_width"])
                         or len(binary) < r["file_bytes"]*.9 for r in requested[width])
            if not useful:
                continue
            dest = OUT / f"{source.stem}-{digest(raw)[:10]}-{width}-{digest(binary)[:12]}.webp"
            dest.write_bytes(binary)
            variants.append({"width":width,"height":height,"bytes":len(binary),"quality":quality,
                             "psnr":round(psnr,3),"ssim":round(ssim,5),"path":str(dest)})
        if not variants:
            continue
        if source.read_bytes() != raw:
            raise RuntimeError("Original source changed")
        if str(source).startswith("src/"):
            alias = f"source{len(imports)}"
            imports.append(f'import {alias} from "@/{source.relative_to("src").as_posix()}";')
            key = alias
        else:
            key = json.dumps("/"+source.relative_to("public").as_posix())
        pieces = [json.dumps("/"+Path(v["path"]).relative_to("public").as_posix()+" "+str(v["width"])+"w") for v in variants]
        if variants[-1]["width"] < native_width:
            pieces.append(key+' + " '+str(native_width)+'w"')
        entries.append("  ["+key+", "+' + ", " + '.join(pieces)+"],")
        report.append({"source":str(source),"sourceSha256":digest(raw),"sourceWidth":native_width,
                       "sourceHeight":original.height,"sourceBytes":len(raw),"flaggedObservations":len(flags),
                       "variants":variants})
    if not report:
        raise RuntimeError("No quality-qualified useful variants; inspect baseline")
    template = MODULE.read_text()
    start = template.index("const variants = ")
    end = template.index("\n\nexport function",start)
    module = template[:start] + "\n".join(imports) + "\n\nconst variants = new Map<string, string>([\n" + "\n".join(entries) + "\n]);\nconst blocked = new Set<string>([" + ", ".join(blocked_keys) + "]);" + template[end:]
    MODULE.write_text(module)
    REPORT.write_text(json.dumps({"minPSNR":32,"minSSIM":.96,"sources":report,"skipped":skipped,"blockedSources":[str(p) for p in sorted(blocked_sources)]},indent=2)+"\n")
    print("Sources:",len(report),"derivatives:",sum(len(r["variants"]) for r in report),flush=True)
    print("Minimum PSNR:",min(v["psnr"] for r in report for v in r["variants"]),
          "Minimum SSIM:",min(v["ssim"] for r in report for v in r["variants"]),flush=True)
    for r in report:
        print(r["source"],r["sourceBytes"],[(v["width"],v["bytes"]) for v in r["variants"]],flush=True)


if __name__ == "__main__":
    main()
