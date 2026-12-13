import ts from "typescript";
import { createHash } from "node:crypto";
import { JSDOM } from "jsdom";

const normalize = (text) => text.replace(/\s+/gu, " ").trim();
const hash = (text) => createHash("sha256").update(text).digest("hex");

function allowedFile(file) {
  return (
    /^src\/(?:routes|components|data)\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_.-]+\.tsx?$/.test(file) &&
    !file.includes("..") &&
    !file.startsWith("src/data/generated/") &&
    !/\/(?:api\.|__root\.)|\.(?:test|spec|server|generated)\./.test(file)
  );
}

function literalCandidates(file, source, original) {
  if (!allowedFile(file)) return [];
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
  if (tree.parseDiagnostics.length) throw new Error("Invalid source syntax");
  const candidates = [];
  function visit(node) {
    let value;
    let kind;
    if (ts.isJsxText(node)) {
      // Reject entities and multiline nodes rather than guessing JSX whitespace semantics.
      if (!/[&\r\n]/.test(node.getText(tree))) {
        value = node.getText(tree);
        kind = "jsx";
      }
    } else if (
      file.startsWith("src/data/") &&
      ts.isStringLiteral(node) &&
      ts.isPropertyAssignment(node.parent) &&
      node.parent.initializer === node
    ) {
      const key = node.parent.name.getText(tree).replace(/["']/g, "");
      if (!/^(?:id|key|type|kind|slug|path|url|href|src|className|style|target|rel)$/i.test(key)) {
        value = node.text;
        kind = "data";
      }
    }
    if (typeof value === "string" && normalize(value) === original) {
      candidates.push({
        file,
        start: node.getStart(tree),
        end: node.getEnd(),
        value,
        kind,
      });
    }
    ts.forEachChild(node, visit);
  }
  visit(tree);
  return candidates;
}

function replacementValue(value, original, replacement, kind) {
  const at = value.indexOf(original);
  if (at < 0 || value.indexOf(original, at + original.length) >= 0) {
    throw new Error("Ambiguous literal fragment");
  }
  const next = value.slice(0, at) + replacement + value.slice(at + original.length);
  if (kind === "data") return JSON.stringify(next);
  // A JSX text token stays text. Do not insert tags, expressions or entities from user input.
  if (/[&<>{}\r\n]/.test(next)) throw new Error("JSX text requires a reviewed patch");
  return next;
}

function validateChange(index, change) {
  const { page, id, original, replacement } = change;
  const entry = index.pages[page]?.[id];
  if (
    !Number.isSafeInteger(id) ||
    id < 0 ||
    !entry ||
    typeof original !== "string" ||
    !original.trim() ||
    typeof replacement !== "string" ||
    !replacement.trim() ||
    replacement !== normalize(replacement) ||
    original === replacement ||
    original.length > 8000 ||
    replacement.length > 8000 ||
    /[\x00-\x1f\x7f]/.test(replacement) ||
    !entry[0].includes(original) ||
    entry[0].split(original).length !== 2
  ) {
    throw new Error("Invalid or ambiguous selected occurrence");
  }
  return entry;
}

/**
 * Produce an in-memory proposal, never write files. The dependency graph is conservative:
 * isolate shared JSX text by route when a subset of known consumers is selected.
 * Shared data is still refused unless every known consumer is selected.
 * An independent static build and exact output comparison are required.
 */
export function planTextChanges(index, inventory, sources, changes) {
  if (!Array.isArray(changes) || !changes.length || changes.length > 200) {
    throw new Error("Invalid change count");
  }
  const expected = structuredClone(index.pages);
  const seen = new Set();
  const patches = new Map();
  const selected = new Map();
  for (const change of changes) {
    const entry = validateChange(index, change);
    const key = JSON.stringify([change.page, change.id]);
    if (seen.has(key)) throw new Error("Overlapping changes to one occurrence");
    seen.add(key);
    const page = inventory.pages.find((item) => item.path === change.page);
    if (!page) throw new Error("Unknown source mapping");
    const candidates = page.files.flatMap((file) =>
      typeof sources[file] === "string" ? literalCandidates(file, sources[file], entry[0]) : [],
    );
    if (candidates.length !== 1) throw new Error("Source literal is missing or ambiguous");
    const candidate = candidates[0];
    const patchKey = JSON.stringify([candidate.file, candidate.start, candidate.end]);
    const next = replacementValue(
      candidate.value,
      change.original,
      change.replacement,
      candidate.kind,
    );
    const existing = patches.get(patchKey);
    if (existing && existing.next !== next) throw new Error("Conflicting shared literal edits");
    patches.set(patchKey, { ...candidate, next });
    if (!selected.has(patchKey)) selected.set(patchKey, new Set());
    selected.get(patchKey).add(change.page);
    expected[change.page][change.id][0] = entry[0].replace(
      change.original,
      () => change.replacement,
    );
  }
  const files = new Map();
  for (const [key, patch] of patches) {
    const consumers = inventory.files[patch.file]?.pages;
    const chosen = selected.get(key);
    if (!Array.isArray(consumers) || !consumers.length) {
      throw new Error("Missing source consumers");
    }
    if ([...chosen].some((page) => !consumers.includes(page))) {
      throw new Error("Inconsistent source consumers");
    }
    if (consumers.some((page) => !chosen.has(page))) {
      if (patch.kind !== "jsx" || !patch.file.startsWith("src/components/")) {
        throw new Error("Shared source cannot be isolated for the selected pages");
      }
      const overrides = Object.fromEntries([...chosen].sort().map((page) => [page, patch.next]));
      patch.next =
        "<EditorialPageText original={" +
        JSON.stringify(patch.value) +
        "} overrides={" +
        JSON.stringify(overrides) +
        "} />";
      patch.isolated = true;
    }
    if (!files.has(patch.file)) files.set(patch.file, []);
    files.get(patch.file).push(patch);
  }
  const result = [];
  for (const [file, edits] of files) {
    const original = sources[file];
    let content = original;
    let boundary = original.length;
    for (const edit of edits.sort((a, b) => b.start - a.start)) {
      if (edit.end > boundary) throw new Error("Overlapping source ranges");
      content = content.slice(0, edit.start) + edit.next + content.slice(edit.end);
      boundary = edit.start;
    }
    if (edits.some((edit) => edit.isolated)) {
      const statement = 'import { EditorialPageText } from "@/components/EditorialPageText";';
      if (!original.includes(statement)) {
        if (/\bEditorialPageText\b/.test(original)) throw new Error("Editorial import conflict");
        content = statement + "\n" + content;
      }
    }
    if (ts.createSourceFile(file, content, ts.ScriptTarget.Latest, true).parseDiagnostics.length) {
      throw new Error("Proposed source does not parse");
    }
    result.push({ file, originalSha256: hash(original), content });
  }
  return { baseCommit: index.commit, files: result, expected };
}

/** Compare the whole sitemap, not just the edited pages. No approximate matching. */
export function verifyTextChanges(plan, rebuilt) {
  const expected = Object.keys(plan.expected).sort();
  const actual = Object.keys(rebuilt.pages).sort();
  if (JSON.stringify(expected) !== JSON.stringify(actual)) throw new Error("Page set changed");
  for (const page of expected) {
    if (JSON.stringify(plan.expected[page]) !== JSON.stringify(rebuilt.pages[page])) {
      throw new Error("Unexpected rendered text change: " + page);
    }
  }
}

/** Compare link destinations and other element attributes in a separate HTML guard.
 * Generated assets and script contents need independent build-specific verification.
 */
export function editorialStructure(html) {
  const dom = new JSDOM(html);
  try {
    const main = dom.window.document.querySelector("main");
    if (!main) throw new Error("Missing main element");
    return [...main.querySelectorAll("*")].map((el) => [
      el.tagName,
      [...el.attributes]
        .map(({ name, value }) => [name, value])
        .sort(([a], [b]) => a.localeCompare(b)),
    ]);
  } finally {
    dom.window.close();
  }
}
