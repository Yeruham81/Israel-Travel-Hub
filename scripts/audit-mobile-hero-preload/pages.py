import json,xml.etree.ElementTree as ET
from urllib.parse import urlsplit
root=ET.parse('.output/public/sitemap.xml').getroot()
urls=[e.text for e in root.findall('.//{*}loc')]
assert urls and len(urls)==len(set(urls))
assert all(urlsplit(u).scheme=='https' and urlsplit(u).netloc=='www.israel-taxi.com' and not urlsplit(u).query for u in urls)
paths=[urlsplit(u).path for u in urls]
open('evidence/pages.json','w').write(json.dumps(paths))
selected=['/airport-transfers/','/airport-transfers/jerusalem/','/airport-transfers/tel-aviv/','/airport-transfers/haifa/','/airport-transfers/ein-bokek/','/travel-blog/uber-in-israel/','/travel-blog/ben-gurion-airport-to-tel-aviv/','/travel-blog/ben-gurion-airport-to-jerusalem/','/travel-blog/','/travel-blog/taxi-fares-in-israel/','/accommodation/dead-sea/','/accommodation/tiberias/','/accommodation/haifa/','/tours/food-market-tours/','/private-driver-in-israel/','/tours/']
assert set(selected)<=set(paths)
open('evidence/pages.json','w').write(json.dumps(selected))
print('Selected pages:',len(selected),'of',len(paths))
