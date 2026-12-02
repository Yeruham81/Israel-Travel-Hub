#!/usr/bin/env node
/**
 * Read the actual static HTML produced for every sitemap URL. Report editorial
 * SEO problems without changing URLs, titles or indexability on the server.
 * Missing/duplicate head elements, long descriptions and non-neutral search
 * snippets fail the build; title length advice remains editorial guidance.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { JSDOM } from "jsdom";

const asFile = (root, pathname) =>
  join(root, pathname === "/" ? "index.html" : pathname.replace(/^\/+|\/+$/g, "") + "/index.html");

const namedPageExceptions = new Set(["/about-me/", "/privacy-policy/", "/terms-of-use/"]);
const firstPerson = /\b(?:i|my|mine|myself|me|we|our|ours|ourselves)\b/i;

export function auditSiteMeta({ root, paths, overrides = {} }) {
  const allowedFields = new Set(["title", "description", "og_title", "og_description", "og_image"]);
  if (!overrides || typeof overrides !== "object" || Array.isArray(overrides))
    throw new Error("Invalid SEO override registry");
  const knownPaths = new Set(paths);
  for (const [path, fields] of Object.entries(overrides)) {
    if (
      !knownPaths.has(path) ||
      !fields ||
      typeof fields !== "object" ||
      Array.isArray(fields) ||
      !Object.keys(fields).length
    )
      throw new Error("Invalid SEO override path: " + path);
    for (const [key, value] of Object.entries(fields)) {
      if (!allowedFields.has(key) || typeof value !== "string" || !value.trim())
        throw new Error("Invalid SEO override field: " + path + " / " + key);
      if (key === "og_image") {
        if (
          !/^\/(?:images|assets)\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_.-]+\.(?:webp|avif|png|jpe?g|gif)$/i.test(
            value,
          ) ||
          !existsSync(join(root, value.slice(1)))
        )
          throw new Error("SEO override image is absent from the static export: " + path);
      } else if (value.length > (key.includes("description") ? 160 : 140)) {
        throw new Error("SEO override text exceeds storage limit: " + path + " / " + key);
      }
    }
  }
  const critical = [],
    advice = [],
    titles = new Map(),
    descriptions = new Map();
  let pages = 0,
    withImages = 0;
  for (const pathname of paths) {
    const dom = new JSDOM(readFileSync(asFile(root, pathname), "utf8"));
    const doc = dom.window.document;
    const titlesOnPage = [...doc.head.querySelectorAll("title")].map((el) => el.textContent.trim());
    const descriptionsOnPage = [...doc.head.querySelectorAll('meta[name="description"]')].map(
      (el) => (el.getAttribute("content") || "").trim(),
    );
    const h1s = [...doc.querySelectorAll("main h1")];
    const ogTitles = doc.head.querySelectorAll('meta[property="og:title"]');
    const ogDescriptions = doc.head.querySelectorAll('meta[property="og:description"]');
    const ogImages = doc.head.querySelectorAll('meta[property="og:image"]');
    const title = titlesOnPage[0] || "";
    const description = descriptionsOnPage[0] || "";

    pages++;
    if (titlesOnPage.length !== 1 || !title)
      critical.push(pathname + ": expected one nonempty title");
    if (descriptionsOnPage.length !== 1 || !description)
      critical.push(pathname + ": expected one nonempty meta description");
    if (h1s.length !== 1) critical.push(pathname + ": expected one main H1; found " + h1s.length);
    const override = overrides[pathname];
    if (override?.title !== undefined && title !== override.title)
      critical.push(pathname + ": published title differs from SEO override");
    if (override?.description !== undefined && description !== override.description)
      critical.push(pathname + ": published description differs from SEO override");
    if (
      ogTitles.length !== 1 ||
      ogTitles[0]?.getAttribute("content") !== (override?.og_title ?? title)
    )
      critical.push(pathname + ": og:title differs from expected title");
    if (
      ogDescriptions.length !== 1 ||
      ogDescriptions[0]?.getAttribute("content") !== (override?.og_description ?? description)
    )
      critical.push(pathname + ": og:description differs from expected description");
    if (override?.og_image) {
      const image = ogImages[0]?.getAttribute("content");
      const pageUrl = doc.head.querySelector('link[rel="canonical"]')?.getAttribute("href");
      if (!pageUrl || image !== new URL(override.og_image, pageUrl).href)
        critical.push(pathname + ": og:image differs from SEO override");
    }
    if (ogImages.length === 1 && ogImages[0]?.getAttribute("content")) withImages++;
    else advice.push(pathname + ": missing one social preview image");
    if (title) {
      if (titles.has(title))
        critical.push(pathname + ": duplicate title also on " + titles.get(title));
      titles.set(title, pathname);
      if (title.length < 27 || title.length > 75)
        advice.push(pathname + ": title length " + title.length + " characters");
    }
    if (description) {
      if (descriptions.has(description))
        advice.push(pathname + ": meta description repeats " + descriptions.get(description));
      descriptions.set(description, pathname);
      if (description.length > 160)
        critical.push(
          pathname + ": description exceeds 160 characters (" + description.length + ")",
        );
      else if (description.length < 90)
        advice.push(pathname + ": description length " + description.length + " characters");
    }
    for (const [field, value] of [
      ["title", title],
      ["description", description],
    ]) {
      if (firstPerson.test(value) || /\b(?:us|Us)\b/.test(value))
        critical.push(pathname + ": first-person wording in meta " + field);
      if (!namedPageExceptions.has(pathname) && /\bMoshe\s+Barak\b/i.test(value))
        critical.push(pathname + ": personal name in meta " + field);
    }
    if (/\b(?:demo|sample|coming soon)\b/i.test(title + " " + description))
      advice.push(pathname + ": possible preview/unfinished language in search snippet");
    dom.window.close();
  }
  console.log(
    "[seo-meta] Audited " +
      pages +
      " sitemap pages; " +
      titles.size +
      " unique page titles; " +
      withImages +
      " social preview images; " +
      critical.length +
      " critical errors and " +
      advice.length +
      " editorial review points.",
  );
  for (const item of advice.slice(0, 100)) console.warn("[seo-meta] REVIEW " + item);
  if (advice.length > 100)
    console.warn("[seo-meta] ...plus " + (advice.length - 100) + " other review points");
  if (critical.length) {
    for (const item of critical.slice(0, 100)) console.error("[seo-meta] ERROR " + item);
    throw new Error(critical.length + " critical sitemap SEO errors");
  }
  return { pages, uniqueTitles: titles.size, withImages, advice };
}
