import test from "node:test";
import assert from "node:assert/strict";
import {
  inspectFareHtml,
  compareFareProbe,
  verifyPublicFares,
} from "./verify-airport-fare-html.mjs";

const old = new Map([["jerusalem", 550]]);
const changed = new Map([["jerusalem", 13701]]);
const page = "/airport-transfers/jerusalem/";
const html = (amount, other = "₪25", meta = "Taxi information", schema = 25) =>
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
  "</p></body></html>";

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

test("public verification checks all nine URLs, retries stale HTML and rejects persistent mismatches", async () => {
  const amounts = new Map([
    ["jerusalem", 550],
    ["tel-aviv", 500],
    ["haifa", 700],
    ["dead-sea", 800],
  ]);
  const calls = [];
  const response = (body) =>
    new Response("<html><body>" + body + "</body></html>", {
      headers: { "content-type": "text/html" },
    });
  const marked = (id, amount) => '<div data-airport-fare="' + id + '">₪' + amount + "</div>";
  const fake = async (url, options) => {
    assert.equal(url.search, "");
    assert.equal(options.redirect, "error");
    calls.push(url.pathname);
    if (url.pathname === "/airport-transfers/")
      return response([...amounts].map(([id, amount]) => marked(id, amount)).join(""));
    const id = [...amounts.keys()].find((id) =>
      url.pathname.endsWith((id === "dead-sea" ? "ein-bokek" : id) + "/"),
    );
    const stale = url.pathname === page && calls.filter((p) => p === page).length === 1;
    return response(marked(id, stale ? 551 : amounts.get(id)));
  };
  await verifyPublicFares("https://example.com", amounts, { fetcher: fake, pause: async () => {} });
  assert.equal(new Set(calls).size, 9);
  assert.equal(calls.length, 10);
  await assert.rejects(
    verifyPublicFares("https://example.com", amounts, {
      fetcher: async () => response("stale"),
      attempts: 1,
    }),
    /Public fares not verified/,
  );
});
