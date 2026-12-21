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

const editorialImport = 'import { EditorialPageText } from "@/components/EditorialPageText";';

function readEditorialText(node, tree) {
  if (
    !ts.isJsxSelfClosingElement(node) ||
    node.tagName.getText(tree) !== "EditorialPageText" ||
    node.attributes.properties.length !== 2 ||
    !tree.statements.some((statement) => statement.getText(tree) === editorialImport)
  ) {
    return null;
  }
  const attributes = new Map();
  for (const attribute of node.attributes.properties) {
    if (!ts.isJsxAttribute(attribute) || !attribute.initializer) return null;
    const name = attribute.name.getText(tree);
    if (attributes.has(name)) return null;
    if (ts.isJsxExpression(attribute.initializer)) {
      attributes.set(name, attribute.initializer.expression);
    } else if (name === "original" && ts.isStringLiteral(attribute.initializer)) {
      attributes.set(name, attribute.initializer);
    } else {
      return null;
    }
  }
  const original = attributes.get("original");
  const object = attributes.get("overrides");
  if (
    !original ||
    !ts.isStringLiteral(original) ||
    !object ||
    !ts.isObjectLiteralExpression(object)
  ) {
    return null;
  }
  const overrides = new Map();
  for (const property of object.properties) {
    if (
      !ts.isPropertyAssignment(property) ||
      !ts.isStringLiteral(property.name) ||
      !/^\/(?:[A-Za-z0-9_-]+\/)*$/.test(property.name.text) ||
      !ts.isStringLiteral(property.initializer) ||
      overrides.has(property.name.text)
    ) {
      return null;
    }
    overrides.set(property.name.text, property.initializer.text);
  }
  return { original: original.text, overrides };
}

function editorialNode(original, overrides) {
  return (
    "<EditorialPageText original={" +
    JSON.stringify(original) +
    "} overrides={" +
    JSON.stringify(Object.fromEntries([...overrides].sort(([a], [b]) => a.localeCompare(b)))) +
    "} />"
  );
}

const dataOverridesFile = "src/data/editorialDataOverrides.ts";

function readDataOverrides(source) {
  if (source === undefined) return null;
  const tree = ts.createSourceFile(dataOverridesFile, source, ts.ScriptTarget.Latest, true);
  if (tree.parseDiagnostics.length || tree.statements.length !== 1) {
    throw new Error("Invalid editorial data override registry");
  }
  const statement = tree.statements[0];
  if (!ts.isVariableStatement(statement)) throw new Error("Invalid editorial override statement");
  const declarations = statement.declarationList.declarations;
  const declaration = declarations[0];
  if (
    declarations.length !== 1 ||
    declaration.name.getText(tree) !== "editorialDataOverrides" ||
    !declaration.initializer ||
    !ts.isArrayLiteralExpression(declaration.initializer)
  ) {
    throw new Error("Invalid editorial override array");
  }
  const rows = new Map();
  for (const row of declaration.initializer.elements) {
    if (
      !ts.isArrayLiteralExpression(row) ||
      row.elements.length !== 3 ||
      !row.elements.every(ts.isStringLiteral)
    ) {
      throw new Error("Invalid editorial override row");
    }
    const [page, original, replacement] = row.elements.map((element) => element.text);
    const key = JSON.stringify([page, original]);
    if (
      !/^\/(?:[A-Za-z0-9_-]+\/)*$/.test(page) ||
      !original.trim() ||
      !replacement.trim() ||
      original === replacement ||
      rows.has(key)
    ) {
      throw new Error("Invalid editorial override value");
    }
    rows.set(key, [page, original, replacement]);
  }
  return {
    rows,
    start: declaration.initializer.getStart(tree),
    end: declaration.initializer.getEnd(),
  };
}

// Guide data contains text stored as array elements as well as object properties.
const editorialTextArrays = new Set([
  "paragraphs",
  "bullets",
  "steps",
  "tips",
  "checklist",
  "headers",
]);

function arrayPropertyName(array) {
  const property = array.parent;
  if (!ts.isPropertyAssignment(property) || property.initializer !== array) return null;
  const name = property.name;
  return ts.isIdentifier(name) || ts.isStringLiteral(name) ? name.text : null;
}

function isEditorialTextArrayElement(node) {
  const array = node.parent;
  if (!ts.isArrayLiteralExpression(array) || !array.elements.includes(node)) return false;
  if (editorialTextArrays.has(arrayPropertyName(array))) return true;
  // Comparison tables and subsection tables use rows: string[][].
  const rows = array.parent;
  return (
    ts.isArrayLiteralExpression(rows) &&
    rows.elements.includes(array) &&
    arrayPropertyName(rows) === "rows"
  );
}

function literalCandidates(file, source, original, page) {
  if (!allowedFile(file) || file === dataOverridesFile) return [];
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
  if (tree.parseDiagnostics.length) throw new Error("Invalid source syntax");
  const candidates = [];
  function visit(node) {
    let value;
    let kind;
    const editorial = readEditorialText(node, tree);
    if (editorial) {
      value = editorial.overrides.get(page) ?? editorial.original;
      kind = "override";
    } else if (ts.isJsxText(node)) {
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
    } else if (
      file.startsWith("src/data/") &&
      ts.isStringLiteral(node) &&
      isEditorialTextArrayElement(node)
    ) {
      value = node.text;
      kind = "data";
    }
    if (typeof value === "string" && normalize(value) === original) {
      candidates.push({
        file,
        start: node.getStart(tree),
        end: node.getEnd(),
        value,
        kind,
        editorial,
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
  if (kind === "override") return next;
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
 * Shared data values can be isolated at supported plain-text render boundaries.
 * Unmapped or ambiguous changes still fail closed during exact output verification.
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
  const dataOverrides = readDataOverrides(sources[dataOverridesFile]);
  const originalOverrides = [...(dataOverrides?.rows.values() || [])];
  const touchedOverrides = new Map();
  for (const change of changes) {
    const entry = validateChange(index, change);
    const key = JSON.stringify([change.page, change.id]);
    if (seen.has(key)) throw new Error("Overlapping changes to one occurrence");
    seen.add(key);
    const page = inventory.pages.find((item) => item.path === change.page);
    if (!page) throw new Error("Unknown source mapping");
    const previous = originalOverrides.filter(
      ([url, , value]) => url === change.page && normalize(value) === entry[0],
    );
    if (previous.length > 1) throw new Error("Ambiguous existing data override");
    const original = previous.length ? normalize(previous[0][1]) : entry[0];
    const candidates = page.files.flatMap((file) =>
      typeof sources[file] === "string"
        ? literalCandidates(file, sources[file], original, change.page)
        : [],
    );
    if (
      previous.length &&
      (candidates.length !== 1 ||
        candidates[0].kind !== "data" ||
        candidates[0].value !== previous[0][1])
    ) {
      throw new Error("Existing data override has no unique source");
    }
    if (candidates.length !== 1) throw new Error("Source literal is missing or ambiguous");
    const candidate = candidates[0];
    const patchKey = JSON.stringify([candidate.file, candidate.start, candidate.end]);
    const next = replacementValue(
      previous.length ? previous[0][2] : candidate.value,
      change.original,
      change.replacement,
      candidate.kind,
    );
    const existing = patches.get(patchKey);
    if (candidate.kind === "override") {
      const updates = existing?.updates || new Map();
      if (updates.has(change.page)) throw new Error("Multiple edits to the same page override");
      updates.set(change.page, next);
      patches.set(patchKey, { ...candidate, updates });
    } else if (candidate.kind === "data") {
      const updates = existing?.updates || new Map();
      const value = JSON.parse(next);
      if (updates.has(change.page) && updates.get(change.page) !== value) {
        throw new Error("Conflicting data edits on one page");
      }
      updates.set(change.page, value);
      patches.set(patchKey, { ...candidate, updates });
    } else {
      if (existing && existing.next !== next) throw new Error("Conflicting shared literal edits");
      patches.set(patchKey, { ...candidate, next });
    }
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
    if (patch.kind === "override") {
      const { original, overrides } = patch.editorial;
      for (const [page, value] of patch.updates) {
        if (value === original) overrides.delete(page);
        else overrides.set(page, value);
      }
      patch.next = editorialNode(original, overrides);
    } else if (patch.kind === "data") {
      const values = new Set(patch.updates.values());
      const next = patch.updates.values().next().value;
      const hasOverrides = originalOverrides.some(([, original]) => original === patch.value);
      const allSelected =
        values.size === 1 &&
        !hasOverrides &&
        Object.entries(index.pages).every(([page, entries]) =>
          entries.every(
            (entry, id) =>
              normalize(patch.value) !== entry[0] || expected[page][id][0] === normalize(next),
          ),
        );
      if (allSelected) {
        patch.next = JSON.stringify(next);
      } else {
        if (!dataOverrides) {
          throw new Error("Shared data cannot be isolated for the selected occurrences");
        }
        for (const [page, value] of patch.updates) {
          const mapping = inventory.pages.find((entry) => entry.path === page);
          if (!mapping?.files.includes(dataOverridesFile)) {
            throw new Error("Page has no supported data text render boundary");
          }
          const overrideKey = JSON.stringify([page, patch.value]);
          if (touchedOverrides.has(overrideKey) && touchedOverrides.get(overrideKey) !== value) {
            throw new Error("Conflicting data text overrides");
          }
          touchedOverrides.set(overrideKey, value);
          if (value === patch.value) dataOverrides.rows.delete(overrideKey);
          else dataOverrides.rows.set(overrideKey, [page, patch.value, value]);
        }
        continue;
      }
    } else if (consumers.some((page) => !chosen.has(page))) {
      if (patch.kind !== "jsx" || !patch.file.startsWith("src/components/")) {
        throw new Error("Shared source cannot be isolated for the selected pages");
      }
      const overrides = new Map([...chosen].map((page) => [page, patch.next]));
      patch.next = editorialNode(patch.value, overrides);
      patch.isolated = true;
    }
    if (!files.has(patch.file)) files.set(patch.file, []);
    files.get(patch.file).push(patch);
  }
  if (touchedOverrides.size) {
    const rows = [...dataOverrides.rows.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([, row]) => row);
    files.set(dataOverridesFile, [
      {
        start: dataOverrides.start,
        end: dataOverrides.end,
        next: JSON.stringify(rows),
      },
    ]);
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
      if (!original.includes(editorialImport)) {
        if (/\bEditorialPageText\b/.test(original)) throw new Error("Editorial import conflict");
        content = editorialImport + "\n" + content;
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
