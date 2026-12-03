#!/usr/bin/env node
/**
 * Transitional reviewed export tool. Updates ONLY the shared fare registry.
 * A normal validated GitHub deployment is still required to publish.
 */
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const registryPath = path.resolve(root, "admin-app/private/src/airport-fares.json");
export const routeIds = [
  "tel-aviv",
  "jerusalem",
  "haifa",
  "dead-sea",
  "raanana",
  "herzliya",
  "netanya",
  "ashdod",
  "caesarea",
  "nazareth",
  "eilat",
];

export function readFares(source) {
  const data = JSON.parse(source);
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new Error("Invalid airport fare registry.");
  }
  const keys = [...source.matchAll(/"([^"\\]+)"\s*:/g)].map((match) => match[1]);
  if (
    keys.length !== routeIds.length ||
    new Set(keys).size !== keys.length ||
    Object.keys(data).length !== routeIds.length ||
    routeIds.some((id) => !Object.hasOwn(data, id))
  ) {
    throw new Error("Invalid or duplicate airport fare registry route.");
  }
  for (const id of routeIds) {
    if (!Number.isInteger(data[id]) || data[id] < 100 || data[id] > 15000) {
      throw new Error("Invalid airport fare registry amount.");
    }
  }
  return new Map(routeIds.map((id) => [id, data[id]]));
}

export function planApprovedChanges(payload, registrySource) {
  const published = readFares(registrySource);
  if (
    !payload ||
    payload.format !== "ith-admin-airport-starting-fares-v1" ||
    !Array.isArray(payload.records)
  ) {
    throw new Error("Unrecognized approved starting-fare export format.");
  }
  if (payload.records.length < 1 || payload.records.length > routeIds.length) {
    throw new Error("Approved export must contain between 1 and 11 rows.");
  }
  const changes = new Map();
  for (const item of payload.records) {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      throw new Error("Invalid fare record.");
    }
    if (Object.keys(item).sort().join(",") !== "amount,baseline_amount,basis,currency,route_id") {
      throw new Error("Unexpected field in approved fare record.");
    }
    const { route_id: id, baseline_amount: baseline, amount, currency, basis } = item;
    if (typeof id !== "string" || !published.has(id) || changes.has(id)) {
      throw new Error("Unrecognized or duplicate route.");
    }
    if (currency !== "ILS" || basis !== "per_vehicle") {
      throw new Error("Currency and price basis are not editable.");
    }
    if (!Number.isInteger(amount) || amount < 100 || amount > 15000) {
      throw new Error("Amount must be a whole number from 100–15000 NIS.");
    }
    if (!Number.isInteger(baseline) || published.get(id) !== baseline) {
      throw new Error("Stale current website amount. Review the latest site prices first.");
    }
    if (amount === baseline) throw new Error("Unchanged amount.");
    changes.set(id, amount);
  }
  const next = new Map(published);
  for (const [id, value] of changes) next.set(id, value);
  const newRegistry = JSON.stringify(Object.fromEntries(next), null, 2) + "\n";
  readFares(newRegistry);
  return { changes, newRegistry, published };
}

async function main() {
  const [input, flag] = process.argv.slice(2);
  if (!input || (flag !== undefined && flag !== "--apply")) {
    throw new Error(
      "Usage: node scripts/admin/apply-approved-fares.mjs <approved-export.json> [--apply]",
    );
  }
  const [source, registry] = await Promise.all([
    fs.readFile(path.resolve(input), "utf8"),
    fs.readFile(registryPath, "utf8"),
  ]);
  const result = planApprovedChanges(JSON.parse(source), registry);
  for (const [id, amount] of result.changes) {
    console.log(id + ": ₪" + result.published.get(id) + " → ₪" + amount);
  }
  if (flag === "--apply") {
    await fs.writeFile(registryPath, result.newRegistry, "utf8");
    console.log("Canonical fare registry updated. Run CI and deploy before claiming publication.");
  } else {
    console.log("DRY RUN ONLY. No files changed.");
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
