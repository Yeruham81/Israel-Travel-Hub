import assert from "node:assert/strict";
import { test } from "node:test";
import {
  addGuideHeroPreload,
  removeGuideHeroPreload,
  verifyGuideHeroPreload,
} from "./guide-hero-preload.mjs";

const module = '<link rel="modulepreload" href="/main.js">';
const viewport = '<meta name="viewport" content="width=device-width, initial-scale=1">';
const fixture = (body, hints = "") =>
  "<!doctype html><html><head>" +
  viewport +
  hints +
  module +
  "</head><body>" +
  '<figure data-testid="guide-hero-media">' +
  body +
  "</figure></body></html>";
const img = '<img src="/desktop.webp" fetchpriority="high" alt="Hero">';
const mobile =
  '<picture><source media="(max-width: 480px)" srcset="/mobile.webp" type="image/webp">' +
  img +
  "</picture>";
const inlineSet = "data:image/webp;base64,AAAA 240w, /wide.webp 755w";
const responsive =
  '<img src="/wide.webp" srcset="' + inlineSet + '" sizes="100vw" fetchpriority="high" alt="Hero">';

test("adds only a mobile picture preload ahead of modules; original bytes are recoverable", () => {
  const base = fixture(mobile);
  const result = addGuideHeroPreload(base);
  assert(
    result.includes(
      'as="image" fetchpriority="high" media="(max-width: 480px)" href="/mobile.webp"',
    ),
  );
  assert(result.indexOf("data-guide-hero-preload") < result.indexOf(module));
  assert.equal(removeGuideHeroPreload(result), base);
  assert(verifyGuideHeroPreload(result));
  assert.throws(() => verifyGuideHeroPreload(base));
  assert.throws(() => addGuideHeroPreload(result));
});

test("preserves the complete inline responsive srcset and sizes, including the data comma", () => {
  const base = fixture(responsive);
  const result = addGuideHeroPreload(base);
  assert(result.includes('imagesrcset="' + inlineSet + '" imagesizes="100vw"'));
  assert.equal(removeGuideHeroPreload(result), base);
  assert(verifyGuideHeroPreload(result));
});

test("leaves existing matching hints, ordinary responsive images and lazy heroes unchanged", () => {
  for (const base of [
    fixture(mobile, '<link rel="preload" as="image" href="/mobile.webp">'),
    fixture(
      responsive,
      '<link rel="preload" as="image" imagesrcset="' + inlineSet + '" imagesizes="100vw">',
    ),
    fixture(img),
    fixture(mobile.replace('fetchpriority="high"', 'fetchpriority="high" loading="lazy"')),
    fixture(responsive.replace('sizes="100vw"', 'sizes="auto, 100vw"')),
    fixture(mobile.replace('srcset="/mobile.webp"', 'srcset="//other.test/mobile.webp"')),
    fixture(mobile.replace("(max-width: 480px)", "(max-width: 640px)")),
  ]) {
    assert.equal(addGuideHeroPreload(base), base);
    assert.equal(verifyGuideHeroPreload(base), false);
  }
});

test("does not change desktop-only preload or unrelated body markup", () => {
  const base = fixture(
    mobile,
    '<link rel="preload" as="image" href="/mobile.webp" media="(min-width: 481px)">',
  );
  const result = addGuideHeroPreload(base);
  assert.notEqual(result, base);
  assert.equal(removeGuideHeroPreload(result), base);
  assert.throws(() =>
    verifyGuideHeroPreload(
      result.replace('fetchpriority="high" media=', 'fetchpriority="low" media='),
    ),
  );
});

test("preloads the exact responsive mobile picture candidates and sizes", () => {
  const set = "/mobile-320.webp 320w, /mobile-755.webp 755w";
  const body =
    '<picture><source media="(max-width: 480px)" type="image/webp" srcset="' +
    set +
    '" sizes="calc(100vw - 34px)">' +
    img +
    "</picture>";
  const base = fixture(body);
  const result = addGuideHeroPreload(base);
  assert(result.includes('imagesrcset="' + set + '" imagesizes="calc(100vw - 34px)"'));
  assert(result.includes('data-guide-hero-preload="picture-mobile-responsive"'));
  assert.equal(removeGuideHeroPreload(result), base);
  assert(verifyGuideHeroPreload(result));
  assert.equal(
    addGuideHeroPreload(
      fixture(
        body,
        '<link rel="preload" as="image" imagesrcset="' + set + '" imagesizes="calc(100vw - 34px)">',
      ),
    ),
    fixture(
      body,
      '<link rel="preload" as="image" imagesrcset="' + set + '" imagesizes="calc(100vw - 34px)">',
    ),
  );
});
