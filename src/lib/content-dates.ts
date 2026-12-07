import registry from "@/data/content-dates.json";

export type ContentDates = Readonly<{
  publishedAt: string;
  updatedAt: string;
  lastReviewedAt: string | null;
  origin: "legacy" | "new";
  publicationSource: string;
}>;

/** Explicit editorial dates only; never fall back to build time or file modification time. */
export const contentDates: Readonly<Record<string, ContentDates>> = Object.freeze(
  registry as Record<string, ContentDates>,
);

/** Accept a site path with or without its final slash, not URLs, query strings or aliases. */
export function getContentDates(path: string): ContentDates | undefined {
  if (!/^\/(?:[a-z0-9-]+\/)*[a-z0-9-]*\/?$/.test(path) || path.includes("//")) {
    return undefined;
  }
  const canonicalPath = path === "/" || path.endsWith("/") ? path : path + "/";
  return Object.hasOwn(contentDates, canonicalPath) ? contentDates[canonicalPath] : undefined;
}

export function isContentDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString().slice(0, 10) === value;
}

/** Shared invariant checks for tests and future metadata/export integrations. */
export function validateContentDates(
  dates: Readonly<Record<string, ContentDates>>,
  paths: readonly string[],
  asOf: string,
): string[] {
  const errors: string[] = [];
  if (!isContentDate(asOf)) return ["Invalid validation date"];
  const expected = new Set(paths);
  if (expected.size !== paths.length) errors.push("Duplicate expected path");
  for (const path of expected) {
    if (!Object.hasOwn(dates, path)) errors.push("Missing date record: " + path);
  }
  for (const [path, record] of Object.entries(dates)) {
    if (!expected.has(path)) errors.push("Unexpected date record: " + path);
    if (!isContentDate(record.publishedAt) || !isContentDate(record.updatedAt)) {
      errors.push("Invalid calendar date: " + path);
      continue;
    }
    if (record.updatedAt < record.publishedAt) errors.push("Update before publication: " + path);
    if (record.publishedAt > asOf || record.updatedAt > asOf) {
      errors.push("Future editorial date: " + path);
    }
    if (record.lastReviewedAt !== null) {
      if (!isContentDate(record.lastReviewedAt)) {
        errors.push("Invalid review date: " + path);
      } else {
        if (record.lastReviewedAt > asOf) errors.push("Future review date: " + path);
      }
    }
    if (!["legacy", "new"].includes(record.origin) || !record.publicationSource.trim()) {
      errors.push("Missing publication provenance: " + path);
    }
  }
  return errors;
}
