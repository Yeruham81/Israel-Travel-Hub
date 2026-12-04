#!/usr/bin/env python3
import importlib.util
from pathlib import Path
import tempfile
import unittest
from collections import Counter

HERE = Path(__file__).resolve().parent


def load(name):
    spec = importlib.util.spec_from_file_location(name, HERE / (name + ".py"))
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


cdn = load("cdn-cache-diagnostics")
build = load("cdn-build-inventory")


class CDNTests(unittest.TestCase):
    def test_policy(self):
        self.assertEqual(cdn.policy_result("/assets/main-aBc123_4.js", ["public, max-age=31536000, immutable"]), ("immutable", "match"))
        self.assertEqual(cdn.policy_result("/assets/main-aBc123_4.js", ["public, max-age=31536000", "private"]), ("immutable", "review"))
        self.assertEqual(cdn.policy_result("/images/hero.webp", ["public, max-age=2592000"]), ("media", "match"))
        self.assertEqual(cdn.policy_result("/airport-transfers/jerusalem/", ["no-cache, max-age=0, must-revalidate"]), ("revalidate", "match"))
        self.assertEqual(cdn.policy_result("/api/exchange-rates/", ["no-store"]), ("unclassified", "not evaluated"))
        self.assertEqual(cdn.policy_result("/data/rates.json", ["public, max-age=300, must-revalidate"]), ("data", "match"))

    def test_discovery_is_same_origin_no_queries(self):
        counts = Counter()
        cdn.discover(b'<img src="/images/a.webp" srcset="/images/a.webp 1x, /images/b.webp 2x"><script src="https://evil.example/a.js"></script><script src="/x.js?token=secret"></script>', cdn.ORIGIN + "/", counts)
        self.assertEqual(set(counts), {cdn.ORIGIN + "/images/a.webp", cdn.ORIGIN + "/images/b.webp"})
        self.assertIsNone(cdn.safe_url("https://www.israel-taxi.com:8443/a.js"))
        self.assertIsNone(cdn.safe_url("https://israel-taxi.com/a.js"))
        self.assertIsNotNone(cdn.safe_url("http://israel-taxi.com/", redirects=True))

    def test_edge_accounting(self):
        rows = [{"kind": "js", "url": "a", "attempt": 1, "http": 200, "edge": "dus-edge4", "x_hcdn_cache_status": "MISS"},
                {"kind": "js", "url": "a", "attempt": 2, "http": 200, "edge": "dus-edge3", "x_hcdn_cache_status": "MISS"},
                {"kind": "js", "url": "a", "attempt": 3, "http": 200, "edge": "dus-edge3", "x_hcdn_cache_status": "HIT"}]
        summary = cdn.aggregate(rows)["js"]
        self.assertEqual(summary["same_edge_repeats"], 1)
        self.assertEqual(summary["same_edge_repeat_hits"], 1)

    def test_redirect_loop(self):
        class Fake:
            def get(self, url, kind, attempt):
                return {"http": 301, "location": cdn.ORIGIN + "/"}, b""
        self.assertEqual(cdn.redirect_chain(Fake(), cdn.ORIGIN + "/")["result"], "loop")

    def test_report_partial(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            cdn.write_reports(root, {"requests": [], "stop": "blocked", "summary": {}, "redirects": []})
            self.assertTrue((root / "cdn-diagnostics.json").is_file())
            self.assertIn("blocked", (root / "cdn-summary.md").read_text())


class BuildTests(unittest.TestCase):
    def test_inventory_and_comparison(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "assets").mkdir()
            (root / "images").mkdir()
            (root / "index.html").write_text("index")
            (root / "sitemap.xml").write_text("sitemap")
            asset = root / "assets/main-12345678.js"
            asset.write_text("before")
            (root / "images/photo.webp").write_text("old photo")
            old = build.inventory(root, "old")
            (root / "assets/copy-87654321.js").write_text("before")
            asset.write_text("after")
            (root / "images/photo.webp").write_text("new photo")
            new = build.inventory(root, "new")
            states = {row["path"]: row["state"] for row in build.compare(old, new)["files"]}
            self.assertEqual(states["assets/main-12345678.js"], "changed bytes at immutable URL")
            self.assertEqual(states["assets/copy-87654321.js"], "new URL, identical bytes")
            self.assertEqual(states["images/photo.webp"], "changed bytes at fixed URL")


if __name__ == "__main__":
    unittest.main()
