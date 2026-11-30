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


def generate():
    # Derive the index by evaluating the canonical records with Vite's real
    # asset/alias handling, not regex or manually duplicated IDs.
    Path("src/test/stage5d3e5a-generate.test.ts").write_text('''import { writeFileSync } from "node:fs";
import { expect, it } from "vitest";
import { tourProducts, shoreDestinations, shoreServices } from "@/data/registry";

it("derives exact search indexes from canonical registry", () => {
  const privateIds = tourProducts
    .filter(tour => tour.operatorId === "moshe-barak" && tour.status === "published")
    .map(tour => tour.id);
  const shoreIds = shoreDestinations.filter(item =>
    shoreServices.some(service => service.status === "published" &&
      service.kind !== "transfer" && service.destinationIds.includes(item.id))
  ).map(item => item.id);
  expect(privateIds.length).toBeGreaterThan(0);
  expect(shoreIds.length).toBeGreaterThan(0);
  writeFileSync("src/data/generated/service-search-index.ts",
    "// Generated from canonical registry for the disposable experiment only.\\n" +
    "export const privateTourIds = " + JSON.stringify(privateIds) + " as const;\\n" +
    "export const shoreSearchIds = " + JSON.stringify(shoreIds) + " as const;\\n");
  console.log("SEARCH_INDEX", JSON.stringify({ privateIds, shoreIds }));
});
''')


def candidate():
    assert Path("src/data/generated/service-search-index.ts").is_file()
    # Keep the old validators in place as the independent oracle.
    # Only the eager route options import the lightweight implementations.
    source = Path("src/lib/shore-services.ts").read_text()
    start = source.index("export type PortTransferSearch")
    end = source.index("export function portTransferPrefill", start)
    port = source[start:end]
    Path("src/lib/service-search.ts").write_text('''import type { ShoreDestinationId, ShorePortId } from "@/data/registry";
import { privateTourIds, shoreSearchIds } from "@/data/generated/service-search-index";

''' + port + '''export type ShoreServiceSearch = { destination?: ShoreDestinationId };
export function parseShoreServiceSearch(search: Record<string, unknown>): ShoreServiceSearch {
  const destination = shoreSearchIds.find(id => id === search["destination"]);
  return destination ? { destination } : {};
}

export type PrivateDriverSearch = PortTransferSearch & { tour?: string };
export function parsePrivateDriverSearch(raw: Record<string, unknown>): PrivateDriverSearch {
  const portTransfer = parsePortTransferSearch(raw);
  if (portTransfer.port) return portTransfer;
  const tour = privateTourIds.find(id => id === raw["tour"]);
  return tour ? { tour } : {};
}
''')
    patch("src/routes/private-driver-in-israel.tsx",
          'import { parsePrivateDriverSearch, privateTourPrefill } from "@/lib/private-driver-search";',
          'import { parsePrivateDriverSearch } from "@/lib/service-search";\n'
          'import { privateTourPrefill } from "@/lib/private-driver-search";')
    for port in ("haifa", "ashdod"):
        patch("src/routes/shore-excursions." + port + ".tsx",
              'import { parseShoreServiceSearch } from "@/lib/shore-services";',
              'import { parseShoreServiceSearch } from "@/lib/service-search";')
    Path("src/test/stage5d3e5a-search-parity.test.ts").write_text('''import { expect, it } from "vitest";
import { shoreDestinations, tourProducts } from "@/data/registry";
import { parsePrivateDriverSearch as originalPrivate } from "@/lib/private-driver-search";
import { parseShoreServiceSearch as originalShore } from "@/lib/shore-services";
import { parsePrivateDriverSearch, parseShoreServiceSearch } from "@/lib/service-search";

it("preserves every known and invalid route search value and port precedence", () => {
  const invalid = [undefined, null, "", "invalid", 0, 42, true, {}, [], ["haifa"]];
  const tours = [...tourProducts.map(tour => tour.id), ...invalid];
  const ports = ["haifa", "ashdod", ...invalid];
  const transfers = ["airport", "city", ...invalid];
  let comparisons = 0;
  for (const tour of tours) {
    for (const port of ports) {
      for (const transfer of transfers) {
        const raw = { tour, port, transfer };
        expect(parsePrivateDriverSearch(raw)).toEqual(originalPrivate(raw));
        comparisons++;
      }
    }
  }
  for (const destination of [...shoreDestinations.map(item => item.id), ...invalid]) {
    const raw = { destination };
    expect(parseShoreServiceSearch(raw)).toEqual(originalShore(raw));
    comparisons++;
  }
  console.log("SEARCH_PARITY", JSON.stringify({ comparisons }));
});
''')
    print("CANDIDATE_APPLIED", json.dumps({"routes": ["private-driver-in-israel", "shore-excursions.haifa", "shore-excursions.ashdod"], "index": "generated from canonical records", "originalValidators": "retained for equivalence test"}), flush=True)


if __name__ == "__main__":
    import sys
    if sys.argv[1:] == ["instrument"]:
        instrumentation()
    elif sys.argv[1:] == ["generate"]:
        generate()
    elif sys.argv[1:] == ["candidate"]:
        candidate()
    else:
        raise SystemExit("Specify instrument, generate or candidate")
