#!/usr/bin/env node
// Preload the above-the-fold About Me collage on verified desktop viewports.
import assert from "node:assert/strict";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { JSDOM } from "jsdom";

const marker = "data-about-collage-preload";
const media = "(min-width: 1280px) and (min-height: 850px)";
const sizes = "(min-width: 1392px) 663px, calc(61.363636vw - 191.454545px)";

export function addAboutCollagePreload(html, root) {
  const dom = new JSDOM(html, { includeNodeLocations: true });
  try {
    const doc = dom.window.document;
    assert.equal(doc.querySelectorAll("[" + marker + "]").length, 0, "Repeated collage preload");
    const images = doc.querySelectorAll('section[aria-labelledby="experience-heading"] img');
    assert.equal(images.length, 1, "Expected a single About Me collage");
    const img = images[0];
    const set = img.getAttribute("srcset") || "";
    assert.equal(img.getAttribute("loading"), "lazy");
    assert(img.getAttribute("sizes")?.startsWith("auto"), "Expected lazy responsive sizes");
    // The validated export has one width candidate. Fail closed if that changes:
    // new responsive candidates or art direction require another browser audit.
    const candidate = set.match(/^(\/[\w./-]+) ([1-9]\d*)w$/);
    assert(candidate, "Review collage preload for a changed responsive image set");
    const url = candidate[1];
    assert(!url.startsWith("//") && !url.split("/").includes(".."), "Nonlocal collage");
    assert.equal(img.getAttribute("src"), url, "Collage fallback differs from tested candidate");
    assert(!img.closest("picture"), "Unexpected art-directed collage");
    if (root) assert(existsSync(join(root, url)), "Missing collage image: " + url);
    const hints = [...doc.head.querySelectorAll('link[rel="preload"][as="image"]')];
    assert(
      !hints.some(
        (link) =>
          link.getAttribute("href") === url || link.getAttribute("imagesrcset")?.includes(url),
      ),
      "Collage already preloaded",
    );
    const link = doc.createElement("link");
    link.setAttribute("rel", "preload");
    link.setAttribute("as", "image");
    link.setAttribute("fetchpriority", "high");
    link.setAttribute("media", media);
    link.setAttribute("imagesrcset", set);
    link.setAttribute("imagesizes", sizes);
    link.setAttribute(marker, "true");
    const module = doc.head.querySelector('link[rel="modulepreload"]');
    const viewport = doc.head.querySelector('meta[name="viewport"]');
    assert(module && viewport, "Missing modulepreload or viewport");
    const at = dom.nodeLocation(module).startOffset;
    assert(at >= dom.nodeLocation(viewport).endOffset, "Collage preload before viewport");
    return html.slice(0, at) + link.outerHTML + html.slice(at);
  } finally {
    dom.window.close();
  }
}

export function removeAboutCollagePreload(html) {
  const dom = new JSDOM(html, { includeNodeLocations: true });
  try {
    const doc = dom.window.document;
    const links = doc.querySelectorAll("[" + marker + "]");
    assert.equal(links.length, 1, "Expected exactly one managed collage preload");
    const link = links[0];
    assert.equal(link.parentElement, doc.head, "Collage preload outside head");
    const loc = dom.nodeLocation(link);
    assert(loc, "Missing collage preload location");
    return html.slice(0, loc.startOffset) + html.slice(loc.endOffset);
  } finally {
    dom.window.close();
  }
}

export function verifyAboutCollagePreload(html, root) {
  const original = removeAboutCollagePreload(html);
  assert.equal(addAboutCollagePreload(original, root), html, "Incorrect collage preload");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const root = process.argv[2];
  assert(root, "Pass the static export directory");
  const file = join(root, "about-me", "index.html");
  const original = readFileSync(file, "utf8");
  const html = addAboutCollagePreload(original, root);
  verifyAboutCollagePreload(html, root);
  assert.equal(removeAboutCollagePreload(html), original);
  writeFileSync(file, html);
  console.log("Verified desktop-only About Me collage preload.");
}
