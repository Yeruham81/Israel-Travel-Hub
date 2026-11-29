#!/usr/bin/env python3
"""Rank actual heavy selected raster files and trial exact-source, quality-gated WebP variants.
Read-only with respect to the website: all trial files and reports stay in the audit artifact.
"""
import hashlib
import io
import json
import math
from collections import defaultdict
from pathlib import Path
from urllib.parse import urlsplit

from PIL import Image, ImageOps
from optimize_home_card_responsive import fidelity
from optimize_guide_images import resolve_export, original_keys, FORMATS

ROOT = Path(".output/public").resolve()
OUT = Path("heavy-image-report")
MIN_BYTES = 100_000
MIN_SAVING = 20_000
MIN_FRACTION = .20

def sha(raw):
    return hashlib.sha256(raw).hexdigest()

def known_sources():
    hashes = defaultdict(list)
    derived = {}
    reusable = defaultdict(set)

    def register(source, candidate):
        if source.is_file() and candidate.is_file() and source != candidate:
            reusable[sha(source.read_bytes())].add(candidate)
    for p in sorted(Path("src/assets").rglob("*")):
        if p.is_file() and p.suffix.lower() in FORMATS and not any(
            "responsive" in part or part.endswith("-hub") for part in p.parts
        ):
            hashes[sha(p.read_bytes())].append(p)
    # Use the exact recorded provenance of earlier stage 3 derivatives.
    for name in ("TEL_AVIV_STAY", "JERUSALEM_STAY", "ATTRACTION", "TOUR", "SHORE", "GUIDE"):
        report = json.loads(Path(f"docs/{name}_IMAGE_REPORT.json").read_text())
        for item in report["sources"]:
            source = Path(item["source"])
            if not source.is_file() or sha(source.read_bytes()) != item["sourceSha256"]:
                raise RuntimeError("Source integrity mismatch: " + str(source))
            for v in item["variants"]:
                p = Path(v["path"])
                if p.is_file():
                    if not p.stem.endswith("-" + sha(p.read_bytes())[:12]):
                        raise RuntimeError("Derivative integrity mismatch: " + str(p))
                    derived[sha(p.read_bytes())] = source
                    register(source, p)
    for item in json.loads(Path("docs/STAGE5_IMAGE_OPTIMIZATION.json").read_text())["originals"]:
        source = Path(item["source"])
        if source.is_file() and sha(source.read_bytes()) == item["sha256"]:
            for v in item["variants"]:
                p = Path("public") / v["url"].lstrip("/")
                if p.is_file():
                    derived[sha(p.read_bytes())] = source
                    register(source, p)
    # Other documented hub derivatives are only reuse candidates, not authoritative
    # original mappings. Recheck their dimensions and fidelity below.
    for name in ("HOMEPAGE", "AIRPORT_HUB", "TOURS_HUB", "SHORE_HUB", "ATTRACTIONS_HUB"):
        report = json.loads(Path(f"docs/{name}_IMAGE_DELIVERY_REPORT.json").read_text())
        for item in report.get("files", report.get("rows", [])):
            source = item.get("source") or item.get("original")
            if not source:
                continue
            paths = [v["path"] for v in item.get("variants", [])]
            candidate = item.get("optimized") or item.get("served")
            if candidate:
                paths.append(candidate)
            for path in paths:
                register(Path(source), Path(path))
    return hashes, derived, reusable

def qualifies_saving(size, selected_bytes):
    return selected_bytes - size >= MIN_SAVING and size <= selected_bytes * (1-MIN_FRACTION)


def existing_candidates(original, paths, selected_bytes, min_width, max_width):
    result = []
    for p in sorted(paths):
        size = p.stat().st_size
        if not qualifies_saving(size, selected_bytes):
            continue
        try:
            with Image.open(p) as opened:
                if getattr(opened, "is_animated", False) or "A" in opened.getbands() or "transparency" in opened.info:
                    continue
                decoded = ImageOps.exif_transpose(opened).convert("RGB")
            w, h = decoded.size
            if not min_width <= w <= max_width or w > original.width:
                continue
            if abs(h - round(original.height * w / original.width)) > 1:
                continue
            reference = original.resize((w, h), Image.Resampling.LANCZOS)
            psnr, ssim = fidelity(reference, decoded)
        except (OSError, ValueError):
            continue
        if psnr >= 32 and ssim >= .96:
            result.append({
                "existingPath": str(p), "sha256": sha(p.read_bytes()),
                "width": w, "height": h, "bytes": size,
                "savingBytes": selected_bytes-size,
                "psnr": round(psnr,3), "ssim": round(ssim,5),
            })
    return sorted(result, key=lambda x:(x["bytes"], -x["width"], x["existingPath"]))


def encode(original, width, selected_bytes):
    height = round(original.height * width / original.width)
    if min(width, height) < 32 or width > original.width:
        return None
    reference = original.resize((width, height), Image.Resampling.LANCZOS)
    for quality in (76, 82, 88, 94):
        buf = io.BytesIO()
        reference.save(buf, "WEBP", quality=quality, method=6)
        binary = buf.getvalue()
        if not qualifies_saving(len(binary), selected_bytes):
            continue
        with Image.open(io.BytesIO(binary)) as decoded:
            psnr, ssim = fidelity(reference, decoded.convert("RGB"))
        if psnr >= 32 and ssim >= .96:
            return binary, quality, psnr, ssim, height
    return None

def main():
    rows = json.loads(Path("sitewide-image-report/samples.json").read_text())
    coverage = json.loads(Path("sitewide-image-report/coverage.json").read_text())
    if not coverage or len(coverage) != len({c["page"] for c in coverage}) * 4 or any(
        c["result"] != "ok" for c in coverage
    ):
        raise RuntimeError("Incomplete sitewide coverage")
    OUT.mkdir(exist_ok=True)
    (OUT / "trials").mkdir(exist_ok=True)
    hashes, derived, reusable = known_sources()
    groups = defaultdict(list)
    for r in rows:
        if r["observed_visible"] and r["loaded"] and (r["file_bytes"] or 0) >= MIN_BYTES and r["required_width"]:
            groups[r["selected"]].append(r)
    # Prioritize actual observed byte burden, not the largest stored but unused originals.
    ranked = sorted(groups.items(), key=lambda kv: sum(r["file_bytes"] for r in kv[1]), reverse=True)
    report = []
    for url, observed in ranked:
        sample = observed[0]
        selected = resolve_export(ROOT, url)
        item = {
            "selected": urlsplit(url).path,
            "selectedBytes": sample["file_bytes"],
            "selectedWidth": sample["file_width"],
            "observations": len(observed),
            "pages": sorted({r["page"] for r in observed}),
            "profiles": sorted({r["profile"] for r in observed}),
            "existingCandidateMaxSaving": max(r["candidate_saving_bytes"] for r in observed),
            "requiredWidths": sorted({r["required_width"] for r in observed}),
            "trials": [],
            "reuse": [],
            "observedSlots": [{"page":r["page"], "profile":r["profile"], "index":r["index"],
                               "alt":r["alt"], "src":r["src"], "requiredWidth":r["required_width"],
                               "selectedWidth":r["file_width"]} for r in observed],
        }
        report.append(item)
        if not selected:
            item["reason"] = "No local raster file"
            continue
        raw = selected.read_bytes()
        source = derived.get(sha(raw))
        if source is None:
            keys = original_keys(selected, hashes, ROOT)
            # Public file is accepted only as the direct image source, not an unidentified derivative.
            keys = [p for p in keys if not any("responsive" in x or x.endswith("-hub") for x in p.parts)]
            if any(p.parts[0] == "public" for p in keys) and not any(
                urlsplit(r["src"]).path == urlsplit(url).path for r in observed
            ):
                keys = [p for p in keys if p.parts[0] == "src"]
            source = next(iter(keys), None)
        if source is None:
            item["reason"] = "No proven exact source; retain existing file"
            continue
        item["source"] = str(source)
        source_raw = source.read_bytes()
        item["sourceSha256"] = sha(source_raw)
        with Image.open(io.BytesIO(source_raw)) as opened:
            if getattr(opened, "is_animated", False) or "A" in opened.getbands() or "transparency" in opened.info:
                item["reason"] = "Transparency or animation"
                continue
            original = ImageOps.exif_transpose(opened).convert("RGB")
        if abs(original.width/original.height - sample["file_width"]/sample["file_height"]) >= .03:
            item["reason"] = "Crop/aspect ratio differs; preserve art direction"
            continue
        requested = defaultdict(list)
        for r in observed:
            # Do not shrink any observation already limited by source resolution.
            if r["required_width"] > r["file_width"]:
                continue
            width = min(r["file_width"], original.width, max(192, math.ceil(r["required_width"]/64)*64))
            if width >= r["required_width"]:
                requested[width].append(r)
        # Test common measured widths, the largest required group and equal-resolution
        # compression as well. Reuse earlier exact-source files if they pass again.
        widths = set(sorted(requested, key=lambda w: (-len(requested[w]), w))[:4])
        if requested:
            widths.add(max(requested))
            widths.add(min(sample["file_width"], original.width))
        all_reuse = existing_candidates(
            original, reusable[item["sourceSha256"]], sample["file_bytes"],
            min(requested) if requested else sample["file_width"],
            min(sample["file_width"], original.width),
        ) if requested else []
        for width in sorted(widths):
            applicable = [r for r in observed if r["required_width"] <= width <= r["file_width"]]
            if not applicable:
                continue
            need = max(r["required_width"] for r in applicable)
            candidates = [v for v in all_reuse if need <= v["width"] <= width]
            if candidates:
                best = dict(candidates[0])
                best["eligibleObservations"] = sum(
                    r["required_width"] <= best["width"] <= r["file_width"] for r in observed
                )
                if not any(v["existingPath"] == best["existingPath"] for v in item["reuse"]):
                    item["reuse"].append(best)
                continue
            result = encode(original, width, sample["file_bytes"])
            if result is None:
                continue
            binary, quality, psnr, ssim, height = result
            name = f"{source.stem}-{sha(source_raw)[:10]}-{width}-{sha(binary)[:12]}.webp"
            (OUT / "trials" / name).write_bytes(binary)
            item["trials"].append({
                "file": "trials/" + name, "width": width, "height": height,
                "bytes": len(binary), "savingBytes": sample["file_bytes"]-len(binary),
                "quality": quality, "psnr": round(psnr,3), "ssim": round(ssim,5),
                "eligibleObservations": len(applicable),
            })
        if not item["trials"] and not item["reuse"]:
            item["reason"] = "No candidate meeting size, fidelity and savings thresholds"
    (OUT / "candidates.json").write_text(json.dumps(report, indent=2, ensure_ascii=False)+"\n")
    approved = [x for x in report if x["trials"] or x["reuse"]]
    reuse_count = sum(len(x["reuse"]) for x in approved)
    reuse_paths = {v["existingPath"] for x in approved for v in x["reuse"]}
    trial_paths = {v["file"] for x in approved for v in x["trials"]}
    estimated_saving = 0
    eligible_count = 0
    for x in approved:
        for slot in x["observedSlots"]:
            options = [v for v in x["trials"] + x["reuse"]
                       if slot["requiredWidth"] <= v["width"] <= slot["selectedWidth"]]
            if options:
                eligible_count += 1
                estimated_saving += x["selectedBytes"] - min(v["bytes"] for v in options)
    lines = [
        "# Stage 4 heavy-image candidate audit", "",
        f"Complete scans: {len(coverage)}; heavy selected files: {len(report)}.",
        f"Files with quality-qualified candidates: {len(approved)}; unique new trial files: {len(trial_paths)}.",
        f"Verified reuse options: {reuse_count}; unique existing files: {len(reuse_paths)}.",
        f"Potential savings in {eligible_count} individually eligible observations: {estimated_saving} bytes.",
        "Potential savings assume suitable per-slot selection and must be verified in a candidate browser scan.",
        "Criteria: selected file >=100 KB; candidate saves >=20 KB and >=20%; PSNR >=32; SSIM >=0.96.",
        "These are encoded file trials, not browser selection or network savings. Nothing is published.",
        "", "| Selected file | Bytes | Observations | Pages | Best candidate bytes | Saving bytes | Reuse options | New trials |",
        "|---|---:|---:|---:|---:|---:|---:|---:|",
    ]
    for item in approved:
        best = min(item["trials"] + item["reuse"], key=lambda x:x["bytes"])
        lines.append(f"| {item['selected']} | {item['selectedBytes']} | {item['observations']} | {len(item['pages'])} | {best['bytes']} | {best['savingBytes']} | {len(item['reuse'])} | {len(item['trials'])} |")
    lines += ["", "## Other heavy files", ""]
    for item in report:
        if not item["trials"] and not item["reuse"]:
            lines.append(f"- {item['selected']} ({item['selectedBytes']} bytes): {item.get('reason','not qualified')}")
    summary = "\n".join(lines)+"\n"
    (OUT / "report.md").write_text(summary)
    print(summary, flush=True)

if __name__ == "__main__":
    main()
