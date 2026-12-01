#!/usr/bin/env node
// Keep pre-minification module lengths separate from final compressed chunk sizes.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync, readdirSync, statSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { createHash } from "node:crypto";
import { JSDOM } from "jsdom";

const ROOT = ".output/public",
  OUT = "shared-dependency-report";
mkdirSync(OUT, { recursive: true });
const sha = (b) => createHash("sha256").update(b).digest("hex");
function walk(dir) {
  return readdirSync(dir).flatMap((n) => {
    const path = join(dir, n);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}
function save(name, data) {
  writeFileSync(join(OUT, name), JSON.stringify(data, null, 2) + "\n");
}
const inventory = Object.fromEntries(
  walk(ROOT)
    .filter((p) => p.endsWith(".js"))
    .sort()
    .map((p) => [p.slice(ROOT.length + 1), sha(readFileSync(p))]),
);
if (process.argv.includes("--reference")) {
  save("reference-js-digests.json", inventory);
  console.log("SHARED_REFERENCE", JSON.stringify({ jsFiles: Object.keys(inventory).length }));
  process.exit(0);
}
const reference = JSON.parse(readFileSync(join(OUT, "reference-js-digests.json"), "utf8"));
assert.deepEqual(inventory, reference, "Observer changed the production JS files");
const { graph, chunks } = JSON.parse(readFileSync(join(OUT, "client-graph.json"), "utf8"));
const dom = new JSDOM(readFileSync(join(ROOT, "index.html"), "utf8"));
const doc = dom.window.document;
const hints = [...doc.querySelectorAll('link[rel="modulepreload"]')].map((l) =>
  l.getAttribute("href").replace(/^\//, ""),
);
const scripts = [...doc.querySelectorAll('script[type="module"]')].flatMap((s) => {
  if (s.getAttribute("src")) return [s.getAttribute("src").replace(/^\//, "")];
  return [
    ...s.textContent.matchAll(/(?:\bfrom\s*|\bimport\s*)["'](\/assets\/[^"']+\.js)["']/g),
  ].map((m) => m[1].slice(1));
});
dom.window.close();
assert(hints.length, "Missing homepage modulepreload hints");
assert(scripts.length, "Missing homepage entry imports");
const early = new Set(),
  parents = {};
function visit(name, parent) {
  if (early.has(name)) return;
  assert(chunks[name], "Missing chunk " + name);
  early.add(name);
  parents[name] = parent;
  for (const dep of chunks[name].imports) if (chunks[dep]) visit(dep, name);
}
for (const name of [...hints, ...scripts]) visit(name, "homepage HTML");
const inventoryRows = [...early]
  .map((name) => {
    const bytes = readFileSync(join(ROOT, name));
    return {
      name,
      parent: parents[name],
      raw: bytes.length,
      gzip: gzipSync(bytes, { level: 6 }).length,
      modules: Object.entries(chunks[name].modules)
        .map(([id, m]) => ({ id, ...m }))
        .sort((a, b) => b.renderedLength - a.renderedLength),
    };
  })
  .sort((a, b) => b.gzip - a.gzip);
const rendered = new Map();
for (const row of inventoryRows)
  for (const m of row.modules) {
    const old = rendered.get(m.id) || { id: m.id, renderedLength: 0, chunks: [] };
    old.renderedLength += m.renderedLength;
    old.chunks.push(row.name);
    rendered.set(m.id, old);
  }
const roots = [
  "src/routes/__root.tsx",
  "src/routes/index.tsx",
  "src/components/Layout.tsx",
  "src/components/HomeHero.tsx",
  "src/components/HeroCarousel.tsx",
  "src/components/HomeContactForm.tsx",
  "src/components/HomeTestimonials.tsx",
  "src/components/AuthorCard.tsx",
  "src/components/GuideCardView.tsx",
  "src/components/GuideResponsiveImage.tsx",
  "src/components/HeavyResponsiveImage.tsx",
  "src/components/Analytics.tsx",
  "src/components/CurrencyRates.tsx",
  "src/components/PageContentSharePanel.tsx",
  "src/components/FloatingContactButton.tsx",
  "src/components/PhotoCreditsDisclosure.tsx",
  "src/hooks/useQuoteSubmission.ts",
  "src/lib/utils.ts",
  "src/data/nav.ts",
  "src/data/airportTransfers.ts",
  "src/lib/heavy-image-variants.ts",
  "src/data/generated/guide-directory.ts",
];
function trace(root) {
  const visited = new Map([[root, [root]]]),
    queue = [root];
  for (let i = 0; i < queue.length; i++) {
    const node = queue[i];
    for (const child of graph[node]?.static || []) {
      if (visited.has(child)) continue;
      visited.set(child, [...visited.get(node), child]);
      queue.push(child);
    }
  }
  return visited;
}
const traces = roots.map((root) => {
  const actual = Object.keys(graph).filter((id) => id === root || id.startsWith(root + "?"));
  const paths = new Map();
  for (const id of actual)
    for (const [key, value] of trace(id)) {
      if (!paths.has(key) || paths.get(key).length > value.length) paths.set(key, value);
    }
  const modules = [...paths.keys()]
    .filter((id) => rendered.has(id) && rendered.get(id).renderedLength > 0)
    .map((id) => ({ ...rendered.get(id), path: paths.get(id) }))
    .sort((a, b) => b.renderedLength - a.renderedLength);
  return {
    root,
    actual,
    modules,
    renderedLength: modules.reduce((n, m) => n + m.renderedLength, 0),
  };
});
const modules = [...rendered.values()]
  .filter((m) => m.renderedLength > 0)
  .sort((a, b) => b.renderedLength - a.renderedLength);
function category(id) {
  if (id.includes("node_modules/")) {
    const s = id.split("node_modules/").at(-1).split("/");
    return s[0].startsWith("@") ? s.slice(0, 2).join("/") : s[0];
  }
  if (id.includes("src/data/")) return "site:data";
  if (id.includes("src/lib/")) return "site:lib";
  if (id.includes("src/components/")) return "site:components";
  if (id.includes("src/routes/") || id.includes("routeTree.gen")) return "site:routes";
  return "other";
}
const groups = {};
for (const m of modules) {
  const k = category(m.id);
  groups[k] = (groups[k] || 0) + m.renderedLength;
}
save("homepage-early-chunks.json", inventoryRows);
save("homepage-rendered-modules.json", modules);
save("shared-root-dependencies.json", traces);
save("module-groups.json", groups);
console.log(
  "SHARED_HOMEPAGE_SUMMARY",
  JSON.stringify({
    byteIdentical: true,
    hints: hints.length,
    entryScripts: scripts,
    earlyChunks: early.size,
    raw: inventoryRows.reduce((n, r) => n + r.raw, 0),
    gzip: inventoryRows.reduce((n, r) => n + r.gzip, 0),
  }),
);
console.log("SHARED_GROUPS", JSON.stringify(Object.entries(groups).sort((a, b) => b[1] - a[1])));
for (const row of inventoryRows.slice(0, 20))
  console.log(
    "SHARED_CHUNK",
    JSON.stringify({
      name: row.name,
      raw: row.raw,
      gzip: row.gzip,
      topModules: row.modules.slice(0, 5).map((m) => ({ id: m.id, length: m.renderedLength })),
    }),
  );
for (const row of traces)
  console.log(
    "SHARED_ROOT",
    JSON.stringify({
      root: row.root,
      actual: row.actual,
      renderedLength: row.renderedLength,
      top: row.modules
        .slice(0, 12)
        .map((m) => ({ id: m.id, length: m.renderedLength, path: m.path })),
    }),
  );
console.log("SHARED_DEPENDENCIES_COMPLETE");
