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
    p = Path("src/lib/tours.ts")
    source = p.read_text()
    source, search = cut(source, "export type TourSearch =", "export function placeLabel", "")
    source, hub = cut(source, "export type TourHubSearch =", "export function tourCategoryResults", "")
    new = '''import {
  tourPlaces,
  tourTags,
  type TourFormat,
  type TourLength,
  type TourPlaceId,
  type TourTagId,
} from "@/data/tourTypes";

''' + search + hub
    Path("src/lib/tour-search.ts").write_text(new)
    source = 'import { parseTourSearch, parseTourHubSearch, type TourSearch, type TourHubSearch } from "@/lib/tour-search";\nexport { parseTourSearch, parseTourHubSearch, type TourSearch, type TourHubSearch } from "@/lib/tour-search";\n' + source
    for name in ("TourFormat", "TourLength", "TourTagId"):
        source = source.replace("  type " + name + ",\n", "")
    p.write_text(source)
    edits = []
    for f in sorted(Path("src/routes").glob("tours*.tsx")):
        original = f.read_text()
        updated = re.sub(r'import\s+\{\s*(parseTour(?:Hub)?Search)\s*\}\s+from\s+"@/lib/tours";',
                         r'import { \1 } from "@/lib/tour-search";', original)
        if updated != original:
            f.write_text(updated)
            edits.append(str(f))
    if len(edits) < 10:
        raise RuntimeError("Expected at least ten eager route parser imports, found " + str(edits))
    print("CANDIDATE_APPLIED", json.dumps({"routeImportsUpdated": edits}), flush=True)


if __name__ == "__main__":
    import sys
    if sys.argv[1:] == ["instrument"]:
        instrumentation()
    elif sys.argv[1:] == ["candidate"]:
        candidate()
    else:
        raise SystemExit("Specify instrument or candidate")
