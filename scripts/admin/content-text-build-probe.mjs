import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";
import { buildContentSourceInventory } from "./content-source-inventory.mjs";
import { buildTextIndex } from "./content-text-index.mjs";
import { planTextChanges, verifyTextChanges, editorialStructure } from "./content-text-plan.mjs";

const page = "/attractions/masada/";
const file = "src/components/MasadaAttractionPage.tsx";
const original = "National park hours";
const replacement = "National park opening hours";
const root = ".output/public";
const [mode, capture, commit] = process.argv.slice(2);
if (!capture || !/^[a-f0-9]{40}$/.test(commit || "")) throw new Error("Invalid probe arguments");

async function structures(pages) {
  const result = {};
  for (const url of Object.keys(pages)) {
    const html = await readFile(path.join(root, url.slice(1), "index.html"), "utf8");
    const serialized = JSON.stringify(editorialStructure(html));
    result[url] = createHash("sha256").update(serialized).digest("hex");
  }
  return result;
}

const index = await buildTextIndex(root, commit);
if (mode === "--prepare") {
  const inventory = await buildContentSourceInventory();
  const entry = inventory.pages.find((item) => item.path === page);
  if (!entry) throw new Error("Probe page missing");
  const sources = {};
  for (const name of entry.files) {
    sources[name] = await readFile(name, "utf8");
  }
  const matches = index.pages[page]
    .map((item, id) => ({ item, id }))
    .filter(({ item }) => item[0] === original && item[2] === "main");
  if (matches.length !== 1) throw new Error("Probe heading is not unique");
  const plan = planTextChanges(index, inventory, sources, [
    { page, id: matches[0].id, original, replacement },
  ]);
  if (plan.files.length !== 1 || plan.files[0].file !== file) {
    throw new Error("Unexpected probe patch destination");
  }
  const baselineStructure = await structures(index.pages);
  await writeFile(capture, JSON.stringify({ plan, baselineStructure }), { mode: 0o600 });
  await writeFile(file, plan.files[0].content);
  console.log("Prepared isolated text probe for " + page);
} else if (mode === "--compare") {
  const { plan, baselineStructure } = JSON.parse(await readFile(capture, "utf8"));
  if (plan.baseCommit !== commit) throw new Error("Probe baseline commit mismatch");
  verifyTextChanges(plan, index);
  const rebuiltStructure = await structures(index.pages);
  for (const url of Object.keys(baselineStructure)) {
    if (baselineStructure[url] !== rebuiltStructure[url]) {
      throw new Error("Unexpected page structure or attribute change: " + url);
    }
  }
  console.log("CONTENT_TEXT_PROBE_VERIFIED: " + Object.keys(index.pages).length + " pages");
} else {
  throw new Error("Unknown probe mode");
}
