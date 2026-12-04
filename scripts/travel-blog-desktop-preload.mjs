#!/usr/bin/env node
// Add media-qualified responsive preloads only to the final static Travel Blog hub.
import assert from "node:assert/strict";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { JSDOM } from "jsdom";

const marker = "data-travel-blog-preload";
const media = "(min-width: 1280px)";
const mobileMedia = "(max-width: 639px)";
const sizes = "360px";

function expectedLinks(doc, root) {
  const cards = [...doc.querySelectorAll('[data-testid="guide-directory-card"]')];
  assert(cards.length >= 3, "Travel Blog must have at least three guide cards");
  const seen = new Set();
  const links = cards.slice(0, 3).map((card, index) => {
    const img = card.querySelector("img");
    assert(img, "First three guide cards must have images");
    assert.equal(img.getAttribute("loading"), "lazy");
    const imageSizes = img.getAttribute("sizes") || "";
    assert(imageSizes.startsWith("auto, ") && imageSizes.includes(media + " " + sizes));
    const srcset = img.getAttribute("srcset");
    assert(srcset && !seen.has(srcset), "Missing or repeated guide srcset");
    seen.add(srcset);
    for (const candidate of srcset.split(",")) {
      const match = candidate.trim().match(/^(\/[\w./-]+) ([1-9]\d*)w$/);
      assert(
        match && !match[1].startsWith("//") && !match[1].split("/").includes(".."),
        "Unexpected image candidate",
      );
      for (const existing of doc.head.querySelectorAll('link[rel="preload"][as="image"]')) {
        assert(
          existing.getAttribute("href") !== match[1] &&
            !(existing.getAttribute("imagesrcset") || "").includes(match[1]),
          "Unexpected existing guide preload",
        );
      }
      if (root) assert(existsSync(join(root, match[1])), "Missing image: " + match[1]);
    }
    const link = doc.createElement("link");
    link.setAttribute("rel", "preload");
    link.setAttribute("as", "image");
    link.setAttribute("media", media);
    link.setAttribute("imagesrcset", srcset);
    link.setAttribute("imagesizes", sizes);
    link.setAttribute("fetchpriority", "high");
    link.setAttribute(marker, String(index + 1));
    return link;
  });
  // The mobile and desktop hints never apply at the same viewport width.
  const mobile = links[0].cloneNode();
  mobile.setAttribute("media", mobileMedia);
  mobile.setAttribute(
    "imagesizes",
    cards[0].querySelector("img").getAttribute("sizes").slice(6),
  );
  mobile.setAttribute(marker, "mobile-1");
  return [mobile, ...links];
}

export function addTravelBlogPreloads(html, root) {
  const dom = new JSDOM(html, { includeNodeLocations: true });
  try {
    const doc = dom.window.document;
    assert.equal(doc.querySelectorAll("[" + marker + "]").length, 0, "Duplicate preload pass");
    const links = expectedLinks(doc, root);
    const module = doc.head.querySelector('link[rel="modulepreload"]');
    const viewport = doc.head.querySelector('meta[name="viewport"]');
    assert(module && viewport, "Missing modulepreload or viewport");
    const at = dom.nodeLocation(module).startOffset;
    assert(at >= dom.nodeLocation(viewport).endOffset, "Guide preload before viewport");
    // Do not reserialize the prerendered page or touch any React markup.
    return html.slice(0, at) + links.map((link) => link.outerHTML).join("") + html.slice(at);
  } finally {
    dom.window.close();
  }
}

export function removeTravelBlogPreloads(html) {
  const dom = new JSDOM(html, { includeNodeLocations: true });
  try {
    const doc = dom.window.document;
    const links = [...doc.querySelectorAll("[" + marker + "]")];
    assert.equal(links.length, 4, "Expected exactly four responsive guide preloads");
    let original = html;
    for (const link of links.reverse()) {
      assert.equal(link.parentElement, doc.head, "Guide preload must be in head");
      const loc = dom.nodeLocation(link);
      assert(loc, "Missing managed guide preload location");
      original = original.slice(0, loc.startOffset) + original.slice(loc.endOffset);
    }
    return original;
  } finally {
    dom.window.close();
  }
}

export function verifyTravelBlogPreloads(html, root) {
  const original = removeTravelBlogPreloads(html);
  assert.equal(addTravelBlogPreloads(original, root), html, "Incorrect guide preload or order");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const root = process.argv[2];
  assert(root, "Pass the static export directory");
  const file = join(root, "travel-blog", "index.html");
  const original = readFileSync(file, "utf8");
  const html = addTravelBlogPreloads(original, root);
  verifyTravelBlogPreloads(html, root);
  assert.equal(removeTravelBlogPreloads(html), original, "Non-preload HTML changed");
  writeFileSync(file, html);
  console.log("Verified mobile first-card and desktop first-row Travel Blog preloads.");
}
