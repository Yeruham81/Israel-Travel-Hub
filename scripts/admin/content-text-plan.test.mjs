import test from "node:test";
import assert from "node:assert/strict";
import prettier from "prettier";
import { planTextChanges, verifyTextChanges, editorialStructure } from "./content-text-plan.mjs";

const a = "src/routes/a.tsx";
const b = "src/routes/b.tsx";
const shared = "src/data/guide.ts";
const base = {
  version: 1,
  commit: "a".repeat(40),
  pages: {
    "/a/": [["Adult ₪37", "p", "main"]],
    "/b/": [["Adult ₪37", "p", "main"]],
  },
};
const change = { page: "/a/", id: 0, original: "₪37", replacement: "₪40" };
function inventory(fileA = a, fileB = b) {
  return {
    pages: [
      { path: "/a/", files: [fileA] },
      { path: "/b/", files: [fileB] },
    ],
    files: {
      [fileA]: { pages: fileA === fileB ? ["/a/", "/b/"] : ["/a/"] },
      [fileB]: { pages: fileA === fileB ? ["/a/", "/b/"] : ["/b/"] },
    },
  };
}

test("single-page literal plan does not edit the other matching page", () => {
  const source = "export const A = () => <p>Adult ₪37</p>;";
  const plan = planTextChanges(base, inventory(), { [a]: source, [b]: source }, [change]);
  assert.equal(plan.files.length, 1);
  assert.equal(plan.files[0].file, a);
  assert.equal(plan.files[0].content, source.replace("₪37", "₪40"));
  assert.equal(plan.expected["/b/"][0][0], "Adult ₪37");
  verifyTextChanges(plan, { pages: plan.expected });
  const unexpected = structuredClone(plan.expected);
  unexpected["/b/"][0][0] = "Adult ₪40";
  assert.throws(() => verifyTextChanges(plan, { pages: unexpected }), /Unexpected rendered text/);
});

test("shared data literal only proposed when all matching occurrences are selected", () => {
  const graph = inventory(shared, shared);
  const sources = { [shared]: 'export const guide = { adult: "Adult ₪37" };' };
  assert.throws(() => planTextChanges(base, graph, sources, [change]), /cannot be isolated/);
  const plan = planTextChanges(base, graph, sources, [change, { ...change, page: "/b/" }]);
  assert.equal(plan.files.length, 1);
  assert.equal(plan.files[0].content, 'export const guide = { adult: "Adult ₪40" };');
});

test("plain editorial arrays allow exact edits without changing other elements", () => {
  const graph = inventory(shared, b);
  const index = structuredClone(base);
  index.pages["/b/"][0][0] = "Unchanged";
  for (const key of ["paragraphs", "bullets", "steps", "tips", "checklist", "headers"]) {
    const source = `export const guide = { "${key}": ["Adult ₪37", "Child ₪21"] };`;
    const plan = planTextChanges(index, graph, { [shared]: source }, [change]);
    assert.equal(plan.files[0].file, shared);
    assert.equal(plan.files[0].content, source.replace("₪37", "₪40"));
    assert.equal(plan.expected["/b/"][0][0], "Unchanged");
  }
});

test("table cells use the existing shared-data isolation and verification rules", () => {
  const graph = inventory(shared, shared);
  const source = 'export const guide = { comparison: { rows: [["Adult ₪37", "Child ₪21"]] } };';
  const sources = { [shared]: source };
  assert.throws(() => planTextChanges(base, graph, sources, [change]), /cannot be isolated/);
  const all = planTextChanges(base, graph, sources, [change, { ...change, page: "/b/" }]);
  assert.equal(all.files[0].content, source.replace("₪37", "₪40"));
  const index = structuredClone(base);
  index.pages["/b/"][0][0] = "Child ₪21";
  const plan = planTextChanges(index, graph, sources, [change]);
  assert.equal(plan.files[0].content, source.replace("₪37", "₪40"));
  verifyTextChanges(plan, { pages: plan.expected });
  const unexpected = structuredClone(plan.expected);
  unexpected["/b/"][0][0] = "Child ₪40";
  assert.throws(() => verifyTextChanges(plan, { pages: unexpected }), /Unexpected rendered text/);
});

test("duplicate editorial array literals remain ambiguous", () => {
  const graph = inventory(shared, b);
  for (const source of [
    'const guide = { paragraphs: ["Adult ₪37", "Adult ₪37"] };',
    'const guide = { rows: [["Adult ₪37"], ["Adult ₪37"]] };',
    'const guide = { paragraphs: ["Adult ₪37"], intro: "Adult ₪37" };',
  ]) {
    assert.throws(
      () => planTextChanges(base, graph, { [shared]: source }, [change]),
      /missing or ambiguous/,
    );
  }
});

test("non-editorial arrays and unsupported array shapes stay ineligible", () => {
  const graph = inventory(shared, b);
  for (const source of [
    'const guide = { sourceIds: ["Adult ₪37"] };',
    'const guide = { rowAnchors: ["Adult ₪37"] };',
    'const guide = { related: ["Adult ₪37"] };',
    'const guide = { topics: ["Adult ₪37"] };',
    'const guide = { hrefs: ["Adult ₪37"] };',
    'const guide = { marks: ["Adult ₪37"] };',
    'const guide = { ["paragraphs"]: ["Adult ₪37"] };',
    'const guide = { paragraphs: [["Adult ₪37"]] };',
    'const guide = { rows: ["Adult ₪37"] };',
    'const guide = { rows: [[["Adult ₪37"]]] };',
    'const guide = ["Adult ₪37"];',
  ]) {
    assert.throws(
      () => planTextChanges(base, graph, { [shared]: source }, [change]),
      /missing or ambiguous/,
    );
  }
});

test("ambiguous occurrences and JSX injection fail closed", () => {
  const sources = { [a]: "const A = () => <><p>Adult ₪37</p><p>Adult ₪37</p></>;" };
  assert.throws(() => planTextChanges(base, inventory(), sources, [change]), /ambiguous/);
  const single = { [a]: "const A = () => <p>Adult ₪37</p>;" };
  assert.throws(
    () => planTextChanges(base, inventory(), single, [{ ...change, replacement: "{alert(1)}" }]),
    /reviewed patch/,
  );
  assert.throws(() => planTextChanges(base, inventory(), single, [change, change]), /Overlapping/);
});

test("structure guard ignores prose but detects changed links and markup", () => {
  const baseline = editorialStructure('<main><a href="/a/">Old</a></main>');
  assert.deepEqual(baseline, editorialStructure('<main><a href="/a/">New</a></main>'));
  assert.notDeepEqual(baseline, editorialStructure('<main><a href="/b/">New</a></main>'));
  assert.notDeepEqual(baseline, editorialStructure('<main><a href="/a/"><b>New</b></a></main>'));
});

test("shared JSX text can be isolated to the selected route without an extra HTML element", () => {
  const file = "src/components/SharedGuide.tsx";
  const source = "export const Guide = () => <p>Adult ₪37</p>;";
  const plan = planTextChanges(base, inventory(file, file), { [file]: source }, [change]);
  assert.equal(plan.files.length, 1);
  assert.ok(plan.files[0].content.includes("import { EditorialPageText }"));
  assert.ok(plan.files[0].content.includes('original={"Adult ₪37"}'));
  assert.ok(plan.files[0].content.includes('overrides={{"/a/":"Adult ₪40"}}'));
  assert.ok(!plan.files[0].content.includes('"/b/"'));
  assert.equal(plan.expected["/b/"][0][0], "Adult ₪37");
  const all = planTextChanges(base, inventory(file, file), { [file]: source }, [
    change,
    { ...change, page: "/b/" },
  ]);
  assert.equal(all.files[0].content, source.replace("₪37", "₪40"));
});

test("existing per-page text overrides can be edited, extended and reverted", () => {
  const file = "src/components/SharedGuide.tsx";
  const source = "export const Guide = () => <p>Adult ₪37</p>;";
  const graph = inventory(file, file);
  const first = planTextChanges(base, graph, { [file]: source }, [change]);
  const updated = { ...base, pages: first.expected };
  const second = planTextChanges(updated, graph, { [file]: first.files[0].content }, [
    { ...change, original: "₪40", replacement: "₪45" },
    { ...change, page: "/b/", replacement: "₪50" },
  ]);
  assert.ok(second.files[0].content.includes('overrides={{"/a/":"Adult ₪45","/b/":"Adult ₪50"}}'));
  assert.equal(second.expected["/a/"][0][0], "Adult ₪45");
  assert.equal(second.expected["/b/"][0][0], "Adult ₪50");
  const third = planTextChanges(
    { ...base, pages: second.expected },
    graph,
    { [file]: second.files[0].content },
    [{ ...change, original: "₪45", replacement: "₪37" }],
  );
  assert.ok(third.files[0].content.includes('overrides={{"/b/":"Adult ₪50"}}'));
  assert.equal(third.expected["/a/"][0][0], "Adult ₪37");
  assert.equal(third.expected["/b/"][0][0], "Adult ₪50");
});

test("independent data values in a shared file do not require unrelated pages to be selected", () => {
  const graph = inventory(shared, shared);
  const index = structuredClone(base);
  index.pages["/b/"][0][0] = "Child ₪21";
  const sources = { [shared]: 'export const guide = { adult: "Adult ₪37", child: "Child ₪21" };' };
  const plan = planTextChanges(index, graph, sources, [change]);
  assert.equal(plan.files[0].content, sources[shared].replace("₪37", "₪40"));
  assert.equal(plan.expected["/b/"][0][0], "Child ₪21");
  const indirect = structuredClone(plan.expected);
  indirect["/b/"][0][0] = "Child ₪40";
  assert.throws(() => verifyTextChanges(plan, { pages: indirect }), /Unexpected rendered text/);
});

test("a second matching occurrence on the same page is not silently edited", () => {
  const graph = inventory(shared, shared);
  const index = structuredClone(base);
  index.pages["/a/"].push(["Adult ₪37", "p", "main"]);
  const sources = { [shared]: 'export const guide = { adult: "Adult ₪37" };' };
  const changes = [change, { ...change, page: "/b/" }];
  assert.throws(() => planTextChanges(index, graph, sources, changes), /cannot be isolated/);
});

test("repeat edits work on the actual formatted source", async () => {
  const file = "src/components/SharedGuide.tsx";
  const graph = inventory(file, file);
  const source = "export const Guide = () => <p>Adult ₪37</p>;";
  const first = planTextChanges(base, graph, { [file]: source }, [change]);
  const formatted = await prettier.format(first.files[0].content, {
    ...(await prettier.resolveConfig(file)),
    filepath: file,
  });
  const second = planTextChanges({ ...base, pages: first.expected }, graph, { [file]: formatted }, [
    { ...change, original: "₪40", replacement: "₪45" },
  ]);
  assert.equal(second.expected["/a/"][0][0], "Adult ₪45");
  const quoted = formatted.replace('original={"Adult ₪37"}', 'original="Adult ₪37"');
  const third = planTextChanges({ ...base, pages: first.expected }, graph, { [file]: quoted }, [
    { ...change, original: "₪40", replacement: "₪45" },
  ]);
  assert.equal(third.expected["/a/"][0][0], "Adult ₪45");
});

const dataRegistry = "src/data/editorialDataOverrides.ts";
const emptyRegistry =
  "export const editorialDataOverrides: ReadonlyArray<readonly [string, string, string]> = [];";

test("shared data can be isolated, edited again, extended and restored", async () => {
  const graph = inventory(shared, shared);
  for (const page of graph.pages) page.files.push(dataRegistry);
  const sources = {
    [shared]: 'export const guide = { adult: "Adult ₪37" };',
    [dataRegistry]: emptyRegistry,
  };
  const first = planTextChanges(base, graph, sources, [change]);
  assert.equal(first.files.length, 1);
  assert.equal(first.files[0].file, dataRegistry);
  assert.ok(first.files[0].content.includes('["/a/","Adult ₪37","Adult ₪40"]'));
  assert.equal(first.expected["/b/"][0][0], "Adult ₪37");
  const formatted = await prettier.format(first.files[0].content, {
    ...(await prettier.resolveConfig(dataRegistry)),
    filepath: dataRegistry,
  });
  sources[dataRegistry] = formatted;
  const second = planTextChanges({ ...base, pages: first.expected }, graph, sources, [
    { ...change, original: "₪40", replacement: "₪45" },
    { ...change, page: "/b/", replacement: "₪50" },
  ]);
  assert.equal(second.files.length, 1);
  assert.equal(second.files[0].file, dataRegistry);
  assert.ok(second.files[0].content.includes('["/a/","Adult ₪37","Adult ₪45"]'));
  assert.ok(second.files[0].content.includes('["/b/","Adult ₪37","Adult ₪50"]'));
  sources[dataRegistry] = second.files[0].content;
  const restored = planTextChanges({ ...base, pages: second.expected }, graph, sources, [
    { ...change, original: "₪45", replacement: "₪37" },
  ]);
  assert.ok(!restored.files[0].content.includes('"/a/"'));
  assert.ok(restored.files[0].content.includes('["/b/","Adult ₪37","Adult ₪50"]'));
});

test("partial data overrides require an actual mapped render boundary", () => {
  const graph = inventory(shared, shared);
  const sources = {
    [shared]: 'export const guide = { adult: "Adult ₪37" };',
    [dataRegistry]: emptyRegistry,
  };
  assert.throws(
    () => planTextChanges(base, graph, sources, [change]),
    /no supported data text render boundary/,
  );
});

test("the full rendered comparison still rejects an unintended same-page occurrence", () => {
  const graph = inventory(shared, shared);
  for (const page of graph.pages) page.files.push(dataRegistry);
  const index = structuredClone(base);
  index.pages["/a/"].push(["Adult ₪37", "p", "main"]);
  const sources = {
    [shared]: 'export const guide = { adult: "Adult ₪37" };',
    [dataRegistry]: emptyRegistry,
  };
  const plan = planTextChanges(index, graph, sources, [change]);
  const actual = structuredClone(plan.expected);
  actual["/a/"][1][0] = "Adult ₪40";
  assert.throws(() => verifyTextChanges(plan, { pages: actual }), /Unexpected rendered text/);
});
