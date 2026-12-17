#!/usr/bin/env python3
"""Verify existing icon cards, on every affected static page and two browser samples."""
import argparse
import importlib.util
import json
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

spec = importlib.util.spec_from_file_location(
    "pilot", Path(__file__).with_name("audit-airport-taxi-card-pilot.py")
)
pilot = importlib.util.module_from_spec(spec)
spec.loader.exec_module(pilot)
pilot.GRID = '[data-testid="icon-trip-planning-links"]'
PAGES = [
    "/airport-transfers/",
    "/shore-excursions/",
    "/shore-excursions/ashdod/",
    "/shore-excursions/haifa/",
    "/tours/",
    "/travel-blog/best-esim-for-israel/",
    "/travel-blog/from-ben-gurion-airport-on-shabbat/",
    "/travel-blog/getting-around-israel/",
    "/travel-blog/getting-around-tel-aviv/",
    "/travel-blog/sherut-in-israel/",
    "/travel-blog/uber-in-israel/",
]
SAMPLES = [PAGES[0], PAGES[-1]]
VIEWPORTS = [(390, 844), (768, 1024), (1365, 900)]
original_metadata = pilot.metadata


def metadata(card):
    result = original_metadata(card)
    result["icon"] = card.evaluate("""el => {
      const svg = el.querySelector("svg");
      const cardRect = el.getBoundingClientRect();
      const rect = svg.getBoundingClientRect();
      const s = getComputedStyle(svg);
      return {
        html: svg.outerHTML,
        bounds: [rect.x-cardRect.x, rect.y-cardRect.y, rect.width, rect.height],
        color: s.color, stroke: s.stroke, fill: s.fill
      };
    }""")
    return result


pilot.metadata = metadata


def cards(page, candidate):
    return page.locator(pilot.GRID + (" li > div" if candidate else " li > a"))


def structure(card, candidate):
    return card.evaluate("""(el, candidate) => {
      const a = candidate ? el.querySelector("a") : el;
      const title = el.querySelector(".font-semibold");
      const description = el.querySelector(".leading-relaxed");
      const svg = el.querySelector("svg");
      if (!title || !description || !svg || !a) throw Error("Missing card content");
      if (candidate) {
        if (el.querySelectorAll("a[href]").length !== 1 ||
            !a.hasAttribute("data-card-title-link") ||
            !el.parentElement.matches("[data-stretched-card].stretched-card") ||
            a.children.length || a.textContent.trim() !== title.textContent.trim()) {
          throw Error("Invalid title-only link");
        }
      }
      return {
        href: a.getAttribute("href"), target: a.getAttribute("target"),
        rel: a.getAttribute("rel"),
        title: title.textContent.trim(), description: description.textContent.trim(),
        icon: svg.outerHTML, titleClass: title.className, descriptionClass: description.className
      };
    }""", candidate)


def navigate(page, card, href):
    pilot.ready(page, card)
    pilot.center_card(card)
    icon = card.locator("svg")
    box = icon.bounding_box()
    x, y = box["x"] + box["width"] / 2, box["y"] + box["height"] / 2
    page.mouse.move(x, y)
    pilot.wait_settled(card)
    hit = page.evaluate("""([x,y]) => document.elementFromPoint(x,y)
      ?.closest("a[href]")?.getAttribute("href")""", [x, y])
    assert hit == href, (hit, href)
    page.mouse.click(x, y)
    page.wait_for_url(
        lambda url: urlsplit(url).path.rstrip("/") == urlsplit(href).path.rstrip("/"),
        wait_until="domcontentloaded", timeout=15000,
    )


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--baseline", type=Path, required=True)
    parser.add_argument("--candidate", type=Path, required=True)
    parser.add_argument("--out", type=Path, required=True)
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    bs, bo = pilot.serve(args.baseline)
    ns, no = pilot.serve(args.candidate)
    failures, records = [], []
    structural_count = 0
    comparisons = 0
    navigation = 0
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(headless=True, args=["--disable-lcd-text"])
            for path in PAGES:
                pilot.PAGE = path
                bc, bp = pilot.open_page(browser, bo, 1365, 900)
                nc, np = pilot.open_page(browser, no, 1365, 900)
                try:
                    old, new = cards(bp, False), cards(np, True)
                    assert old.count() == new.count() == 6
                    for i in range(6):
                        try:
                            assert structure(old.nth(i), False) == structure(new.nth(i), True)
                            structural_count += 1
                        except Exception as exc:
                            failures.append(f"{path}/{i}/structure: {exc}")
                finally:
                    bc.close()
                    nc.close()
            for path in SAMPLES:
                pilot.PAGE = path
                for width, height in VIEWPORTS:
                    bc, bp = pilot.open_page(browser, bo, width, height)
                    nc, np = pilot.open_page(browser, no, width, height)
                    try:
                        old, new = cards(bp, False), cards(np, True)
                        for i in range(6):
                            a, b = old.nth(i), new.nth(i)
                            link = b.locator("a[data-card-title-link]")
                            pilot.ready(bp, a)
                            ah = pilot.hit_test(a)
                            pilot.ready(np, b)
                            bh = pilot.hit_test(b)
                            if not all(ah) or ah != bh:
                                failures.append(f"{path}/{width}/{i}/hit: {ah}, {bh}")
                            for name in ("rest", "hover", "focus"):
                                key = f"{path.strip('/').replace('/', '-')}-{width}-{i}-{name}"
                                try:
                                    aa, ab, am = pilot.state(bp, a, a, name)
                                    ba, bb, bm = pilot.state(np, b, link, name)
                                    diff = pilot.compare(ab, bb)
                                    stable = pilot.compare(aa, ab)["equal"] and pilot.compare(ba, bb)["equal"]
                                    equal_meta = am == bm
                                    ok = stable and equal_meta and pilot.raster_only(diff)
                                    records.append({
                                        "key": key, "diff": diff, "metadataEqual": equal_meta,
                                        "stable": stable, "ok": ok,
                                    })
                                    comparisons += 1
                                    if not ok:
                                        failures.append(key)
                                        ab.save(args.out / (key + "-before.png"))
                                        bb.save(args.out / (key + "-after.png"))
                                        (args.out / (key + "-metadata.json")).write_text(
                                            json.dumps({"before": am, "after": bm}, indent=2)
                                        )
                                except Exception as exc:
                                    failures.append(f"{key}: {exc}")
                    finally:
                        bc.close()
                        nc.close()
                    for origin, candidate in [(bo, False), (no, True)]:
                        # Test real clicks on the first and last icon in each sampled group.
                        for i in (0, 5):
                            context, page = pilot.open_page(browser, origin, width, height)
                            try:
                                card = cards(page, candidate).nth(i)
                                href = structure(card, candidate)["href"]
                                navigate(page, card, href)
                                navigation += 1
                            except Exception as exc:
                                failures.append(f"{path}/{width}/{i}/navigation/{candidate}: {exc}")
                            finally:
                                context.close()
            browser.close()
    finally:
        bs.shutdown()
        ns.shutdown()
        (args.out / "report.json").write_text(json.dumps({
            "structure": structural_count, "comparisons": comparisons,
            "navigation": navigation, "records": records, "failures": failures
        }, indent=2))
    print("[icon-card-summary] " + json.dumps({
        "structure": structural_count, "comparisons": comparisons,
        "navigation": navigation, "failures": failures
    }), flush=True)
    assert structural_count == 66 and comparisons == 108 and navigation == 24 and not failures


if __name__ == "__main__":
    main()
