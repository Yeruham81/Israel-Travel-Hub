#!/usr/bin/env node
// Add media-qualified responsive preloads only to the final static Travel Blog hub.
import assert from "node:assert/strict";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { JSDOM } from "jsdom";

const marker = "data-travel-blog-preload";
const media = "(min-width: 1280px)";
const sizes = "360px";

function expectedLinks(doc, root) {
  const cards = [...doc.querySelectorAll('[data-testid="guide-directory-card"]')];
  assert(cards.length >= 3, "Travel Blog must have at least three guide cards");
  const seen = new Set();
  return cards.slice(0, 3).map((card, index) => {
    const img = card.querySelector("img");
    assert(img, "First three guide cards must have images");
    assert.equal(img.getAttribute("loading"), "lazy");
    assert(img.getAttribute("sizes")?.includes(media + " " + sizes));
    const srcset = img.getAttribute("srcset");
    assert(srcset && !seen.has(srcset), "Missing or repeated guide srcset");
    seen.add(srcset);
    for (const candidate of srcset.split(",")) {
      const match = candidate.trim().match(/^(\/[\w./-]+) ([1-9]\d*)w$/);
      assert(match && !match[1].split("/").includes(".."), "Unexpected image candidate");
      if (root) assert(existsSync(join(root, match[1])), "Missing image: " + match[1]);
    }
    const link = doc.createElement("link");
    link.setAttribute("rel", "preload");
    link.setAttribute("as", "image");
    link.setAttribute("media", media);
    link.setAttribute("imagesrcset", srcset);
    link.setAttribute("imagesizes", sizes);
    link.setAttribute("fetchpriority", index === 0 ? "high" : "auto");
    link.setAttribute(marker, String(index + 1));
    return link;
  });
}

export function addTravelBlogPreloads(html, root) {
  const dom = new JSDOM(html, { includeNodeLocations: true });
  try {
    const doc = dom.window.document;
    assert.equal(doc.querySelectorAll("[" + marker + "]").length, 0, "Duplicate preload pass");
    const links = expectedLinks(doc, root);
    const end = dom.nodeLocation(doc.head)?.endTag?.startOffset;
    assert(Number.isInteger(end), "Missing explicit closing head tag");
    // Do not reserialize the prerendered page or touch any React markup.
    return html.slice(0, end) + links.map((link) => link.outerHTML).join("") + html.slice(end);
  } finally {
    dom.window.close();
  }
}

export function verifyTravelBlogPreloads(html, root) {
  const dom = new JSDOM(html);
  try {
    const doc = dom.window.document;
    const expected = expectedLinks(doc, root);
    const actual = [...doc.querySelectorAll("[" + marker + "]")];
    assert.equal(actual.length, 3, "Expected exactly three guide preloads");
    for (const [index, link] of actual.entries()) {
      assert.equal(link.parentElement, doc.head, "Guide preload must be in head");
      assert.equal(link.outerHTML, expected[index].outerHTML, "Incorrect guide preload");
      const duplicates = [...doc.head.querySelectorAll('link[rel="preload"][as="image"]')].filter(
        (other) => other.getAttribute("imagesrcset") === link.getAttribute("imagesrcset"),
      );
      assert.equal(duplicates.length, 1, "Duplicate responsive guide preload");
    }
  } finally {
    dom.window.close();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const root = process.argv[2];
  assert(root, "Pass the static export directory");
  const file = join(root, "travel-blog", "index.html");
  const html = addTravelBlogPreloads(readFileSync(file, "utf8"), root);
  verifyTravelBlogPreloads(html, root);
  writeFileSync(file, html);
  console.log("Verified three desktop-only responsive Travel Blog image preloads.");
}
