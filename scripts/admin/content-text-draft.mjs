import { readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import path from "node:path";
import prettier from "prettier";
import { buildContentSourceInventory } from "./content-source-inventory.mjs";
import { buildTextIndex } from "./content-text-index.mjs";
import { planTextChanges, verifyTextChanges, editorialStructure } from "./content-text-plan.mjs";

const sha = (text) => createHash("sha256").update(text).digest("hex");
const keys = (value, expected) =>
  value &&
  typeof value === "object" &&
  !Array.isArray(value) &&
  Object.keys(value).sort().join(",") === expected;

export function validateDraftRequest(request, commit) {
  if (
    !keys(request, "baseCommit,changes,version") ||
    request.version !== 1 ||
    !/^[a-f0-9]{40}$/.test(commit) ||
    request.baseCommit !== commit ||
    !Array.isArray(request.changes) ||
    !request.changes.length ||
    request.changes.length > 200
  ) {
    throw new Error("Invalid or stale content draft");
  }
  for (const change of request.changes) {
    if (
      !keys(change, "id,original,page,replacement") ||
      typeof change.page !== "string" ||
      !/^\/(?:[A-Za-z0-9_-]+\/)*$/.test(change.page) ||
      !Number.isSafeInteger(change.id) ||
      change.id < 0 ||
      typeof change.original !== "string" ||
      typeof change.replacement !== "string" ||
      Buffer.byteLength(change.original) > 8000 ||
      Buffer.byteLength(change.replacement) > 8000
    ) {
      throw new Error("Invalid draft occurrence");
    }
  }
  return request.changes;
}

export function planDraft(index, inventory, sources, request) {
  return planTextChanges(index, inventory, sources, validateDraftRequest(request, index.commit));
}

async function structures(root, pages) {
  const result = {};
  for (const page of Object.keys(pages)) {
    const html = await readFile(path.join(root, page.slice(1), "index.html"), "utf8");
    result[page] = sha(JSON.stringify(editorialStructure(html)));
  }
  return result;
}

function trackedChanges() {
  return execFileSync("git", ["diff", "--name-only", "-z", "HEAD"], { encoding: "utf8" })
    .split("\0")
    .filter(Boolean)
    .sort();
}

// The trusted build regenerates these tracked files, even with no editorial edits.
const generatedFiles = [
  "src/routeTree.gen.ts",
  "src/data/generated/guide-directory.ts",
  "src/data/generated/service-search-index.ts",
];

export function authoredChanges(changes) {
  return changes.filter((file) => !generatedFiles.includes(file)).sort();
}

async function generatedSnapshot() {
  const tracked = execFileSync("git", ["ls-files", "-z", "--", ...generatedFiles], {
    encoding: "utf8",
  })
    .split("\0")
    .filter(Boolean)
    .sort();
  const entries = [];
  for (const file of tracked) entries.push([file, sha(await readFile(file))]);
  return Object.fromEntries(entries);
}

export function verifyGeneratedSnapshot(baseline, candidate) {
  if (JSON.stringify(baseline) !== JSON.stringify(candidate)) {
    throw new Error("Unexpected generated file changes during candidate build");
  }
}

async function run(mode, requestPath, capturePath, commit, receiptPath, draftCommit) {
  if (!requestPath || !capturePath || !/^[a-f0-9]{40}$/.test(commit || "")) {
    throw new Error("Invalid draft build arguments");
  }
  if (execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim() !== commit) {
    throw new Error("Draft build must use the exact base commit");
  }
  const root = ".output/public";
  const raw = await readFile(requestPath, "utf8");
  if (Buffer.byteLength(raw) > 1_000_000) throw new Error("Draft is too large");
  const request = JSON.parse(raw);
  const changes = validateDraftRequest(request, commit);
  const index = await buildTextIndex(root, commit);
  if (mode === "--prepare") {
    const baselineChanges = trackedChanges();
    const unexpected = authoredChanges(baselineChanges);
    if (unexpected.length) {
      throw new Error("Baseline working tree has unexpected changes: " + unexpected.join(", "));
    }
    const generated = await generatedSnapshot();
    console.log("Baseline regenerated tracked files: " + baselineChanges.join(", "));
    const inventory = await buildContentSourceInventory();
    const sources = {};
    for (const page of new Set(changes.map((change) => change.page))) {
      const entry = inventory.pages.find((item) => item.path === page);
      if (!entry) throw new Error("Draft page has no source mapping");
      for (const name of entry.files) {
        if (!Object.hasOwn(sources, name)) sources[name] = await readFile(name, "utf8");
      }
    }
    const plan = planDraft(index, inventory, sources, request);
    const baselineStructure = await structures(root, index.pages);
    const files = [];
    for (const patch of plan.files) {
      const original = await readFile(patch.file, "utf8");
      if (sha(original) !== patch.originalSha256) throw new Error("Source changed");
      const options = await prettier.resolveConfig(patch.file);
      const content = await prettier.format(patch.content, { ...options, filepath: patch.file });
      await writeFile(patch.file, content);
      files.push({ file: patch.file, sha256: sha(content) });
    }
    const history = changes.map(({ page, id }) => ({
      page,
      before: index.pages[page][id][0],
      after: plan.expected[page][id][0],
      tag: index.pages[page][id][1],
      region: index.pages[page][id][2],
    }));
    const capture = { plan, baselineStructure, files, history, generated, requestHash: sha(raw) };
    await writeFile(capturePath, JSON.stringify(capture), { mode: 0o600 });
    console.log("Prepared " + changes.length + " text occurrences");
  } else if (mode === "--verify") {
    const capture = JSON.parse(await readFile(capturePath, "utf8"));
    if (capture.requestHash !== sha(raw) || capture.plan.baseCommit !== commit) {
      throw new Error("Draft changed during validation");
    }
    const expectedFiles = capture.files.map((item) => item.file).sort();
    const actualFiles = authoredChanges(trackedChanges());
    if (JSON.stringify(actualFiles) !== JSON.stringify(expectedFiles)) {
      throw new Error("Unexpected tracked file changes: " + actualFiles.join(", "));
    }
    verifyGeneratedSnapshot(capture.generated, await generatedSnapshot());
    for (const item of capture.files) {
      if (sha(await readFile(item.file, "utf8")) !== item.sha256) {
        throw new Error("Candidate source changed during build");
      }
    }
    verifyTextChanges(capture.plan, index);
    const actual = await structures(root, index.pages);
    for (const page of Object.keys(capture.baselineStructure)) {
      if (actual[page] !== capture.baselineStructure[page]) {
        throw new Error("Unexpected page structure or attribute change: " + page);
      }
    }
    // Restore only the explicitly allowlisted generated drift, after all output checks.
    // The candidate patch must contain authored source changes only.
    const generatedDrift = trackedChanges().filter((file) => generatedFiles.includes(file));
    if (generatedDrift.length) {
      execFileSync("git", ["restore", "--source=HEAD", "--worktree", "--", ...generatedDrift]);
    }
    if (JSON.stringify(trackedChanges()) !== JSON.stringify(expectedFiles)) {
      throw new Error("Candidate patch contains unexpected tracked changes");
    }
    if (receiptPath) {
      if (!/^[a-f0-9]{40}$/.test(draftCommit || "")) throw new Error("Invalid history draft");
      const receipt = {
        version: 1,
        baseCommit: commit,
        draftCommit,
        recordedAt: new Date().toISOString(),
        changes: capture.history,
      };
      const content = JSON.stringify(receipt, null, 2) + "\n";
      if (Buffer.byteLength(content) > 4_000_000) throw new Error("History receipt too large");
      await writeFile(receiptPath, content, { mode: 0o600 });
    }
    console.log("CONTENT_DRAFT_VERIFIED: " + Object.keys(index.pages).length + " pages");
  } else {
    throw new Error("Unknown draft build mode");
  }
}

if (process.argv[1] && path.basename(process.argv[1]) === "content-text-draft.mjs") {
  await run(...process.argv.slice(2));
}
