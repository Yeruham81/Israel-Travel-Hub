#!/usr/bin/env python3
"""No external API or SSH calls: exercise the submission and retry state."""
import copy
import json
from pathlib import Path
import stat
import subprocess
import sys
import tempfile
import unittest

from indexnow_manifest import ORIGIN, KEY, fingerprint
from indexnow_submit import (
    ENDPOINT, KEY_URL, candidates, execute, initial_state, register_deployment,
    retry_deadline, verify_url, REMOTE_STORE,
)

HOME = ORIGIN + "/"
OTHER = ORIGIN + "/other/"


def page(url, title="Home"):
    return (f'<html><head><title>{title}</title><link rel="canonical" href="{url}">'
            '<meta name="robots" content="index,follow"></head>'
            f'<body><h1>{title}</h1></body></html>')


def manifest(pages):
    return {url: fingerprint(html, url) for url, html in pages.items()}


class Fake:
    def __init__(self, pages, status=200):
        self.pages = pages
        self.status = status
        self.sent = []
        self.retired = {}
        self.key = KEY

    def __call__(self, url, payload=None):
        if url == ENDPOINT:
            self.sent.append(payload)
            return self.status, {"Retry-After": "900"}, b""
        if url == KEY_URL:
            return 200, {}, self.key.encode()
        if url == ORIGIN + "/sitemap.xml":
            xml = '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'
            xml += "".join(f"<url><loc>{url}</loc></url>" for url in self.pages)
            return 200, {}, (xml + "</urlset>").encode()
        if url in self.retired:
            return self.retired[url]
        return 200, {"Content-Type": "text/html"}, self.pages[url].encode()


class IndexNowSubmitTest(unittest.TestCase):
    def setUp(self):
        self.state = initial_state()
        self.saved = []
        self.pages = {HOME: page(HOME), OTHER: page(OTHER)}
        self.fake = Fake(self.pages)

    def save(self, state):
        self.saved.append(copy.deepcopy(state))
        json.dumps(state)

    def execute(self, current=None, time=1000):
        return execute(self.state, self.save, current, self.fake, lambda: time)

    def test_initial_and_no_duplicate(self):
        self.assertTrue(self.execute(manifest(self.pages)))
        self.assertEqual(self.fake.sent[0]["urlList"], [HOME, OTHER])
        self.assertEqual(self.fake.sent[0]["host"], "www.israel-taxi.com")
        self.assertEqual(self.fake.sent[0]["keyLocation"], KEY_URL)
        self.assertTrue(self.execute(manifest(self.pages)))
        self.assertEqual(len(self.fake.sent), 1)
        self.assertEqual(candidates(self.state), [])

    def test_only_changed_url(self):
        self.execute(manifest(self.pages))
        self.pages[HOME] = page(HOME, "New")
        self.assertTrue(self.execute(manifest(self.pages)))
        self.assertEqual(self.fake.sent[-1]["urlList"], [HOME])

    def test_rate_limit_retry_and_202(self):
        self.fake.status = 429
        self.assertFalse(self.execute(manifest(self.pages)))
        self.assertEqual(self.state["accepted"], {})
        self.assertEqual(self.state["retry_after"], 1900)
        self.assertFalse(self.execute(time=1899))
        self.assertEqual(len(self.fake.sent), 1)
        self.fake.status = 202
        self.assertTrue(self.execute(time=1900))
        self.assertEqual(candidates(self.state), [])
        self.assertEqual(self.state["history"][-1]["status"], 202)

    def test_removed_still_live_then_redirected(self):
        self.execute(manifest(self.pages))
        del self.pages[OTHER]
        self.fake.retired[OTHER] = (200, {}, b"old")
        self.assertFalse(self.execute(manifest(self.pages)))
        self.assertEqual(candidates(self.state), [OTHER])
        self.fake.retired[OTHER] = (301, {"Location": HOME}, b"")
        self.assertTrue(self.execute())
        self.assertEqual(self.fake.sent[-1]["urlList"], [OTHER])
        self.assertNotIn(OTHER, self.state["accepted"])

    def test_unaccepted_removal_is_retained_and_reappearance_cancels_it(self):
        register_deployment(self.state, manifest(self.pages))
        register_deployment(self.state, manifest({HOME: self.pages[HOME]}))
        self.assertIn(OTHER, self.state["removed"])
        register_deployment(self.state, manifest(self.pages))
        self.assertNotIn(OTHER, self.state["removed"])

    def test_live_content_mismatch(self):
        current = manifest(self.pages)
        self.pages[HOME] = page(HOME, "Cached old version")
        self.assertFalse(self.execute(current))
        self.assertEqual(self.fake.sent[-1]["urlList"], [OTHER])
        self.assertEqual(candidates(self.state), [HOME])

    def test_invalid_key_or_sitemap_never_posts(self):
        self.fake.key = "wrong"
        with self.assertRaises(ValueError):
            self.execute(manifest(self.pages))
        self.assertEqual(self.fake.sent, [])
        self.fake.key = KEY
        del self.pages[OTHER]
        with self.assertRaises(ValueError):
            self.execute()
        self.assertEqual(self.fake.sent, [])

    def test_noindex_header_and_self_redirect(self):
        current = manifest(self.pages)
        self.assertFalse(verify_url(HOME, current, lambda _: (
            200, {"Content-Type": "text/html", "X-Robots-Tag": "noindex"},
            self.pages[HOME].encode()))[0])
        self.assertFalse(verify_url(OTHER, {}, lambda _: (
            301, {"Location": OTHER}, b""))[0])
        self.assertTrue(verify_url(OTHER, {}, lambda _: (410, {}, b""))[0])
        self.assertEqual(retry_deadline({}, 1000), 1600)

    def test_network_error_keeps_pending(self):
        def disconnected(url, payload=None):
            if url == ENDPOINT:
                raise OSError("network unavailable")
            return self.fake(url, payload)
        self.assertFalse(execute(self.state, self.save, manifest(self.pages),
                                 disconnected, lambda: 1000))
        self.assertEqual(candidates(self.state), [HOME, OTHER])
        self.assertEqual(self.state["retry_after"], 1600)
        self.assertTrue(self.execute(time=1600))

    def test_private_remote_store_roundtrip_and_symlink_rejection(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            webroot = root / "public_html"
            webroot.mkdir()

            def call(operation, data=None, check=True):
                return subprocess.run(
                    [sys.executable, "-c", REMOTE_STORE, str(webroot), operation],
                    input=data, text=True, capture_output=True, check=check,
                )

            self.assertIsNone(json.loads(call("read").stdout))
            state = initial_state()
            register_deployment(state, manifest(self.pages))
            call("write", json.dumps(state))
            self.assertEqual(json.loads(call("read").stdout), state)
            private = root / "indexnow-state"
            target = private / "state.json"
            self.assertEqual(stat.S_IMODE(private.stat().st_mode), 0o700)
            self.assertEqual(stat.S_IMODE(target.stat().st_mode), 0o600)
            self.assertEqual(list(webroot.iterdir()), [])
            target.unlink()
            outside = root / "outside.json"
            outside.write_text("untouched", encoding="utf-8")
            target.symlink_to(outside)
            self.assertNotEqual(call("write", json.dumps(state), check=False).returncode, 0)
            self.assertEqual(outside.read_text(encoding="utf-8"), "untouched")


if __name__ == "__main__":
    unittest.main()
