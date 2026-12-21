import test from "node:test";
import assert from "node:assert/strict";
import {
  validateDraftRequest,
  planDraft,
  authoredChanges,
  verifyGeneratedSnapshot,
} from "./content-text-draft.mjs";

const commit = "a".repeat(40);
const change = { page: "/a/", id: 0, original: "Old", replacement: "New" };
const request = { version: 1, baseCommit: commit, changes: [change] };

test("draft accepts only exact text-change request schema and current commit", () => {
  assert.deepEqual(validateDraftRequest(request, commit), [change]);
  for (const invalid of [
    { ...request, baseCommit: "b".repeat(40) },
    { ...request, files: ["src/routes/a.tsx"] },
    { ...request, changes: [{ ...change, file: "src/routes/a.tsx" }] },
    { ...request, changes: [{ ...change, page: "/../" }] },
    { ...request, changes: [{ ...change, id: -1 }] },
    { ...request, changes: [] },
  ]) {
    assert.throws(() => validateDraftRequest(invalid, commit), /Invalid/);
  }
});

test("validated draft is passed to the existing occurrence planner", () => {
  const file = "src/routes/a.tsx";
  const index = { commit, pages: { "/a/": [["Old", "p", "main"]] } };
  const inventory = {
    pages: [{ path: "/a/", files: [file] }],
    files: { [file]: { pages: ["/a/"] } },
  };
  const result = planDraft(index, inventory, { [file]: "const A = () => <p>Old</p>;" }, request);
  assert.equal(result.files[0].content, "const A = () => <p>New</p>;");
  assert.throws(() => planDraft(index, inventory, {}, request), /missing or ambiguous/);
});

test("draft can update the organised-tour duration in a guide comparison row", () => {
  const page = "/travel-blog/tel-aviv-to-jerusalem/";
  const file = "src/data/telAvivJerusalemGuide.ts";
  const original = "Usually 7.5–10 hrs including travel, from US$70 per person";
  const replacement = "Usually 8–10 hrs including travel, from US$70 per person";
  const row = ["Organised day tour", original];
  const source = `export const guide = { comparison: { rows: ${JSON.stringify([row])} } };`;
  const index = { commit, pages: { [page]: [[original, "td", "main"]] } };
  const inventory = {
    pages: [{ path: page, files: [file] }],
    files: { [file]: { pages: [page] } },
  };
  const result = planDraft(
    index,
    inventory,
    { [file]: source },
    {
      ...request,
      changes: [{ page, id: 0, original, replacement }],
    },
  );
  assert.equal(result.files.length, 1);
  assert.equal(result.files[0].file, file);
  assert.equal(result.files[0].content, source.replace(original, replacement));
  assert.equal(result.expected[page][0][0], replacement);
});

test("only explicitly allowlisted generated files are excluded from authored changes", () => {
  assert.deepEqual(
    authoredChanges([
      "src/routeTree.gen.ts",
      "src/data/generated/guide-directory.ts",
      "src/data/generated/service-search-index.ts",
      "src/data/generated/unexpected.ts",
      "src/routes/a.tsx",
    ]),
    ["src/data/generated/unexpected.ts", "src/routes/a.tsx"],
  );
});

test("generated output must remain identical between the two builds", () => {
  const snapshot = { "src/routeTree.gen.ts": "baseline" };
  verifyGeneratedSnapshot(snapshot, { ...snapshot });
  assert.throws(
    () => verifyGeneratedSnapshot(snapshot, { "src/routeTree.gen.ts": "changed" }),
    /Unexpected generated file changes/,
  );
  assert.throws(() => verifyGeneratedSnapshot(snapshot, {}), /Unexpected generated file changes/);
});
