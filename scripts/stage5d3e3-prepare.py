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
    registry = Path("src/data/registry.ts")
    s = registry.read_text()
    s, rates = cut(s, "export interface AirportTransferRate {", "export const shorePorts = {",
        'import { airportTransferContact, PRIVATE_DRIVER_CHECK_DATE } from "@/data/transport-basics";\n'
        'export { airportTransferRates, airportTransferContact, PRIVATE_DRIVER_CHECK_DATE, privateDriverServices, privateDriverContact, type AirportTransferRate, type PrivateDriverServiceId } from "@/data/transport-basics";\n\n')
    Path("src/data/transport-basics.ts").write_text(
        'import type { IndicativePrice, ISODate } from "@/data/registry";\n\n' + rates)
    s, dates = cut(s, "export function formatCheckDate(d: ISODate)", "export const routeFaqs:",
        'export { formatCheckDate } from "@/data/check-date";\n\n')
    Path("src/data/check-date.ts").write_text('import type { ISODate } from "@/data/registry";\n\n' + dates)
    registry.write_text(s)

    tours = Path("src/data/tours.ts")
    s = tours.read_text()
    s, paths = cut(s, "export const tourCategoryPaths = {", "export const tourPhotos:",
        'import type { TourCategoryId } from "@/data/tour-category-paths";\n'
        'export { tourCategoryPaths, type TourCategoryId } from "@/data/tour-category-paths";\n\n')
    Path("src/data/tour-category-paths.ts").write_text(paths)
    tours.write_text(s)
    content = Path("src/data/content.ts")
    s = content.read_text()
    photo_imports, records = [], []
    for old_name, name in [("marketPhoto", "mahaneYehudaTourPhoto"), ("florentinPhoto", "florentinTourPhoto")]:
        line = re.search(r'^import ' + old_name + r' from "[^"]+";\n', s, re.M)
        assert line, old_name
        photo_imports.append(line.group())
        s = s.replace(line.group(), "")
        pattern = r'    photo: (\{\n      src: ' + old_name + r',\n.*?\n    \}),'
        match = re.search(pattern, s, re.S)
        assert match, old_name
        records.append("export const " + name + " = " + match.group(1) + ";\n")
        s = s[:match.start()] + "    photo: " + name + "," + s[match.end():]
    content.write_text('import { mahaneYehudaTourPhoto, florentinTourPhoto } from "@/data/neighborhood-tour-photos";\n' + s)
    Path("src/data/neighborhood-tour-photos.ts").write_text("".join(photo_imports) + "\n" + "\n".join(records))
    patch(tours, 'import { jerusalemAreaGuides, telAvivAreaGuides } from "@/data/content";',
        'import { mahaneYehudaTourPhoto, florentinTourPhoto } from "@/data/neighborhood-tour-photos";')
    patch(tours, 'telAvivAreaGuides.find((n) => n.id === "telaviv-florentin")!.photo', "florentinTourPhoto")
    patch(tours, 'jerusalemAreaGuides.find((n) => n.id === "mahane-yehuda")!.photo', "mahaneYehudaTourPhoto")

    # Preserve compatibility re-exports and move consumer imports to the lightweight owner.
    # Tests keep the historical API; do not weaken any assertions.
    groups = {
        "@/data/registry": {
            "@/data/transport-basics": "airportTransferRates AirportTransferContact airportTransferContact PRIVATE_DRIVER_CHECK_DATE privateDriverServices privateDriverContact AirportTransferRate PrivateDriverServiceId".split(),
            "@/data/check-date": ["formatCheckDate"],
            "@/data/site-identity": ["mosheBarakAuthor", "isPublisherUrl", "AuthorProfile"],
            "@/data/reference-fx": ["referenceFxSource", "referenceFxConfig", "initialReferenceFx", "ExchangeRateSnapshot", "ForeignDisplayCurrency"],
            "@/data/travel-guide-paths": ["travelGuidePaths", "TravelGuideId"],
        },
        "@/data/tours": {"@/data/tour-category-paths": ["tourCategoryPaths", "TourCategoryId"]},
    }
    edits = []
    for f in sorted(Path("src").rglob("*")):
        if f.suffix not in (".ts", ".tsx") or ".test." in f.name or ".spec." in f.name or f in (registry, tours):
            continue
        original = f.read_text()
        updated = original
        for origin, destinations in groups.items():
            pattern = r'import\s+(type\s+)?\{([^{}]*)\}\s+from\s+["\x27]' + re.escape(origin) + r'["\x27];'
            def rewrite(m):
                buckets = {}
                for item in m.group(2).split(","):
                    item = item.strip()
                    if not item:
                        continue
                    name = re.sub(r"^type\s+", "", item).split()[0]
                    target = next((dest for dest, names in destinations.items() if name in names), origin)
                    buckets.setdefault(target, []).append(item)
                if len(buckets) == 1 and origin in buckets:
                    return m.group()
                return "\n".join("import " + (m.group(1) or "") + "{ " + ", ".join(items) + ' } from "' + dest + '";'
                                 for dest, items in buckets.items())
            updated = re.sub(pattern, rewrite, updated)
        if original != updated:
            f.write_text(updated)
            edits.append(str(f))
    print("CANDIDATE_APPLIED", json.dumps({"directImportsUpdated": edits}), flush=True)


if __name__ == "__main__":
    import sys
    if sys.argv[1:] == ["instrument"]:
        instrumentation()
    elif sys.argv[1:] == ["candidate"]:
        candidate()
    else:
        raise SystemExit("Specify instrument or candidate")
