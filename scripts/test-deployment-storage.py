#!/usr/bin/env python3
import json
import os
from pathlib import Path
import runpy
import tempfile
import time
import unittest
from unittest.mock import patch

module = runpy.run_path(str(Path(__file__).with_name("maintain-deployment-storage.py")))
maintain = module["maintain_verified"]
GRACE = module["GRACE"]


class StorageTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name) / "public_html"
        self.assets = self.root / "assets"
        self.assets.mkdir(parents=True)
        self.backups = self.root.parent / "deployment-backups"
        self.backups.mkdir()
        self.baseline = self.backups / module["BASELINE"]
        self.baseline.write_text(json.dumps({"version": 1, "names": []}))
        self.now = time.time()
        self.current = "entry-AAAAAAAA.js"
        self.write_asset(self.current)
        self.active = self.make_run("105-1", [self.current])
        (self.root / "index.html").write_text("/assets/" + self.current)

    def write_asset(self, name, body="", old=True):
        p = self.assets / name
        p.write_text(body)
        if old:
            os.utime(p, (self.now - GRACE - 60, self.now - GRACE - 60))
        return p

    def track(self, *paths):
        (self.backups / ".asset-catalog.json").write_text(json.dumps({
            p.name: self.now - GRACE - 60 for p in paths
        }))

    def make_run(self, name, names, success=False):
        p = self.backups / name
        p.mkdir()
        (p / ".asset-manifest").write_text("\n".join(names) + "\n")
        if success:
            marker = p / ".successful"
            marker.touch()
            ts = self.now - (105 - int(name.split("-")[0])) * 60
            os.utime(marker, (ts, ts))
        return p

    def test_retention_and_safe_assets(self):
        old = self.write_asset("entry-BBBBBBBB.js")
        previous = self.write_asset("entry-CCCCCCCC.js")
        recent = self.write_asset("entry-DDDDDDDD.js", old=False)
        live = self.write_asset("entry-EEEEEEEE.js", 'import "./entry-FFFFFFFF.js"')
        dependency = self.write_asset("entry-FFFFFFFF.js")
        rollback = self.write_asset("entry-GGGGGGGG.js")
        manual = self.write_asset("manual.js")
        image = self.write_asset("photo-HHHHHHHH.webp")
        unknown = self.write_asset("unrecognized-IIIIIIII.js")
        self.track(old, previous, recent, live, dependency, rollback)
        (self.root / "old.html").write_text("/assets/" + live.name)
        (self.active / "old.html").write_text("/assets/" + rollback.name)
        kept = self.make_run("104-1", [previous.name], success=True)
        kept2 = self.make_run("103-1", [self.current], success=True)
        removed = self.make_run("102-1", [self.current], success=True)
        failed = self.make_run("101-1", [self.current])
        unrelated = self.backups / "manual-backup"
        unrelated.mkdir()
        legacy = self.root.parent / "cms-static-backups"
        legacy.mkdir()
        (self.root / ".htaccess").write_text("protected")
        (self.root / "api").mkdir()
        (self.root / "api" / "index.php").write_text("protected")
        maintain(self.root, "105-1", self.now)
        for p in (previous, recent, live, dependency, rollback, manual, image, unknown,
                  kept, kept2, unrelated, legacy, self.active, self.root / ".htaccess",
                  self.root / "api" / "index.php"):
            self.assertTrue(p.exists(), str(p))
        for p in (old, removed, failed):
            self.assertFalse(p.exists(), str(p))

    def test_tracked_assets_use_last_seen_not_file_mtime(self):
        old = self.write_asset("photo-LLLLLLLL.webp")
        young = self.write_asset("photo-MMMMMMMM.webp")
        (self.backups / ".asset-catalog.json").write_text(json.dumps({
            old.name: self.now - GRACE - 1,
            young.name: self.now - GRACE + 1,
        }))
        maintain(self.root, "105-1", self.now)
        self.assertFalse(old.exists())
        self.assertTrue(young.exists())

    def test_missing_current_asset_aborts_before_deletion(self):
        old = self.write_asset("entry-BBBBBBBB.js")
        previous = self.make_run("101-1", [self.current], success=True)
        (self.assets / self.current).unlink()
        with self.assertRaises(ValueError):
            maintain(self.root, "105-1", self.now)
        self.assertTrue(old.exists())
        self.assertTrue(previous.exists())
        self.assertFalse((self.active / ".successful").exists())

    def test_recently_modified_tracked_asset_is_preserved(self):
        recent = self.write_asset("entry-BBBBBBBB.js", old=False)
        (self.backups / ".asset-catalog.json").write_text(json.dumps({
            recent.name: self.now - GRACE - 60,
        }))
        maintain(self.root, "105-1", self.now)
        self.assertTrue(recent.exists())

    def test_configuration_references_are_preserved(self):
        htaccess_asset = self.write_asset("entry-BBBBBBBB.js")
        ini_asset = self.write_asset("entry-CCCCCCCC.js")
        self.track(htaccess_asset, ini_asset)
        (self.root / ".htaccess").write_text("/assets/" + htaccess_asset.name)
        (self.root / "settings.ini").write_text("/assets/" + ini_asset.name)
        maintain(self.root, "105-1", self.now)
        self.assertTrue(htaccess_asset.exists())
        self.assertTrue(ini_asset.exists())

    def test_hardlinked_asset_is_preserved(self):
        old = self.write_asset("entry-BBBBBBBB.js")
        target = self.root.parent / "hardlink.js"
        os.link(old, target)
        self.track(old)
        maintain(self.root, "105-1", self.now)
        self.assertTrue(old.exists())
        self.assertTrue(target.exists())

    def test_reference_traversal_error_aborts_before_mutation(self):
        old = self.write_asset("entry-BBBBBBBB.js")
        previous = self.make_run("101-1", [self.current], success=True)
        catalog = self.backups / ".asset-catalog.json"
        original = json.dumps({old.name: self.now - GRACE - 60})
        catalog.write_text(original)

        def broken_walk(*args, **kwargs):
            kwargs["onerror"](PermissionError("inaccessible directory"))

        with patch("os.walk", side_effect=broken_walk):
            with self.assertRaises(PermissionError):
                maintain(self.root, "105-1", self.now)
        self.assertTrue(old.exists())
        self.assertTrue(previous.exists())
        self.assertEqual(catalog.read_text(), original)
        self.assertFalse((self.active / ".successful").exists())

    def test_dry_run_matches_cleanup_without_mutation(self):
        old = self.write_asset("entry-BBBBBBBB.js", "obsolete")
        referenced = self.write_asset("entry-CCCCCCCC.js", "keep")
        unknown = self.write_asset("unknown-DDDDDDDD.js", "unknown")
        (self.root / "old.html").write_text("/assets/" + referenced.name)
        catalog = self.backups / ".asset-catalog.json"
        self.track(old, referenced)
        previous = self.make_run("104-1", [self.current], success=True)
        previous2 = self.make_run("103-1", [self.current], success=True)
        expired = self.make_run("102-1", [self.current], success=True)
        def snapshot():
            return {str(p.relative_to(self.root.parent)): p.read_bytes()
                    for p in self.root.parent.rglob("*") if p.is_file()}
        before = snapshot()
        report = maintain(self.root, "105-1", self.now, dry_run=True)
        self.assertEqual(report["eligible_assets"], 2)
        self.assertEqual(report["referenced_assets_preserved"], 1)
        self.assertEqual(report["would_remove_assets"], 1)
        self.assertEqual(report["would_remove_asset_bytes"], len("obsolete"))
        self.assertEqual(report["would_remove_old_attempts"], 1)
        self.assertEqual(report["files_changed"], 0)
        self.assertEqual(snapshot(), before)
        maintain(self.root, "105-1", self.now)
        self.assertFalse(old.exists())
        self.assertFalse(expired.exists())
        for p in (referenced, unknown, previous, previous2):
            self.assertTrue(p.exists())

    def test_preview_requires_approved_successful_deployment(self):
        private = self.root.parent / "private-admin"
        private.mkdir()
        approved = private / "security-static.json"
        release = {"version": 1, "scope": "static", "revision": "a" * 40,
                   "files": {"public_html/assets/" + self.current: {}}}
        approved.write_text(json.dumps(release))
        preview = module["preview_verified"]
        with self.assertRaises(ValueError):
            preview(self.root, self.now)
        (self.active / ".successful").touch()
        old = self.write_asset("entry-BBBBBBBB.js", "obsolete")
        self.track(old)
        report = preview(self.root, self.now)
        self.assertEqual(report["revision"], "a" * 40)
        self.assertEqual(report["would_remove_assets"], 1)
        self.assertTrue(old.exists())
        self.assertTrue((self.backups / ".asset-catalog.json").exists())
        (private / "security-static.pending").touch()
        with self.assertRaises(ValueError):
            preview(self.root, self.now)
        self.assertTrue(old.exists())

    def test_historical_baseline_is_immutable_and_unknown_future_assets_survive(self):
        self.baseline.unlink()
        historic = self.write_asset("entry-BBBBBBBB.js", "historical")
        self.track(historic)
        report = maintain(self.root, "105-1", self.now, dry_run=True)
        self.assertFalse(report["historical_baseline_initialized"])
        self.assertEqual(report["would_remove_assets"], 0)
        self.assertFalse(self.baseline.exists())
        names, ready = module["historical_assets"](self.root, initialize=True)
        self.assertTrue(ready)
        self.assertIn(historic.name, names)
        original = self.baseline.read_bytes()
        future = self.write_asset("entry-CCCCCCCC.js", "future")
        unknown = self.write_asset("entry-DDDDDDDD.js", "unknown")
        self.track(historic, future)
        module["historical_assets"](self.root, initialize=True)
        self.assertEqual(self.baseline.read_bytes(), original)
        report = maintain(self.root, "105-1", self.now, dry_run=True)
        self.assertEqual(report["would_remove_assets"], 1)
        self.assertEqual(report["historical_assets_present"], 2)
        self.assertEqual(report["post_baseline_assets_present"], 2)
        maintain(self.root, "105-1", self.now)
        self.assertTrue(historic.exists())
        self.assertTrue(unknown.exists())
        self.assertFalse(future.exists())
        self.assertEqual(self.baseline.read_bytes(), original)

    def test_missing_baseline_initializes_conservatively_without_deleting(self):
        self.baseline.unlink()
        historic = self.write_asset("entry-BBBBBBBB.js")
        self.track(historic)
        maintain(self.root, "105-1", self.now)
        self.assertTrue(historic.exists())
        self.assertIn(historic.name, json.loads(self.baseline.read_text())["names"])

    def test_corrupt_baseline_aborts(self):
        old = self.write_asset("entry-BBBBBBBB.js")
        self.track(old)
        self.baseline.write_text("invalid json")
        with self.assertRaises(ValueError):
            maintain(self.root, "105-1", self.now)
        self.assertTrue(old.exists())
        self.assertFalse((self.active / ".successful").exists())

    def test_symlink_not_deleted(self):
        target = self.root.parent / "target.js"
        target.write_text("preserve")
        link = self.assets / "entry-BBBBBBBB.js"
        link.symlink_to(target)
        maintain(self.root, "105-1", self.now)
        self.assertTrue(link.is_symlink())
        self.assertEqual(target.read_text(), "preserve")


if __name__ == "__main__":
    unittest.main()
