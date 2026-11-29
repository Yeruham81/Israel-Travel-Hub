import assert from "node:assert/strict";
import { test } from "node:test";
import { addTravelBlogPreloads, verifyTravelBlogPreloads } from "./travel-blog-desktop-preload.mjs";

const card = (name) =>
  `<article data-testid="guide-directory-card"><img src="/${name}.webp" srcset="/${name}-384.webp 384w, /${name}.webp 755w" sizes="auto, (min-width: 1280px) 360px, 100vw" loading="lazy" alt="Guide"></article>`;
const fixture =
  "<!doctype html><html><head><title>Travel Blog</title></head><body>" +
  ["one", "two", "three", "four"].map(card).join("") +
  "</body></html>";

test("adds three media-qualified responsive preloads without changing the body", () => {
  const result = addTravelBlogPreloads(fixture);
  verifyTravelBlogPreloads(result);
  assert.equal(result.split("<body>")[1], fixture.split("<body>")[1]);
  assert.equal((result.match(/media="\(min-width: 1280px\)"/g) || []).length, 3);
  assert.equal((result.match(/fetchpriority="high"/g) || []).length, 1);
  assert(!result.split("</head>")[0].includes("/four"));
  assert(!result.split("</head>")[0].includes("href="));
});

test("reads current rendered order and current image variants", () => {
  const result = addTravelBlogPreloads(fixture.replaceAll("/one", "/new-image"));
  verifyTravelBlogPreloads(result);
  assert(result.includes('imagesrcset="/new-image-384.webp 384w, /new-image.webp 755w"'));
});

test("rejects repeated processing, absent responsive images and altered media", () => {
  const result = addTravelBlogPreloads(fixture);
  assert.throws(() => addTravelBlogPreloads(result));
  assert.throws(() => addTravelBlogPreloads(fixture.replace("loading=\"lazy\"", "loading=\"eager\"")));
  assert.throws(() => verifyTravelBlogPreloads(result.replace('media="(min-width: 1280px)"', "")));
  assert.throws(() => verifyTravelBlogPreloads(fixture));
});
