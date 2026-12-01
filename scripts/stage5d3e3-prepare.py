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
    p = Path("src/routes/index.tsx")
    patch(p, 'import { HeavyPictureSource, HeavyResponsiveImage } from "@/components/HeavyResponsiveImage";',
          'import { Hydrate } from "@tanstack/react-start";\n'
          'import { visible } from "@tanstack/react-start/hydration";\n'
          'import { HeavyPictureSource, HeavyResponsiveImage } from "@/components/HeavyResponsiveImage";')
    for child in (
        "<TripadvisorReviewsSection />",
        "<PersonalTestimonialsSection />",
        "<HomeContactForm showPortrait={false} showTripadvisorReviews={false} />",
    ):
        patch(p, "        " + child,
              '        <Hydrate when={visible({ rootMargin: "800px" })}>\n'
              "          " + child + "\n"
              "        </Hydrate>")
    print("CANDIDATE_APPLIED", json.dumps({"boundaries": ["TripadvisorReviewsSection", "PersonalTestimonialsSection", "HomeContactForm"], "rootMargin": "800px", "split": "default", "prefetch": False}), flush=True)


def unit_test_adapter():
    # These two tests mount route components into an empty jsdom container,
    # not into server-rendered HTML. jsdom has no IntersectionObserver.
    # Keep every assertion intact and use the real Hydrate in the static
    # export and the browser suite; only this disposable unit test render
    # makes the boundary transparent.
    for file in ("src/test/home-hero-copy.test.tsx", "src/test/author-card.test.tsx"):
        patch(file, 'import { afterEach, describe, expect, it } from "vitest";',
              'import { afterEach, describe, expect, it, vi } from "vitest";\n'
              'import type { ReactNode } from "react";')
        patch(file, "afterEach(cleanup);",
              'vi.mock("@tanstack/react-start", async (importOriginal) => ({\n'
              '  ...(await importOriginal<typeof import("@tanstack/react-start")>()),\n'
              '  Hydrate: ({ children }: { children: ReactNode }) => children,\n'
              '}));\n\n'
              'afterEach(cleanup);')
    print("UNIT_TEST_ADAPTER: transparent Hydrate only in two jsdom content tests; all assertions retained.", flush=True)


if __name__ == "__main__":
    import sys
    if sys.argv[1:] == ["instrument"]:
        instrumentation()
    elif sys.argv[1:] == ["candidate"]:
        candidate()
    elif sys.argv[1:] == ["unit-tests"]:
        unit_test_adapter()
    else:
        raise SystemExit("Specify instrument or candidate")
