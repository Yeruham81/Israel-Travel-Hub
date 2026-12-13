import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { buildContentHistory, validReceipt } from "./content-history.mjs";

test("history includes only valid receipts from the deployed checkout", async () => {
  const root = await mkdtemp(path.join(tmpdir(), "content-history-"));
  const commit = "a".repeat(40);
  const draftCommit = "b".repeat(40);
  const receipt = {
    version: 1,
    baseCommit: commit,
    draftCommit,
    recordedAt: "2026-12-13T10:00:00.000Z",
    changes: [{ page: "/a/", before: "Old", after: "New", tag: "p", region: "main" }],
  };
  try {
    assert.deepEqual(await buildContentHistory(root, commit), {
      version: 1,
      commit,
      truncated: false,
      records: [],
    });
    const directory = path.join(root, "content-history");
    await mkdir(directory);
    await writeFile(path.join(directory, draftCommit + ".json"), JSON.stringify(receipt));
    assert.deepEqual((await buildContentHistory(root, commit)).records, [receipt]);
    assert.equal(validReceipt(receipt, "c".repeat(40) + ".json"), false);
    assert.equal(validReceipt({ ...receipt, changes: [] }, draftCommit + ".json"), false);
    await writeFile(path.join(directory, "bad.json"), "{}");
    await assert.rejects(buildContentHistory(root, commit), /Unexpected history file/);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
