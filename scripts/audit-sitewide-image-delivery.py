#!/usr/bin/env python3
"""Measure actual image selections and layout in the isolated static production export."""
import argparse
import csv
from concurrent.futures import ThreadPoolExecutor
import json
import math
import mimetypes
import re
import xml.etree.ElementTree as ET
from collections import Counter, defaultdict
from functools import lru_cache
from pathlib import Path
from urllib.parse import unquote, urlsplit

from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(".output/public").resolve()
ORIGIN = "https://www.israel-taxi.com"
OUT = Path("sitewide-image-report")
PROFILES = (
    ("mobile-2x", 390, 844, 2),
    ("mobile-3x", 390, 844, 3),
    ("desktop-1x", 1440, 900, 1),
    ("desktop-2x", 1440, 900, 2),
)

SNAPSHOT = """() => Array.from(document.images).map((img, index) => {
  const r = img.getBoundingClientRect();
  const style = getComputedStyle(img);
  const section = img.closest('section, article, main, header, footer');
  const heading = section?.querySelector('h1,h2,h3,h4');
  return {
    index, src: img.getAttribute('src') || '', selected: img.currentSrc || '',
    srcset: img.getAttribute('srcset') || '', sizes: img.getAttribute('sizes') || '',
    pictureSources: Array.from(img.parentElement?.tagName === 'PICTURE' ?
      img.parentElement.querySelectorAll('source') : []).map(s => ({
        srcset: s.getAttribute('srcset') || '', media: s.getAttribute('media') || '',
        matches: !s.media || matchMedia(s.media).matches
      })),
    alt: img.alt, loading: img.loading, complete: img.complete, naturalWidth: img.naturalWidth,
    width: r.width, height: r.height, top: r.top, bottom: r.bottom,
    visible: r.width > 0 && r.height > 0 && style.visibility !== 'hidden' &&
      style.display !== 'none' && r.bottom > 0 && r.top < innerHeight,
    fit: style.objectFit, section: section?.id || heading?.textContent?.trim().slice(0,100) ||
      section?.tagName || '', inMain: !!img.closest('main')
  };
})"""


def local_file(url):
    parsed = urlsplit(url)
    if parsed.scheme != "https" or parsed.netloc != "www.israel-taxi.com":
        return None
    try:
        path = (ROOT / unquote(parsed.path).lstrip("/")).resolve()
        if not path.is_relative_to(ROOT):
            return None
        if path.is_dir():
            path = path / "index.html"
        return path if path.is_file() else None
    except (OSError, ValueError):
        return None


@lru_cache(maxsize=None)
def image_info(url):
    path = local_file(url)
    if not path:
        return None
    try:
        with Image.open(path) as im:
            # EXIF orientation matters for JPEG dimensions.
            orientation = im.getexif().get(274, 1)
            w, h = im.size
            if orientation in (5, 6, 7, 8):
                w, h = h, w
            return w, h, path.stat().st_size, im.format
    except (OSError, ValueError):
        return None


def serve(route):
    request = route.request
    parsed = urlsplit(request.url)
    # No request may reach production or a third-party provider. Only static GETs.
    if parsed.scheme != "https" or parsed.netloc != "www.israel-taxi.com":
        route.abort()
        return
    if request.method not in ("GET", "HEAD") or parsed.path.startswith("/api/"):
        route.abort()
        return
    if request.resource_type == "document" and request.frame.parent_frame:
        route.abort()
        return
    path = local_file(request.url)
    if not path:
        route.fulfill(status=404, body="Not in static export")
        return
    mime = mimetypes.guess_type(path.name)[0] or "application/octet-stream"
    if path.suffix in (".js", ".mjs"):
        mime = "text/javascript"
    route.fulfill(status=200, path=str(path), content_type=mime)


def candidates(item):
    # Local w-descriptor sets only. Density descriptors remain recorded as raw evidence.
    from urllib.parse import urljoin
    sets = [item["srcset"]] + [s["srcset"] for s in item["pictureSources"] if s["matches"]]
    result = set()
    for value in sets:
        # The URL token may contain commas, notably a Vite inline data URL.
        for match in re.finditer(r"(?:^|,\s*)(\S+)\s+\d+w\s*(?=,|$)", value):
            url = match.group(1)
            if not url.startswith("data:"):
                result.add(urljoin(ORIGIN, url))
    return result


def evaluate(path, profile, dpr, item):
    row = {
        "page": path, "profile": profile, "dpr": dpr, "index": item["index"],
        "section": item["section"], "alt": item["alt"], "src": item["src"],
        "selected": item["selected"], "srcset": item["srcset"], "sizes": item["sizes"],
        "picture_sources": json.dumps(item["pictureSources"], ensure_ascii=False),
        "css_width": round(item["width"], 1), "css_height": round(item["height"], 1),
        "object_fit": item["fit"], "loading": item["loading"], "in_main": item["inMain"],
        "observed_visible": item["visible"], "loaded": item["complete"] and item["naturalWidth"] > 0,
        "file_width": None, "file_height": None, "file_bytes": None, "format": "",
        "required_width": None, "oversize_ratio": None, "smaller_candidate": "",
        "candidate_saving_bytes": 0, "status": "",
    }
    if not item["visible"]:
        row["status"] = "not observed visible"
        return row
    if not item["selected"]:
        row["status"] = "no selected source"
        return row
    if item["selected"].startswith("data:"):
        row["status"] = "inline image (no separate request)"
        return row
    info = image_info(item["selected"])
    if info is None:
        parsed = urlsplit(item["selected"])
        row["status"] = ("external or inline" if parsed.netloc != "www.israel-taxi.com"
                         else "local vector or unavailable")
        return row
    w, h, size, fmt = info
    row.update(file_width=w, file_height=h, file_bytes=size, format=fmt)
    if not row["loaded"]:
        row["status"] = "not loaded"
        return row
    ratio = w / h
    cssw, cssh = item["width"], item["height"]
    needed = cssw
    if item["fit"] == "cover":
        needed = max(cssw, cssh * ratio)
    elif item["fit"] in ("contain", "scale-down"):
        needed = min(cssw, cssh * ratio)
    elif item["fit"] == "fill":
        needed = max(cssw, cssh * ratio)
    required = max(1, math.ceil(needed * dpr))
    oversize = w / required
    row.update(required_width=required, oversize_ratio=round(oversize, 3))
    smaller = []
    for url in candidates(item):
        other = image_info(url)
        if other and other[0] >= required and other[2] < size and abs(other[0]/other[1]-ratio) < .03:
            smaller.append((other[2], url))
    if smaller:
        best_size, best_url = min(smaller)
        row["candidate_saving_bytes"] = size - best_size
        row["smaller_candidate"] = best_url
    if oversize >= 1.4 and size >= 15000:
        row["status"] = "oversized"
    elif row["candidate_saving_bytes"] >= 10000:
        row["status"] = "existing smaller candidate"
    elif oversize < .8 and min(cssw, cssh) >= 80:
        row["status"] = "check high-density sharpness"
    else:
        row["status"] = "reasonable"
    return row


# Wait for fonts, hydration and visible image geometry to settle before sampling.
# Do not change the required-width calculation or suppress any regression.
def settled_snapshot(page):
    return page.evaluate("""async () => {
      await document.fonts.ready;
      const visible = () => Array.from(document.images).filter(img => {
        const r = img.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight;
      });
      await Promise.race([
        Promise.allSettled(visible().map(img => img.decode())),
        new Promise(resolve => setTimeout(resolve, 1500))
      ]);
      const signature = () => JSON.stringify(visible().map(img => {
        const r = img.getBoundingClientRect();
        return [img.currentSrc, r.width, r.height, img.complete];
      }));
      let previous = signature(), stable = 0;
      for (let i = 0; i < 30; i++) {
        await new Promise(resolve => setTimeout(resolve, 50));
        const next = signature();
        stable = next === previous ? stable + 1 : 0;
        if (stable >= 4) return (() => Array.from(document.images).map((img, index) => {
  const r = img.getBoundingClientRect();
  const style = getComputedStyle(img);
  const section = img.closest('section, article, main, header, footer');
  const heading = section?.querySelector('h1,h2,h3,h4');
  return {
    index, src: img.getAttribute('src') || '', selected: img.currentSrc || '',
    srcset: img.getAttribute('srcset') || '', sizes: img.getAttribute('sizes') || '',
    pictureSources: Array.from(img.parentElement?.tagName === 'PICTURE' ?
      img.parentElement.querySelectorAll('source') : []).map(s => ({
        srcset: s.getAttribute('srcset') || '', media: s.getAttribute('media') || '',
        matches: !s.media || matchMedia(s.media).matches
      })),
    alt: img.alt, loading: img.loading, complete: img.complete, naturalWidth: img.naturalWidth,
    width: r.width, height: r.height, top: r.top, bottom: r.bottom,
    visible: r.width > 0 && r.height > 0 && style.visibility !== 'hidden' &&
      style.display !== 'none' && r.bottom > 0 && r.top < innerHeight,
    fit: style.objectFit, section: section?.id || heading?.textContent?.trim().slice(0,100) ||
      section?.tagName || '', inMain: !!img.closest('main')
  };
}))();
        previous = next;
      }
      throw new Error("Visible image geometry did not stabilize");
    }""")
    
    
def scan(page, path, profile, height, dpr):
    response = page.goto(ORIGIN + path, wait_until="domcontentloaded", timeout=25000)
    if response is None or response.status != 200:
        raise RuntimeError(f"HTML status {response.status if response else 'none'}")
    page.wait_for_load_state("networkidle", timeout=25000)
    page.evaluate("() => document.fonts.ready")
    seen = {}
    # Scroll each viewport so lazy images and content-visibility sections are laid out.
    y = 0
    max_scrolls = 150
    finished = False
    for _ in range(max_scrolls):
        page.evaluate("(y) => window.scrollTo({top:y,behavior:'instant'})", y)
        items = settled_snapshot(page)
        for item in items:
            if item["visible"]:
                key = (item["index"], item["src"])
                previous = seen.get(key)
                if previous is None or item["complete"] and item["naturalWidth"] > 0 or not previous["naturalWidth"]:
                    seen[key] = item
        actual = page.evaluate("() => ({y:scrollY, height:document.documentElement.scrollHeight})")
        if actual["y"] + height >= actual["height"] - 5:
            finished = True
            break
        y += max(200, int(height * .75))
    # Give the final viewport a chance to finish pending local image decodes.
    page.wait_for_timeout(150)
    for item in settled_snapshot(page):
        key = (item["index"], item["src"])
        if item["visible"]:
            previous = seen.get(key)
            if previous is None or (item["complete"] and item["naturalWidth"] > 0) or not previous["naturalWidth"]:
                seen[key] = item
        elif key not in seen:
            seen[key] = item
    rows = [evaluate(path, profile, dpr, item) for item in seen.values()]
    return rows, finished


def summarize(rows, coverage, paths, profiles):
    counts = Counter(r["status"] for r in rows)
    groups = defaultdict(list)
    for row in rows:
        if row["status"] in ("oversized", "existing smaller candidate"):
            groups[row["selected"]].append(row)
    ranked = sorted(groups.items(), key=lambda kv: (
        max(r["candidate_saving_bytes"] for r in kv[1]),
        max((r["file_bytes"] or 0) * (1 - min(1, 1/(r["oversize_ratio"] or 1)**2)) for r in kv[1]),
        len(kv[1])
    ), reverse=True)
    lines = ["# Sitewide Image Delivery Audit", "",
             f"Requested sitemap pages: {len(paths)}; profiles: {len(profiles)}; "
             f"successful complete scans: {sum(c['result']=='ok' for c in coverage)}/{len(paths)*len(profiles)}.",
             f"Image observations: {len(rows)}; flagged distinct selected URLs: {len(groups)}.",
             "Static production export, browser navigation isolated from all external network requests.",
             "Byte counts are local encoded files, not transfer measurements. No PSI score or compression savings inferred.",
             "Required widths account for DPR and object-fit crop. Oversize threshold: >=1.4x width and >=15 KB.",
             "High-density sharpness flag: <0.8x required width; not a recommendation to upscale.",
             "CSS background images, external widgets, closed interactive content and unobserved carousel states are outside this scan.",
             "", "## Status counts"]
    lines += [f"- {key}: {value}" for key, value in sorted(counts.items())]
    lines += ["", "## Profiles", "",
              "| Profile | Complete scans | Loaded local raster observations | Oversized | Smaller candidate | Sharpness flags |",
              "|---|---:|---:|---:|---:|---:|"]
    for profile, _, _, _ in profiles:
        subset = [r for r in rows if r["profile"] == profile]
        n = Counter(r["status"] for r in subset)
        lines.append(f"| {profile} | {sum(c['profile']==profile and c['result']=='ok' for c in coverage)} | "
                     f"{sum(r['loaded'] and r['file_width'] is not None for r in subset)} | "
                     f"{n['oversized']} | {n['existing smaller candidate']} | {n['check high-density sharpness']} |")
    lines += ["", "## Highest-priority selected files (top 40)", "",
              "| File | Observations | Pages | Largest selected file bytes | Max width ratio | Existing candidate saving bytes | Example page/profile |",
              "|---|---:|---:|---:|---:|---:|---|"]
    for url, group in ranked[:40]:
        sample = max(group, key=lambda r: (r["candidate_saving_bytes"], r["oversize_ratio"] or 0))
        lines.append(f"| {urlsplit(url).path} | {len(group)} | {len(set(r['page'] for r in group))} | "
                     f"{max(r['file_bytes'] for r in group)} | {max(r['oversize_ratio'] or 0 for r in group):.2f} | "
                     f"{max(r['candidate_saving_bytes'] for r in group)} | {sample['page']} {sample['profile']} |")
    by_page = defaultdict(list)
    for r in rows:
        if r["status"] in ("oversized", "existing smaller candidate"):
            by_page[r["page"]].append(r)
    lines += ["", "## Pages with most flagged image observations (top 30)", "",
              "| Page | Flagged observations | Distinct selected files |", "|---|---:|---:|"]
    for path, group in sorted(by_page.items(), key=lambda x: len(x[1]), reverse=True)[:30]:
        lines.append(f"| {path} | {len(group)} | {len(set(r['selected'] for r in group))} |")
    lines += ["", "## Incomplete scans"]
    lines += [f"- {c['page']} {c['profile']}: {c['result']}" for c in coverage if c["result"] != "ok"] or ["None."]
    lines += ["", "Full observations, page/profile coverage and ranked assets are available in the artifact."]
    (OUT / "ranked-assets.json").write_text(json.dumps([
        {"selected": u, "observations": len(g), "pages": sorted(set(r["page"] for r in g)),
         "max_ratio": max(r["oversize_ratio"] or 0 for r in g),
         "max_candidate_saving_bytes": max(r["candidate_saving_bytes"] for r in g)}
        for u,g in ranked
    ], indent=2)+"\n")
    summary = "\n".join(lines)+"\n"
    (OUT / "report.md").write_text(summary)
    print(summary, flush=True)


def scan_profile(config, paths):
    profile, width, height, dpr = config
    rows, coverage = [], []
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        context = browser.new_context(viewport={"width": width, "height": height},
                                      device_scale_factor=dpr, is_mobile=profile.startswith("mobile"),
                                      has_touch=profile.startswith("mobile"),
                                      reduced_motion="reduce", service_workers="block")
        context.route("**/*", serve)
        for index, path in enumerate(paths):
            page = context.new_page()
            try:
                found, finished = scan(page, path, profile, height, dpr)
                rows.extend(found)
                result = "ok" if finished else "scroll cap reached"
                if path == "/":
                    try:
                        page.evaluate("() => window.scrollTo(0,0)")
                        page.screenshot(path=str(OUT / f"homepage-{profile}.png"), timeout=10000)
                    except Exception as exc:
                        print(f"{profile} screenshot warning: {str(exc)[:120]}", flush=True)
            except Exception as exc:
                result = str(exc).splitlines()[0][:250]
            finally:
                page.close()
            coverage.append({"page": path, "profile": profile, "result": result})
            print(f"{profile} {index+1}/{len(paths)} {path} {result}", flush=True)
        context.close()
        browser.close()
    (OUT / f"coverage-{profile}.json").write_text(json.dumps(coverage, indent=2)+"\n")
    (OUT / f"samples-{profile}.json").write_text(json.dumps(rows, ensure_ascii=False)+"\n")
    return rows, coverage


def self_test():
    data = "data:image/webp;base64," + "A"*400
    item = {"srcset": data+" 240w, /assets/real.webp 480w", "pictureSources": []}
    assert candidates(item) == {ORIGIN+"/assets/real.webp"}
    assert local_file(data) is None
    assert local_file(ORIGIN + "/" + "A"*400) is None
    assert local_file(ORIGIN + "/../outside") is None
    print("Inline srcset and invalid-path fixtures passed.", flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--scope", choices=("full", "homepage", "tel-aviv-stays", "jerusalem-stays", "eilat-stays", "attractions", "tours", "shore-excursions", "guides"), default="full")
    parser.add_argument("--workers", type=int, choices=(1, 2, 4), default=2)
    parser.add_argument("--self-test", action="store_true")
    args = parser.parse_args()
    self_test()
    if args.self_test:
        return
    OUT.mkdir(exist_ok=True)
    sitemap = ET.parse(ROOT / "sitemap.xml")
    urls = [urlsplit(x.text or "") for x in sitemap.findall(".//{*}loc")]
    paths = sorted({u.path for u in urls if u.scheme == "https" and u.netloc == "www.israel-taxi.com"})
    if len(paths) != len(urls) or len(paths) < 50 or len(paths) > 250 or "/" not in paths:
        raise RuntimeError("Unexpected sitemap coverage or origin")
    if args.scope == "homepage":
        paths = ["/"]
    if args.scope == "tel-aviv-stays":
        paths = [p for p in paths if p.startswith("/accommodation/tel-aviv/") or p == "/travel-blog/where-to-stay-in-tel-aviv/"]
        if len(paths) != 10:
            raise RuntimeError("Expected Tel Aviv hub, eight neighborhoods and editorial guide")
    if args.scope == "jerusalem-stays":
        paths = [p for p in paths if p.startswith("/accommodation/jerusalem/") or p == "/travel-blog/where-to-stay-in-jerusalem/"]
        if len(paths) != 8:
            raise RuntimeError("Expected Jerusalem hub, six neighborhoods and editorial guide")
    if args.scope == "eilat-stays":
        paths = [p for p in paths if p.startswith("/accommodation/eilat/") or p == "/travel-blog/best-hotels-in-eilat/"]
        if len(paths) != 5:
            raise RuntimeError("Expected five Eilat accommodation and editorial pages")
    if args.scope == "attractions":
        paths = [p for p in paths if p.startswith("/attractions/")]
        if len(paths) != 26:
            raise RuntimeError("Expected attraction hub and 25 destination pages")
    if args.scope == "tours":
        paths = [p for p in paths if p.startswith("/tours/")]
        if len(paths) != 11:
            raise RuntimeError("Expected tours hub and ten canonical category pages; found: " + ", ".join(paths))
    if args.scope == "shore-excursions":
        paths = [p for p in paths if p.startswith("/shore-excursions/")]
        if len(paths) != 3 or "/shore-excursions/" not in paths:
            raise RuntimeError("Expected shore excursions hub and two port pages; found: " + ", ".join(paths))
    if args.scope == "guides":
        paths = [p for p in paths if p.startswith("/travel-blog/")]
        if len(paths) != 43 or "/travel-blog/" not in paths:
            raise RuntimeError("Expected travel blog hub and 42 canonical guides; found: " + ", ".join(paths))
    profiles = PROFILES + (("tablet-1x", 768, 1024, 1), ("tablet-2x", 768, 1024, 2)) if args.scope == "eilat-stays" else PROFILES
    rows, coverage = [], []
    with ThreadPoolExecutor(max_workers=args.workers) as executor:
        for found, done in executor.map(lambda config: scan_profile(config, paths), profiles):
            rows.extend(found)
            coverage.extend(done)
    (OUT / "coverage.json").write_text(json.dumps(coverage, indent=2)+"\n")
    (OUT / "samples.json").write_text(json.dumps(rows, ensure_ascii=False, indent=2)+"\n")
    if not rows:
        raise RuntimeError("No image observations collected")
    with (OUT / "samples.csv").open("w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=list(rows[0]))
        writer.writeheader()
        writer.writerows(rows)
    summarize(rows, coverage, paths, profiles)
    if len(coverage) != len(paths)*len(profiles) or any(c["result"] != "ok" for c in coverage):
        raise RuntimeError("Incomplete coverage; see retained diagnostic report")


if __name__ == "__main__":
    main()
