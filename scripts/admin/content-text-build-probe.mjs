import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";
import { buildContentSourceInventory } from "./content-source-inventory.mjs";
import { buildTextIndex } from "./content-text-index.mjs";
import { verifyTextChanges, editorialStructure } from "./content-text-plan.mjs";
import { planDraft } from "./content-text-draft.mjs";

const page = "/attractions/masada/";
const file = "src/components/MasadaAttractionPage.tsx";
const sharedFile = "src/components/HotelCategoryPage.tsx";
const dataFile = "src/data/airportJourneyGuides.ts";
const dataPage = "/travel-blog/ben-gurion-airport-to-jerusalem/";
const dataOriginal =
  "You can travel from Ben Gurion Airport to Jerusalem by train, taxi, private transfer or bus. The best option depends on your arrival time, luggage and where you're staying.";
const dataReplacement = "Your best option";
const overrideFile = "src/data/editorialDataOverrides.ts";
const overridePage = "/accommodation/eilat/";
const overrideOriginal =
  "Explore other properties for your dates. Check the map, country and exact accommodation type before choosing a room.";
const overrideReplacement = overrideOriginal.replace("choosing", "booking");
const sharedOriginal = "A shortlist for your trip";
const sharedReplacement = "A hotel shortlist for your trip";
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
if (mode === "--request-eilat") {
  const matches = index.pages[overridePage]
    .map((item, id) => ({ item, id }))
    .filter(({ item }) => item[0] === overrideOriginal && item[2] === "main");
  if (matches.length !== 1) throw new Error("Expected the actual Eilat draft occurrence");
  const changes = [
    {
      page: overridePage,
      id: matches[0].id,
      original: overrideOriginal,
      replacement: overrideReplacement,
    },
  ];
  await writeFile(capture, JSON.stringify({ version: 1, baseCommit: commit, changes }), {
    mode: 0o600,
  });
  console.log("Prepared exact Eilat draft request");
} else if (mode === "--request") {
  const inventory = await buildContentSourceInventory();
  const entry = inventory.pages.find((item) => item.path === page);
  if (!entry) throw new Error("Probe page missing");
  const sharedMatches = Object.entries(index.pages).flatMap(([url, entries]) =>
    entries
      .map((item, id) => ({ item, id, page: url }))
      .filter(({ item }) => item[0] === sharedOriginal && item[2] === "main"),
  );
  const consumers = inventory.files[sharedFile]?.pages || [];
  const eligible = sharedMatches.filter((match) => consumers.includes(match.page));
  if (new Set(eligible.map((match) => match.page)).size < 2) {
    throw new Error("Shared probe needs at least two rendered consumers");
  }
  const chosen = eligible.find(
    (match) => eligible.filter((other) => other.page === match.page).length === 1,
  );
  if (!chosen) throw new Error("No unique shared probe occurrence");
  const sharedEntry = inventory.pages.find((item) => item.path === chosen.page);
  const dataEntry = inventory.pages.find((item) => item.path === dataPage);
  if (!dataEntry || (inventory.files[dataFile]?.pages.length || 0) < 2) {
    throw new Error("Expected a shared data file");
  }
  const dataMatches = index.pages[dataPage]
    .map((item, id) => ({ item, id }))
    .filter(({ item }) => item[0] === dataOriginal && item[2] === "main");
  if (dataMatches.length !== 1) throw new Error("Expected unique data text occurrence");
  const overrideEntry = inventory.pages.find((item) => item.path === overridePage);
  const overrideMatches = index.pages[overridePage]
    .map((item, id) => ({ item, id }))
    .filter(({ item }) => item[0] === overrideOriginal && item[2] === "main");
  if (overrideMatches.length !== 1 || !overrideEntry?.files.includes(overrideFile)) {
    throw new Error("Expected the actual Eilat draft occurrence");
  }
  const otherPages = Object.entries(index.pages).filter(
    ([url, entries]) =>
      url !== overridePage && entries.some((item) => item[0] === overrideOriginal),
  );
  if (!otherPages.length) throw new Error("Expected shared Expedia summaries");
  const sources = {};
  for (const name of new Set([
    ...entry.files,
    ...sharedEntry.files,
    ...dataEntry.files,
    ...overrideEntry.files,
  ])) {
    sources[name] = await readFile(name, "utf8");
  }
  const matches = index.pages[page]
    .map((item, id) => ({ item, id }))
    .filter(({ item }) => item[0] === original && item[2] === "main");
  if (matches.length !== 1) throw new Error("Probe heading is not unique");
  const changes = [
    { page, id: matches[0].id, original, replacement },
    { page: chosen.page, id: chosen.id, original: sharedOriginal, replacement: sharedReplacement },
    {
      page: dataPage,
      id: dataMatches[0].id,
      original: "The best option",
      replacement: dataReplacement,
    },
    {
      page: overridePage,
      id: overrideMatches[0].id,
      original: overrideOriginal,
      replacement: overrideReplacement,
    },
  ];
  const plan = planDraft(index, inventory, sources, { version: 1, baseCommit: commit, changes });
  if (
    plan.files.length !== 4 ||
    !plan.files.some((patch) => patch.file === overrideFile) ||
    plan.files.some((patch) => patch.file === "src/data/registry.ts") ||
    !plan.files.some((patch) => patch.file === dataFile) ||
    !plan.files.some((patch) => patch.file === file) ||
    !plan.files.some(
      (patch) => patch.file === sharedFile && patch.content.includes("EditorialPageText"),
    )
  ) {
    throw new Error("Unexpected probe patch destination");
  }
  await writeFile(capture, JSON.stringify({ version: 1, baseCommit: commit, changes }), {
    mode: 0o600,
  });
  console.log("Prepared isolated draft request for " + page + " and " + chosen.page);
} else if (mode === "--prepare-repeat") {
  const { plan: previous, baselineStructure } = JSON.parse(await readFile(capture, "utf8"));
  if (previous.baseCommit !== commit) throw new Error("Probe baseline commit mismatch");
  verifyTextChanges(previous, index);
  const inventory = await buildContentSourceInventory();
  const matches = Object.entries(index.pages).flatMap(([url, entries]) =>
    entries
      .map((item, id) => ({ item, id, page: url }))
      .filter(({ item }) => item[0] === sharedReplacement && item[2] === "main"),
  );
  if (matches.length !== 1) throw new Error("Expected unique route-specific text override");
  const chosen = matches[0];
  const entry = inventory.pages.find((item) => item.path === chosen.page);
  const dataEntry = inventory.pages.find((item) => item.path === overridePage);
  const dataMatches = index.pages[overridePage]
    .map((item, id) => ({ item, id }))
    .filter(({ item }) => item[0] === overrideReplacement && item[2] === "main");
  if (dataMatches.length !== 1 || !dataEntry) throw new Error("Expected the isolated Eilat text");
  const sources = {};
  for (const name of new Set([...entry.files, ...dataEntry.files])) {
    sources[name] = await readFile(name, "utf8");
  }
  const changes = [
    {
      page: chosen.page,
      id: chosen.id,
      original: sharedReplacement,
      replacement: "A revised hotel shortlist for your trip",
    },
    {
      page: overridePage,
      id: dataMatches[0].id,
      original: overrideReplacement,
      replacement: overrideOriginal,
    },
  ];
  const plan = planDraft(index, inventory, sources, { version: 1, baseCommit: commit, changes });
  if (
    plan.files.length !== 2 ||
    !plan.files.some((patch) => patch.file === sharedFile) ||
    !plan.files.some((patch) => patch.file === overrideFile)
  ) {
    throw new Error("Unexpected repeat patch destination");
  }
  await writeFile(capture, JSON.stringify({ plan, baselineStructure }), { mode: 0o600 });
  for (const patch of plan.files) await writeFile(patch.file, patch.content);
  console.log("Prepared repeat edit for " + chosen.page);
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
