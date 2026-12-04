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

    def test_nonconsecutive_same_edge(self):
        rows = []
        for i, (edge, status) in enumerate([("dus-edge1", "MISS"), ("dus-edge2", "MISS"),
                                             ("dus-edge1", "HIT"), ("dus-edge2", "MISS")], 1):
            rows.append({"kind": "focused_js", "url": "a", "attempt": i, "http": 200,
                         "edge": edge, "x_hcdn_cache_status": status, "elapsed_s": i * 2,
                         "ttfb_ms": 100, "total_ms": 101, "etag": "same"})
        result = cdn.focused_summary(rows)
        r = result["resources"][0]
        self.assertEqual((r["warm_candidates"], r["warm_hits"], r["warm_misses"]), (2, 1, 1))
        self.assertEqual(result["pairs"][0]["gap_s"], 4)
        rows[-1]["etag"] = "changed"
        self.assertEqual(cdn.focused_summary(rows)["resources"][0]["warm_candidates"], 1)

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
    def test_chunk_cascade(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "assets").mkdir()
            (root / "index.html").write_text("index")
            (root / "sitemap.xml").write_text("sitemap")
            (root / "assets/data-aaaaaaaa.js").write_text("export const fare=550")
            (root / "assets/page-bbbbbbbb.js").write_text('import "./data-aaaaaaaa.js";')
            (root / "assets/entry-cccccccc.js").write_text('import "./page-bbbbbbbb.js";')
            old = build.inventory(root, "old")
            for file in (root / "assets").iterdir():
                file.unlink()
            (root / "assets/data-dddddddd.js").write_text("export const fare=600")
            (root / "assets/page-eeeeeeee.js").write_text('import "./data-dddddddd.js";')
            (root / "assets/entry-ffffffff.js").write_text('import "./page-eeeeeeee.js";')
            new = build.inventory(root, "new")
            result = build.chunk_analysis(old, new)
            self.assertEqual(result["counts"], {"other emitted-byte change": 1, "reference-name-only change": 2})
            self.assertEqual(result["possible_change_roots"][0]["transitive_referrers"], 2)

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
