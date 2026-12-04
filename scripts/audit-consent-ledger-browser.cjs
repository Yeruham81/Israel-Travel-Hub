const assert = require("node:assert/strict");
const path = require("node:path");
const { chromium } = require("playwright");

const canonical = "https://www.israel-taxi.com";
const preview = "https://preview.invalid";
const endpoint = "/admin/consent.php";

async function bundleReceiptClient() {
  // Compile the actual client with production flags, but never contact production.
  process.env.VITE_CANONICAL_ORIGIN = canonical;
  process.env.VITE_INDEXABLE = "true";
  process.env.VITE_CONSENT_LEDGER_ENABLED = "true";
  const { build } = await import("vite");
  const result = await build({
    configFile: false,
    envFile: false,
    resolve: { alias: { "@": path.resolve("src") } },
    build: {
      lib: {
        entry: path.resolve("src/lib/consent-ledger.ts"),
        formats: ["es"],
        fileName: "consent-fixture",
      },
      write: false,
      minify: false,
      emptyOutDir: false,
    },
  });
  const outputs = (Array.isArray(result) ? result : [result]).flatMap((item) => item.output);
  const entries = outputs.filter((item) => item.type === "chunk" && item.isEntry);
  assert.equal(entries.length, 1, "One compiled consent entry");
  return entries[0].code;
}

async function main() {
  const code = await bundleReceiptClient();
  const browser = await chromium.launch({ headless: true });
  try {
    const context = await browser.newContext({ serviceWorkers: "block" });
    const requests = [];
    await context.route("**/*", async (route) => {
      const request = route.request();
      const url = new URL(request.url());
      // Every request is fulfilled or aborted locally; never continue to the network.
      if (![canonical, preview].includes(url.origin)) return route.abort();
      if (url.pathname === "/consent-fixture.js") {
        return route.fulfill({ contentType: "application/javascript", body: code });
      }
      if (url.pathname === endpoint) {
        requests.push({
          origin: url.origin,
          method: request.method(),
          headers: await request.allHeaders(),
          body: request.postDataJSON(),
        });
        return route.fulfill({
          status: requests.length === 1 ? 503 : 202,
          contentType: "application/json",
          body: JSON.stringify({ accepted: requests.length !== 1 }),
        });
      }
      return route.fulfill({
        contentType: "text/html",
        body: "<!doctype html><title>Isolated consent receipt test</title>",
      });
    });
    await context.addCookies([{ name: "fixture", value: "not-for-receipt", url: canonical }]);
    const page = await context.newPage();
    const choose = (action, previous = null) =>
      page.evaluate(
        async ({ action, previous }) => {
          const { recordConsentChoice } = await import("/consent-fixture.js");
          recordConsentChoice(
            { analytics: false, external: false, marketing: false, advertising: false },
            action,
            previous,
            false,
          );
        },
        { action, previous },
      );
    const waitForCount = async (count) => {
      for (let i = 0; i < 100 && requests.length < count; i++) await page.waitForTimeout(100);
      assert.equal(requests.length, count);
    };
    await page.goto(preview + "/car-rental/");
    await choose("essential_only");
    await page.waitForTimeout(400);
    assert.equal(requests.length, 0, "Preview remains blocked with production flags");

    await page.goto(canonical + "/car-rental/?email=private%40example.com#fragment");
    await page.waitForTimeout(400);
    assert.equal(requests.length, 0, "Navigation alone does not send a receipt");
    await choose("essential_only");
    await waitForCount(2);
    assert.deepEqual(requests[0].body, requests[1].body, "Retry reuses the exact receipt");
    for (const r of requests) {
      assert.equal(r.origin, canonical);
      assert.equal(r.method, "POST");
      assert.equal(r.headers.origin, canonical);
      assert.equal(r.headers.cookie, undefined, "Receipt omits cookies");
      assert(!JSON.stringify(r).includes("private%40example.com"), "No query-string disclosure");
      assert.equal(r.body.policyVersion, "2026-12-v1");
      assert.equal(r.body.sourcePath, "/car-rental/");
      assert.equal(r.body.action, "essential_only");
      assert.equal(r.body.eventType, "initial");
      assert.match(r.body.eventId, /^[0-9a-f-]{36}$/);
    }
    await choose("essential_only", {
      version: 2,
      expiresAt: Date.now() + 86400000,
      categories: { analytics: true, external: false, marketing: true, advertising: false },
    });
    await waitForCount(3);
    assert.equal(requests[2].body.eventType, "withdrawal");
    assert.equal(requests[2].body.revokedMask, 5);
    assert.notEqual(requests[2].body.eventId, requests[0].body.eventId);
    console.log(
      "PASS: isolated production-config browser receipt, origin, privacy, retry and withdrawal",
    );
  } finally {
    await browser.close();
  }
}
main().catch((error) => {
  console.error(error);
  process.exit(1);
});
