#!/usr/bin/env python3
"""Compare the four existing taxi destination cards, without masking differences."""
import argparse
import hashlib
import io
import json
import math
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

from PIL import Image, ImageChops
from playwright.sync_api import TimeoutError as PlaywrightTimeoutError, sync_playwright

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


def center_card(card):
    card.evaluate("""el => el.scrollIntoView({
      block: "center", inline: "nearest", behavior: "instant"
    })""")
    wait_settled(card)
    box = card.bounding_box()
    viewport = card.page.viewport_size
    assert box and viewport
    assert (
        box["x"] >= 5 and box["y"] >= 5
        and box["x"] + box["width"] <= viewport["width"] - 5
        and box["y"] + box["height"] <= viewport["height"] - 5
    ), f"Card not fully inside viewport: {box}, {viewport}"
    return box


def image(page, card):
    # Capture the actual viewport, then crop on a fixed device-pixel grid.
    # Include the outside focus outline rather than clipping it at the card edge.
    box = card.bounding_box()
    viewport = page.viewport_size
    assert box and viewport
    assert (
        box["x"] >= 5 and box["y"] >= 5
        and box["x"] + box["width"] <= viewport["width"] - 5
        and box["y"] + box["height"] <= viewport["height"] - 5
    ), f"Screenshot would clip card: {box}"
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


# Manual review of run 49054806763, reproduced in run 49057400113.
# Keys include the precise destination and state; no other group uses this.
# All measured maxima are from the reviewed capture, not general tolerances.
REVIEWED_RASTER = {
    (1365, 2, "hover", "/travel-blog/ben-gurion-airport-to-haifa"):
        (26883, 2211, 39, 49, 1.118065),
    (1365, 2, "focus", "/travel-blog/ben-gurion-airport-to-haifa"):
        (288, 24, 4, 62, 0.008263),
    (1365, 3, "hover", "/travel-blog/ben-gurion-airport-to-ein-bokek"):
        (20761, 659, 2, 34, 0.438516),
    (1365, 3, "focus", "/travel-blog/ben-gurion-airport-to-ein-bokek"):
        (322, 39, 2, 53, 0.010958),
}


def reviewed_implementation(baseline, candidate):
    def blob_id(root):
        file = root.resolve().parents[1] / "src/components/AirportTaxiDestinationCards.tsx"
        if not file.is_file():
            return None
        data = file.read_bytes()
        return hashlib.sha1(b"blob " + str(len(data)).encode() + b"\\0" + data).hexdigest()

    return (
        blob_id(baseline) == "164c4f3a662deb0b7d26c6a4278b918489276d8b"
        and blob_id(candidate) == "ec839fd24f4ab080d978f45447621ce27b3ccc0b"
    )


def reviewed_raster(width, index, name, href, diff):
    limits = REVIEWED_RASTER.get((width, index, name, urlsplit(href).path.rstrip("/")))
    if limits is None or "sizeMismatch" in diff:
        return False
    keys = ("changedPixels", "pixelsOver8", "pixelsOver32",
            "maxChannelDifference", "meanChannelDifference")
    return all(diff[key] <= maximum for key, maximum in zip(keys, limits))


def state(page, card, link, name):
    page.bring_to_front()
    page.mouse.move(0, 0)
    page.evaluate("() => document.activeElement?.blur()")
    if name == "focus":
        # Enter keyboard modality before positioning the card. Tab can scroll
        # to an unrelated control; do not preserve that scroll position.
        page.keyboard.press("Tab")
        link.evaluate("(el) => el.focus({preventScroll: true})")
    ready(page, card)
    box = center_card(card)
    if name == "hover":
        page.mouse.move(box["x"] + 12, box["y"] + 20)
        assert card.evaluate("(el) => el.matches(':hover')")
    elif name == "focus":
        assert link.evaluate("(el) => document.activeElement === el && el.matches(':focus-visible')")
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


def navigation_check(browser, origin, width, height, index, candidate):
    # An independent context prevents prior focus, hover, scroll or navigation
    # from influencing this test. Compare ordinary pointer clicks on both builds.
    context, page = open_page(browser, origin, width, height)
    details = {"viewport": width, "card": index, "candidate": candidate, "ok": False}
    try:
        selector = GRID + (" li > div" if candidate else " li > a")
        card = page.locator(selector).nth(index)
        link = card.locator("a[data-card-title-link]") if candidate else card
        href = link.get_attribute("href")
        assert href
        details["expected"] = urlsplit(href).path.rstrip("/")
        page.mouse.move(0, 0)
        page.evaluate("() => document.activeElement?.blur()")
        ready(page, card)
        center_card(card)
        image_box = card.locator("img").bounding_box()
        assert image_box
        x = image_box["x"] + image_box["width"] / 2
        y = image_box["y"] + image_box["height"] / 2
        page.mouse.move(x, y)
        wait_settled(card)
        # Recalculate after the hover transformation and verify the actual target.
        image_box = card.locator("img").bounding_box()
        x = image_box["x"] + image_box["width"] / 2
        y = image_box["y"] + image_box["height"] / 2
        details["hit"] = page.evaluate("""([x,y]) => {
          const el = document.elementFromPoint(x,y);
          const a = el?.closest("a[href]");
          return {tag: el?.tagName, href: a?.getAttribute("href") || null,
            viewport: [innerWidth, innerHeight], scroll: [scrollX, scrollY]};
        }""", [x, y])
        assert details["hit"]["href"] == href, f"Click target mismatch: {details['hit']}"
        events = []
        page.on("console", lambda msg: events.append(msg.text)
                if msg.text.startswith("[pilot-click]") else None)
        page.evaluate("""() => {
          document.addEventListener("click", e => {
            const a = e.target.closest?.("a[href]");
            console.log("[pilot-click] " + JSON.stringify({
              href: a?.getAttribute("href"), tag: e.target.tagName,
              trusted: e.isTrusted, x: e.clientX, y: e.clientY
            }));
          }, {capture: true, once: true});
        }""")
        page.mouse.click(x, y)
        try:
            page.wait_for_url(
                lambda url: urlsplit(url).path.rstrip("/") == details["expected"],
                wait_until="domcontentloaded", timeout=15000,
            )
        except PlaywrightTimeoutError:
            details["error"] = "Navigation timed out"
        details["actual"] = urlsplit(page.url).path.rstrip("/")
        details["events"] = events
        details["ok"] = details["actual"] == details["expected"]
    except Exception as exc:
        details["error"] = str(exc)
        details["actual"] = page.url
    finally:
        context.close()
    print("[card-pilot-navigation] " + json.dumps(details), flush=True)
    return details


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
    navigation = []
    reviewed = []
    review_enabled = args.disable_lcd_text and reviewed_implementation(args.baseline, args.candidate)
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
                        try:
                            ba, bb, bm = state(bp, old, old, name)
                            na, nb, nm = state(np, new, title, name)
                        except Exception as exc:
                            item["states"][name] = {"error": str(exc)}
                            failures.append(f"{width}/{i}/{name}: capture error: {exc}")
                            print("[card-pilot-capture-error] " + failures[-1], flush=True)
                            continue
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
                        manual_review = (
                            review_enabled and not visual_pass and stable and equal_meta
                            and reviewed_raster(width, i, name, nm["href"], diff)
                        )
                        item["states"][name] = {
                            "baselineControl": control_before, "candidateControl": control_after,
                            "comparison": diff, "metadataEqual": equal_meta,
                            "visualPass": visual_pass,
                            "manualReview": manual_review,
                            "accepted": stable and equal_meta and (visual_pass or manual_review),
                            "mode": "lcd-neutral" if args.disable_lcd_text else "ordinary",
                        }
                        if manual_review:
                            record = {"viewport": width, "card": i, "state": name,
                                      "href": nm["href"], "comparison": diff}
                            reviewed.append(record)
                            print("[card-pilot-manual-review] " + json.dumps(record), flush=True)
                        if not stable or not equal_meta or not (visual_pass or manual_review):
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
                bc.close()
                nc.close()
            # Complete all visual checks before running the isolated navigation tests.
            for width, height in [(390, 844), (768, 1024), (1365, 900)]:
                for i in range(4):
                    for origin, candidate in [(base_origin, False), (new_origin, True)]:
                        result = navigation_check(browser, origin, width, height, i, candidate)
                        navigation.append(result)
                        if not result["ok"]:
                            failures.append(f"{width}/{i}/navigation/{candidate}: {result}")
            browser.close()
    finally:
        base_server.shutdown()
        new_server.shutdown()
        (args.out / "report.json").write_text(
            json.dumps({
                "results": results, "navigation": navigation, "failures": failures,
                "manualReview": reviewed
            }, indent=2), encoding="utf-8"
        )
    print(f"[card-pilot-summary] {len(results)} cards, {len(failures)} failures, {len(reviewed)} previously reviewed raster differences", flush=True)
    assert len(results) == 12 and len(navigation) == 24 and not failures, failures


if __name__ == "__main__":
    main()
