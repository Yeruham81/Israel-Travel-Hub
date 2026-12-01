#!/usr/bin/env python3
"""Read-only inventory of Start client runtime, RPC callers and hydration boundaries."""
import json
import re
import subprocess
from pathlib import Path

OUT = Path("server-functions-report")
OUT.mkdir(exist_ok=True)
root = Path(".output/public")
chunks = json.loads((root / "stage5d3e-module-inventory.json").read_text())
entry = max((c for c in chunks if c["fileName"].startswith("assets/index-")), key=lambda c: (root / c["fileName"]).stat().st_size)
pattern = re.compile(r"server.?fn|server.?function|server.?rpc|client.?rpc|server.?action|createMiddleware|createStart|csrf|start-client-core|react-start|seroval|hydrate", re.I)
selected = []
for c in chunks:
    modules = [m for m in c["modules"] if pattern.search(m["id"])]
    if modules:
        selected.append({"file": c["fileName"], "modules": sorted(modules, key=lambda m: m["renderedLength"], reverse=True),
                         "imports": c["imports"], "dynamicImports": c["dynamicImports"]})
(OUT / "runtime-modules.json").write_text(json.dumps(selected, indent=2))
print("START_RUNTIME_ENTRY", json.dumps({"entry":entry["fileName"], "modules":[m for m in entry["modules"] if pattern.search(m["id"])]}), flush=True)

# Tracked application sources only; do not confuse the generated route tree or test fixtures with callers.
files = subprocess.check_output(["git", "ls-files", "src"], text=True).splitlines()
calls = []
terms = re.compile(r"\b(createServerFn|useServerFn|createServerOnlyFn|createClientOnlyFn|createIsomorphicFn|createMiddleware|createStart|createCsrfMiddleware|serverFn|serverFns|serverFunctions|serializationAdapters|defaultSerialize|StartClient|hydrateStart)\b|@tanstack/react-start|@tanstack/start-client-core")
for filename in files:
    p = Path(filename)
    if not p.is_file() or p.suffix not in (".ts", ".tsx", ".js", ".mjs") or ".test." in filename or p.name == "routeTree.gen.ts":
        continue
    for n, line in enumerate(p.read_text().splitlines(), 1):
        if terms.search(line):
            calls.append({"file":filename,"line":n,"source":line.strip()})
(OUT / "application-callers.json").write_text(json.dumps(calls, indent=2))
print("START_APPLICATION_CALLERS", json.dumps(calls), flush=True)
# Inspect the exact installed packages rather than assuming current upstream matches the lock.
packages = ("react-start", "react-start-client", "start-client-core", "start-server-core", "start-plugin-core", "router-core")
sources = []
for package in packages:
    direct = Path("node_modules/@tanstack") / package
    paths = [direct] if direct.exists() else sorted(Path("node_modules/.bun").glob("@tanstack+" + package + "@*/node_modules/@tanstack/" + package))
    if not paths:
        continue
    p = paths[0]
    package_info = json.loads((p / "package.json").read_text())
    excerpts = []
    src = p / "src"
    for source in sorted(src.rglob("*")):
        if not source.is_file() or source.suffix not in (".ts", ".tsx") or ".test." in source.name:
            continue
        lines = source.read_text().splitlines()
        # Retain small exact source files covering the client entry and transport.
        if re.search(r"(^|/)(StartClient|hydrateStart|client-entry|createServerFn|createClientRpc|serverFnFetcher|createStart|createMiddleware|createCsrfMiddleware|serializationAdapters|client|default-entry)(\.|/|$)", str(source.relative_to(src)), re.I):
            if len(lines) <= 450:
                excerpts.append({"path":str(source.relative_to(src)), "source":"\n".join(lines)})
        elif any(re.search(r"serverFnFetcher|createClientRpc|hydrateStart|serverFnBase|serializationAdapters|defaultSsr|clientEntry", line) for line in lines):
            hits = [i for i,line in enumerate(lines) if re.search(r"serverFnFetcher|createClientRpc|hydrateStart|serverFnBase|serializationAdapters|defaultSsr|clientEntry",line)]
            indexes = sorted({k for i in hits for k in range(max(0,i-3), min(len(lines),i+4))})
            excerpts.append({"path":str(source.relative_to(src)), "lines":[{"line":i+1,"text":lines[i]} for i in indexes[:200]]})
    sources.append({"package":package,"version":package_info["version"],"exports":package_info.get("exports"),"sources":excerpts})
(OUT / "installed-framework-sources.json").write_text(json.dumps(sources, indent=2))
print("START_PACKAGE_VERSIONS", json.dumps([{"package":x["package"],"version":x["version"],"sourceFiles":len(x["sources"])} for x in sources]), flush=True)
# Capture hydration payload evidence (structure and lengths only, not a fabricated RPC).
html = (root / "index.html").read_text()
scripts = re.findall(r"<script\b([^>]*)>(.*?)</script>",html,re.S|re.I)
summary = [{"attributes":a,"bytes":len(b.encode()),"signals":sorted(set(re.findall(r"__TSR__|\\$tsr|\\$R|seroval|router|serverFn", b,re.I)))} for a,b in scripts]
(OUT / "homepage-script-inventory.json").write_text(json.dumps(summary,indent=2))
print("START_HTML_SCRIPTS",json.dumps(summary),flush=True)
