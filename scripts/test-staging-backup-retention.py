#!/usr/bin/env python3
import os
from pathlib import Path
import runpy
import tempfile
import unittest

module = runpy.run_path(str(Path(__file__).with_name("prepare-staging-backup.py")))
prepare = module["prepare_backup"]


class StagingBackupRetentionTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        domains = Path(self.tmp.name) / "domains"
        self.root = domains / module["STAGING_DOMAIN"] / "public_html"
        self.prod = domains / "israel-taxi.com" / "public_html"
        self.root.mkdir(parents=True)
        self.prod.mkdir(parents=True)
        (self.prod / "index.html").write_text("production must not change")
        (self.root / "index.html").write_text("staging must not change")
        (self.root / "staging-version.txt").write_text("old")
        (self.root / ".htaccess").write_text('Header always set X-Robots-Tag "noindex, nofollow, noarchive"')
        self.backups = self.root.parent / "staging-preview-backups"
        self.backups.mkdir()

    def run_backup(self, name, timestamp):
        path = self.backups / name
        path.mkdir()
        (path / "index.html").write_text(name)
        os.utime(path, (timestamp, timestamp))
        return path

    def test_keeps_two_latest_existing_and_new_attempt(self):
        oldest = self.run_backup("101", 100)
        old = self.run_backup("102-1", 200)
        newest = self.run_backup("103", 400)
        second = self.run_backup("104-2", 300)
        manual = self.run_backup("manual-backup", 10)
        prod_backup = self.prod.parent / "deployment-backups"
        prod_backup.mkdir()
        (prod_backup / "old").write_text("unchanged")
        current = prepare(self.root, self.prod, "105-1")
        self.assertEqual(current, self.backups / "105-1")
        self.assertEqual(
            {p.name for p in self.backups.iterdir()},
            {newest.name, second.name, manual.name, current.name},
        )
        self.assertFalse(oldest.exists())
        self.assertFalse(old.exists())
        self.assertEqual((self.root / "index.html").read_text(), "staging must not change")
        self.assertEqual((self.prod / "index.html").read_text(), "production must not change")
        self.assertEqual((prod_backup / "old").read_text(), "unchanged")

    def test_retry_has_its_own_backup(self):
        first = self.run_backup("100-1", 100)
        retry = prepare(self.root, self.prod, "100-2")
        self.assertTrue(first.is_dir())
        self.assertEqual(retry.name, "100-2")

    def test_numeric_files_and_symlinks_are_not_deleted_or_followed(self):
        external = self.root.parent / "manual"
        external.mkdir()
        (external / "protected.txt").write_text("protected")
        symlink = self.backups / "100"
        symlink.symlink_to(external, target_is_directory=True)
        file = self.backups / "101"
        file.write_text("not a backup directory")
        old = self.run_backup("102", 100)
        (old / "external").symlink_to(external, target_is_directory=True)
        # Creating a directory entry updates its mtime; restore the fixture age.
        os.utime(old, (100, 100))
        self.run_backup("103", 200)
        self.run_backup("104", 300)
        prepare(self.root, self.prod, "105-1")
        self.assertTrue(symlink.is_symlink())
        self.assertTrue(file.is_file())
        self.assertEqual((external / "protected.txt").read_text(), "protected")
        self.assertFalse(old.exists())

    def test_rejects_production_and_unverified_preview_without_cleanup(self):
        old = self.run_backup("100", 100)
        with self.assertRaises(ValueError):
            prepare(self.prod, self.prod, "105-1")
        (self.root / ".htaccess").write_text("no protection")
        with self.assertRaises(ValueError):
            prepare(self.root, self.prod, "105-1")
        self.assertTrue(old.is_dir())

    def test_rejects_linked_backup_root(self):
        self.backups.rmdir()
        target = self.prod.parent / "deployment-backups"
        target.mkdir()
        self.backups.symlink_to(target, target_is_directory=True)
        with self.assertRaises(ValueError):
            prepare(self.root, self.prod, "105-1")
        self.assertEqual(list(target.iterdir()), [])

    def test_refuses_existing_attempt_or_invalid_id_before_cleanup(self):
        old = self.run_backup("100", 100)
        self.run_backup("101", 200)
        self.run_backup("102", 300)
        current = self.run_backup("105-1", 400)
        for attempt in ("105-1", "../105-1", "105", "105-1/extra"):
            with self.assertRaises(ValueError):
                prepare(self.root, self.prod, attempt)
        self.assertTrue(old.is_dir())
        self.assertEqual((current / "index.html").read_text(), "105-1")

    def test_creates_missing_backup_root(self):
        self.backups.rmdir()
        current = prepare(self.root, self.prod, "105-1")
        self.assertTrue(current.is_dir())
        self.assertEqual(list(self.backups.iterdir()), [current])


if __name__ == "__main__":
    unittest.main()
