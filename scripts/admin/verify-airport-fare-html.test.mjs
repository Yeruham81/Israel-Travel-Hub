import test from "node:test";
import assert from "node:assert/strict";
import { inspectFareHtml, compareFareProbe } from "./verify-airport-fare-html.mjs";

const old = new Map([["jerusalem", 550]]);
const changed = new Map([["jerusalem", 13701]]);
const page = "/airport-transfers/jerusalem/";
const html = (amount, other = "₪25", meta = "Taxi information", schema = 25) => (
  '<html><head><meta name="description" content="' +
  meta +
  '"><script type="application/ld+json">{"price":' +
  schema +
  '}</script></head><body><div data-airport-fare="jerusalem">From ₪<!-- -->' +
  amount.toLocaleString("en-US") +
  '<span data-ils="' +
  amount +
  '">≈ $123</span></div><p>' +
  other +
  "</p></body></html>"
);

test("verifies rendered ILS text and FX basis, not just a marker", () => {
  assert.deepEqual(inspectFareHtml(html(550), page, old).marked, ["jerusalem"]);
  assert.throws(() => inspectFareHtml(html(551), page, old), /wrong visible ILS/);
  assert.throws(
    () => inspectFareHtml(html(550).replace('data-ils="550"', 'data-ils="330"'), page, old),
    /FX basis/,
  );
  assert.throws(() => inspectFareHtml(html(550), "/other/", old), /unexpected or missing/);
});

test("detects changes outside marked private fares in text, metadata and schema", () => {
  const baseline = { [page]: inspectFareHtml(html(550), page, old) };
  const probe = { [page]: inspectFareHtml(html(13701), page, changed) };
  compareFareProbe(baseline, probe);
  for (const variant of [
    html(13701, "₪26"),
    html(13701, "₪25", "Taxi from ILS 550"),
    html(13701, "₪25", "Taxi information", 26),
  ]) {
    assert.throws(
      () => compareFareProbe(baseline, { [page]: inspectFareHtml(variant, page, changed) }),
      /price outside registered/,
    );
  }
});
