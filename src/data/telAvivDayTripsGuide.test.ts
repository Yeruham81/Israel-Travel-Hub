import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { travelGuidePaths } from "@/data/travel-guide-paths";
import { telAvivDayTripsGuide } from "@/data/telAvivDayTripsGuide";
import { telAvivDayTripTours } from "@/data/dayTripTours";
import { affiliateConfig } from "@/data/registry";
import { stage5PhotoSrcSet } from "@/lib/stage5-photo-variants";

describe("Tel Aviv day trip guide", () => {
  it("provides five round-trip itineraries and fifteen tracked offers", () => {
    const ids = telAvivDayTripsGuide.comparison.rowAnchors ?? [];
    expect(ids).toHaveLength(5);
    expect(travelGuidePaths.telAvivDayTrips).toBe("/travel-blog/day-trips-from-tel-aviv/");
    expect(telAvivDayTripsGuide.related).toHaveLength(6);
    for (const id of ids) {
      expect(telAvivDayTripsGuide.sections.some((section) => section.id === id)).toBe(true);
      const group = telAvivDayTripTours[id]!;
      expect(group.tours).toHaveLength(3);
      expect(group.searchLinks).toHaveLength(2);
      for (const offer of [...group.tours, ...group.searchLinks]) {
        const url = new URL(affiliateConfig[offer.id]!.trackingUrl);
        expect(url.hostname).toBe("tp.media");
        expect(url.searchParams.get("marker")).toBe("622032.daytripstlv");
        expect(url.searchParams.get("u")).toBe(offer.sourceUrl);
      }
      for (const tour of group.tours) {
        expect(tour.duration).toBeTruthy();
        expect(tour.price?.amount).toBeGreaterThan(0);
        expect(tour.rating?.value).toBeGreaterThan(0);
        expect(existsSync("public" + tour.image)).toBe(true);
      }
    }
  });

  it("has three responsive WebP sizes for every new editorial photo", () => {
    const itinerarySections = telAvivDayTripsGuide.sections.filter((section) =>
      (telAvivDayTripsGuide.comparison.rowAnchors ?? []).includes(section.id),
    );
    expect(itinerarySections).toHaveLength(5);
    expect(itinerarySections.every((section) => section.photo && section.additionalPhoto)).toBe(
      true,
    );
    const photos = [
      telAvivDayTripsGuide.photo,
      ...telAvivDayTripsGuide.sections.flatMap((section) => [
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
