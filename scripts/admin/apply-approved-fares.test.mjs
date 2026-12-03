import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { planApprovedChanges, readFares, routeIds } from "./apply-approved-fares.mjs";

const registry = fs.readFileSync(
  new URL("../../admin-app/private/src/airport-fares.json", import.meta.url),
  "utf8",
);
const baseline = readFares(registry).get("jerusalem");
const one = {
  route_id: "jerusalem",
  baseline_amount: baseline,
  amount: baseline === 600 ? 650 : 600,
  currency: "ILS",
  basis: "per_vehicle",
};
const payload = (rows) => ({
  format: "ith-admin-airport-starting-fares-v1",
  records: rows,
});

test("canonical registry contains exactly eleven allowed routes and valid amounts", () => {
  assert.deepEqual([...readFares(registry).keys()], routeIds);
});

test("a price edit changes only the requested canonical value", () => {
  const result = planApprovedChanges(payload([one]), registry);
  const after = readFares(result.newRegistry);
  assert.equal(result.changes.size, 1);
  assert.equal(after.get("jerusalem"), one.amount);
  after.set("jerusalem", baseline);
  assert.deepEqual(after, readFares(registry));
});

test("rejects stale baseline", () => {
  assert.throws(
    () => planApprovedChanges(payload([{ ...one, baseline_amount: baseline + 1 }]), registry),
    /Stale current website/,
  );
});

test("rejects unknown routes, currency and basis changes", () => {
  assert.throws(
    () => planApprovedChanges(payload([{ ...one, route_id: "unknown" }]), registry),
    /Unrecognized/,
  );
  for (const change of [{ currency: "USD" }, { basis: "per_person" }]) {
    assert.throws(
      () => planApprovedChanges(payload([{ ...one, ...change }]), registry),
      /not editable/,
    );
  }
});

test("rejects unexpected fields, fractional, negative, oversized and unchanged prices", () => {
  assert.throws(
    () => planApprovedChanges(payload([{ ...one, injected_html: "<script>" }]), registry),
    /Unexpected field/,
  );
  for (const amount of [612.5, -1, 15001, "600"]) {
    assert.throws(
      () => planApprovedChanges(payload([{ ...one, amount }]), registry),
      /whole number/,
    );
  }
  assert.throws(
    () => planApprovedChanges(payload([{ ...one, amount: baseline }]), registry),
    /Unchanged amount/,
  );
});

test("rejects duplicated route edits and invalid registry contents", () => {
  assert.throws(() => planApprovedChanges(payload([one, one]), registry), /duplicate route/);
  assert.throws(() => readFares(registry.replace("{", '{"jerusalem":550,')), /duplicate/);
  const invalid = JSON.parse(registry);
  delete invalid.jerusalem;
  assert.throws(() => readFares(JSON.stringify(invalid)), /registry route/);
  invalid.jerusalem = "550";
  assert.throws(() => readFares(JSON.stringify(invalid)), /registry amount/);
});
