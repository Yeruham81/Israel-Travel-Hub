import assert from "node:assert/strict";
import { test } from "node:test";
import {
  moveHomepageModulepreloads,
  verifyHomepageModulepreloads,
} from "./homepage-late-modulepreload.mjs";

const modules = [
  '<link rel="modulepreload" href="/assets/index.js" crossorigin="">',
  '<link href="/assets/route.js" rel="modulepreload">',
];
const fonts = [1, 2, 3].map((n) => '<link rel="preload" as="font" href="/font' + n + '.woff2">');
const variants = [
  ["mobile", "(max-width: 767px)"],
  ["medium", "(min-width: 768px) and (max-width: 1800px)"],
  ["large", "(min-width: 1801px)"],
];
const hero = variants.map(
  ([name, media]) =>
    '<link rel="preload" as="image" fetchpriority="high" href="/hero-tel-aviv-' +
    name +
    '.webp" media="' +
    media +
    '">',
);
const unrelated = '<link rel="preload" as="image" href="/logo.webp">';
const css = '<link rel="stylesheet" href="/assets/styles.css">';
const picture =
  '<div aria-roledescription="carousel"><div aria-roledescription="slide" aria-hidden="false">' +
  '<picture><source media="(max-width: 767px)" srcset="/hero-tel-aviv-mobile.webp">' +
  '<source media="(max-width: 1800px)" srcset="/hero-tel-aviv-medium.webp">' +
  '<img src="/hero-tel-aviv-large.webp" fetchpriority="high"></picture></div></div>';
const body =
  "</head><body><main>" +
  picture +
  '</main><script type="module">import "/assets/index.js";</script></body></html>';
const prefix = '<!doctype html><html lang="en"><head><meta charset="utf-8">';
const original = prefix + css + unrelated + modules.join("") + fonts.join("") + hero.join("") + body;
const expected = prefix + css + unrelated + fonts.join("") + hero.join("") + modules.join("") + body;

test("moves only original modulepreload bytes after all critical hints", () => {
  assert.equal(moveHomepageModulepreloads(original), expected);
  assert.equal(verifyHomepageModulepreloads(expected), 2);
  assert.equal(moveHomepageModulepreloads(expected), expected);
});

test("rejects a missing or incorrectly ordered critical resource", () => {
  assert.throws(() => verifyHomepageModulepreloads(original));
  assert.throws(() => moveHomepageModulepreloads(original.replace(hero[0], "")));
  assert.throws(() => moveHomepageModulepreloads(original.replace(fonts[0], "")));
  assert.throws(() =>
    moveHomepageModulepreloads(original.replace("/hero-tel-aviv-mobile.webp", "/old.webp")),
  );
});

test("rejects modulepreload hints outside the head and an empty module list", () => {
  assert.throws(() =>
    moveHomepageModulepreloads(original.replace("<main>", modules[0] + "<main>")),
  );
  assert.throws(() => moveHomepageModulepreloads(original.replace(modules.join(""), "")));
});

test("rejects extra hero hints while allowing unrelated image preloads", () => {
  assert.throws(() =>
    moveHomepageModulepreloads(original.replace(unrelated, unrelated + hero[0])),
  );
  assert.throws(() =>
    moveHomepageModulepreloads(
      original.replace(
        unrelated,
        '<link rel="preload" as="image" href="/assets/hero-jerusalem-old.webp">',
      ),
    ),
  );
});
