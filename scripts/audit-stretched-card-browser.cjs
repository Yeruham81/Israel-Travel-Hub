const assert = require("node:assert/strict");
const { chromium } = require("playwright");

const base = process.env.CARD_AUDIT_URL || "http://127.0.0.1:4173";
const canonical = "https://www.israel-taxi.com/travel-blog/";
const cardSelector = "[data-stretched-card]";
const titleSelector = "[data-card-title-link]";
const topicSelector = 'nav[aria-label="Filter guides by topic"] a[href]';
const guideSelector = '[data-testid="guide-directory-card"]';

async function main() {
  const browser = await chromium.launch({ headless: true });
  try {
    for (const viewport of [
      { width: 1365, height: 900 },
      { width: 390, height: 844 },
    ]) {
      const context = await browser.newContext({ viewport });
      await context.route("**/*", (route) => {
        const url = new URL(route.request().url());
        if (url.origin === base || !/^https?:$/.test(url.protocol)) return route.continue();
        return route.abort();
      });
      const page = await context.newPage();
      page.setDefaultTimeout(15000);
      await page.goto(base + "/", { waitUntil: "domcontentloaded" });
      await page.getByRole("button", { name: "Accept essential", exact: true }).click();
      await page.getByRole("dialog", { name: "Cookie settings" }).waitFor({ state: "hidden" });
      for (const path of ["/", "/travel-blog/"]) {
        await page.goto(base + path, { waitUntil: "networkidle" });
        const cards = page.locator(cardSelector);
        assert((await cards.count()) > 0, "No stretched cards: " + path);
        for (const card of await cards.all()) {
          const link = card.locator(titleSelector);
          assert.equal(await link.count(), 1, "Card needs one title link");
          for (const selector of ["img", "p", ".line-clamp-2"]) {
            const element = card.locator(selector).first();
            if (!(await element.count()) || !(await element.isVisible())) continue;
            await element.scrollIntoViewIfNeeded();
            const hit = await element.evaluate((node, title) => {
              const rect = node.getBoundingClientRect();
              const x = Math.min(innerWidth - 2, Math.max(2, rect.left + rect.width / 2));
              const y = Math.min(innerHeight - 2, Math.max(2, rect.top + rect.height / 2));
              const target = document.elementFromPoint(x, y);
              return (
                target?.closest("a") === node.closest("[data-stretched-card]").querySelector(title)
              );
            }, titleSelector);
            assert(
              hit,
              "Image or description misses card link: " + (await link.getAttribute("href")),
            );
          }
        }
        console.log("[card-browser] Hit areas verified " + viewport.width + " " + path);
        const sample = cards.first();
        const title = sample.locator(titleSelector);
        const href = await title.getAttribute("href");
        await title.focus();
        assert(
          await title.evaluate((node) => node === document.activeElement),
          "Title link is not focusable",
        );
        await title.press("Enter");
        await page.waitForURL((url) => url.pathname === new URL(href, base).pathname);
        console.log("[card-browser] Keyboard navigation verified " + viewport.width + " " + path);
      }

      await page.goto(base + "/travel-blog/", { waitUntil: "networkidle" });
      const topics = await page
        .locator(topicSelector)
        .evaluateAll((links) =>
          links.map((link) => new URL(link.href).searchParams.get("topic")).filter(Boolean),
        );
      assert.equal(new Set(topics).size, 9);
      const expected = await page.locator(guideSelector).evaluateAll((cards) =>
        cards.map((card) => ({
          href: card.querySelector("[data-card-title-link]").getAttribute("href"),
          topics: [...card.querySelectorAll('ul[aria-label="Guide topics"] a')].map((link) =>
            new URL(link.href).searchParams.get("topic"),
          ),
        })),
      );
      assert(expected.length > 0);
      for (const topic of topics) {
        const matching = expected.filter((card) => card.topics.includes(topic));
        assert(matching.length > 0, "No guide for " + topic);
        await page.goto(base + "/travel-blog/?topic=" + topic, { waitUntil: "networkidle" });
        await page.waitForFunction(
          ({ count, selector }) => document.querySelectorAll(selector).length === count,
          { count: matching.length, selector: guideSelector },
        );
        const actual = await page
          .locator(guideSelector + " " + titleSelector)
          .evaluateAll((links) => links.map((link) => link.getAttribute("href")).sort());
        assert.deepEqual(actual, matching.map((card) => card.href).sort(), topic);
        assert.equal(await page.locator('link[rel="canonical"]').getAttribute("href"), canonical);
        console.log("[card-browser] Direct topic " + topic + " guides=" + actual.length);
      }
      await page.goto(base + "/travel-blog/", { waitUntil: "networkidle" });
      const chip = page.locator(guideSelector + ' ul[aria-label="Guide topics"] a').first();
      const chipHref = await chip.getAttribute("href");
      await chip.click();
      const selected = new URL(chipHref, base).searchParams.get("topic");
      await page.waitForURL((url) => url.searchParams.get("topic") === selected);
      await page.waitForFunction(
        ({ count, selector }) => document.querySelectorAll(selector).length === count,
        {
          count: expected.filter((card) => card.topics.includes(selected)).length,
          selector: guideSelector,
        },
      );
      assert.equal(await page.locator('link[rel="canonical"]').getAttribute("href"), canonical);
      console.log("[card-browser] Independent topic chip verified " + viewport.width);
      await context.close();
    }
  } finally {
    await browser.close();
  }
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
