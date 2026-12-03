import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { readFares, routeIds } from "./fare-registry.mjs";

const registry = fs.readFileSync(
  new URL("../../admin-app/private/src/airport-fares.json", import.meta.url),
  "utf8",
);

test("canonical registry contains exactly eleven allowed routes and valid amounts", () => {
  assert.deepEqual([...readFares(registry).keys()], routeIds);
});

test("rejects missing, duplicate and unknown routes", () => {
  assert.throws(() => readFares(registry.replace("{", '{"jerusalem":550,')), /duplicate/);
  const invalid = JSON.parse(registry);
  delete invalid.jerusalem;
  assert.throws(() => readFares(JSON.stringify(invalid)), /registry route/);
  invalid.unknown = 550;
  assert.throws(() => readFares(JSON.stringify(invalid)), /registry route/);
});

test("rejects fractional, out-of-range and nonnumeric amounts", () => {
  for (const amount of [99, 15001, 612.5, -1, "550", null]) {
    const invalid = { ...JSON.parse(registry), jerusalem: amount };
    assert.throws(() => readFares(JSON.stringify(invalid)), /registry amount/);
  }
});
