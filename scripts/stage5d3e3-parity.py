#!/usr/bin/env python3
"""Reject editorial or image changes between the isolated baseline and candidate."""
import gzip
import json
import re
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path("/tmp/homepage-js-css-variants")
OUT = Path("homepage-lcp-report")


class Content(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.rows = []
        self.body = False
        self.skip = 0

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "body":
            self.body = True
        if tag in ("script", "style"):
            self.skip += 1
        if tag == "link" and attrs.get("rel") == "canonical":
            self.rows.append(("canonical", attrs.get("href")))
        if tag == "meta" and attrs.get("name") in ("description", "robots"):
            self.rows.append(("meta", attrs.get("name"), attrs.get("content")))
        if self.body and not self.skip:
            if tag in ("img", "source"):
                self.rows.append((tag, tuple(sorted((k, v) for k, v in attrs.items()
                                  if k in ("src", "srcset", "sizes", "alt", "width", "height", "media", "type", "loading", "fetchpriority", "class", "style")))))
            elif tag in ("a", "form", "input", "textarea", "button", "h1", "h2", "h3"):
                self.rows.append((tag, tuple(sorted((k, v) for k, v in attrs.items()
                                  if k in ("href", "action", "method", "name", "type", "id", "aria-label", "required", "placeholder")))))

    def handle_endtag(self, tag):
        if tag in ("script", "style"):
            self.skip -= 1
        if tag == "body":
            self.body = False

    def handle_data(self, data):
        if self.body and not self.skip:
            text = " ".join(data.split())
            if text:
                # React stream marker text is never editorial content.
                self.rows.append(("text", text))


def signature(file):
    p = Content()
    p.feed(file.read_text())
    return p.rows


def parity():
    a, b = ROOT / "baseline", ROOT / "candidate"
    paths = sorted(p.relative_to(a) for p in a.rglob("index.html") if not str(p.relative_to(a)).startswith("maps/"))
    other = sorted(p.relative_to(b) for p in b.rglob("index.html") if not str(p.relative_to(b)).startswith("maps/"))
    assert paths == other and len(paths) >= 120, "Static page inventory changed"
    errors = []
    for path in paths:
        first, second = signature(a / path), signature(b / path)
        if first != second:
            at = next((i for i, (x, y) in enumerate(zip(first, second)) if x != y), min(len(first), len(second)))
            errors.append({"page": str(path), "firstDifference": at,
                           "before": first[at:at+3], "after": second[at:at+3],
                           "beforeCount": len(first), "afterCount": len(second)})
    OUT.mkdir(exist_ok=True)
    (OUT / "editorial-parity.json").write_text(json.dumps({"pages": len(paths), "differences": errors}, indent=2))
    print("STATIC_PARITY", json.dumps({"pages": len(paths), "differences": len(errors), "examples": errors[:5]}, ensure_ascii=False), flush=True)
    if errors:
        raise SystemExit("Candidate changed static editorial/image signature")


def inventory():
    for policy in ("baseline", "candidate"):
        root = ROOT / policy
        chunks = json.loads((root / "stage5d3e-module-inventory.json").read_text())
        (OUT / (policy + "-module-inventory.json")).write_text(json.dumps(chunks, indent=2))
        entry = max((c for c in chunks if c["fileName"].startswith("assets/index-") and c["fileName"].endswith(".js")), key=lambda c: (root / c["fileName"]).stat().st_size)
        data = (root / entry["fileName"]).read_bytes()
        print("ROUTE_ENTRY", json.dumps({"policy": policy, "entry": entry["fileName"], "rawBytes": len(data), "gzipBytes": len(gzip.compress(data, compresslevel=6, mtime=0)), "staticImports": len(entry["imports"]), "dynamicImports": len(entry["dynamicImports"])}), flush=True)
        rpc = [{"file": c["fileName"], "modules": [m for m in c["modules"]
                if m["renderedLength"] > 0 and re.search(r"/(?:client-rpc/|client/ServerFunctionSerializationAdapter)", m["id"])]}
               for c in chunks]
        rpc = [c for c in rpc if c["modules"]]
        serializer = [{"file": c["fileName"], "modules": [m for m in c["modules"] if m["renderedLength"] > 0 and "/seroval" in m["id"]]} for c in chunks]
        serializer = [c for c in serializer if c["modules"]]
        print("RPC_RUNTIME", json.dumps({"policy": policy, "rpc": rpc,
              "serializer": serializer, "rpcRenderedLength": sum(m["renderedLength"] for c in rpc for m in c["modules"])}), flush=True)
        assert bool(rpc) == (policy == "baseline"), "Unexpected client RPC reachability"
        # Map head preloads to actual modules and static import reachability.
        html = (root / "index.html").read_text().split("</head>", 1)[0]
        names = [urlsplit(h).path.lstrip("/") for h in re.findall(r'<link\b[^>]*rel="modulepreload"[^>]*href="([^"]+)"', html)]
        lookup = {c["fileName"]: c for c in chunks}
        if not names:
            raise RuntimeError("No modulepreloads found in validated homepage head")
        hints = []
        for name in names:
            data = (root / name).read_bytes()
            c = lookup.get(name, {})
            hints.append({"file": name, "gzipBytes": len(gzip.compress(data, compresslevel=6, mtime=0)),
                          "imports": c.get("imports", []), "modules": sorted(c.get("modules", []),
                              key=lambda m: m["renderedLength"], reverse=True)[:6]})
        (OUT / (policy + "-preload-dependencies.json")).write_text(json.dumps(hints, indent=2))
        print("PRELOAD_GRAPH", json.dumps({"policy": policy, "count": len(hints),
              "gzipBytes": sum(x["gzipBytes"] for x in hints),
              "largest": sorted(hints, key=lambda x: x["gzipBytes"], reverse=True)[:8]}), flush=True)
        for profile in ("mobile", "desktop"):
            for n in (1, 2, 3):
                report = json.loads((OUT / f"lh-{policy}-{profile}-{n}.json").read_text())
                requests = report["audits"]["network-requests"]["details"]["items"]
                names = {urlsplit(r["url"]).path.lstrip("/") for r in requests
                         if urlsplit(r["url"]).hostname == "www.israel-taxi.com" and r.get("resourceType") == "Script"}
                loaded = []
                for chunk in chunks:
                    name = chunk["fileName"]
                    if name not in names:
                        continue
                    raw = (root / name).read_bytes()
                    loaded.append({"file": name, "raw": len(raw),
                                   "gzip": len(gzip.compress(raw, compresslevel=6, mtime=0)),
                                   "modules": sorted(chunk["modules"], key=lambda m: m["renderedLength"], reverse=True)})
                loaded.sort(key=lambda c: c["gzip"], reverse=True)
                if profile == "mobile" and n == 1:
                    registry = [c for c in chunks if any(m["id"] == "/src/lib/shared-card-srcset.ts" for m in c["modules"])]
                    reg_files = {c["fileName"] for c in registry}
                    importers = [{"file": c["fileName"], "modules": [m["id"] for m in c["modules"] if m["id"].startswith("/src/")]}
                                 for c in chunks if c["fileName"] in names and reg_files.intersection(c["imports"])]
                    print("SHARED_CARD_REACHABILITY", json.dumps({"policy": policy, "sharedCardChunks": sorted(reg_files), "loadedSharedCard": sorted(reg_files.intersection(names)), "loadedDirectImporters": importers}), flush=True)
                result = {"policy": policy, "profile": profile, "round": n, "requestedScripts": len(names),
                          "matchedChunks": len(loaded), "gzipBytes": sum(c["gzip"] for c in loaded),
                          "rawBytes": sum(c["raw"] for c in loaded), "chunks": loaded,
                          "unmatched": sorted(names - {c["file"] for c in loaded})}
                (OUT / f"loaded-{policy}-{profile}-{n}.json").write_text(json.dumps(result, indent=2))
                print("JS_INVENTORY", json.dumps({**{k:v for k,v in result.items() if k != "chunks"},
                      "largest": [{**c, "modules": c["modules"][:8]} for c in loaded[:5]]}), flush=True)


if __name__ == "__main__":
    import sys
    if sys.argv[1:] == ["parity"]:
        parity()
    elif sys.argv[1:] == ["inventory"]:
        inventory()
    else:
        raise SystemExit("Specify parity or inventory")
