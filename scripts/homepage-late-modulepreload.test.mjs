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
const hero = ["mobile", "medium", "large"].map(
  (name) =>
    '<link rel="preload" as="image" fetchpriority="high" href="/hero-jerusalem-' + name + '.webp">',
);
const css = '<link rel="stylesheet" href="/assets/styles.css">';
const body =
  '</head><body><main>Home</main><script type="module">import "/assets/index.js";</script></body></html>';
const prefix = '<!doctype html><html lang="en"><head><meta charset="utf-8">';
const original = prefix + css + modules.join("") + fonts.join("") + hero.join("") + body;
const expected = prefix + css + fonts.join("") + hero.join("") + modules.join("") + body;

test("moves only original modulepreload bytes after all critical hints", () => {
  assert.equal(moveHomepageModulepreloads(original), expected);
  assert.equal(verifyHomepageModulepreloads(expected), 2);
  assert.equal(moveHomepageModulepreloads(expected), expected);
});

test("rejects a missing or incorrectly ordered critical resource", () => {
  assert.throws(() => verifyHomepageModulepreloads(original));
  assert.throws(() => moveHomepageModulepreloads(original.replace(hero[0], "")));
  assert.throws(() => moveHomepageModulepreloads(original.replace(fonts[0], "")));
});

test("rejects modulepreload hints outside the head and an empty module list", () => {
  assert.throws(() =>
    moveHomepageModulepreloads(original.replace("<main>", modules[0] + "<main>")),
  );
  assert.throws(() => moveHomepageModulepreloads(original.replace(modules.join(""), "")));
});
