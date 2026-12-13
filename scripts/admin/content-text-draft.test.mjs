import test from "node:test";
import assert from "node:assert/strict";
import { validateDraftRequest, planDraft } from "./content-text-draft.mjs";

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
