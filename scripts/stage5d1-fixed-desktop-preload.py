#!/usr/bin/env python3
"""Modify only the isolated hybrid build, never the working tree or baseline."""
from html import escape
from pathlib import Path
from bs4 import BeautifulSoup
import json

root = Path("/tmp/stage5d1-fixed-builds")
baseline = root / "lazy/travel-blog/index.html"
target = root / "hybrid/travel-blog/index.html"
original = baseline.read_text()
assert target.read_text() == original
soup = BeautifulSoup(original, "html.parser")
cards = soup.select('[data-testid="guide-directory-card"]')
assert len(cards) == 42
expected = json.loads(Path("scripts/stage5d1-fixed-order.json").read_text())
from urllib.parse import urlsplit
assert [urlsplit(card.select_one("a")["href"]).path for card in cards] == expected
images = [card.select_one("img") for card in cards[:3]]
assert all(img and img.get("loading") == "lazy" and img.get("srcset") and img.get("sizes") for img in images)
links = []
for index, img in enumerate(images):
    # Existing responsive sizes specify 360px for the xl three-column grid.
    assert "(min-width: 1280px) 360px" in img["sizes"], img["sizes"]
    # Omit href: older browsers lacking responsive preload support should not
    # fetch an oversized fallback. The matching image will still load lazily.
    links.append(
        '<link rel="preload" as="image" media="(min-width: 1280px)" '
        f'imagesrcset="{escape(img["srcset"], quote=True)}" imagesizes="360px" '
        f'fetchpriority="{"high" if index == 0 else "auto"}" data-stage5d2-preload="{index + 1}">'
    )
assert original.count("</head>") == 1
modified = original.replace("</head>", "".join(links) + "</head>", 1)
# rsync --link-dest can hardlink files, so replace atomically, never truncate.
temp = target.with_suffix(".stage5d2.tmp")
temp.write_text(modified)
temp.replace(target)
assert baseline.read_text() == original and target.read_text() == modified
assert len(BeautifulSoup(modified, "html.parser").select('link[data-stage5d2-preload]')) == 3
print("STAGE5D2_DESKTOP_PRELOAD", json.dumps(links), flush=True)
