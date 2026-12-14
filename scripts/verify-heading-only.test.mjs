import assert from "node:assert/strict";
import { test } from "node:test";
import { compareHeadingHtml } from "./verify-heading-only.mjs";

const wrap = (content) =>
  '<!doctype html><html lang="en"><head><title>travel tips</title>' +
  '<meta name="description" content="travel tips"><script type="application/ld+json">{"name":"travel tips"}</script>' +
  '</head><body><div id="main">' +
  content +
  "</div></body></html>";

const original = wrap(
  '<h1 id="title">Travel <a href="/guide/">tips</a></h1><h2>Area A</h2>' +
    '<p>travel tips</p><nav><h2>travel tips</h2></nav><button>travel tips</button>',
);

test("accepts only case changes inside eligible heading text, including a nested title link", () => {
  const result = compareHeadingHtml(original, original.replace(">tips</a>", ">Tips</a>"));
  assert.deepEqual(result.changes, [
    { page: "fixture", tag: "h1", before: "Travel tips", after: "Travel Tips" },
  ]);
});

test("rejects non-heading copy, navigation, attributes, metadata and non-case changes", () => {
  for (const candidate of [
    original.replace("<p>travel tips", "<p>Travel Tips"),
    original.replace("<nav><h2>travel tips", "<nav><h2>Travel Tips"),
    original.replace("<button>travel tips", "<button>Travel Tips"),
    original.replace('href="/guide/"', 'href="/Guide/"'),
    original.replace("<title>travel tips", "<title>Travel Tips"),
    original.replace('content="travel tips"', 'content="Travel Tips"'),
    original.replace('{"name":"travel tips"}', '{"name":"Travel Tips"}'),
    original.replace(">tips</a>", ">Tips!</a>"),
    original.replace(">tips</a>", ">Tips </a>"),
    original.replace('id="title"', 'id="Title"'),
    original.replace("<h2>Area A</h2>", "<h3>Area A</h3>"),
  ]) {
    assert.throws(() => compareHeadingHtml(original, candidate));
  }
});

test("allows build-generated JS differences while retaining ordinary asset attributes", () => {
  const before = wrap(
    '<h1>travel tips</h1><img src="/assets/photo.webp" alt="travel tips">' +
      '<script type="module" src="/assets/index-old.js"></script>',
  );
  const after = before.replace("index-old.js", "index-new.js").replace("<h1>travel", "<h1>Travel");
  assert.equal(compareHeadingHtml(before, after).changes.length, 1);
  assert.throws(() => compareHeadingHtml(before, after.replace("photo.webp", "Photo.webp")));
});
