#!/usr/bin/env python3
"""Read-only live Lighthouse measurement with a matched historical matrix."""
import argparse
import hashlib
import json
import os
import re
import statistics
import subprocess
import time
import urllib.error
import urllib.parse
import urllib.request
from html.parser import HTMLParser
from pathlib import Path

ORIGIN = "https://www.israel-taxi.com"
PATHS = ("/", "/airport-transfers/", "/travel-blog/", "/tours/golan-heights/",
         "/accommodation/", "/attractions/old-city-jerusalem/")
OUT = Path("performance-report")
HISTORY = Path("historical-lighthouse")
BASELINE_RUN = 45710451127
METRICS = ("performance", "accessibility", "lcpMs", "fcpMs", "speedIndexMs",
           "cls", "tbtMs", "bytes", "imageBytes", "scriptBytes", "requests",
           "benchmark", "rtt", "serverLatency")
METHODS = (("simulate", 3), ("devtools", 1), ("desktop", 1))

def get(url, timeout=30):
    req = urllib.request.Request(url, headers={"User-Agent":"IsraelTravelHub-PerformanceAudit/1.0",
                                               "Cache-Control":"no-cache","Accept-Encoding":"identity"})
    with urllib.request.urlopen(req, timeout=timeout) as response:
        if response.status != 200 or response.geturl() != url:
            raise RuntimeError("Unexpected status or redirect: " + url)
        return response.read()

class Snapshot(HTMLParser):
    def __init__(self, body):
        super().__init__()
        self.modules = set()
        self.canonicals = []
        self.feed(body.decode("utf-8"))
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "script" and a.get("type") == "module" and a.get("src"):
            self.modules.add(a["src"])
        if tag == "link" and a.get("rel") == "modulepreload" and a.get("href"):
            self.modules.add(a["href"])
        if tag == "link" and a.get("rel") == "canonical":
            self.canonicals.append(a.get("href"))

def verify_release():
    expected = os.environ["EXPECTED_RELEASE"]
    actual = subprocess.check_output(["gh","api",f"repos/{os.environ['GITHUB_REPOSITORY']}/branches/main","--jq",".commit.sha"],text=True).strip()
    if actual != expected:
        raise RuntimeError("main changed; cannot attribute measurements to expected release")
    root = Path(".output/public")
    for path in PATHS:
        local = Snapshot((root/path.strip("/")/"index.html").read_bytes())
        live = Snapshot(get(ORIGIN+path))
        if not local.modules or local.modules != live.modules or live.canonicals != [ORIGIN+path]:
            raise RuntimeError("Live release parity failed: "+path)
        for entry in sorted(x for x in local.modules if re.search(r"/assets/index-[^/]+\.js$",x)):
            if hashlib.sha256(get(urllib.parse.urljoin(ORIGIN, entry))).digest() != hashlib.sha256((root/entry.lstrip("/")).read_bytes()).digest():
                raise RuntimeError("Published entry digest differs: "+entry)
        print("LIVE_RELEASE_VERIFIED", path, len(live.modules), flush=True)

def filename(method, round_no, path):
    return f"{method}-{round_no}-"+("home" if path=="/" else path.strip("/").replace("/","_"))+".json"

def extract(data, path, method, round_no, origin):
    if data.get("runtimeError"):
        raise RuntimeError(data["runtimeError"].get("message","Lighthouse runtime error"))
    if data.get("lighthouseVersion") != "12.8.2":
        raise RuntimeError("Unexpected Lighthouse version")
    audits = data["audits"]
    net = audits["network-requests"]["details"]["items"]
    if any(n.get("statusCode")==429 for n in net):
        raise RuntimeError("429 rate limit; stop")
    if not any(n.get("resourceType")=="Document" and n.get("url")==origin+path and n.get("statusCode")==200 for n in net):
        raise RuntimeError("Expected document not verified")
    def val(a):
        return audits.get(a,{}).get("numericValue")
    row = dict(path=path,method=method,round=round_no,
               performance=round(data["categories"]["performance"]["score"]*100),
               accessibility=round(data["categories"]["accessibility"]["score"]*100),
               lcpMs=val("largest-contentful-paint"),fcpMs=val("first-contentful-paint"),
               speedIndexMs=val("speed-index"),cls=val("cumulative-layout-shift"),
               tbtMs=val("total-blocking-time"),bytes=val("total-byte-weight"),
               imageBytes=sum(n.get("transferSize",0) or 0 for n in net if n.get("resourceType")=="Image"),
               scriptBytes=sum(n.get("transferSize",0) or 0 for n in net if n.get("resourceType")=="Script"),
               requests=len(net),benchmark=data["environment"]["benchmarkIndex"],
               rtt=val("network-rtt"),serverLatency=val("network-server-latency"),
               version=data["lighthouseVersion"],throttling=data["configSettings"]["throttling"],
               formFactor=data["configSettings"]["formFactor"],
               throttlingMethod=data["configSettings"]["throttlingMethod"])
    for key in ("performance","lcpMs","fcpMs","speedIndexMs","cls","tbtMs","bytes"):
        if row[key] is None:
            raise RuntimeError("Missing metric: "+key)
    return row

def median(rows):
    return {k: statistics.median([r[k] for r in rows if r.get(k) is not None])
            if any(r.get(k) is not None for r in rows) else None for k in METRICS}

def compare(previous,current):
    comparisons=[]
    for method,rounds in METHODS:
        for path in PATHS:
            a=[r for r in previous if r["path"]==path and r["method"]==method]
            b=[r for r in current if r["path"]==path and r["method"]==method and "error" not in r]
            if len(a)!=rounds or len(b)!=rounds:
                raise RuntimeError("Incomplete matched matrix: "+method+" "+path)
            for field in ("version","throttling","formFactor","throttlingMethod"):
                if any(r[field]!=a[0][field] for r in a+b):
                    raise RuntimeError("Measurement settings differ: "+field+" "+method+" "+path)
            before,after=median(a),median(b)
            change={k:after[k]-before[k] if after[k] is not None and before[k] is not None else None for k in METRICS}
            row=dict(method=method,path=path,before=before,after=after,change=change,
                     beforeRange={k:[min(r[k] for r in a),max(r[k] for r in a)] for k in ("performance","lcpMs")},
                     afterRange={k:[min(r[k] for r in b),max(r[k] for r in b)] for k in ("performance","lcpMs")})
            comparisons.append(row)
            print("PERFORMANCE_COMPARISON",json.dumps(row),flush=True)
    (OUT/"comparison.json").write_text(json.dumps(comparisons,indent=2)+"\n")
    lines=["# Live performance comparison", "",
           "Historical run 45710451127 (Hostinger preview); current production domain.",
           "Lighthouse 12.8.2; same routes and throttling configurations. Different host/cache/network/runner conditions prevent causal attribution.",
           "Simulated mobile: three-run medians; DevTools mobile and desktop: single samples.",
           "Lab measurements, not field Core Web Vitals.", ""]
    for method,_ in METHODS:
        lines += ["## "+method,"","| Page | Performance before → after | LCP ms | FCP ms | SI ms | CLS | TBT ms | Transfer bytes |",
                  "|---|---:|---:|---:|---:|---:|---:|---:|"]
        group=[r for r in comparisons if r["method"]==method]
        def pair(r,key):
            a,b=r["before"][key],r["after"][key]
            if a is None or b is None: return "n/a"
            return f"{a:.3f} → {b:.3f}" if key=="cls" else f"{a:.0f} → {b:.0f}"
        for r in group:
            lines.append("| "+r["path"]+" | "+" | ".join(pair(r,k) for k in ("performance","lcpMs","fcpMs","speedIndexMs","cls","tbtMs","bytes"))+" |")
        average={k:{"before":statistics.mean(r["before"][k] for r in group),"after":statistics.mean(r["after"][k] for r in group)}
                 for k in ("performance","lcpMs","fcpMs","speedIndexMs","cls","tbtMs","bytes","imageBytes","scriptBytes")}
        print("PERFORMANCE_AVERAGES",method,json.dumps(average),flush=True)
        lines += ["", "Average of six page results: "+", ".join(f"{k} {v['before']:.2f} → {v['after']:.2f}" for k,v in average.items()),""]
    summary="\n".join(lines)+"\n"
    (OUT/"report.md").write_text(summary)
    print(summary,flush=True)

def main():
    OUT.mkdir(exist_ok=True)
    verify_release()
    old=[]
    old_origin="https://saddlebrown-guanaco-454061.hostingersite.com"
    for method,rounds in METHODS:
        for round_no in range(1,rounds+1):
            for path in PATHS:
                matches=list(HISTORY.rglob(filename(method,round_no,path)))
                if len(matches)!=1:
                    raise RuntimeError("Historical raw Lighthouse JSON missing or ambiguous")
                old.append(extract(json.loads(matches[0].read_text()),path,method,round_no,old_origin))
    (OUT/"historical-summary.json").write_text(json.dumps(old,indent=2)+"\n")
    current=[]
    for method,rounds in METHODS:
        for round_no in range(1,rounds+1):
            for path in PATHS:
                dest=OUT/filename(method,round_no,path)
                args=["/tmp/stage5live/node_modules/.bin/lighthouse",ORIGIN+path]
                args += ["--preset=desktop","--throttling-method=simulate"] if method=="desktop" else ["--throttling-method="+method]
                args += ["--only-categories=performance,accessibility","--output=json","--output-path="+str(dest),
                         "--chrome-flags=--headless --no-sandbox --disable-dev-shm-usage","--max-wait-for-load=35000","--quiet"]
                try:
                    subprocess.run(args,check=True,timeout=125,capture_output=True,text=True)
                    row=extract(json.loads(dest.read_text()),path,method,round_no,ORIGIN)
                except Exception as exc:
                    row=dict(method=method,round=round_no,path=path,error=str(exc)[:300])
                current.append(row)
                print("LIVE_PERFORMANCE",json.dumps(row),flush=True)
                (OUT/"current-summary.json").write_text(json.dumps(current,indent=2)+"\n")
                if "error" in row and ("429" in row["error"] or "rate limit" in row["error"].lower()):
                    raise RuntimeError("Rate limited; stopped to protect live service")
                time.sleep(8)
    verify_release()
    if len(current)!=30 or any("error" in r for r in current):
        raise RuntimeError("Incomplete live Lighthouse matrix")
    compare(old,current)

if __name__=="__main__":
    main()
