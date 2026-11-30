#!/usr/bin/env python3
"""Apply a disposable candidate to the isolated audit checkout; never deploy."""
import json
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


def cut(source, start, end, replacement):
    i = source.index(start)
    j = source.index(end, i)
    return source[:i] + replacement + source[j:], source[i:j]


def candidate():
    # This uses Vite's public hook. Do not change static HTML preloads or
    # CSS dependencies, and do not edit TanStack-generated route files.
    patch("vite.config.ts", '  css: { transformer: "lightningcss" },', '''  build: {
    modulePreload: {
      resolveDependencies(filename, deps, { hostId, hostType }) {
        const hostFile = hostId.split("/").at(-1) ?? "";
        const selected = hostType === "js" && hostFile.startsWith("index-") && hostFile.endsWith(".js");
        const retained = selected ? deps.filter((dep) => dep.endsWith(".css")) : deps;
        if (selected) {
          console.log("ROUTE_PRELOAD_LIST " + JSON.stringify({
            filename, hostId, before: deps.length, after: retained.length,
            removedJs: deps.filter((dep) => !retained.includes(dep)).length,
          }));
        }
        return retained;
      },
    },
  },
  css: { transformer: "lightningcss" },''')
    print("CANDIDATE_APPLIED", json.dumps({"scope": "dynamic imports hosted by index JS chunks",
          "cssRetained": True, "htmlPreloadsUnchangedByHook": True}), flush=True)


if __name__ == "__main__":
    import sys
    if sys.argv[1:] == ["instrument"]:
        instrumentation()
    elif sys.argv[1:] == ["candidate"]:
        candidate()
    else:
        raise SystemExit("Specify instrument or candidate")
