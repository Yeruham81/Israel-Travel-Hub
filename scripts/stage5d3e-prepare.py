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
                  originalLength: module.originalLength,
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
    original = Path("src/lib/guide-hero-photos.ts").read_text()
    # The build-time resolver uses the canonical editorial data, not a stale generated file.
    source = original.replace(
        'import { guideDirectory } from "@/data/generated/guide-directory";\nimport { attractionGuidePhotos } from "@/data/generated/guide-directory";',
        'import { guideDirectory } from "@/data/travelGuides";\nimport { attractionGuides } from "@/data/attractionGuides";'
    )
    source = source.replace("attractionGuidePhotos[attractionId]", "attractionGuides[attractionId].image")
    assert "generated/guide-directory" not in source and "attractionGuidePhotos" not in source
    Path("scripts/stage5d3e-hero-source.ts").write_text(source)
    # Enumerate explicit overrides plus every existing canonical guide and attraction.
    explicit = sorted(set(re.findall(r'path === "([^"]+)"', original)))
    entry = Path("scripts/guide-directory-entry.ts")
    entry.write_text(
        entry.read_text().replace(
            "// The full editorial modules remain the sole source of truth.",
            'import { guideHeroPhotoForPath } from "./stage5d3e-hero-source";\n'
            'import { attractionHeroRegistry } from "@/data/attractionHeroRegistry";\n'
            'import { attractionIds, attractionPath } from "@/data/attractionGuideTypes";\n'
            '// The full editorial modules remain the sole source of truth.\n'
            'const heroPaths = new Set([\n'
            '  ...guideDirectory.map((entry) => String(entry.to)),\n'
            '  ...attractionIds.map(attractionPath),\n'
            '  ...Object.keys(attractionHeroRegistry),\n'
            '  ...' + json.dumps(explicit) + ',\n'
            ']);'
        ).replace(
            "export const snapshot = {",
            """export const snapshot = {
  guideHeroPhotos: Object.fromEntries(
    [...heroPaths].map((path) => [path.replace(/\\/+$/, "") + "/", guideHeroPhotoForPath(path)])
      .filter(([, photo]) => photo !== undefined),
  ),"""
        )
    )
    patch("scripts/generate-guide-directory.mjs",
          '    guideDirectory: "DirectoryEntry[]",',
          '    guideHeroPhotos: "Record<string, { src: string; alt: string }>",\n    guideDirectory: "DirectoryEntry[]",')
    Path("src/lib/guide-hero-photos.ts").write_text(
        'import { guideHeroPhotos } from "@/data/generated/guide-directory";\n\n'
        'export type GuideHeroPhoto = { src: string; alt: string };\n\n'
        'export function guideHeroPhotoForPath(to: string): GuideHeroPhoto | undefined {\n'
        '  const path = to.replace(/\\/+$/, "") + "/";\n'
        '  return Object.hasOwn(guideHeroPhotos, path) ? guideHeroPhotos[path] : undefined;\n'
        '}\n'
    )
    # Keep HeavyResponsiveImage unchanged. Only the guide-specific resolver is
    # moved behind a route-conditioned lazy boundary, before guide HTML renders.
    patch("src/components/GuideResponsiveImage.tsx",
          'import { guideImageSrcSet } from "@/lib/guide-variants";',
          'type GuideImageResolver = (src: string, existing?: string) => string | undefined;')
    patch("src/components/GuideResponsiveImage.tsx", "createContext(false)", "createContext<GuideImageResolver | null>(null)")
    patch("src/components/GuideResponsiveImage.tsx", "const enabled = useContext(GuideImageScope);", "const resolveGuideImage = useContext(GuideImageScope);")
    patch("src/components/GuideResponsiveImage.tsx", "!enabled ||", "!resolveGuideImage ||")
    patch("src/components/GuideResponsiveImage.tsx", "guideImageSrcSet(src, srcSet)", "resolveGuideImage(src, srcSet)")
    Path("src/components/GuideImageProvider.tsx").write_text(
        'import { GuideImageScope } from "@/components/GuideResponsiveImage";\n'
        'import { guideImageSrcSet } from "@/lib/guide-variants";\n'
        'import type { ReactNode } from "react";\n\n'
        'export default function GuideImageProvider({ children }: { children: ReactNode }) {\n'
        '  return <GuideImageScope.Provider value={guideImageSrcSet}>{children}</GuideImageScope.Provider>;\n'
        '}\n'
    )
    patch("src/routes/__root.tsx", 'import type { ReactNode } from "react";',
          'import { lazy, Suspense, type ReactNode } from "react";')
    patch("src/routes/__root.tsx", 'import { GuideImageScope } from "@/components/GuideResponsiveImage";',
          'const GuideImageProvider = lazy(() => import("@/components/GuideImageProvider"));')
    patch("src/routes/__root.tsx", """              <GuideImageScope.Provider value={isGuide}>
                <Outlet />
              </GuideImageScope.Provider>""", """              {isGuide ? (
                <Suspense fallback={null}>
                  <GuideImageProvider>
                    <Outlet />
                  </GuideImageProvider>
                </Suspense>
              ) : (
                <Outlet />
              )}""")
    print("CANDIDATE_APPLIED", json.dumps({"explicitHeroPaths": explicit}), flush=True)


if __name__ == "__main__":
    import sys
    if sys.argv[1:] == ["instrument"]:
        instrumentation()
    elif sys.argv[1:] == ["candidate"]:
        candidate()
    else:
        raise SystemExit("Specify instrument or candidate")
