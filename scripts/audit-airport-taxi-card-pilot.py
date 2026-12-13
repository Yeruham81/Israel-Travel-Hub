#!/usr/bin/env python3
"""Compare the four existing taxi destination cards, without masking differences."""
import argparse
import io
import json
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
          decoding: i.getAttribute('decoding'), loaded: i.complete && i.naturalWidth > 0
        })),
        dimensions: [box.width, box.height],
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


def image(card):
    return Image.open(io.BytesIO(card.screenshot(
        animations="disabled", caret="hide", scale="css", timeout=30000
    ))).convert("RGB")


def compare(a, b):
    if a.size != b.size:
        return {"sizeMismatch": [a.size, b.size]}
    d = ImageChops.difference(a, b)
    red, green, blue = d.split()
    peak = ImageChops.lighter(ImageChops.lighter(red, green), blue)
    histogram = peak.histogram()
    total = a.width * a.height
    return {
        "equal": d.getbbox() is None, "bounds": d.getbbox(),
        "changedPixels": total - histogram[0],
        "changedPercent": round(100 * (total - histogram[0]) / total, 6),
        "pixelsOver8": sum(histogram[9:]),
        "pixelsOver32": sum(histogram[33:]),
    }


def state(page, card, link, name):
    page.mouse.move(0, 0)
    page.evaluate("() => document.activeElement?.blur()")
    ready(page, card)
    if name == "hover":
        card.hover(position={"x": 12, "y": 20})
    elif name == "focus":
        page.keyboard.press("Tab")
        link.focus()
        assert link.evaluate("(el) => el.matches(':focus-visible')")
    page.wait_for_timeout(450)
    first = image(card)
    page.wait_for_timeout(200)
    second = image(card)
    return first, second, metadata(card)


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
                    ready(np, new)
                    hits = [hit_test(old), hit_test(new)]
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
                        item["states"][name] = {
                            "baselineControl": control_before, "candidateControl": control_after,
                            "comparison": diff, "metadataEqual": equal_meta,
                        }
                        if not all(x.get("equal", False) for x in (control_before, control_after, diff)) or not equal_meta:
                            failures.append(f"{width}/{i}/{name}: visual or metadata difference")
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
                    new.locator("img").click(force=True)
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
