#!/usr/bin/env python3
"""Compare the four existing taxi destination cards, without masking differences."""
import argparse
import io
import json
import math
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright

PAGE = "/travel-blog/ben-gurion-airport-taxis/"
GRID = '[data-testid="airport-taxi-destination-cards"]'


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_args):
        pass


def serve(root):
    server = ThreadingHTTPServer(
        ("127.0.0.1", 0), partial(QuietHandler, directory=str(root))
    )
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return server, f"http://127.0.0.1:{server.server_port}"


def open_page(browser, origin, width, height):
    context = browser.new_context(
        viewport={"width": width, "height": height},
        device_scale_factor=1,
        color_scheme="light",
        reduced_motion="no-preference",
        locale="en-US",
        timezone_id="Asia/Jerusalem",
        service_workers="block",
    )
    def route_request(route):
        url = urlsplit(route.request.url)
        if url.scheme not in ("http", "https") or f"{url.scheme}://{url.netloc}" == origin:
            route.continue_()
        else:
            route.abort()
    context.route("**/*", route_request)
    page = context.new_page()
    response = page.goto(origin + PAGE, wait_until="load", timeout=60000)
    assert response and response.ok
    page.get_by_role("button", name="Accept essential", exact=True).click(timeout=20000)
    page.get_by_role("dialog", name="Cookie settings").wait_for(state="hidden")
    return context, page


def ready(page, card):
    page.bring_to_front()
    card.evaluate("(el) => el.scrollIntoView({block: 'center', inline: 'nearest'})")
    card.evaluate("""async el => {
      await Promise.all([...el.querySelectorAll('img')].map(i => i.decode()));
      await document.fonts.load('600 16px "Instrument Sans"');
      await document.fonts.ready;
      await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    }""")
    page.wait_for_timeout(400)


def metadata(card):
    return card.evaluate("""el => {
      const a = el.matches('a') ? el : el.querySelector('a');
      const box = el.getBoundingClientRect();
      const style = getComputedStyle(el);
      const textNodes = [...el.querySelectorAll('span')].filter(s => !s.querySelector('span'));
      return {
        href: a.getAttribute('href'), target: a.getAttribute('target'),
        rel: a.getAttribute('rel'), text: el.innerText.replace(/\\s+/g, ' ').trim(),
        title: textNodes[0].innerText.trim(),
        images: [...el.querySelectorAll('img')].map(i => ({
          alt: i.alt, src: i.getAttribute('src'), srcset: i.getAttribute('srcset'),
          sizes: i.getAttribute('sizes'), width: i.getAttribute('width'),
          height: i.getAttribute('height'), loading: i.getAttribute('loading'),
          decoding: i.getAttribute('decoding'), loaded: i.complete && i.naturalWidth > 0,
          currentSrc: new URL(i.currentSrc, document.baseURI).pathname,
          naturalSize: [i.naturalWidth, i.naturalHeight]
        })),
        dimensions: [box.width, box.height],
        position: [box.x, box.y],
        hover: el.matches(":hover"), focus: el.matches(":focus-within"),
        imageStyle: [...el.querySelectorAll("img")].map(i => {
          const s = getComputedStyle(i);
          return ["transform", "transformOrigin", "objectFit", "objectPosition",
            "imageRendering", "filter", "opacity", "transitionDuration",
            "transitionTimingFunction", "transitionProperty"].map(k => s[k]);
        }),
        textStyle: textNodes.map(n => {
          const s = getComputedStyle(n.querySelector("a") || n);
          const range = document.createRange();
          range.selectNodeContents(n.querySelector("a") || n);
          return {
            style: ["fontFamily", "fontSize", "fontWeight", "fontStyle", "lineHeight",
              "letterSpacing", "color", "textDecorationLine", "textAlign", "whiteSpace",
              "textTransform"].map(k => s[k]),
            rects: [...range.getClientRects()].filter(r => r.width && r.height).map(r => [
              r.x - box.x, r.y - box.y, r.width, r.height
            ])
          };
        }),
        layout: [...el.querySelectorAll('img, span')].map(n => {
          const r = n.getBoundingClientRect();
          return [r.x-box.x, r.y-box.y, r.width, r.height];
        }),
        style: ['backgroundColor', 'borderColor', 'borderRadius', 'boxShadow',
          'outlineColor', 'outlineStyle', 'outlineWidth', 'outlineOffset'].map(k => style[k]),
      };
    }""")


def hit_test(card):
    return card.evaluate("""el => {
      const r = el.getBoundingClientRect();
      const expected = el.matches('a') ? el : el.querySelector('a');
      const points = [];
      for (const x of [0.1, 0.5, 0.9]) {
        for (const y of [0.1, 0.3, 0.5, 0.7, 0.9]) {
          points.push([r.left+r.width*x, r.top+r.height*y]);
        }
      }
      points.push([r.left+0.5,r.top+r.height/2], [r.right-0.5,r.top+r.height/2],
                  [r.left+r.width/2,r.top+0.5], [r.left+r.width/2,r.bottom-0.5]);
      return points.map(([x,y]) => document.elementFromPoint(x,y)?.closest('a') === expected);
    }""")


def wait_settled(card):
    # Wait for actual CSS transitions; do not fast-forward them in the screenshot.
    card.evaluate("""async el => {
      const deadline = performance.now() + 5000;
      let stable = 0;
      let prior = "";
      while (performance.now() < deadline) {
        await new Promise(r => requestAnimationFrame(r));
        const running = el.getAnimations({subtree: true}).some(
          a => a.playState === "running" || a.pending
        );
        const r = el.getBoundingClientRect();
        const snapshot = JSON.stringify([
          r.x, r.y, r.width, r.height,
          ...[...el.querySelectorAll("img")].map(i => [
            i.currentSrc, i.complete, getComputedStyle(i).transform
          ])
        ]);
        stable = !running && snapshot === prior ? stable + 1 : 0;
        if (stable >= 8) return;
        prior = snapshot;
      }
      throw new Error("Card animation or layout did not settle");
    }""")


def image(page, card):
    # Capture the actual viewport, then crop on a fixed device-pixel grid.
    # Include the outside focus outline rather than clipping it at the card edge.
    box = card.bounding_box()
    assert box
    shot = Image.open(io.BytesIO(page.screenshot(
        animations="allow", caret="hide", scale="css", timeout=30000
    ))).convert("RGB")
    left = max(0, math.floor(box["x"]) - 5)
    top = max(0, math.floor(box["y"]) - 5)
    right = min(shot.width, math.ceil(box["x"] + box["width"]) + 5)
    bottom = min(shot.height, math.ceil(box["y"] + box["height"]) + 5)
    return shot.crop((left, top, right, bottom))


def compare(a, b):
    if a.size != b.size:
        return {"sizeMismatch": [a.size, b.size]}
    d = ImageChops.difference(a, b)
    red, green, blue = d.split()
    peak = ImageChops.lighter(ImageChops.lighter(red, green), blue)
    histogram = peak.histogram()
    total = a.width * a.height
    rgb_histogram = d.histogram()
    mean = sum((i % 256) * n for i, n in enumerate(rgb_histogram)) / (3 * total)
    return {
        "equal": d.getbbox() is None, "bounds": d.getbbox(),
        "changedPixels": total - histogram[0],
        "changedPercent": round(100 * (total - histogram[0]) / total, 6),
        "pixelsOver8": sum(histogram[9:]),
        "pixelsOver32": sum(histogram[33:]),
        "maxChannelDifference": max(i for i, n in enumerate(histogram) if n),
        "meanChannelDifference": round(mean, 6),
        "percentOver8": round(100 * sum(histogram[9:]) / total, 6),
        "percentOver32": round(100 * sum(histogram[33:]) / total, 6),
    }


def raster_only(diff):
    # Strictly bounded low-intensity residuals in the LCD-neutral capture.
    # Never applied to geometry, content, CSS, controls or link checks.
    return (
        diff.get("equal", False)
        or (
            "sizeMismatch" not in diff
            and diff["meanChannelDifference"] <= 0.05
            and diff["percentOver8"] <= 0.05
            and diff["percentOver32"] <= 0.005
            and diff["maxChannelDifference"] <= 64
        )
    )


def state(page, card, link, name):
    page.bring_to_front()
    page.mouse.move(0, 0)
    page.evaluate("() => document.activeElement?.blur()")
    ready(page, card)
    if name == "hover":
        box = card.bounding_box()
        page.mouse.move(box["x"] + 12, box["y"] + 20)
        assert card.evaluate("(el) => el.matches(':hover')")
    elif name == "focus":
        page.keyboard.press("Tab")
        link.evaluate("(el) => el.focus({preventScroll: true})")
        assert link.evaluate("(el) => el.matches(':focus-visible')")
    wait_settled(card)
    initial = metadata(card)
    assert initial["hover"] == (name == "hover")
    assert initial["focus"] == (name == "focus")
    first = image(page, card)
    wait_settled(card)
    second = image(page, card)
    final = metadata(card)
    assert initial == final, "Card metadata changed during capture"
    return first, second, final


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--baseline", type=Path, required=True)
    parser.add_argument("--candidate", type=Path, required=True)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--disable-lcd-text", action="store_true")
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    base_server, base_origin = serve(args.baseline)
    new_server, new_origin = serve(args.candidate)
    results = []
    failures = []
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(
                headless=True,
                args=["--disable-lcd-text"] if args.disable_lcd_text else [],
            )
            for width, height in [(390, 844), (768, 1024), (1365, 900)]:
                bc, bp = open_page(browser, base_origin, width, height)
                nc, np = open_page(browser, new_origin, width, height)
                old_cards = bp.locator(GRID + " li > a")
                new_cards = np.locator(GRID + " li > div")
                assert old_cards.count() == new_cards.count() == 4
                for i in range(4):
                    old, new = old_cards.nth(i), new_cards.nth(i)
                    title = new.locator("a[data-card-title-link]")
                    assert title.count() == 1
                    assert new.locator("a").count() == 1
                    assert title.locator("*").count() == 0
                    assert title.inner_text().strip() == metadata(new)["title"]
                    ready(bp, old)
                    before_hits = hit_test(old)
                    ready(np, new)
                    hits = [before_hits, hit_test(new)]
                    item = {"viewport": width, "card": i, "hits": hits, "states": {}}
                    if hits[0] != hits[1] or not all(hits[0]):
                        failures.append(f"{width}/{i}: hit area mismatch {hits}")
                    for name in ("rest", "hover", "focus"):
                        ba, bb, bm = state(bp, old, old, name)
                        na, nb, nm = state(np, new, title, name)
                        control_before = compare(ba, bb)
                        control_after = compare(na, nb)
                        diff = compare(bb, nb)
                        equal_meta = bm == nm
                        stable = all(x.get("equal", False) for x in (control_before, control_after))
                        # The ordinary capture preserves every raw difference for review.
                        # LCD-neutral comparison gates raster fidelity; all semantic, CSS,
                        # geometry and repeat-capture checks gate both browser runs.
                        visual_pass = raster_only(diff) if args.disable_lcd_text else (
                            "sizeMismatch" not in diff
                        )
                        item["states"][name] = {
                            "baselineControl": control_before, "candidateControl": control_after,
                            "comparison": diff, "metadataEqual": equal_meta,
                            "visualPass": visual_pass,
                            "mode": "lcd-neutral" if args.disable_lcd_text else "ordinary",
                        }
                        if not stable or not equal_meta or not visual_pass:
                            failures.append(f"{width}/{i}/{name}: visual, stability or metadata difference")
                        if not stable or not equal_meta or not diff.get("equal", False):
                            prefix = args.out / f"{width}-{i}-{name}"
                            ba.save(str(prefix) + "-baseline-control.png")
                            bb.save(str(prefix) + "-before.png")
                            na.save(str(prefix) + "-candidate-control.png")
                            nb.save(str(prefix) + "-after.png")
                            if bb.size == nb.size:
                                ImageChops.difference(bb, nb).save(str(prefix) + "-diff.png")
                            (args.out / f"{width}-{i}-{name}-metadata.json").write_text(
                                json.dumps({
                                    "before": bm, "after": nm,
                                    "beforePosition": old.bounding_box(),
                                    "afterPosition": new.bounding_box(),
                                }, indent=2)
                            )
                    results.append(item)
                    print("[card-pilot] " + json.dumps(item), flush=True)
                # Check real native clicks on images, including router navigation.
                for i in range(4):
                    new = np.locator(GRID + " li > div").nth(i)
                    ready(np, new)
                    href = new.locator("a[data-card-title-link]").get_attribute("href")
                    box = new.locator("img").bounding_box()
                    np.mouse.click(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
                    np.wait_for_url(lambda url: urlsplit(url).path.rstrip("/") == href.rstrip("/"))
                    response = np.goto(new_origin + PAGE, wait_until="load", timeout=60000)
                    assert response and response.ok
                bc.close()
                nc.close()
            browser.close()
    finally:
        base_server.shutdown()
        new_server.shutdown()
        (args.out / "report.json").write_text(
            json.dumps({"results": results, "failures": failures}, indent=2), encoding="utf-8"
        )
    print(f"[card-pilot-summary] {len(results)} cards, {len(failures)} failures", flush=True)
    assert len(results) == 12 and not failures, failures


if __name__ == "__main__":
    main()
