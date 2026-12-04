import json, xml.etree.ElementTree as ET
from urllib.parse import urlsplit
from pathlib import Path
root=ET.parse('.output/public/sitemap.xml').getroot()
urls=[e.text for e in root.findall('.//{*}loc')]
assert urls and len(urls)==len(set(urls))
assert all(urlsplit(u).scheme=='https' and urlsplit(u).netloc=='www.israel-taxi.com' and not urlsplit(u).query and not urlsplit(u).fragment for u in urls)
paths=[urlsplit(u).path for u in urls]
assert len(paths)==120, f'Expected 120 sitemap routes, found {len(paths)}'
for p in paths:
    assert (Path('.output/public') / p.strip('/') / 'index.html').is_file(), p
Path('evidence/pages.json').write_text(json.dumps(paths))
print('Verified sitemap coverage:',len(paths))
