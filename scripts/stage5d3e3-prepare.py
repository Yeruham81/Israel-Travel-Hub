#!/usr/bin/env python3
"""Apply a disposable candidate to the isolated audit checkout; never deploy."""
import hashlib
import json
import os
import subprocess
import re
from pathlib import Path


def patch(file, old, new):
    p = Path(file)
    source = p.read_text()
    if source.count(old) != 1:
        raise RuntimeError(f"Expected exactly one match in {file}: {old[:80]}")
    p.write_text(source.replace(old, new))


def instrumentation():
    p = Path("vite.config.ts")
    patch(p, "  plugins: [", """  plugins: [
    {
      name: "stage5d3e-module-inventory",
      generateBundle(_options, bundle) {
        const chunks = Object.values(bundle).flatMap((chunk) =>
          chunk.type === "chunk"
            ? [{
                fileName: chunk.fileName,
                imports: chunk.imports,
                dynamicImports: chunk.dynamicImports,
                isEntry: chunk.isEntry,
                modules: Object.entries(chunk.modules).map(([id, module]) => ({
                  id: id.replace(process.cwd(), ""),
                  renderedLength: module.renderedLength,
                })),
              }]
            : [],
        );
        this.emitFile({
          type: "asset",
          fileName: "stage5d3e-module-inventory.json",
          source: JSON.stringify(chunks),
        });
      },
    },""")


def candidate():
    if os.environ.get("HOSTINGER_STATIC_BUILD") != "true" or os.environ.get("CI") != "true":
        raise RuntimeError("Disposable static CI experiment only")
    # Fail closed if application sources have gained real server-function callers.
    tracked = subprocess.check_output(["git", "ls-files", "src"], text=True).splitlines()
    callers = []
    for name in tracked:
        p = Path(name)
        if p.suffix not in (".ts", ".tsx", ".js", ".mjs") or ".test." in name or p.name == "routeTree.gen.ts":
            continue
        if re.search(r"\b(?:createServerFn|useServerFn|createClientRpc)\b", p.read_text()):
            callers.append(name)
    if callers:
        raise RuntimeError(f"Application server-function callers found: {callers}")
    package = Path("node_modules/@tanstack/start-client-core")
    version = json.loads((package / "package.json").read_text())["version"]
    if version != "1.170.34":
        raise RuntimeError(f"Unexpected start-client-core version: {version}")
    # Only the browser hydration entry is changed. Server adapters, middleware,
    # package manifest, lockfile and application sources are untouched.
    p = (package / "dist/esm/client/hydrateStart.js").resolve(strict=True)
    before = p.read_bytes()
    source = before.decode("utf-8")
    source, imports = re.subn(
        r'(?m)^[ \t]*import\s*\{\s*ServerFunctionSerializationAdapter\s*\}\s*from\s*["\x27]\./ServerFunctionSerializationAdapter(?:\.js)?["\x27];?[ \t]*\r?\n',
        "", source)
    source, registrations = re.subn(
        r'(?m)^[ \t]*serializationAdapters\.push\(ServerFunctionSerializationAdapter\);?[ \t]*\r?\n',
        "", source)
    if imports != 1 or registrations != 1 or "ServerFunctionSerializationAdapter" in source:
        raise RuntimeError(f"Unexpected installed client hydration source: imports={imports}, registrations={registrations}")
    # Atomic replacement rather than in-place write protects any Bun hardlinks.
    replacement = p.with_suffix(".js.audit-tmp")
    replacement.write_text(source)
    os.replace(replacement, p)
    print("CANDIDATE_APPLIED", json.dumps({
        "version": version, "module": "dist/esm/client/hydrateStart.js",
        "removedImports": imports, "removedRegistrations": registrations,
        "beforeSha256": hashlib.sha256(before).hexdigest(),
        "afterSha256": hashlib.sha256(p.read_bytes()).hexdigest(),
        "serverMiddlewareUnchanged": True,
        "lockfileUnchanged": True,
    }), flush=True)


if __name__ == "__main__":
    import sys
    if sys.argv[1:] == ["instrument"]:
        instrumentation()
    elif sys.argv[1:] == ["candidate"]:
        candidate()
    else:
        raise SystemExit("Specify instrument or candidate")
