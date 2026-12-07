import { describe, expect, it } from "vitest";
import { collectSitemapPaths } from "../../scripts/generate-sitemap.mjs";
import {
  contentDates,
  getContentDates,
  isContentDate,
  validateContentDates,
} from "@/lib/content-dates";

const asOf = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jerusalem" }).format(new Date());

describe("canonical content dates", () => {
  it("covers exactly the public static routes, with valid non-future editorial dates", async () => {
    expect(validateContentDates(contentDates, await collectSitemapPaths(), asOf)).toEqual([]);
  });

  it("preserves original publication dates for migrated and renamed content", () => {
    expect(getContentDates("/privacy-policy/")?.publishedAt).toBe("2024-01-01");
    expect(getContentDates("/terms-of-use/")?.publishedAt).toBe("2024-01-01");
    expect(getContentDates("/attractions/masada/")?.publishedAt).toBe("2024-06-21");
    expect(getContentDates("/travel-blog/where-to-stay-in-jerusalem/")?.publishedAt).toBe(
      "2024-06-21",
    );
  });

  it("keeps new pages separate from the legacy content they replace", () => {
    expect(getContentDates("/tours/masada-dead-sea/")?.publishedAt).toBe("2026-11-26");
    expect(getContentDates("/accommodation/jerusalem/old-city/")?.publishedAt).toBe("2026-11-26");
    expect(getContentDates("/accommodation/eilat/")?.publishedAt).toBe("2026-12-06");
    expect(getContentDates("/travel-blog/best-hotels-in-eilat/")?.publishedAt).toBe("2026-12-06");
  });

  it("keeps whole-page reviews independent of substantive updates", () => {
    const record = getContentDates("/attractions/masada/")!;
    expect(record.lastReviewedAt).toBe("2026-11-27");
    expect(getContentDates("/")?.lastReviewedAt).toBe("2026-11-27");
    expect(getContentDates("/")?.updatedAt).toBe("2026-12-06");
    expect(getContentDates("/accommodation/eilat/")?.lastReviewedAt).toBeNull();
    expect(
      validateContentDates(
        { "/": { ...record, lastReviewedAt: "2026-12-07" } },
        ["/"],
        "2026-12-07",
      ),
    ).toEqual([]);
    expect(
      validateContentDates(
        { "/": { ...record, lastReviewedAt: "2026-12-08" } },
        ["/"],
        "2026-12-07",
      ),
    ).toContain("Future review date: /");
  });

  it("does not guess dates for redirects, API routes or unknown paths", () => {
    expect(getContentDates("/attractions/masada")).toEqual(getContentDates("/attractions/masada/"));
    for (const path of [
      "/travel-blog/masada/",
      "/tours/bethlehem-from-jerusalem/",
      "/api/quote-request/",
      "/not-a-page/",
      "/?q=1",
      "//",
      "https://www.israel-taxi.com/",
    ]) {
      expect(getContentDates(path)).toBeUndefined();
    }
  });

  it("rejects invalid dates and missing, extra, reversed or future records", () => {
    expect(isContentDate("2024-02-29")).toBe(true);
    for (const value of ["2026-02-29", "2026-04-31", "2026-13-01", "2026-1-01", null]) {
      expect(isContentDate(value)).toBe(false);
    }
    const record = getContentDates("/")!;
    const errors = validateContentDates(
      { "/": { ...record, publishedAt: "2026-12-09", updatedAt: "2026-12-08" } },
      ["/missing/"],
      "2026-12-07",
    );
    expect(errors).toContain("Missing date record: /missing/");
    expect(errors).toContain("Unexpected date record: /");
    expect(errors).toContain("Update before publication: /");
    expect(errors).toContain("Future editorial date: /");
  });
});
