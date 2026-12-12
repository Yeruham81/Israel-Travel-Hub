import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { JSDOM } from "jsdom";

const root = process.argv[2] || ".output/public";
const output = process.argv[3] || "sitewide-card-links.json";
const origin = "https://www.israel-taxi.com";
const normalize = (value) => (value || "").replace(/\s+/g, " ").trim();

const xml = new JSDOM(readFileSync(join(root, "sitemap.xml"), "utf8"), {
  contentType: "text/xml",
});
const paths = [...xml.window.document.getElementsByTagName("loc")].map(
  (loc) => new URL(loc.textContent).pathname,
);
xml.window.close();
assert(paths.length >= 50, "Incomplete sitemap");
assert.equal(new Set(paths).size, paths.length, "Duplicate sitemap paths");
const known = new Set(paths);
const pages = [];
for (const page of paths) {
  const file = join(root, page === "/" ? "index.html" : page.slice(1) + "index.html");
  const dom = new JSDOM(readFileSync(file, "utf8"));
  try {
    const doc = dom.window.document;
    const main = doc.querySelector("#main") || doc.querySelector("main") || doc.body;
    const row = {
      page,
      internal: 0,
      external: 0,
      queryLinks: 0,
      stretched: 0,
      candidates: [],
      otherLongLinks: [],
    };
    for (const link of main.querySelectorAll("a[href]")) {
      const href = link.getAttribute("href");
      if (!href || href.startsWith("#")) continue;
      let target;
      try {
        target = new URL(href, origin + page);
      } catch {
        continue;
      }
      if (!/^https?:$/.test(target.protocol)) continue;
      if (target.origin !== origin && target.hostname !== "israel-taxi.com") {
        row.external++;
        continue;
      }
      row.internal++;
      if (target.search) row.queryLinks++;
      if (link.hasAttribute("data-card-title-link")) {
        row.stretched++;
        continue;
      }
      const targetPath = target.pathname.replace(/\/+$/, "") + "/";
      if (!known.has(targetPath) || targetPath === page || target.search || target.hash) continue;
      const text = normalize(link.textContent);
      if (!text) continue;
      const title = normalize(
        link.querySelector("h2, h3, h4, strong, [data-editorial-card-title], .font-semibold")
          ?.textContent,
      );
      const className = link.getAttribute("class") || "";
      const explicitCard = /\b(?:editorial-card-link|photo-card)\b/.test(className);
      const layoutCard =
        /\b(?:rounded|border)/.test(className) && /\b(?:flex|grid)\b/.test(className);
      const hasImage = Boolean(link.querySelector("img"));
      const hasDescription = Boolean(link.querySelector("p"));
      const moreThanTitle = Boolean(title && title !== text && text.includes(title));
      const cardLike = explicitCard || layoutCard || (hasImage && moreThanTitle);
      const candidate = cardLike && (hasDescription || moreThanTitle || text.length >= 70);
      const item = {
        target: targetPath,
        text,
        title,
        length: text.length,
        className,
        hasImage,
        hasDescription,
      };
      if (candidate) row.candidates.push(item);
      else if (text.length >= 70) row.otherLongLinks.push(item);
    }
    pages.push(row);
  } finally {
    dom.window.close();
  }
}
const totals = {
  pages: pages.length,
  internal: pages.reduce((sum, row) => sum + row.internal, 0),
  external: pages.reduce((sum, row) => sum + row.external, 0),
  queryLinks: pages.reduce((sum, row) => sum + row.queryLinks, 0),
  stretched: pages.reduce((sum, row) => sum + row.stretched, 0),
  candidates: pages.reduce((sum, row) => sum + row.candidates.length, 0),
  affectedPages: pages.filter((row) => row.candidates.length).length,
  otherLongLinks: pages.reduce((sum, row) => sum + row.otherLongLinks.length, 0),
};
writeFileSync(output, JSON.stringify({ totals, pages }, null, 2) + "\n");
console.log("[card-inventory] TOTAL " + JSON.stringify(totals));
for (const row of pages) {
  console.log(
    "[card-inventory] PAGE " +
      JSON.stringify({
        page: row.page,
        stretched: row.stretched,
        candidates: row.candidates.length,
        otherLongLinks: row.otherLongLinks.length,
        examples: row.candidates.slice(0, 3).map(({ target, text }) => ({ target, text })),
      }),
  );
}
