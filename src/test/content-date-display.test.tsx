import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { PageUpdated } from "@/components/PageUpdated";
import { contentDates } from "@/lib/content-dates";

describe("whole-page editorial date display", () => {
  it("renders the three registry fields independently for every canonical path", () => {
    for (const [path, dates] of Object.entries(contentDates)) {
      const doc = new DOMParser().parseFromString(
        renderToStaticMarkup(<PageUpdated path={path} />),
        "text/html",
      );
      expect(doc.querySelector<HTMLTimeElement>('time[data-content-date="published"]')?.dateTime, path).toBe(
        dates.publishedAt,
      );
      expect(doc.querySelector<HTMLTimeElement>('time[data-content-date="updated"]')?.dateTime, path).toBe(
        dates.updatedAt,
      );
      expect(doc.querySelector<HTMLTimeElement>('time[data-content-date="reviewed"]')?.dateTime ?? null, path).toBe(
        dates.lastReviewedAt,
      );
      expect(Boolean(doc.querySelector("[data-content-review-unknown]")), path).toBe(
        dates.lastReviewedAt === null,
      );
    }
  });

  it("does not fabricate a review date for an unknown path or a newly published page", () => {
    expect(renderToStaticMarkup(<PageUpdated path="/not-a-page/" />)).toBe("");
    const html = renderToStaticMarkup(<PageUpdated path="/accommodation/eilat/" />);
    expect(html).toContain("Not recorded");
    expect(html).not.toContain('data-content-date="reviewed"');
  });
});
