import { readFile, readdir } from "node:fs/promises";
import path from "node:path";

export function validReceipt(receipt, name) {
  return (
    receipt?.version === 1 &&
    /^[a-f0-9]{40}$/.test(receipt.baseCommit) &&
    /^[a-f0-9]{40}$/.test(receipt.draftCommit) &&
    name === receipt.draftCommit + ".json" &&
    typeof receipt.recordedAt === "string" &&
    /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(receipt.recordedAt) &&
    Array.isArray(receipt.changes) &&
    receipt.changes.length > 0 &&
    receipt.changes.length <= 200 &&
    receipt.changes.every(
      (row) =>
        typeof row.page === "string" &&
        /^\/(?:[A-Za-z0-9_-]+\/)*$/.test(row.page) &&
        typeof row.before === "string" &&
        typeof row.after === "string" &&
        row.before.length > 0 &&
        row.after.length > 0 &&
        row.before !== row.after &&
        /^[a-z][a-z0-9-]*$/.test(row.tag) &&
        ["main", "shared"].includes(row.region),
    )
  );
}

export async function buildContentHistory(root, commit) {
  if (!/^[a-f0-9]{40}$/.test(commit)) throw new Error("Invalid deployed commit");
  const directory = path.join(root, "content-history");
  let names;
  try {
    names = await readdir(directory, { withFileTypes: true });
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    names = [];
  }
  const records = [];
  for (const file of names) {
    if (!file.isFile() || !/^[a-f0-9]{40}\.json$/.test(file.name)) {
      throw new Error("Unexpected history file");
    }
    const raw = await readFile(path.join(directory, file.name), "utf8");
    if (Buffer.byteLength(raw) > 4_000_000) throw new Error("History receipt too large");
    const receipt = JSON.parse(raw);
    if (!validReceipt(receipt, file.name)) throw new Error("Invalid history receipt");
    records.push(receipt);
  }
  records.sort(
    (a, b) =>
      b.recordedAt.localeCompare(a.recordedAt) || a.draftCommit.localeCompare(b.draftCommit),
  );
  const recent = [];
  let bytes = 0;
  for (const record of records) {
    bytes += Buffer.byteLength(JSON.stringify(record)) + 1;
    if (bytes > 7_500_000 || recent.length >= 1000) break;
    recent.push(record);
  }
  return { version: 1, commit, truncated: recent.length < records.length, records: recent };
}

if (process.argv[1] && path.basename(process.argv[1]) === "content-history.mjs") {
  console.log(JSON.stringify(await buildContentHistory(process.cwd(), process.argv[2])));
}
