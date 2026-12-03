import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { JSDOM } from "jsdom";
import { readFares } from "./fare-registry.mjs";

const registryPath = "admin-app/private/src/airport-fares.json";
const marker = "[data-airport-fare]";
const dedicated = {
  "tel-aviv": "tel-aviv",
  jerusalem: "jerusalem",
  haifa: "haifa",
  "dead-sea": "ein-bokek",
};
const moneyPattern =
  /(?:₪|\$|€|\b(?:ILS|NIS|USD|EUR)\b)\s*(\d+(?:,\d{3})*(?:\.\d+)?)(?![\d.,])|(?<![\d.,])(\d+(?:,\d{3})*(?:\.\d+)?)\s*(?:₪|\$|€|\b(?:ILS|NIS|USD|EUR)\b)/gi;

function moneyTokens(text) {
  return [...text.matchAll(moneyPattern)].map((match) => ({
    token: match[0].replace(/\s+/g, "").replaceAll(",", "").toUpperCase(),
    amount: Number((match[1] || match[2]).replaceAll(",", "")),
  }));
}

function ilsTokens(text) {
  return moneyTokens(text).filter((item) => /₪|ILS|NIS/.test(item.token));
}

function textOf(node) {
  const walker = node.ownerDocument.createTreeWalker(node, 4);
  const parts = [];
  for (let text = walker.nextNode(); text; text = walker.nextNode()) {
    parts.push(text.nodeValue);
  }
  return parts.join(" ");
}

export function expectedFarePages(amounts) {
  const result = new Map([["/airport-transfers/", [...amounts.keys()].sort()]]);
  for (const [id, slug] of Object.entries(dedicated)) {
    result.set("/airport-transfers/" + slug + "/", [id]);
    result.set("/travel-blog/ben-gurion-airport-to-" + slug + "/", [id]);
  }
  return result;
}

function schemaMoney(value, entries, at = "$") {
  if (typeof value === "string") {
    for (const item of moneyTokens(value)) entries.push(at + ":" + item.token);
  }
  if (!value || typeof value !== "object") return;
  for (const [key, child] of Object.entries(value)) {
    const next = at + "." + key;
    if (/^(?:price|lowPrice|highPrice|minPrice|maxPrice|priceCurrency|priceRange)$/i.test(key)) {
      entries.push(next + ":" + JSON.stringify(child));
    }
    schemaMoney(child, entries, next);
  }
}

/** Compare the real prerendered visible price, not just a hidden attribute. */
export function inspectFareHtml(html, page, amounts) {
  const dom = new JSDOM(html);
  try {
    const doc = dom.window.document;
    const marked = [];
    for (const element of doc.querySelectorAll(marker)) {
      assert(!element.parentElement?.closest(marker), page + ": nested airport fare markers");
      const id = element.getAttribute("data-airport-fare");
      assert(amounts.has(id), page + ": unknown airport fare " + id);
      const expected = amounts.get(id);
      const prices = ilsTokens(textOf(element));
      assert(
        prices.length > 0 && prices.every((item) => item.amount === expected),
        page + ": wrong visible ILS fare for " + id + "; expected " + expected,
      );
      for (const fx of element.querySelectorAll("[data-ils]")) {
        assert.equal(Number(fx.getAttribute("data-ils")), expected, page + ": FX basis " + id);
      }
      marked.push(id);
      element.remove();
    }
    const expected = expectedFarePages(amounts).get(page) || [];
    assert.deepEqual(
      marked.sort(),
      expected,
      page + ": unexpected or missing private fare displays",
    );

    const metadata = [
      doc.title,
      ...[...doc.querySelectorAll("head meta[content]")].map((el) => el.getAttribute("content")),
    ].join(" ");
    const schema = [];
    for (const script of doc.querySelectorAll('script[type="application/ld+json"]')) {
      schemaMoney(JSON.parse(script.textContent), schema);
    }
    for (const el of doc.querySelectorAll("script, style, template, noscript")) el.remove();
    const visible = moneyTokens(textOf(doc.body));
    const meta = moneyTokens(metadata);
    const matches = new Set(amounts.values());
    const candidates = [...visible, ...meta]
      .filter((item) => /₪|ILS|NIS/.test(item.token) && matches.has(item.amount))
      .map((item) => item.token);
    for (const item of schema) {
      const value = item.slice(item.lastIndexOf(":") + 1);
      const numeric = /^"?\d+"?$/.test(value) ? Number(value.replaceAll('"', "")) : NaN;
      if (matches.has(numeric) || ilsTokens(value).some((token) => matches.has(token.amount))) {
        candidates.push("schema " + item);
      }
    }
    return {
      marked,
      outside: {
        text: visible.map((item) => item.token).sort(),
        metadata: meta.map((item) => item.token).sort(),
        schema: schema.sort(),
      },
      candidates: [...new Set(candidates)].sort(),
    };
  } finally {
    dom.window.close();
  }
}

export function compareFareProbe(baseline, probe) {
  assert.deepEqual(
    Object.keys(probe).sort(),
    Object.keys(baseline).sort(),
    "Probe page set changed",
  );
  for (const page of Object.keys(baseline)) {
    assert.deepEqual(probe[page].marked, baseline[page].marked, page + ": fare route set changed");
    assert.deepEqual(
      probe[page].outside,
      baseline[page].outside,
      page +
        ": price outside registered private-fare displays changed; review text, metadata or schema",
    );
  }
}

export function auditFareExport(root, amounts, { report = true } = {}) {
  const sitemap = fs.readFileSync(path.join(root, "sitemap.xml"), "utf8");
  const pages = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(
    (match) => new URL(match[1]).pathname,
  );
  assert(pages.length >= 50 && new Set(pages).size === pages.length, "Invalid fare audit sitemap");
  for (const page of expectedFarePages(amounts).keys()) {
    assert(pages.includes(page), "Fare page missing from sitemap: " + page);
  }
  const result = {};
  let occurrences = 0;
  for (const page of [...pages, "/404.html"]) {
    const file = page === "/404.html" ? "404.html" : page.slice(1) + "index.html";
    const html = fs.readFileSync(path.join(root, file), "utf8");
    const checked = inspectFareHtml(html, page, amounts);
    result[page] = { marked: checked.marked, outside: checked.outside };
    occurrences += checked.marked.length;
    if (report && checked.marked.length) console.log("FARE PAGE " + page + ": " + checked.marked);
    if (report && checked.candidates.length) {
      console.log("FARE REVIEW " + page + ": " + checked.candidates.join(", "));
    }
  }
  console.log(
    "Fare HTML audit: " +
      pages.length +
      " sitemap pages + 404; " +
      occurrences +
      " verified displays.",
  );
  return result;
}

/** Ordinary public GETs, without cache-busting, must show every registered fare. */
export async function verifyPublicFares(
  origin,
  amounts,
  {
    fetcher = fetch,
    attempts = 3,
    pause = () => new Promise((resolve) => setTimeout(resolve, 4000)),
  } = {},
) {
  const base = new URL(origin);
  assert(
    base.protocol === "https:" &&
      base.pathname === "/" &&
      !base.search &&
      !base.hash &&
      !base.username &&
      !base.password,
    "Invalid public origin",
  );
  const pages = [...expectedFarePages(amounts).keys()];
  let pending = pages;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    const results = await Promise.all(
      pending.map(async (page) => {
        try {
          const response = await fetcher(new URL(page, base), {
            redirect: "error",
            signal: AbortSignal.timeout(15000),
            headers: { Accept: "text/html" },
          });
          assert.equal(response.status, 200, "HTTP " + response.status);
          assert(/^text\/html\b/i.test(response.headers.get("content-type") || ""), "Not HTML");
          const html = await response.text();
          assert(html.length <= 4_000_000, "HTML too large");
          inspectFareHtml(html, page, amounts);
          console.log("PUBLIC FARE OK " + page);
          return null;
        } catch {
          console.log("PUBLIC FARE NOT VERIFIED " + page + " (attempt " + attempt + ")");
          return page;
        }
      }),
    );
    pending = results.filter(Boolean);
    if (!pending.length) return;
    if (attempt < attempts) await pause();
  }
  throw new Error("Public fares not verified: " + pending.join(", "));
}

async function main() {
  const [mode, file] = process.argv.slice(2);
  const amounts = readFares(fs.readFileSync(registryPath, "utf8"));
  if (mode === "--public") {
    await verifyPublicFares(file, amounts);
    return;
  }
  if (mode === "--probe") {
    // Only called in an isolated CI checkout with a shell restoration trap.
    const occupied = new Set(amounts.values());
    let candidate = 13701;
    const values = [...amounts.keys()].map((id) => {
      while (occupied.has(candidate)) candidate++;
      const amount = candidate++;
      return [id, amount];
    });
    fs.writeFileSync(registryPath, JSON.stringify(Object.fromEntries(values), null, 2) + "\n");
    return;
  }
  const result = auditFareExport(".output/public", amounts);
  if (mode === "--capture" && file) fs.writeFileSync(file, JSON.stringify(result));
  else if (mode === "--compare" && file) {
    compareFareProbe(JSON.parse(fs.readFileSync(file, "utf8")), result);
    console.log(
      "PASS: changed fare build updates registered pages and preserves other monetary content.",
    );
  } else assert(!mode, "Unsupported fare HTML audit command");
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url))
  await main();
