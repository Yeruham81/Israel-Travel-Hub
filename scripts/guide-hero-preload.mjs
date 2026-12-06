#!/usr/bin/env node
// Complement React's existing image preloads on final prerendered guide pages.
// Do not change rendered React markup, image candidates or desktop loading.
import assert from "node:assert/strict";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { JSDOM } from "jsdom";

const marker = "data-guide-hero-preload";
const mobile = "(max-width: 480px)";

// Strictly recognize local width-descriptor sets, including Vite's inline WebP
// candidates. The comma inside a data URL is not a candidate separator.
function parseSet(value) {
  const pattern = /(?:^|,\s*)(\/[\w./-]+|data:image\/webp;base64,[A-Za-z0-9+/=]+)\s+([1-9]\d*)w/g;
  const matches = [...value.matchAll(pattern)];
  if (!matches.length || matches.map((m) => m[0]).join("") !== value) return null;
  if (new Set(matches.map((m) => m[2])).size !== matches.length) return null;
  return matches.map((m) => m[1]);
}

function local(url, root) {
  return (
    /^\/[\w./-]+$/.test(url) &&
    !url.startsWith("//") &&
    !url.split("/").includes("..") &&
    (!root || existsSync(join(root, url)))
  );
}

function normalized(value) {
  return (value || "").trim().replace(/\s+/g, " ");
}

function plannedLink(doc, root) {
  const figures = [...doc.querySelectorAll('[data-testid="guide-hero-media"]')];
  if (figures.length !== 1) return null;
  const img = figures[0].querySelector("img");
  if (!img || img.getAttribute("fetchpriority") !== "high") return null;
  if (img.getAttribute("loading") === "lazy") return null;
  const picture = img.closest("picture");
  const link = doc.createElement("link");
  link.setAttribute("rel", "preload");
  link.setAttribute("as", "image");
  link.setAttribute("fetchpriority", "high");
  link.setAttribute("media", mobile);
  let urls;
  if (picture) {
    const sources = [...picture.querySelectorAll("source")];
    // Only the shared, proven art-directed mobile source is supported here.
    if (sources.length !== 1 || sources[0].getAttribute("media") !== mobile) return null;
    const source = sources[0];
    const url = source.getAttribute("srcset") || "";
    if (source.getAttribute("type") !== "image/webp") return null;
    if (local(url, root)) {
      urls = [url];
      link.setAttribute("href", url);
      link.setAttribute("type", "image/webp");
      link.setAttribute(marker, "picture-mobile");
    } else {
      const sizes = source.getAttribute("sizes") || "";
      urls = parseSet(url);
      if (!urls || !sizes || sizes.startsWith("auto") || urls.some((u) => !local(u, root))) {
        return null;
      }
      link.setAttribute("imagesrcset", url);
      link.setAttribute("imagesizes", sizes);
      link.setAttribute("type", "image/webp");
      link.setAttribute(marker, "picture-mobile-responsive");
    }
  } else {
    const set = img.getAttribute("srcset") || "";
    const sizes = img.getAttribute("sizes") || "";
    // Ordinary responsive heroes are already preloaded by React. For inline
    // candidates preserve the entire set verbatim, not a guessed mobile URL.
    if (!set.includes("data:image/webp;base64,") || !sizes || sizes.startsWith("auto")) {
      return null;
    }
    urls = parseSet(set);
    if (!urls || !urls.some((url) => local(url, root))) return null;
    if (urls.some((url) => !url.startsWith("data:") && !local(url, root))) return null;
    link.setAttribute("imagesrcset", set);
    link.setAttribute("imagesizes", sizes);
    link.setAttribute(marker, "inline-responsive");
  }

  // Never duplicate an existing possibly applicable hint. A known desktop-only
  // hint does not overlap the supported mobile interval.
  for (const existing of doc.head.querySelectorAll('link[rel="preload"][as="image"]')) {
    const media = existing.getAttribute("media") || "";
    const min = media.match(/^\(min-width:\s*(\d+)px\)$/);
    if (min && Number(min[1]) > 480) continue;
    const set = existing.getAttribute("imagesrcset") || "";
    const href = existing.getAttribute("href") || "";
    if (href && urls.includes(href)) return null;
    if (set && normalized(set) === normalized(link.getAttribute("imagesrcset"))) return null;
    const candidates = parseSet(set);
    if (candidates?.some((url) => urls.includes(url))) return null;
    // Unsupported existing srcset syntax: conservatively decline overlapping
    // URLs rather than risk fetching an extra image.
    if (set && urls.some((url) => !url.startsWith("data:") && set.includes(url))) return null;
  }
  return link;
}

export function addGuideHeroPreload(html, root) {
  const dom = new JSDOM(html, { includeNodeLocations: true });
  try {
    const doc = dom.window.document;
    assert.equal(doc.querySelectorAll("[" + marker + "]").length, 0, "Repeated hero preload pass");
    const link = plannedLink(doc, root);
    if (!link) return html;
    const module = doc.head.querySelector('link[rel="modulepreload"]');
    const viewport = doc.head.querySelector('meta[name="viewport"]');
    const end = dom.nodeLocation(doc.head)?.endTag?.startOffset;
    const insertion = module ? dom.nodeLocation(module)?.startOffset : end;
    assert(Number.isInteger(insertion), "Missing head insertion point");
    if (viewport) {
      assert(insertion >= dom.nodeLocation(viewport).endOffset, "Preload before viewport");
    }
    return html.slice(0, insertion) + link.outerHTML + html.slice(insertion);
  } finally {
    dom.window.close();
  }
}

export function removeGuideHeroPreload(html) {
  if (!html.includes(marker)) return html;
  const dom = new JSDOM(html, { includeNodeLocations: true });
  try {
    const links = [...dom.window.document.querySelectorAll("[" + marker + "]")];
    assert(links.length <= 1, "Duplicate managed hero preload");
    if (!links.length) return html;
    const link = links[0];
    assert.equal(link.parentElement, dom.window.document.head, "Managed hint outside head");
    const loc = dom.nodeLocation(link);
    assert(loc, "Missing managed hint location");
    return html.slice(0, loc.startOffset) + html.slice(loc.endOffset);
  } finally {
    dom.window.close();
  }
}

export function verifyGuideHeroPreload(html, root) {
  const baseline = removeGuideHeroPreload(html);
  assert.equal(
    addGuideHeroPreload(baseline, root),
    html,
    "Incorrect or missing guide hero preload",
  );
  return baseline !== html;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const root = process.argv[2];
  const verifyOnly = process.argv.includes("--verify-only");
  assert(root, "Pass the static export directory");
  const xml = readFileSync(join(root, "sitemap.xml"), "utf8");
  const paths = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
  assert(paths.length && new Set(paths).size === paths.length, "Invalid sitemap");
  let changed = 0;
  for (const pathname of paths) {
    assert(!pathname.includes(".."), "Invalid sitemap path");
    const file = join(root, pathname, "index.html");
    const html = readFileSync(file, "utf8");
    if (verifyOnly) {
      if (verifyGuideHeroPreload(html, root)) changed++;
      continue;
    }
    const result = addGuideHeroPreload(html, root);
    if (result !== html) {
      verifyGuideHeroPreload(result, root);
      assert.equal(removeGuideHeroPreload(result), html, "Non-preload HTML changed");
      writeFileSync(file, result);
      console.log("GUIDE_HERO_PRELOAD " + pathname);
      changed++;
    }
  }
  console.log("Guide hero preload coverage: " + paths.length + " pages, " + changed + " changed");
}
