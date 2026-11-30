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
    # Shared presentation has no dependency on any image variant catalog.
    # Existing consumers retain the original fallback resolver.
    p = Path("src/components/GuideCard.tsx")
    source = p.read_text()
    heavy_import = 'import { sharedCardSrcSet } from "@/lib/shared-card-srcset";\n'
    assert source.count(heavy_import) == 1
    core = source.replace(heavy_import, "")
    start = core.index("export function GuideCard(")
    props_start = core.index("}: {", start)
    props_end = core.index("}) {", props_start)
    props = core[props_start + 3:props_end + 1]
    core = core[:start] + "export type GuideCardProps = " + props + ";\n\n" + core[start:props_start] + "}: GuideCardProps) {" + core[props_end+4:]
    core = core.replace("export function GuideCard(", "export function GuideCardView(")
    assert core.count("responsiveSrcSet ?? sharedCardSrcSet(displayedPhoto.src)") == 2
    core = core.replace("responsiveSrcSet ?? sharedCardSrcSet(displayedPhoto.src)", "responsiveSrcSet")
    Path("src/components/GuideCardView.tsx").write_text(core)
    p.write_text('''import { GuideCardView, type GuideCardProps } from "@/components/GuideCardView";
import { sharedCardSrcSet } from "@/lib/shared-card-srcset";

export { GuideTags, GuidePhotoCredit } from "@/components/GuideCardView";

export function GuideCard(props: GuideCardProps) {
  return (
    <GuideCardView
      {...props}
      responsiveSrcSet={props.responsiveSrcSet ?? sharedCardSrcSet(props.guide.photo?.src)}
    />
  );
}
''')
    patch("src/routes/index.tsx",
          'import { GuideCard } from "@/components/GuideCard";',
          'import { GuideCardView as GuideCard } from "@/components/GuideCardView";')
    # Source-based regression checks follow the presentation to its new file.
    # Keep the original assertions and verify the wrapper's fallback separately.
    editorial = Path("src/test/editorial-card-cta-cleanup.test.ts")
    assert editorial.read_text().count("src/components/GuideCard.tsx") == 2
    editorial.write_text(editorial.read_text().replace(
        "src/components/GuideCard.tsx", "src/components/GuideCardView.tsx"))
    hub = "src/test/travel-blog-hub-images.test.ts"
    patch(hub,
          '    const component = readFileSync("src/components/GuideCard.tsx", "utf8");',
          '    const component = readFileSync("src/components/GuideCardView.tsx", "utf8");\n'
          '    const wrapper = readFileSync("src/components/GuideCard.tsx", "utf8");\n'
          '    expect(wrapper).toMatch(sourceFragment("responsiveSrcSet={props.responsiveSrcSet ?? sharedCardSrcSet(props.guide.photo?.src)}"));\n'
          '    expect(wrapper).toContain("<GuideCardView");')
    patch(hub,
          'src={displayedPhoto.src} srcSet={responsiveSrcSet ?? sharedCardSrcSet(displayedPhoto.src)}',
          'src={displayedPhoto.src} srcSet={responsiveSrcSet}')
    # Verify the exact existing homepage image resolution including every
    # fallback. Fail closed if any of the six needs the full shared catalog.
    Path("src/test/stage5d3e5b-card-parity.test.ts").write_text('''import { expect, it } from "vitest";
import { homeGuideCards } from "@/routes/index";
import { homeCardSrcSet } from "@/lib/home-card-variants";
import { sharedCardSrcSet } from "@/lib/shared-card-srcset";

it("preserves the exact previous responsive image candidates of all home guide cards", () => {
  const cards = [...homeGuideCards.first, ...homeGuideCards.second];
  expect(cards).toHaveLength(6);
  const rows = cards.map((guide) => {
    const src = guide.photo?.src;
    const home = src ? homeCardSrcSet(src) : undefined;
    const previous = home ?? sharedCardSrcSet(src);
    expect(home, guide.id).toEqual(previous);
    return { id: guide.id, hasHomeVariants: Boolean(home) };
  });
  console.log("HOME_CARD_PARITY", JSON.stringify(rows));
});
''')
    print("CANDIDATE_APPLIED", json.dumps({"sharedView": "GuideCardView", "home": "existing homeCardSrcSet only", "otherPages": "original sharedCardSrcSet", "imagesChanged": False}), flush=True)


if __name__ == "__main__":
    import sys
    if sys.argv[1:] == ["instrument"]:
        instrumentation()
    elif sys.argv[1:] == ["candidate"]:
        candidate()
    else:
        raise SystemExit("Specify instrument or candidate")
