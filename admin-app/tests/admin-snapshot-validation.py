import importlib.util
import os
from pathlib import Path
import tempfile

spec = importlib.util.spec_from_file_location("snapshot", Path(__file__).parents[2] / "scripts" / "admin-snapshot.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
os.umask(0o077)
with tempfile.TemporaryDirectory() as tmp:
    domain = Path(tmp)
    web = domain / "public_html" / "admin"
    private = domain / "private-admin"
    for path in (web / "assets", private / "src", private / "bin"):
        path.mkdir(parents=True, mode=0o700)
    for path in (web.parent / ".ith-static-deploy-ok", web / ".ith-admin-deploy-ok", web / ".htaccess", web / "index.php", web / "assets" / "admin.css", private / "schema.sql", private / "src" / "Core.php", private / "bin" / "check.php"):
        path.write_text("fixture")
    (private / "config.php").write_text("PRIVATE CONFIG NEVER SNAPSHOTTED")
    root = domain / "private-admin-backups"
    root.mkdir(mode=0o700)
    legacy = root / "123456789"
    legacy.mkdir()
    (legacy / "legacy").write_text("keep")
    failed = "123456780-1"
    assert m.create(domain, failed)
    for i in range(7):
        run = f"12345679{i}-1"
        assert m.create(domain, run)
        assert not (root / run / "config.php").exists()
        assert m.finish(domain, run) == (1 if i >= 5 else 0)
    assert sum(m.managed(p) and (p / m.SUCCESS).is_file() for p in root.iterdir()) == 5
    assert legacy.is_dir() and (root / failed).is_dir()
    # Unrecognized entries and unsafe directory links are preserved.
    (root / "123456799-1").symlink_to(legacy, target_is_directory=True)
    assert not m.managed(root / "123456799-1")
    try:
        m.create(domain, failed)
        raise AssertionError("overwrote existing snapshot")
    except ValueError:
        pass
print("PASS: admin snapshots, five confirmed versions, no secret config, legacy and failed preservation")
