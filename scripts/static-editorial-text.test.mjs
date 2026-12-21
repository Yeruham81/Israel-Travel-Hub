import assert from "node:assert/strict";
import { test } from "node:test";
import { assertRequired, hasText, prose, sameText } from "./static-editorial-text.mjs";

test("heading-only title case does not invalidate editorial content", () => {
  const html = "<h2>Need a Private Transfer or Driver in Israel?</h2>";
  assert(hasText(html, "Need a private transfer or driver in Israel?"));
  assert(sameText("Getting to and Around Haifa", "Getting to and around Haifa"));
  assert(!sameText("Getting Around Haifa", "Getting to and around Haifa"));
  assert(!hasText(html, "Need a private airport pickup?"));
});

test("editorial text still requires the specified numbers and punctuation", () => {
  const html = "<p>Friday 15:45 · Tariff B</p>";
  assertRequired(html, [prose("Friday 15:45"), prose("tariff b")], "Missing: ");
  assert.throws(() => assertRequired(html, [prose("Friday 15:30")], "Missing: "), /15:30/);
  assert.throws(() => assertRequired(html, [prose("Tariff C")], "Missing: "), /Tariff C/);
});

test("literal IDs, links, and image filenames remain case-sensitive", () => {
  const html = '<a id="contact" href="/travel-blog/taxis-in-israel/"><img src="Taxi.webp"></a>';
  assertRequired(html, ['id="contact"', "/travel-blog/taxis-in-israel/", "Taxi.webp"], "Missing: ");
  for (const fragment of ['id="Contact"', "/travel-blog/Taxis-in-Israel/", "taxi.webp"]) {
    assert.throws(() => assertRequired(html, [fragment], "Missing: "), /Missing:/);
  }
});
