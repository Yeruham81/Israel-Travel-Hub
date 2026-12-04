import assert from "node:assert/strict";
import { test } from "node:test";
import {
  addTravelBlogPreloads,
  removeTravelBlogPreloads,
  verifyTravelBlogPreloads,
} from "./travel-blog-desktop-preload.mjs";

const card = (name) =>
  `<article data-testid="guide-directory-card"><img src="/${name}.webp" srcset="/${name}-384.webp 384w, /${name}.webp 755w" sizes="auto, (min-width: 1280px) 360px, 100vw" loading="lazy" alt="Guide"></article>`;
const module = '<link rel="modulepreload" href="/main.js">';
const viewport = '<meta name="viewport" content="width=device-width, initial-scale=1">';
const fixture =
  "<!doctype html><html><head><title>Travel Blog</title>" +
  viewport +
  module +
  "</head><body>" +
  ["one", "two", "three", "four"].map(card).join("") +
  "</body></html>";

test("adds four media-qualified responsive preloads without changing other HTML", () => {
  const result = addTravelBlogPreloads(fixture);
  verifyTravelBlogPreloads(result);
  assert.equal(removeTravelBlogPreloads(result), fixture);
  assert(result.lastIndexOf("data-travel-blog-preload") < result.indexOf(module));
  assert.equal((result.match(/media="\(min-width: 1280px\)"/g) || []).length, 3);
  assert.equal((result.match(/media="\(max-width: 639px\)"/g) || []).length, 1);
  assert.equal((result.match(/fetchpriority="high"/g) || []).length, 4);
  assert(result.includes('imagesizes="(min-width: 1280px) 360px, 100vw"'));
  assert(!result.split("</head>")[0].includes("/four"));
  assert.equal((result.split("</head>")[0].match(/href=/g) || []).length, 1);
});

test("reads current rendered order and current image variants", () => {
  const result = addTravelBlogPreloads(fixture.replaceAll("/one", "/new-image"));
  verifyTravelBlogPreloads(result);
  assert(result.includes('imagesrcset="/new-image-384.webp 384w, /new-image.webp 755w"'));
});

test("rejects repeated processing, absent responsive images and altered media", () => {
  const result = addTravelBlogPreloads(fixture);
  assert.throws(() => addTravelBlogPreloads(result));
  assert.throws(() => addTravelBlogPreloads(fixture.replace('loading="lazy"', 'loading="eager"')));
  assert.throws(() => verifyTravelBlogPreloads(result.replace('media="(min-width: 1280px)"', "")));
  assert.throws(() => verifyTravelBlogPreloads(fixture));
});

test("uses the first rendered card for mobile and rejects overlapping hints", () => {
  const changed = fixture.replace(card("one") + card("two"), card("two") + card("one"));
  const result = addTravelBlogPreloads(changed);
  verifyTravelBlogPreloads(result);
  const head = result.split("</head>")[0];
  assert.equal((head.match(/imagesrcset="\/two-384.webp 384w, \/two.webp 755w"/g) || []).length, 2);
  assert.throws(() =>
    addTravelBlogPreloads(
      fixture.replace(module, '<link rel="preload" as="image" href="/one.webp">' + module),
    ),
  );
  assert.throws(() =>
    verifyTravelBlogPreloads(result.replace('fetchpriority="high"', 'fetchpriority="auto"')),
  );
  assert.throws(() => addTravelBlogPreloads(fixture.replace(viewport, "")));
});
