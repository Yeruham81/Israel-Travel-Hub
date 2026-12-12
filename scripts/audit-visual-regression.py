#!/usr/bin/env python3
"""Compare every sitemap page in two static exports, on the same browser and runner.

Capture the entire document in bounded-height tiles, preserving pixel alignment.
Keep before/after/diff PNGs for changed tiles and hashes for every captured tile.
This is a read-only review report, not automatic approval of visual differences.
"""
import argparse
import hashlib
import io
import json
import threading
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright

TILE = 3000
FIXED_TIME = datetime(2026, 12, 12, 12, tzinfo=timezone.utc)


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_args):
        pass


def serve(root):
    server = ThreadingHTTPServer(
        ("127.0.0.1", 0), partial(QuietHandler, directory=str(root))
    )
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return server, f"http://127.0.0.1:{server.server_port}"


def paths(root):
    tree = ET.parse(root / "sitemap.xml")
    urls = [urlsplit(n.text) for n in tree.findall(".//{*}url/{*}loc")]
    result = sorted(u.path for u in urls)
    assert len(result) == len(set(result)), "Duplicate sitemap URL"
    assert all(u.path.startswith("/") and not u.query and not u.fragment for u in urls)
    return result


def prepare(page, origin, path):
    response = page.goto(origin + path, wait_until="load", timeout=60000)
    assert response and response.ok, f"Navigation failed: {origin}{path}"
    assert urlsplit(page.url).path == path, f"Unexpected redirect: {page.url}"
    # Trigger actual lazy loading (including custom IntersectionObservers).
    page.evaluate("""async () => {
      await document.fonts.ready;
      let y = 0;
      let steps = 0;
      while (y < document.documentElement.scrollHeight) {
        if (++steps > 350) throw new Error("Unbounded document height");
        window.scrollTo(0, y);
        await new Promise(r => setTimeout(r, 55));
        y += Math.max(200, Math.floor(innerHeight * 0.8));
      }
      window.scrollTo(0, 0);
      await Promise.race([
        Promise.allSettled([...document.images].map(i => i.decode())),
        new Promise(r => setTimeout(r, 8000))
      ]);
      await document.fonts.ready;
      await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    }""")
    page.mouse.move(0, 0)
    return page.evaluate("""() => ({
      height: Math.max(document.documentElement.scrollHeight, innerHeight),
      width: document.documentElement.scrollWidth,
      brokenLocalImages: [...document.images].filter(i => {
        const url = i.currentSrc || i.src;
        return url && new URL(url, location.href).origin === location.origin &&
          (!i.complete || !i.naturalWidth);
      }).map(i => new URL(i.currentSrc || i.src, location.href).pathname)
    })""")


def capture(page, y, width, height):
    if height <= 0:
        return None, None
    png = page.screenshot(
        full_page=True,
        clip={"x": 0, "y": y, "width": width, "height": height},
        animations="disabled",
        caret="hide",
        scale="css",
        timeout=60000,
    )
    image = Image.open(io.BytesIO(png)).convert("RGB")
    assert image.size == (width, height), f"Unexpected screenshot size {image.size}"
    return image, hashlib.sha256(png).hexdigest()


def compare(before, after, width, height):
    a = Image.new("RGB", (width, height), "white")
    b = a.copy()
    if before is not None:
        a.paste(before, (0, 0))
    if after is not None:
        b.paste(after, (0, 0))
    delta = ImageChops.difference(a, b)
    red, green, blue = delta.split()
    maximum = ImageChops.lighter(ImageChops.lighter(red, green), blue)
    histogram = maximum.histogram()
    changed = sum(histogram[1:])
    strong = sum(histogram[13:])
    return a, b, delta, changed, strong, maximum.getbbox()


def init_page(browser, origin, width, height):
    context = browser.new_context(
        viewport={"width": width, "height": height},
        device_scale_factor=1,
        color_scheme="light",
        reduced_motion="reduce",
        locale="en-US",
        timezone_id="Asia/Jerusalem",
        service_workers="block",
    )

    def route_request(route):
        url = urlsplit(route.request.url)
        if url.scheme not in ("http", "https") or (
            f"{url.scheme}://{url.netloc}" == origin
        ):
            route.continue_()
        else:
            route.abort()

    context.route("**/*", route_request)
    page = context.new_page()
    page.clock.set_fixed_time(FIXED_TIME)
    response = page.goto(origin + "/", wait_until="load", timeout=60000)
    assert response and response.ok
    page.get_by_role("button", name="Accept essential", exact=True).click(timeout=20000)
    page.get_by_role("dialog", name="Cookie settings").wait_for(state="hidden")
    return context, page


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--baseline", type=Path, required=True)
    parser.add_argument("--candidate", type=Path, required=True)
    parser.add_argument("--width", type=int, required=True)
    parser.add_argument("--height", type=int, required=True)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--expected-pages", type=int, default=125)
    args = parser.parse_args()
    baseline_paths = paths(args.baseline)
    candidate_paths = paths(args.candidate)
    assert baseline_paths == candidate_paths, "Sitemap page sets differ"
    assert len(baseline_paths) == args.expected_pages, (
        f"Expected {args.expected_pages} pages; found {len(baseline_paths)}"
    )
    args.out.mkdir(parents=True, exist_ok=True)
    before_server, before_origin = serve(args.baseline)
    after_server, after_origin = serve(args.candidate)
    results = []
    try:
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(headless=True)
            before_context, before_page = init_page(
                browser, before_origin, args.width, args.height
            )
            after_context, after_page = init_page(
                browser, after_origin, args.width, args.height
            )
            for index, path in enumerate(baseline_paths, 1):
                before_meta = prepare(before_page, before_origin, path)
                after_meta = prepare(after_page, after_origin, path)
                max_height = max(before_meta["height"], after_meta["height"])
                pixels = 0
                strong = 0
                tiles = []
                folder = args.out / f"{index:03d}"
                for y in range(0, max_height, TILE):
                    bh = max(0, min(TILE, before_meta["height"] - y))
                    ah = max(0, min(TILE, after_meta["height"] - y))
                    before, before_hash = capture(before_page, y, args.width, bh)
                    after, after_hash = capture(after_page, y, args.width, ah)
                    height = max(bh, ah)
                    a, b, delta, changed, large, bbox = compare(
                        before, after, args.width, height
                    )
                    pixels += changed
                    strong += large
                    tile = {
                        "y": y,
                        "beforeHeight": bh,
                        "afterHeight": ah,
                        "beforeSha256": before_hash,
                        "afterSha256": after_hash,
                        "changedPixels": changed,
                        "strongChangedPixels": large,
                        "bounds": bbox,
                    }
                    if changed or bh != ah:
                        folder.mkdir(exist_ok=True)
                        prefix = folder / f"{y:06d}"
                        a.save(str(prefix) + "-before.png")
                        b.save(str(prefix) + "-after.png")
                        delta.point(lambda n: min(255, n * 3)).save(
                            str(prefix) + "-diff.png"
                        )
                        tile["images"] = str(prefix.relative_to(args.out))
                    tiles.append(tile)
                total = args.width * max_height
                item = {
                    "path": path,
                    "before": before_meta,
                    "after": after_meta,
                    "changedPixels": pixels,
                    "changedPercent": round(100 * pixels / total, 5),
                    "strongChangedPercent": round(100 * strong / total, 5),
                    "tiles": tiles,
                }
                results.append(item)
                print("[visual-page] " + json.dumps({
                    k: v for k, v in item.items() if k != "tiles"
                }), flush=True)
                # Preserve completed results if a later page fails.
                (args.out / "pages.json").write_text(
                    json.dumps(results, indent=2), encoding="utf-8"
                )
            before_context.close()
            after_context.close()
            browser.close()
    finally:
        before_server.shutdown()
        after_server.shutdown()

    assert len(results) == args.expected_pages
    changed_pages = [
        x for x in results
        if x["changedPixels"] or x["before"]["height"] != x["after"]["height"]
        or x["before"]["width"] != x["after"]["width"]
    ]
    lines = [
        f"# Visual review: {args.width} × {args.height}",
        "",
        f"Compared {len(results)} pages; {len(changed_pages)} require visual review.",
        "Differences are observations, not automatic pass/fail decisions.",
        "External HTTP requests blocked; essential consent; light mode; DPR 1.",
        "Percentages cover the full document at viewport width. Strong differences",
        "have a maximum RGB channel delta above 12. Exact differences are also reported.",
        "",
        "| Page | Changed % | Strong % | Height before → after | Scroll width before → after |",
        "|---|---:|---:|---:|---:|",
    ]
    for x in sorted(results, key=lambda p: p["changedPercent"], reverse=True):
        lines.append(
            f'| {x["path"]} | {x["changedPercent"]:.5f} | '
            f'{x["strongChangedPercent"]:.5f} | '
            f'{x["before"]["height"]} → {x["after"]["height"]} | '
            f'{x["before"]["width"]} → {x["after"]["width"]} |'
        )
    (args.out / "report.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"[visual-summary] {len(results)} pages, {len(changed_pages)} changed", flush=True)


if __name__ == "__main__":
    main()
