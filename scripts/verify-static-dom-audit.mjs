#!/usr/bin/env node
/** Run one unchanged static HTML audit with a fresh Node.js heap. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const [audit, root, origin, serializedPaths] = process.argv.slice(2);
assert(root && origin && serializedPaths, "Missing static audit arguments");
const pages = JSON.parse(serializedPaths);
assert(
  Array.isArray(pages) &&
    pages.length > 0 &&
    pages.every((page) => typeof page === "string" && page.startsWith("/")) &&
    new Set(pages).size === pages.length,
  "Invalid static audit paths",
);
const paths = new Set(pages);
switch (audit) {
  case "editorial-heroes": {
    const { verifyEditorialCardHeroes } = await import("./verify-editorial-card-heroes.mjs");
    verifyEditorialCardHeroes({ root, paths });
    break;
  }
  case "site-meta": {
    const { auditSiteMeta } = await import("./audit-site-meta.mjs");
    auditSiteMeta({
      root,
      paths,
      overrides: JSON.parse(readFileSync("src/data/seo-overrides.json", "utf8")),
    });
    break;
  }
  case "photo-credits": {
    const { verifyPhotoCredits } = await import("./verify-photo-credits.mjs");
    verifyPhotoCredits({ root, paths });
    break;
  }
  case "image-alts": {
    const { verifyImageAlts } = await import("./verify-image-alts.mjs");
    verifyImageAlts({ root, paths });
    break;
  }
  case "semantic-card-links": {
    const { verifySemanticCardLinks } = await import("./verify-semantic-card-links.mjs");
    verifySemanticCardLinks({ root, paths, origin });
    break;
  }
  default:
    throw new Error("Unknown static audit: " + audit);
}
console.log("Isolated static audit passed: " + audit + " (" + paths.size + " pages)");
