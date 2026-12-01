import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { planApprovedChanges, readFares } from "./apply-approved-fares.mjs";

const website = fs.readFileSync(
  new URL("../../src/data/transport-basics.ts", import.meta.url),
  "utf8",
);
const admin = fs.readFileSync(
  new URL("../../admin-app/private/src/PriceRegistry.php", import.meta.url),
  "utf8",
);
const one = {
  route_id: "jerusalem",
  baseline_amount: 550,
  amount: 600,
  currency: "ILS",
  basis: "per_vehicle",
};
const payload = (rows) => ({
  format: "ith-admin-airport-starting-fares-v1",
  generated_at: "2026-12-01T00:00:00Z",
  records: rows,
});

test("source allowlist mirrors current site and edits only exact numeric values", () => {
  const result = planApprovedChanges(payload([one]), website, admin);
  assert.equal(result.changes.size, 1);
  assert.ok(result.newWebsite.includes('["jerusalem", "Jerusalem", 600, true]'));
  assert.ok(result.newAdmin.includes("'jerusalem' => ['label' => 'Jerusalem', 'amount' => 600,"));
  assert.ok(result.newWebsite.includes('["tel-aviv", "Tel Aviv & Jaffa", 330, true]'));
  assert.equal(
    result.newWebsite.replace(
      '["jerusalem", "Jerusalem", 600, true]',
      '["jerusalem", "Jerusalem", 550, true]',
    ),
    website,
  );
  assert.equal(
    result.newAdmin.replace(
      "'jerusalem' => ['label' => 'Jerusalem', 'amount' => 600,",
      "'jerusalem' => ['label' => 'Jerusalem', 'amount' => 550,",
    ),
    admin,
  );
});
test("rejects stale baseline from a previous published price", () => {
  assert.throws(
    () => planApprovedChanges(payload([{ ...one, baseline_amount: 540 }]), website, admin),
    /Stale current website/,
  );
});
test("rejects unknown route and prohibited currency changes", () => {
  assert.throws(
    () => planApprovedChanges(payload([{ ...one, route_id: "unknown" }]), website, admin),
    /Unrecognized/,
  );
  assert.throws(
    () => planApprovedChanges(payload([{ ...one, currency: "USD" }]), website, admin),
    /not editable/,
  );
  assert.throws(
    () => planApprovedChanges(payload([{ ...one, basis: "per_person" }]), website, admin),
    /not editable/,
  );
});
test("rejects fake fields, fractions, and pricing outside the allowlist", () => {
  assert.throws(
    () => planApprovedChanges(payload([{ ...one, injected_html: "<script>" }]), website, admin),
    /Unexpected field/,
  );
  assert.throws(
    () => planApprovedChanges(payload([{ ...one, amount: 612.5 }]), website, admin),
    /whole number/,
  );
  assert.throws(
    () => planApprovedChanges(payload([{ ...one, amount: -1 }]), website, admin),
    /whole number/,
  );
  assert.throws(
    () => planApprovedChanges(payload([{ ...one, amount: 15001 }]), website, admin),
    /whole number/,
  );
  assert.throws(
    () => planApprovedChanges(payload([{ ...one, amount: 550 }]), website, admin),
    /Unchanged amount/,
  );
});
test("rejects duplicated route keys", () => {
  assert.throws(() => planApprovedChanges(payload([one, one]), website, admin), /duplicate route/);
});
test("rejects accidental drift between the current website and admin registry", () => {
  assert.throws(
    () =>
      planApprovedChanges(
        payload([one]),
        website.replace(
          '["jerusalem", "Jerusalem", 550, true]',
          '["jerusalem", "Jerusalem", 560, true]',
        ),
        admin,
      ),
    /differ/,
  );
});
