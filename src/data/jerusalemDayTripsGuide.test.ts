import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { travelGuidePaths } from "@/data/travel-guide-paths";
import { jerusalemDayTripsGuide } from "@/data/jerusalemDayTripsGuide";
import { jerusalemDayTripTours } from "@/data/jerusalemDayTripTours";
import { affiliateConfig } from "@/data/registry";
import { stage5PhotoSrcSet } from "@/lib/stage5-photo-variants";

describe("Jerusalem day trip guide", () => {
  it("provides five round-trip itineraries and fifteen tracked offers", () => {
    const ids = jerusalemDayTripsGuide.comparison.rowAnchors ?? [];
    expect(ids).toHaveLength(5);
    expect(travelGuidePaths.jerusalemDayTrips).toBe("/travel-blog/day-trips-from-jerusalem/");
    expect(jerusalemDayTripsGuide.related).toHaveLength(6);
    expect(jerusalemDayTripsGuide.related).toContain("telAvivDayTrips");
    for (const id of ids) {
      expect(jerusalemDayTripsGuide.sections.some((section) => section.id === id)).toBe(true);
      const group = jerusalemDayTripTours[id]!;
      expect(group.tours).toHaveLength(3);
      expect(group.searchLinks).toHaveLength(2);
      for (const offer of [...group.tours, ...group.searchLinks]) {
        const url = new URL(affiliateConfig[offer.id]!.trackingUrl);
        expect(url.hostname).toBe("tp.media");
        expect(url.searchParams.get("marker")).toBe("622032.daytripsjslm");
        expect(url.searchParams.get("u")).toBe(offer.sourceUrl);
      }
      for (const tour of group.tours) {
        expect(tour.duration).toBeTruthy();
        if (tour.price) expect(tour.price.amount).toBeGreaterThan(0);
        if (tour.rating) expect(tour.rating.value).toBeGreaterThan(0);
        expect(existsSync("public" + tour.image)).toBe(true);
      }
    }
  });

  it("uses a different image for every tour card and editorial photo", () => {
    const cards = Object.values(jerusalemDayTripTours).flatMap((group) => group.tours);
    expect(cards).toHaveLength(15);
    expect(new Set(cards.map((card) => card.image)).size).toBe(cards.length);
    const editorialPhotos = jerusalemDayTripsGuide.sections.flatMap((section) => [
      section.photo?.src,
      section.additionalPhoto?.src,
    ]);
    for (const card of cards) {
      expect(editorialPhotos).not.toContain(card.image);
      expect(card.image).not.toBe(jerusalemDayTripsGuide.photo.src);
    }
  });

  it("has three responsive WebP sizes for every new editorial photo", () => {
    const itinerarySections = jerusalemDayTripsGuide.sections.filter((section) =>
      (jerusalemDayTripsGuide.comparison.rowAnchors ?? []).includes(section.id),
    );
    expect(itinerarySections).toHaveLength(5);
    expect(itinerarySections.every((section) => section.photo && section.additionalPhoto)).toBe(
      true,
    );
    const photos = [
      jerusalemDayTripsGuide.photo,
      ...jerusalemDayTripsGuide.sections.flatMap((section) => [
        ...(section.photo ? [section.photo] : []),
        ...(section.additionalPhoto ? [section.additionalPhoto] : []),
        ...(section.subsections ?? []).flatMap((sub) => (sub.photo ? [sub.photo] : [])),
      ]),
    ];
    for (const photo of photos) {
      expect(existsSync("public" + photo.src)).toBe(true);
      const variants = stage5PhotoSrcSet(photo.src)?.split(", ") ?? [];
      expect(variants).toHaveLength(3);
      for (const variant of variants)
        expect(existsSync("public" + variant.split(" ")[0])).toBe(true);
    }
  });
});
