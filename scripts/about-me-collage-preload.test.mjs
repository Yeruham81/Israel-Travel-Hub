import assert from "node:assert/strict";
import { test } from "node:test";
import {
  addAboutCollagePreload,
  removeAboutCollagePreload,
  verifyAboutCollagePreload,
} from "./about-me-collage-preload.mjs";

const module = '<link rel="modulepreload" href="/main.js">';
const viewport = '<meta name="viewport" content="width=device-width, initial-scale=1">';
const img =
  '<img src="/collage.webp" srcset="/collage.webp 681w" sizes="auto, 100vw" loading="lazy">';
const html =
  "<!doctype html><html><head>" +
  viewport +
  module +
  '</head><body><section aria-labelledby="experience-heading">' +
  img +
  "</section></body></html>";

test("adds exactly the tested desktop hint before modules without changing body bytes", () => {
  const result = addAboutCollagePreload(html);
  assert(result.includes('media="(min-width: 1280px) and (min-height: 850px)"'));
  assert(result.includes('imagesrcset="/collage.webp 681w"'));
  assert(result.includes('fetchpriority="high"'));
  assert(result.indexOf("data-about-collage-preload") < result.indexOf(module));
  assert.equal(removeAboutCollagePreload(result), html);
  verifyAboutCollagePreload(result);
});

test("rejects missing, repeated, altered or overlapping hints", () => {
  const result = addAboutCollagePreload(html);
  assert.throws(() => verifyAboutCollagePreload(html));
  assert.throws(() => addAboutCollagePreload(result));
  assert.throws(() => verifyAboutCollagePreload(result.replace("850px", "849px")));
  assert.throws(() =>
    addAboutCollagePreload(
      html.replace(module, '<link rel="preload" as="image" href="/collage.webp">' + module),
    ),
  );
});

test("requires review if the image loading mechanism or responsive set changes", () => {
  for (const changed of [
    html.replace('loading="lazy"', 'loading="eager"'),
    html.replace("/collage.webp 681w", "/small.webp 320w, /collage.webp 681w"),
    html.replace('src="/collage.webp"', 'src="/different.webp"'),
    html.replace("experience-heading", "other-heading"),
  ]) {
    assert.throws(() => addAboutCollagePreload(changed));
  }
});
