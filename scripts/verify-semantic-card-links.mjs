import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { JSDOM } from "jsdom";
import { pathToFileURL } from "node:url";

export function verifySemanticCardLinks({ root, paths, origin }) {
  let count = 0;
  for (const page of paths) {
    const file = join(root, page === "/" ? "index.html" : page.slice(1) + "index.html");
    const html = readFileSync(file, "utf8");
    if (!html.includes("data-stretched-card") && page !== "/travel-blog/") continue;
    const dom = new JSDOM(html);
    try {
      const doc = dom.window.document;
      for (const card of doc.querySelectorAll("[data-stretched-card]")) {
        const links = card.querySelectorAll("a[href]");
        assert.equal(links.length, 1, "Stretched card must have one destination: " + page);
        const link = links[0];
        assert(link.hasAttribute("data-card-title-link"), "Missing title link: " + page);
        assert(link.textContent.trim(), "Empty title link: " + page);
        assert(!link.querySelector("img, picture, p"), "Non-title content in link: " + page);
        assert(!card.querySelector("button, input, select, textarea"), "Interactive card: " + page);
        assert(card.classList.contains("stretched-card"), "Missing hit area: " + page);
        assert(link.classList.contains("stretched-card-link"), "Missing overlay: " + page);
        count++;
      }
      if (page === "/travel-blog/") {
        const canonical = doc.querySelector('link[rel="canonical"]');
        assert.equal(canonical?.getAttribute("href"), origin + page);
        const filters = doc.querySelectorAll('nav[aria-label="Filter guides by topic"] a[href]');
        const topics = new Set();
        for (const filter of filters) {
          const url = new URL(filter.getAttribute("href"), origin);
          assert.equal(url.pathname, page);
          const topic = url.searchParams.get("topic");
          if (topic) topics.add(topic);
        }
        assert.equal(topics.size, 9, "All nine guide filters must remain available");
        assert(
          [...paths].every((path) => !path.includes("?")),
          "Filtered URL in sitemap",
        );
        console.log("Guide filter links and base canonical verified (static HTML).");
      }
    } finally {
      dom.window.close();
    }
  }
  assert(count > 0, "No stretched cards found");
  console.log("Semantic card links verified: " + count);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [root, origin, ...paths] = process.argv.slice(2);
  assert(root && origin && paths.length, "Pass export root, canonical origin and sitemap paths");
  assert.equal(new Set(paths).size, paths.length, "Duplicate sitemap path");
  verifySemanticCardLinks({ root, origin, paths });
}
