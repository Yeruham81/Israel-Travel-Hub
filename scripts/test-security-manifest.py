import importlib.util,json
from pathlib import Path
import tempfile,unittest
spec=importlib.util.spec_from_file_location("security_manifest",Path(__file__).with_name("security-manifest.py"))
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
class ManifestTest(unittest.TestCase):
    def test_verified_release(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp);source=root/"source";source.mkdir()
            (source/"index.html").write_text("approved")
            (source/"data").mkdir();(source/"data/boi-exchange-rates.json").write_text("mutable")
            (source/".htaccess").write_text("manual")
            domain=root/"domain";domain.mkdir();(domain/"private-admin").mkdir(mode=0o700);(domain/"public_html").mkdir()
            target=domain/"public_html/index.html";target.write_text("approved")
            rev="a"*40;raw=m.build(source,"static",rev)
            self.assertEqual(set(json.loads(raw)["files"]),{"public_html/index.html"})
            m.pending(domain,"static",rev);target.write_text("changed")
            with self.assertRaises(ValueError):m.publish(domain,"static",rev,raw)
            self.assertTrue((domain/"private-admin/security-static.pending").exists())
            target.write_text("approved");m.publish(domain,"static",rev,raw)
            self.assertFalse((domain/"private-admin/security-static.pending").exists())
            self.assertEqual((domain/"private-admin/security-static.json").stat().st_mode&0o777,0o600)
            self.assertEqual((domain/"private-admin/security-static.json").read_bytes(),raw)
            self.assertFalse(m.allowed("static","public_html/../private-admin/config.php"))
            self.assertFalse(m.allowed("admin","private-admin/config.php"))
    def test_no_implicit_legacy_trust(self):
        with tempfile.TemporaryDirectory() as tmp:
            with self.assertRaises(ValueError):m.build(Path(tmp),"legacy","a"*40)
if __name__=="__main__":unittest.main()
