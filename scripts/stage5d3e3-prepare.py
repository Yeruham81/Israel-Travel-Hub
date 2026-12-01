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
    # Remove the application runtime's only Query usage. Keep the exact locked
    # installation for an isolated, reproducible baseline/candidate comparison.
    router = "src/router.tsx"
    patch(router, 'import { QueryClient } from "@tanstack/react-query";\n', "")
    patch(router, "  const queryClient = new QueryClient();\n\n", "")
    patch(router, "    context: { queryClient },\n", "")
    root = "src/routes/__root.tsx"
    patch(root, 'import { QueryClient, QueryClientProvider } from "@tanstack/react-query";\n', "")
    patch(root, "  createRootRouteWithContext,", "  createRootRoute,")
    patch(root, "createRootRouteWithContext<{ queryClient: QueryClient }>()({", "createRootRoute({")
    patch(root, "  const { queryClient } = Route.useRouteContext();\n", "")
    patch(root, "    <QueryClientProvider client={queryClient}>\n", "")
    patch(root, "    </QueryClientProvider>\n", "")
    p = Path(root)
    text = p.read_text()
    start = text.index("      <CurrencyRatesProvider enabled={!isHome}>")
    end = text.index("      </CurrencyRatesProvider>", start) + len("      </CurrencyRatesProvider>")
    text = text[:start] + "\n".join(line[2:] if line.startswith("  ") else line for line in text[start:end].split("\n")) + text[end:]
    p.write_text(text)
    patch("vite.config.ts", '      "@tanstack/react-query",\n      "@tanstack/query-core",\n', "")
    # Remove artificial test-router context setup, never skip an assertion.
    changed = []
    for p in sorted(Path("src").rglob("*")):
        if not p.is_file() or not re.search(r"\.test\.tsx?$", p.name):
            continue
        s = p.read_text()
        imp = 'import { QueryClient } from "@tanstack/react-query";\n'
        if imp not in s:
            continue
        s = s.replace(imp, "")
        s = re.sub(r"(?m)^[ \t]*context:\s*\{\s*queryClient:\s*new QueryClient\(\)\s*\},\s*\n", "", s)
        s = re.sub(r",\s*context:\s*\{\s*queryClient:\s*new QueryClient\(\)\s*\}", "", s)
        if re.search(r"\b(?:QueryClient|queryClient|QueryClientProvider)\b", s):
            raise RuntimeError(f"Unrecognized Query setup in {p}")
        p.write_text(s)
        changed.append(str(p))
    # Fail if newly added source code actually depends on the library.
    for p in Path("src").rglob("*"):
        if p.is_file() and p.suffix in (".ts", ".tsx") and p.name != "routeTree.gen.ts":
            s = p.read_text()
            if re.search(r"@tanstack/(react-query|query-core)|\b(?:QueryClient|QueryClientProvider|useQuery|useMutation)\b", s):
                raise RuntimeError(f"Remaining Query reference in {p}")
    print("CANDIDATE_APPLIED", json.dumps({"runtime": "Query removed", "testFiles": changed,
          "lockfileUnchanged": True}), flush=True)


if __name__ == "__main__":
    import sys
    if sys.argv[1:] == ["instrument"]:
        instrumentation()
    elif sys.argv[1:] == ["candidate"]:
        candidate()
    else:
        raise SystemExit("Specify instrument or candidate")
