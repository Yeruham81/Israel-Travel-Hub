import { readFile } from "node:fs/promises";
import path from "node:path";
import { JSDOM } from "jsdom";

export function extractText(html) {
  const dom = new JSDOM(html);
  try {
    const doc = dom.window.document;
    const walker = doc.createTreeWalker(doc.body, dom.window.NodeFilter.SHOW_TEXT);
    const entries = [];
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const parent = node.parentElement;
      if (
        !parent ||
        parent.closest(
          "script,style,template,svg,noscript,textarea,[hidden],[aria-hidden=true],[inert]",
        )
      )
        continue;
      const text = node.nodeValue.replace(/\s+/gu, " ").trim();
      if (!text) continue;
      entries.push([
        text,
        parent.tagName.toLowerCase(),
        parent.closest("main") ? "main" : "shared",
      ]);
    }
    return entries;
  } finally {
    dom.window.close();
  }
}

export async function buildTextIndex(root, commit) {
  if (!/^[a-f0-9]{40}$/.test(commit)) throw new Error("Invalid content index commit");
  const sitemap = await readFile(path.join(root, "sitemap.xml"), "utf8");
  const pages = {};
  for (const match of sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)) {
    const url = new URL(match[1]);
    const page = url.pathname;
    if (
      !/^\/(?:[A-Za-z0-9_-]+\/)*$/.test(page) ||
      url.search ||
      url.hash ||
      Object.hasOwn(pages, page)
    )
      throw new Error("Invalid canonical content index path");
    const html = await readFile(path.join(root, page.slice(1), "index.html"), "utf8");
    const entries = extractText(html);
    if (!entries.length || !entries.some((entry) => entry[2] === "main"))
      throw new Error("Missing page text: " + page);
    pages[page] = entries;
  }
  if (!Object.keys(pages).length) throw new Error("Empty content index");
  const result = { version: 1, commit, pages };
  if (Buffer.byteLength(JSON.stringify(result)) > 16_000_000)
    throw new Error("Content index exceeds safe size");
  return result;
}

if (process.argv[1] && path.basename(process.argv[1]) === "content-text-index.mjs") {
  console.log(JSON.stringify(await buildTextIndex(process.argv[2], process.argv[3])));
}
