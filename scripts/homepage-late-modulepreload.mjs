#!/usr/bin/env node
// Reorder only homepage modulepreload hints, keeping the original HTML bytes elsewhere.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { JSDOM } from "jsdom";

function inspect(html, doc, dom) {
  const head = dom.nodeLocation(doc.head);
  assert(head?.startTag && head?.endTag, "Missing explicit homepage head");
  const end = head.endTag.startOffset;
  const modules = [...doc.querySelectorAll('link[rel="modulepreload"]')];
  assert(modules.length > 0, "Missing homepage modulepreloads");
  const positions = modules.map((link) => {
    assert.equal(link.parentElement, doc.head, "Modulepreload outside homepage head");
    const loc = dom.nodeLocation(link);
    assert(loc && loc.startOffset < end && loc.endOffset <= end, "Invalid modulepreload span");
    assert(link.getAttribute("href"), "Missing modulepreload href");
    return loc;
  });
  // Match the rendered first picture, rather than hard-coding a destination.
  const first = doc.querySelector(
    '[aria-roledescription="carousel"] [aria-roledescription="slide"][aria-hidden="false"] picture',
  );
  assert(first, "Missing active homepage hero picture");
  const mobile = first.querySelector('source[media="(max-width: 767px)"]');
  const medium = first.querySelector('source[media="(max-width: 1800px)"]');
  const large = first.querySelector("img");
  const expected = new Map([
    ["(max-width: 767px)", mobile?.getAttribute("srcset")],
    ["(min-width: 768px) and (max-width: 1800px)", medium?.getAttribute("srcset")],
    ["(min-width: 1801px)", large?.getAttribute("src")],
  ]);
  const imageHints = [...doc.head.querySelectorAll('link[rel="preload"][as="image"]')];
  const hero = [];
  for (const [media, href] of expected) {
    assert(href, "Missing active hero source for " + media);
    const matches = imageHints.filter((link) => link.getAttribute("media") === media);
    assert.equal(matches.length, 1, "Expected one hero preload for " + media);
    assert.equal(matches[0].getAttribute("href"), href, "Hero preload differs for " + media);
    hero.push(matches[0]);
    expected.delete(media);
  }
  // React may emit other image preloads without a media constraint.
  for (const link of imageHints.filter((link) => !hero.includes(link))) {
    const href = link.getAttribute("href") ?? "";
    assert(
      !/\/assets\/hero-(?:jerusalem|refresh-tel-aviv-coastline)-/.test(href) &&
        !hero.some((hint) => hint.getAttribute("href") === href),
      "Unexpected additional hero preload: " + href,
    );
  }
  assert.equal(expected.size, 0, "Missing responsive hero preload");
  assert.equal(large?.getAttribute("fetchpriority"), "high");
  const fonts = [...doc.head.querySelectorAll('link[rel="preload"][as="font"]')];
  assert.equal(hero.length, 3, "Expected three homepage hero preloads");
  assert.equal(fonts.length, 3, "Expected three font preloads");
  assert(hero.every((link) => link.getAttribute("fetchpriority") === "high"));
  return { end, positions, modules, critical: [...hero, ...fonts] };
}

export function verifyHomepageModulepreloads(html) {
  const dom = new JSDOM(html, { includeNodeLocations: true });
  try {
    const doc = dom.window.document;
    const { end, positions, modules, critical } = inspect(html, doc, dom);
    assert(
      critical.every((link) => dom.nodeLocation(link).endOffset <= positions[0].startOffset),
      "Critical preloads must precede every homepage modulepreload",
    );
    assert.equal(positions.at(-1).endOffset, end, "Modulepreloads must end the homepage head");
    for (let i = 1; i < positions.length; i++) {
      assert.equal(positions[i - 1].endOffset, positions[i].startOffset);
    }
    assert.deepEqual([...doc.head.children].slice(-modules.length), modules);
    return modules.length;
  } finally {
    dom.window.close();
  }
}

export function moveHomepageModulepreloads(html) {
  const dom = new JSDOM(html, { includeNodeLocations: true });
  try {
    const doc = dom.window.document;
    const { end, positions } = inspect(html, doc, dom);
    const hints = positions.map((loc) => html.slice(loc.startOffset, loc.endOffset));
    let cursor = 0;
    let head = "";
    for (const loc of positions) {
      head += html.slice(cursor, loc.startOffset);
      cursor = loc.endOffset;
    }
    head += html.slice(cursor, end);
    const result = head + hints.join("") + html.slice(end);
    assert.equal(result.length, html.length, "Unexpected homepage HTML length change");
    assert.equal(verifyHomepageModulepreloads(result), positions.length);
    return result;
  } finally {
    dom.window.close();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const root = process.argv[2];
  assert(root, "Pass the static export directory");
  const file = join(root, "index.html");
  const html = moveHomepageModulepreloads(readFileSync(file, "utf8"));
  writeFileSync(file, html);
  console.log("Verified homepage modulepreloads after critical resource hints.");
}
