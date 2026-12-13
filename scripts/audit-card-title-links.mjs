import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { JSDOM } from "jsdom";

const root = process.argv[2] || ".output/public";
const output = process.argv[3] || "card-title-link-inventory.json";
const origin = "https://www.israel-taxi.com";
const normalize = (text) => (text || "").replace(/\s+/g, " ").trim();

const xml = new JSDOM(readFileSync(join(root, "sitemap.xml"), "utf8"), {
  contentType: "text/xml",
});
const paths = [...xml.window.document.getElementsByTagName("loc")].map(
  (loc) => new URL(loc.textContent).pathname,
);
xml.window.close();
assert(paths.length >= 50, "Incomplete sitemap");
assert.equal(new Set(paths).size, paths.length, "Duplicate sitemap paths");

const pages = [];
for (const page of paths) {
  const file = join(root, page === "/" ? "index.html" : page.slice(1) + "index.html");
  const dom = new JSDOM(readFileSync(file, "utf8"));
  try {
    const doc = dom.window.document;
    const main = doc.querySelector("#main") || doc.querySelector("main") || doc.body;
    const links = [];
    for (const [index, link] of [...main.querySelectorAll("a[href]")].entries()) {
      const href = link.getAttribute("href");
      const text = normalize(link.textContent);
      const className = link.getAttribute("class") || "";
      const titleNode = link.querySelector(
        "h1, h2, h3, h4, h5, h6, [data-editorial-card-title], strong, .font-semibold, .font-bold",
      );
      const title = normalize(titleNode?.textContent);
      const hasImage = Boolean(link.querySelector("img, picture"));
      const hasDescription = Boolean(link.querySelector("p, dl"));
      const hasHeading = Boolean(link.querySelector("h1, h2, h3, h4, h5, h6"));
      const cardClass = /(?:editorial-card-link|photo-card|rounded|shadow|border)/.test(className);
      const layoutClass = /(?:^|\s)(?:flex|grid|block|inline-flex|inline-grid)(?:\s|$)/.test(
        className,
      );
      const moreThanTitle = Boolean(title && title !== text && text.includes(title));
      const hasExtraContent = hasImage || hasDescription || moreThanTitle;
      const isStretched = link.hasAttribute("data-card-title-link");
      const cardLike = cardClass && (layoutClass || hasHeading || hasImage);
      const nestedControls = link.querySelectorAll(
        "button, input, select, textarea, [role=button], a",
      ).length;
      let scope = "other";
      try {
        const target = new URL(href, origin + page);
        if (/^https?:$/.test(target.protocol)) {
          scope =
            target.origin === origin || target.hostname === "israel-taxi.com"
              ? "internal"
              : "external";
        }
      } catch {
        // Retain malformed hrefs in the inventory instead of silently dropping them.
      }
      let classification = "ordinary";
      if (isStretched) classification = "existing-title-link";
      else if (cardLike && title && hasExtraContent) classification = "candidate";
      else if (
        hasHeading ||
        (hasImage && text) ||
        (cardLike && (hasDescription || text.length >= 40)) ||
        (moreThanTitle && text.length >= 40)
      ) {
        classification = "review";
      }
      links.push({
        index,
        href,
        scope,
        classification,
        title,
        text,
        className,
        hasImage,
        hasDescription,
        hasHeading,
        nestedControls,
        ariaLabel: link.getAttribute("aria-label"),
        target: link.getAttribute("target"),
        rel: link.getAttribute("rel"),
        testId: link.closest("[data-testid]")?.getAttribute("data-testid") || null,
        section: link.closest("section[id]")?.id || null,
      });
    }
    const counts = {};
    for (const link of links) {
      counts[link.classification] = (counts[link.classification] || 0) + 1;
    }
    pages.push({ page, counts, links });
    console.log(
      "[title-link-inventory] PAGE " +
        JSON.stringify({
          page,
          counts,
          candidates: links
            .filter((link) => link.classification === "candidate")
            .map(({ index, href, title, scope, testId, section }) => ({
              index,
              href,
              title,
              scope,
              testId,
              section,
            })),
        }),
    );
  } finally {
    dom.window.close();
  }
}

const totals = { pages: pages.length, links: 0, classifications: {}, candidateScopes: {} };
for (const page of pages) {
  totals.links += page.links.length;
  for (const link of page.links) {
    const key = link.classification;
    totals.classifications[key] = (totals.classifications[key] || 0) + 1;
    if (key === "candidate") {
      totals.candidateScopes[link.scope] = (totals.candidateScopes[link.scope] || 0) + 1;
    }
  }
}
writeFileSync(output, JSON.stringify({ totals, pages }, null, 2) + "\n");
console.log("[title-link-inventory] TOTAL " + JSON.stringify(totals));
