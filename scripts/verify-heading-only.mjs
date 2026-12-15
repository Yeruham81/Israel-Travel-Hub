import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { JSDOM } from "jsdom";
import { primaryHeadingText } from "../src/lib/primary-heading-case.ts";
import { sectionHeadingText } from "../src/lib/section-heading-case.ts";
import { subsectionHeadingText } from "../src/lib/subsection-heading-case.ts";
import { fourthHeadingText } from "../src/lib/fourth-heading-case.ts";
import { fifthHeadingText } from "../src/lib/fifth-heading-case.ts";

const headings = "h1,h2,h3,h4,h5,h6";
const excluded =
  "nav,aside,footer,dialog,[role=dialog],[hidden],[aria-hidden=true],[inert],.sr-only";
const caseKey = (text) => text.replace(/[A-Z]/g, (letter) => letter.toLowerCase());

function eligibleHeading(element) {
  return element && element.closest("#main") && !element.closest(excluded);
}

// Bundler-generated JS and executable hydration scripts are not editorial HTML.
// Keep stylesheets, images, ordinary links, meta tags and JSON-LD strictly comparable.
function generatedRuntime(element) {
  const asset = (value) => /^\/assets\/[^?#]+\.js$/.test(value || "");
  if (element.localName === "link") {
    return element.getAttribute("rel") === "modulepreload" && asset(element.getAttribute("href"));
  }
  if (element.localName !== "script") return false;
  if (element.hasAttribute("src")) return asset(element.getAttribute("src"));
  return ["", "module", "text/javascript", "application/javascript"].includes(
    element.getAttribute("type") || "",
  );
}

function snapshot(html) {
  const dom = new JSDOM(html);
  try {
    const doc = dom.window.document;
    assert(doc.querySelector("#main"), "Missing public content root");
    const tokens = [];
    function visit(node) {
      if (node.nodeType === 1) {
        if (generatedRuntime(node)) return;
        const attrs = Array.from(node.attributes, (attr) => [attr.name, attr.value]);
        attrs.sort(([a], [b]) => a.localeCompare(b));
        tokens.push(["open", node.localName, attrs]);
        const children = node.localName === "template" ? node.content.childNodes : node.childNodes;
        for (const child of children) visit(child);
        tokens.push(["close", node.localName]);
      } else if (node.nodeType === 3) {
        const parent = node.parentElement;
        const editable =
          parent && !parent.closest(excluded) && eligibleHeading(parent.closest(headings));
        tokens.push(["text", editable ? caseKey(node.nodeValue) : node.nodeValue]);
      } else if (node.nodeType === 8) {
        tokens.push(["comment", node.nodeValue]);
      } else if (node.nodeType === 10) {
        tokens.push(["doctype", node.name, node.publicId, node.systemId]);
      } else {
        for (const child of node.childNodes) visit(child);
      }
    }
    visit(doc);
    const inventory = Array.from(doc.querySelectorAll(headings))
      .filter(eligibleHeading)
      .map((element) => ({ tag: element.localName, text: element.textContent }));
    return { tokens, inventory };
  } finally {
    dom.window.close();
  }
}

export function compareHeadingHtml(before, after, page = "fixture") {
  const a = snapshot(before);
  const b = snapshot(after);
  assert.equal(b.tokens.length, a.tokens.length, page + ": markup token count changed");
  for (let i = 0; i < a.tokens.length; i++) {
    const expected = JSON.stringify(a.tokens[i]);
    const actual = JSON.stringify(b.tokens[i]);
    assert(
      actual === expected,
      `${page}: non-heading or non-case change at token ${i}\nBEFORE ${expected.slice(0, 500)}\nAFTER ${actual.slice(0, 500)}`,
    );
  }
  assert.equal(b.inventory.length, a.inventory.length, page + ": heading count changed");
  const changes = [];
  for (let i = 0; i < a.inventory.length; i++) {
    const old = a.inventory[i];
    const next = b.inventory[i];
    assert.equal(next.tag, old.tag, page + ": heading level changed");
    assert.equal(caseKey(next.text), caseKey(old.text), page + ": heading content changed");
    if (old.text !== next.text) {
      changes.push({ page, tag: old.tag, before: old.text, after: next.text });
    }
  }
  return { inventory: a.inventory, candidateInventory: b.inventory, changes };
}

function read(root, name) {
  return readFileSync(join(root, name), "utf8");
}

function sitemapPaths(sitemap) {
  const pages = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => {
    const url = new URL(match[1]);
    assert(/^\/(?:[A-Za-z0-9_-]+\/)*$/.test(url.pathname), "Unsafe sitemap path");
    assert(!url.search && !url.hash, "Unexpected sitemap query or fragment");
    return url.pathname;
  });
  assert(pages.length && new Set(pages).size === pages.length, "Empty or duplicate sitemap");
  return pages;
}

function audit(before, after) {
  const sitemap = read(before, "sitemap.xml");
  assert.equal(read(after, "sitemap.xml"), sitemap, "Sitemap changed");
  assert.equal(read(after, "robots.txt"), read(before, "robots.txt"), "Robots changed");
  const pages = sitemapPaths(sitemap);
  const unique = new Map();
  const changes = [];
  const h2Mismatches = [];
  const h3Mismatches = [];
  const h4Mismatches = [];
  const h5Mismatches = [];
  for (const page of pages) {
    const file = join(page.slice(1), "index.html");
    const result = compareHeadingHtml(read(before, file), read(after, file), page);
    const primary = result.inventory.filter((entry) => entry.tag === "h1");
    assert.equal(primary.length, 1, page + ": expected exactly one public H1");
    const beforeTitle = primary[0].text;
    const afterTitle = result.changes.find((entry) => entry.tag === "h1")?.after ?? beforeTitle;
    assert.equal(afterTitle, primaryHeadingText(beforeTitle), page + ": unreviewed H1 casing");
    for (let index = 0; index < result.inventory.length; index++) {
      const entry = result.inventory[index];
      const actual = result.candidateInventory[index].text;
      if (entry.tag === "h2") {
        const expected = sectionHeadingText(entry.text);
        if (actual !== expected) h2Mismatches.push({ page, before: entry.text, expected, actual });
      } else if (entry.tag === "h3") {
        const expected = subsectionHeadingText(entry.text);
        if (actual !== expected) h3Mismatches.push({ page, before: entry.text, expected, actual });
      } else if (entry.tag === "h4") {
        const expected = fourthHeadingText(entry.text);
        if (actual !== expected) h4Mismatches.push({ page, before: entry.text, expected, actual });
      } else if (entry.tag === "h5") {
        const expected = fifthHeadingText(entry.text);
        if (actual !== expected) h5Mismatches.push({ page, before: entry.text, expected, actual });
      } else if (entry.tag === "h6") {
        assert.equal(actual, entry.text, page + ": H6 must remain unchanged");
      }
    }
    changes.push(...result.changes);
    for (const entry of result.inventory) {
      const key = JSON.stringify(entry);
      if (!unique.has(key)) unique.set(key, new Set());
      unique.get(key).add(page);
    }
    if (global.gc) global.gc();
  }
  for (const [key, locations] of unique) {
    console.log(
      "HEADING_INVENTORY " + JSON.stringify({ ...JSON.parse(key), pages: [...locations] }),
    );
  }
  for (const change of changes) console.log("HEADING_CHANGE " + JSON.stringify(change));
  for (const mismatch of h2Mismatches) console.error("H2_MISMATCH " + JSON.stringify(mismatch));
  assert.equal(h2Mismatches.length, 0, "Missing or unexpected H2 casing changes");
  for (const mismatch of h3Mismatches) console.error("H3_MISMATCH " + JSON.stringify(mismatch));
  assert.equal(h3Mismatches.length, 0, "Missing or unexpected H3 casing changes");
  for (const mismatch of h4Mismatches) console.error("H4_MISMATCH " + JSON.stringify(mismatch));
  for (const mismatch of h5Mismatches) console.error("H5_MISMATCH " + JSON.stringify(mismatch));
  assert.equal(h4Mismatches.length, 0, "Missing or unexpected H4 casing changes");
  assert.equal(h5Mismatches.length, 0, "Missing or unexpected H5 casing changes");
  assert(changes.length > 0, "No heading changes detected");
  console.log(
    "HEADING_ONLY_AUDIT_PASSED: " +
      pages.length +
      " pages; " +
      unique.size +
      " unique baseline headings; " +
      changes.length +
      " changed headings",
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  assert(process.argv.length === 4, "Usage: verify-heading-only.mjs BASE_EXPORT CANDIDATE_EXPORT");
  audit(process.argv[2], process.argv[3]);
}
