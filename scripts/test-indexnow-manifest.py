#!/usr/bin/env python3
"""Network-free regression fixtures for IndexNow change detection."""
import tempfile
import unittest
from pathlib import Path
from indexnow_manifest import KEY, ORIGIN, build_manifest, compare, fingerprint

URL = ORIGIN + "/"


def html(text="Airport transfers", description="Taxi guide", asset="old.js",
         schema='{"@type":"WebPage","name":"Home"}', extra="", robots="index,follow"):
    return (
        '<html><head><title>Israel Taxi</title>'
        f'<link rel="canonical" href="{URL}">'
        f'<meta name="robots" content="{robots}">'
        f'<meta name="description" content="{description}">'
        f'<script src="/assets/{asset}"></script>'
        f'<script type="application/ld+json">{schema}</script>'
        '</head><body><main>'
        f'<h1 class="old">{text}</h1>{extra}'
        '<img alt="Taxi" src="/old.webp" width="500"></main></body></html>'
    )


class IndexNowManifestTest(unittest.TestCase):
    def test_build_noise(self):
        baseline = html()
        updated = html(asset="new.js", schema='{"name":"Home","@type":"WebPage"}')
        updated = updated.replace('class="old"', 'class="new"').replace("/old.webp", "/small.webp")
        updated = updated.replace('width="500"', 'width="300" loading="lazy"')
        self.assertEqual(fingerprint(baseline, URL), fingerprint(updated, URL))

    def test_content_and_seo(self):
        baseline = fingerprint(html(), URL)
        for changed in [
            html(text="Private transfers"),
            html(description="New description"),
            html(schema='{"@type":"TaxiService"}'),
            html(extra='<a href="/new/">Guide</a>'),
            html().replace('alt="Taxi"', 'alt="Airport taxi"'),
        ]:
            self.assertNotEqual(baseline, fingerprint(changed, URL))

    def test_wrong_canonical_and_noindex(self):
        with self.assertRaises(ValueError):
            fingerprint(html(robots="noindex,nofollow"), URL)
        with self.assertRaises(ValueError):
            fingerprint(html(), ORIGIN + "/other/")

    def test_manifest_and_diff(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root / f"{KEY}.txt").write_text(KEY, encoding="utf-8")
            (root / "index.html").write_text(html(), encoding="utf-8")
            (root / "sitemap.xml").write_text(
                '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'
                f'<url><loc>{URL}</loc></url></urlset>', encoding="utf-8"
            )
            current = build_manifest(root)
            self.assertEqual(compare({}, current)["added"], [URL])
            self.assertEqual(compare(current, current), {"added": [], "changed": [], "removed": []})
            self.assertEqual(compare({URL: "old", ORIGIN + "/old/": "old"}, current),
                             {"added": [], "changed": [URL], "removed": [ORIGIN + "/old/"]})
            (root / f"{KEY}.txt").write_text("wrong", encoding="utf-8")
            with self.assertRaises(ValueError):
                build_manifest(root)


if __name__ == "__main__":
    unittest.main()
