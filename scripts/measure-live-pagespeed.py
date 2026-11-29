#!/usr/bin/env python3
"""Use the official PSI API; distinguish unavailable quota from measurements."""
import json
import os
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

ORIGIN="https://www.israel-taxi.com"
PATHS=("/","/airport-transfers/","/travel-blog/","/tours/golan-heights/","/accommodation/","/attractions/old-city-jerusalem/")
OUT=Path("pagespeed-report")
OUT.mkdir(exist_ok=True)
results=[]
stop=False
for path in PATHS:
    if stop: break
    for strategy in ("mobile","desktop"):
        params={"url":ORIGIN+path,"strategy":strategy,"category":"performance"}
        if os.environ.get("PAGESPEED_API_KEY"):
            params["key"]=os.environ["PAGESPEED_API_KEY"]
        endpoint="https://www.googleapis.com/pagespeedonline/v5/runPagespeed?"+urllib.parse.urlencode(params)
        row=dict(path=path,strategy=strategy)
        try:
            with urllib.request.urlopen(endpoint,timeout=120) as r:
                data=json.load(r)
            lhr=data["lighthouseResult"]
            if lhr.get("runtimeError"):
                raise RuntimeError("PSI reported Lighthouse runtime error")
            if lhr.get("finalDisplayedUrl",lhr.get("finalUrl"))!=ORIGIN+path:
                raise RuntimeError("PSI final URL differs from requested production URL")
            audits=lhr["audits"]
            row.update(version=lhr["lighthouseVersion"],
                       score=round(lhr["categories"]["performance"]["score"]*100),
                       lcpMs=audits["largest-contentful-paint"]["numericValue"],
                       fcpMs=audits["first-contentful-paint"]["numericValue"],
                       speedIndexMs=audits["speed-index"]["numericValue"],
                       cls=audits["cumulative-layout-shift"]["numericValue"],
                       tbtMs=audits["total-blocking-time"]["numericValue"],
                       urlFieldData=data.get("loadingExperience",{}),
                       originFieldData=data.get("originLoadingExperience",{}))
            name=("home" if path=="/" else path.strip("/").replace("/","_"))+"-"+strategy+".json"
            (OUT/name).write_text(json.dumps(data,indent=2)+"\n")
        except urllib.error.HTTPError as exc:
            # Do not print an endpoint containing a private API key.
            row.update(error=f"PSI HTTP {exc.code}",available=False)
            if exc.code in (401,403,429):
                stop=True
        except Exception as exc:
            row.update(error=type(exc).__name__,available=False)
        results.append(row)
        print("PSI_RESULT",json.dumps(row),flush=True)
        (OUT/"summary.json").write_text(json.dumps(results,indent=2)+"\n")
        if stop: break
        time.sleep(5)
ok=sum("error" not in r for r in results)
message=f"Official PSI API: {ok}/12 successful measurements; {len(results)} attempted. Unavailable results are not Lighthouse scores. PSI lab metrics and CrUX field metrics are separate."
(OUT/"report.md").write_text(message+"\n")
print(message,flush=True)
