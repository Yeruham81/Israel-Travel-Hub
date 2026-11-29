#!/usr/bin/env python3
"""Verify the public SSR card sequence with one read-only GET."""
import json
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.parse import urlsplit
from bs4 import BeautifulSoup

out = Path("stage5d1-fixed-report")
out.mkdir(exist_ok=True)
expected = json.loads(Path("scripts/stage5d1-fixed-order.json").read_text())
url = "https://www.israel-taxi.com/travel-blog/"
with urlopen(Request(url, headers={"User-Agent": "IsraelTravelHub read-only deployment verification", "Accept-Encoding": "identity"}), timeout=25) as response:
    assert response.status == 200 and response.geturl() == url
    html = response.read()
    headers = {k: response.headers.get(k) for k in ("strict-transport-security", "x-qc-pop", "content-type", "etag")}
soup = BeautifulSoup(html, "html.parser")
cards = soup.select('[data-testid="guide-directory-card"]')
actual = [urlsplit(card.select_one("a")["href"]).path for card in cards]
record = {"url": url, "headers": headers, "count": len(cards), "matches": actual == expected, "actual": actual, "expected": expected, "firstThree": [{"title": c.select_one("h2,h3").get_text(strip=True), "image": c.select_one("img").get("src"), "loading": c.select_one("img").get("loading"), "srcset": c.select_one("img").get("srcset")} for c in cards[:3]]}
(out / "public-order.json").write_text(json.dumps(record, indent=2))
print("PUBLIC_GUIDE_ORDER", json.dumps(record), flush=True)
assert actual == expected, "Live order differs from approved sequence; stop experiment"
