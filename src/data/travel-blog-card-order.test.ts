import { describe, expect, it } from "vitest";
import { guideDirectory, filterGuides, guideTopics } from "@/data/generated/guide-directory";
import { orderTravelBlogCards, travelBlogCardOrder } from "@/data/travel-blog-card-order";

describe("Travel Blog editorial card order", () => {
  it("contains each of the 42 approved IDs exactly once", () => {
    expect(travelBlogCardOrder).toHaveLength(42);
    expect(new Set(travelBlogCardOrder).size).toBe(42);
    const ids = new Set(guideDirectory.map((guide) => guide.id));
    expect(travelBlogCardOrder.every((id) => ids.has(id))).toBe(true);
    expect(ids.size).toBe(guideDirectory.length);
    expect(
      orderTravelBlogCards(guideDirectory)
        .slice(0, 42)
        .map((guide) => guide.id),
    ).toEqual(travelBlogCardOrder);
  });

  it("preserves the approved order when dates and input order change", () => {
    const original = [...guideDirectory];
    const changed = [...guideDirectory].reverse().map((guide, index) => ({
      ...guide,
      updatedAt: index % 2 ? "2030-01-01" : "2000-01-01",
    }));
    const ordered = orderTravelBlogCards(guideDirectory);
    expect(orderTravelBlogCards(changed).map((guide) => guide.id)).toEqual(
      ordered.map((guide) => guide.id),
    );
    expect(guideDirectory).toEqual(original);
    expect(ordered.every((guide) => original.includes(guide))).toBe(true);
  });

  it("keeps relative editorial order for every topic and search result", () => {
    const ordered = orderTravelBlogCards(guideDirectory);
    for (const topic of [undefined, ...guideTopics.map((item) => item.id), "unknown"]) {
      for (const query of ["", "Jerusalem", "airport", "hotel", "unknown"]) {
        const filtered = filterGuides(query, topic);
        const ids = new Set(filtered.map((guide) => guide.id));
        expect(orderTravelBlogCards(filtered)).toEqual(
          ordered.filter((guide) => ids.has(guide.id)),
        );
      }
    }
  });

  it("places unconfigured new guides last, in deterministic ID order", () => {
    const entries = [
      { id: "new-z", updatedAt: "2030-01-01" },
      { id: "food", updatedAt: "2000-01-01" },
      { id: "new-a", updatedAt: "2029-01-01" },
      { id: "travelTips", updatedAt: "1999-01-01" },
    ];
    expect(orderTravelBlogCards(entries).map((guide) => guide.id)).toEqual([
      "travelTips",
      "food",
      "new-a",
      "new-z",
    ]);
    expect(orderTravelBlogCards([...entries].reverse())).toEqual(orderTravelBlogCards(entries));
  });
});
