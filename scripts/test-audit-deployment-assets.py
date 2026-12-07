#!/usr/bin/env python3
import json
import os
from pathlib import Path
import runpy
import tempfile
import time
import unittest

audit = runpy.run_path(str(Path(__file__).with_name("audit-deployment-assets.py")))["audit"]


class InventoryTest(unittest.TestCase):
    def test_classification_and_no_changes(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp) / "public_html"
            assets = root / "assets"
            assets.mkdir(parents=True)
            private = root.parent / "private-admin"
            private.mkdir()
            backups = root.parent / "deployment-backups"
            backups.mkdir()
            generation = backups / "100-1"
            generation.mkdir()
            now = time.time()
            names = ["entry-AAAAAAAA.js","entry-BBBBBBBB.js","entry-CCCCCCCC.js","entry-DDDDDDDD.js","photo-EEEEEEEE.webp","manual.txt","entry-FFFFFFFF.js"]
            for n in names:
                p = assets / n
                p.write_text("")
                os.utime(p,(now-20*86400,now-20*86400))
            (assets / names[1]).write_text('import "./'+names[2]+'"')
            os.utime(assets/names[1],(now-20*86400,now-20*86400))
            (root / "index.html").write_text("/assets/"+names[1])
            (generation / ".successful").touch()
            (generation / ".asset-manifest").write_text(names[0]+"\n"+names[6]+"\n")
            (private / "security-static.json").write_text(json.dumps({"version":1,"scope":"static","revision":"a"*40,"files":{"public_html/assets/"+names[0]:"a"*64}}))
            (backups / ".asset-catalog.json").write_text(json.dumps({names[1]:now-20*86400,names[2]:now-20*86400,names[3]:now-20*86400}))
            before = {str(p.relative_to(root.parent)):p.read_bytes() for p in root.parent.rglob("*") if p.is_file()}
            r = audit(root,now)
            self.assertEqual(r["reference_scan"],"complete_bounded_literal_reference_scan")
            self.assertEqual(r["review_groups"]["tracked_aged_referenced_preserve"]["files"],2)
            self.assertEqual(r["review_groups"]["tracked_aged_no_reference_found_review_only"]["files"],1)
            self.assertEqual(r["review_groups"]["untracked_aged_other_no_reference_found_review_only"]["files"],1)
            self.assertEqual(r["flat_asset_groups"]["rollback_manifest_only"]["files"],1)
            self.assertEqual(r["flat_asset_groups"]["nonstandard_preserve"]["files"],1)
            self.assertEqual(before,{str(p.relative_to(root.parent)):p.read_bytes() for p in root.parent.rglob("*") if p.is_file()})
            # A 10-day-old file is review-only under the shorter window.
            p = assets / names[3]
            os.utime(p,(now-10*86400,now-10*86400))
            (backups / ".asset-catalog.json").write_text(json.dumps({names[3]:now-10*86400}))
            r14 = audit(root,now)
            r7 = audit(root,now,review_days=7)
            self.assertEqual(r14["flat_asset_groups"]["recent_preserve"]["files"],1)
            self.assertEqual(r7["review_groups"]["tracked_aged_no_reference_found_review_only"]["files"],1)
            self.assertEqual(r7["review_days"],7)
            self.assertEqual(r7["automatic_cleanup_grace_days"],14)
            self.assertTrue(p.exists())
            with self.assertRaises(ValueError):
                audit(root,now,review_days=0)
            (private / "security-static.pending").touch()
            with self.assertRaises(ValueError):
                audit(root,now)


if __name__ == "__main__":
    unittest.main()
