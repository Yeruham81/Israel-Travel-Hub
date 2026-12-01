#!/usr/bin/env node
/**
 * Apply explicitly approved fare values to TWO source-controlled data registries,
 * never directly to Hostinger, Apache or visitor traffic.
 *
 * Dry run: node scripts/admin/apply-approved-fares.mjs admin-export.json
 * Apply:   node scripts/admin/apply-approved-fares.mjs admin-export.json --apply
 *
 * The normal site CI still validates the resulting diff before publication.
 */
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const websitePath = path.resolve(root, "src/data/transport-basics.ts");
const adminPath = path.resolve(root, "admin-app/private/src/PriceRegistry.php");
const websiteRegex = /^(\s*\["([a-z0-9-]+)",\s*"[^"]+",\s*)(\d+)(,\s*(?:true|false)\],?\s*)$/gm;
const adminRegex =
  /^(\s*'([a-z0-9-]+)'\s*=>\s*\['label'\s*=>\s*'[^']+',\s*'amount'\s*=>\s*)(\d+)(,\s*'path'.*)$/gm;

export function readFares(source, regex) {
  const result = new Map();
  for (const match of source.matchAll(regex)) {
    const id = match[2],
      amount = Number(match[3]);
    if (result.has(id)) throw new Error("Duplicate route ID: " + id);
    result.set(id, amount);
  }
  if (result.size !== 11)
    throw new Error(
      "Expected exactly 11 configured private airport transfer starting fares, got " + result.size,
    );
  return result;
}

export function planApprovedChanges(payload, websiteSource, adminSource) {
  const published = readFares(websiteSource, websiteRegex);
  const registry = readFares(adminSource, adminRegex);
  if (
    published.size !== registry.size ||
    [...published].some(([id, amount]) => registry.get(id) !== amount)
  ) {
    throw new Error(
      "The PHP allowlist and the current website prices differ. Reconcile before changing anything.",
    );
  }
  if (
    !payload ||
    payload.format !== "ith-admin-airport-starting-fares-v1" ||
    !Array.isArray(payload.records)
  ) {
    throw new Error("Unrecognized approved starting-fare export format.");
  }
  if (payload.records.length < 1 || payload.records.length > 11)
    throw new Error("Approved export must contain between 1 and 11 rows.");
  const changes = new Map();
  for (const item of payload.records) {
    if (!item || typeof item !== "object" || Array.isArray(item))
      throw new Error("Invalid fare record.");
    const keys = Object.keys(item).sort().join(",");
    if (keys !== "amount,baseline_amount,basis,currency,route_id")
      throw new Error("Unexpected field in approved fare record.");
    const { route_id: id, baseline_amount: baseline, amount, currency, basis } = item;
    if (typeof id !== "string" || !published.has(id) || changes.has(id))
      throw new Error("Unrecognized or duplicate route.");
    if (currency !== "ILS" || basis !== "per_vehicle")
      throw new Error("Currency and price basis are not editable.");
    if (!Number.isInteger(amount) || amount < 100 || amount > 15000)
      throw new Error("Amount must be a whole number from 100–15000 NIS.");
    if (!Number.isInteger(baseline) || published.get(id) !== baseline) {
      throw new Error(
        "Stale current website amount for " + id + ". Review the latest site prices first.",
      );
    }
    if (amount === baseline)
      throw new Error("Unchanged amount for " + id + ". Remove it from the approved export.");
    changes.set(id, amount);
  }
  const newWebsite = websiteSource.replace(websiteRegex, (line, prefix, id, amount, suffix) => {
    return prefix + (changes.has(id) ? changes.get(id) : amount) + suffix;
  });
  const newAdmin = adminSource.replace(adminRegex, (line, prefix, id, amount, suffix) => {
    return prefix + (changes.has(id) ? changes.get(id) : amount) + suffix;
  });
  const nextWebsite = readFares(newWebsite, websiteRegex);
  const nextAdmin = readFares(newAdmin, adminRegex);
  for (const [id, value] of changes) {
    if (nextWebsite.get(id) !== value || nextAdmin.get(id) !== value) {
      throw new Error("Data registry replacement failed for " + id);
    }
  }
  return { changes, newWebsite, newAdmin, published };
}

async function main() {
  const [input, flag] = process.argv.slice(2);
  if (!input || (flag !== undefined && flag !== "--apply")) {
    throw new Error(
      "Usage: node scripts/admin/apply-approved-fares.mjs <approved-export.json> [--apply]",
    );
  }
  const [source, website, admin] = await Promise.all([
    fs.readFile(path.resolve(input), "utf8"),
    fs.readFile(websitePath, "utf8"),
    fs.readFile(adminPath, "utf8"),
  ]);
  const payload = JSON.parse(source);
  const result = planApprovedChanges(payload, website, admin);
  for (const [id, amount] of result.changes) {
    console.log(id + ": ₪" + result.published.get(id) + " → ₪" + amount);
  }
  if (flag === "--apply") {
    // This modifies ONLY the two reviewed data source files in the current
    // working tree, and does not commit, merge or deploy. Review git diff.
    await fs.writeFile(websitePath, result.newWebsite, "utf8");
    await fs.writeFile(adminPath, result.newAdmin, "utf8");
    console.log(
      "Changes applied to source files. Review git diff, run CI, then use a reviewed PR to publish.",
    );
  } else {
    console.log(
      "DRY RUN ONLY. No files changed. Re-run with --apply in a reviewed GitHub workspace.",
    );
  }
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(
      "Fare export rejected: " + (err instanceof Error ? err.message : "Unknown error"),
    );
    process.exitCode = 1;
  });
}
