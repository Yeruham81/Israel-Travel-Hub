import assert from "node:assert/strict";
import { test } from "node:test";
import {
  mirrorUrl,
  nextSnapshot,
  officialUrl,
  resolveRates,
} from "./refresh-public-exchange-rates.mjs";

const now = new Date("2026-11-29T20:00:00Z");
const official = {
  exchangeRates: ["USD", "EUR"].map((key, index) => ({
    key,
    unit: 1,
    currentExchangeRate: [3.293, 3.6092][index],
    lastUpdate: "2026-11-27T12:00:00Z",
  })),
};
const mirror = {
  status: "cached",
  rates: {
    sourceId: "fx-bank-of-israel",
    publishedAt: "2026-11-27",
    checkedAt: "2026-11-27T19:22:51.122Z",
    ilsPerUnit: { USD: 3.293, EUR: 3.6092 },
  },
};
const reset = () => new TypeError("fetch failed", { cause: { code: "ECONNRESET" } });
const json = (body) => Response.json(body);

function fixture(responses) {
  const calls = [];
  const waits = [];
  const options = {
    now,
    logger: { log() {}, warn() {} },
    pause: async (ms) => {
      waits.push(ms);
    },
    fetchImpl: async (url) => {
      calls.push(url);
      assert(responses.length, "Unexpected fetch");
      const result = responses.shift();
      if (result instanceof Error) throw result;
      return result;
    },
  };
  return { options, calls, waits };
}

test("retries transient official failures before falling back", async () => {
  const { options, calls, waits } = fixture([
    reset(),
    new Response("", { status: 503 }),
    json(official),
  ]);
  const result = await resolveRates(options);
  assert.deepEqual(calls, [officialUrl, officialUrl, officialUrl]);
  assert.deepEqual(waits, [2000, 5000]);
  assert.equal(result.status, "fresh");
  assert.equal(result.rates.publishedAt, "2026-11-27");
});

test("uses canonical production mirror after exhausted official retries", async () => {
  const { options, calls, waits } = fixture([reset(), reset(), reset(), reset(), json(mirror)]);
  const result = await resolveRates(options);
  assert.deepEqual(calls, [officialUrl, officialUrl, officialUrl, mirrorUrl, mirrorUrl]);
  assert.deepEqual(waits, [2000, 5000, 2000]);
  assert.equal(mirrorUrl, "https://www.israel-taxi.com/api/exchange-rates/");
  assert.equal(result.status, "cached");
  assert.equal(result.rates.checkedAt, mirror.rates.checkedAt);
});

test("rejects invalid sources and does not retry invalid payloads or permanent HTTP errors", async () => {
  const { options, calls, waits } = fixture([
    new Response("", { status: 404 }),
    json({ ...mirror, rates: { ...mirror.rates, publishedAt: "2026-10-27" } }),
  ]);
  await assert.rejects(resolveRates(options), /No verified FX source available/);
  assert.deepEqual(calls, [officialUrl, mirrorUrl]);
  assert.deepEqual(waits, []);
});

test("honors short Retry-After, avoids repeated requests during longer rate limits", async () => {
  const short = fixture([
    new Response("", { status: 429, headers: { "Retry-After": "9" } }),
    json(official),
  ]);
  await resolveRates(short.options);
  assert.deepEqual(short.waits, [9000]);
  const long = fixture([
    new Response("", { status: 429, headers: { "Retry-After": "60" } }),
    json(mirror),
  ]);
  await resolveRates(long.options);
  assert.deepEqual(long.calls, [officialUrl, mirrorUrl]);
  assert.deepEqual(long.waits, []);
});

test("mirror-only mode contacts only the canonical API", async () => {
  const { options, calls } = fixture([json(mirror)]);
  await resolveRates({ ...options, mirrorOnly: true });
  assert.deepEqual(calls, [mirrorUrl]);
});

test("unchanged publications are not rewritten and newer snapshots cannot regress", () => {
  assert.equal(nextSnapshot(mirror, mirror), null);
  assert.throws(
    () => nextSnapshot({ rates: { publishedAt: "2026-11-28" } }, mirror),
    /Refusing to overwrite a newer publication/,
  );
  assert.deepEqual(nextSnapshot(null, mirror), mirror);
});
