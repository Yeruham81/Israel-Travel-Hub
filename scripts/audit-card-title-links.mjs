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

// Source locations verified against MAIN. Identical test IDs can belong to
// different renderers, so section context is retained as part of the mapping.
function sourceHint(testId, section) {
  if (testId === "stay-local-photo-grid") return "src/components/StayTripLinks.tsx";
  if (testId === "stay-trip-photo-grid") {
    return section === "trip-planning"
      ? "src/components/StayTripLinks.tsx"
      : "src/components/Guide.tsx (RelatedLinks)";
  }
  const sources = {
    "attraction-trip-planning": "src/components/AttractionDestinationPage.tsx",
    "icon-trip-planning-links": "src/components/IconTripPlanningLinks.tsx",
    "related-neighborhood-grid": "src/components/NeighborhoodStayPage.tsx",
    "neighborhood-card": "src/components/JerusalemStayHub.tsx or TelAvivStayHub.tsx",
    "stay-category-card": "src/components/StayGuideParts.tsx",
    "airport-related-guides": "src/components/AirportJourneyPage.tsx",
    "airport-taxi-destination-cards": "src/components/AirportTaxiDestinationCards.tsx",
    "attraction-card": "src/routes/attractions.index.tsx",
    "hotel-style-card": "src/routes/accommodation.index.tsx",
    "accommodation-area-guide-card": "src/routes/accommodation.index.tsx",
    "author-card": "src/components/AuthorCard.tsx",
    "contact-tripadvisor-reviews": "src/components/HomeContactForm.tsx",
  };
  if (Object.hasOwn(sources, testId)) return sources[testId];
  if (testId?.startsWith("service-layout-")) return "src/routes/index.tsx";
  if (section === "tour-local" || section === "tour-planning") {
    return "src/components/TourCategoryPage.tsx";
  }
  if (section === "shore-local") return "src/components/PortPage.tsx";
  return null;
}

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
      // Review-platform actions are buttons/CTAs, not editorial cards.
      // Keep them visible in a separate category, including all original hrefs.
      const reviewAction =
        href ===
          "https://www.tripadvisor.com/Attraction_Review-g293984-d14803612-Reviews-Moshe_Barak-Tel_Aviv_Tel_Aviv_District.html" &&
        /^(TripAdvisor|Read all (?:my )?TripAdvisor reviews)$/.test(title);
      if (isStretched) classification = "existing-title-link";
      else if (reviewAction) classification = "review-platform-action";
      else if (cardLike && title && hasExtraContent) classification = "candidate";
      else if (
        hasHeading ||
        (hasImage && text) ||
        (cardLike && (hasDescription || text.length >= 40)) ||
        (moreThanTitle && text.length >= 40)
      ) {
        classification = "review";
      }
      const testId = link.closest("[data-testid]")?.getAttribute("data-testid") || null;
      const section = link.closest("section[id]")?.id || null;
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
        testId,
        section,
        sourceHint: sourceHint(testId, section),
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
const grouped = new Map();
for (const page of pages) {
  for (const link of page.links) {
    if (!["candidate", "review", "review-platform-action"].includes(link.classification)) continue;
    const key = JSON.stringify([
      link.classification,
      link.scope,
      link.sourceHint,
      link.testId,
      link.section,
    ]);
    if (!grouped.has(key)) {
      grouped.set(key, {
        classification: link.classification,
        scope: link.scope,
        sourceHint: link.sourceHint,
        testId: link.testId,
        section: link.section,
        count: 0,
        pages: new Set(),
        examples: [],
      });
    }
    const group = grouped.get(key);
    group.count++;
    group.pages.add(page.page);
    if (group.examples.length < 3) {
      group.examples.push({ page: page.page, href: link.href, title: link.title });
    }
  }
}
const groups = [...grouped.values()]
  .map((group) => ({ ...group, pages: [...group.pages].sort() }))
  .sort((a, b) => b.count - a.count);
for (const group of groups) {
  console.log(
    "[title-link-inventory] GROUP " +
      JSON.stringify({ ...group, pages: group.pages.length }),
  );
}
writeFileSync(output, JSON.stringify({ totals, groups, pages }, null, 2) + "\n");
console.log("[title-link-inventory] TOTAL " + JSON.stringify(totals));
