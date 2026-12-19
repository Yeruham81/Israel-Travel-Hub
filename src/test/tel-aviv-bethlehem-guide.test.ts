import { describe, expect, it } from "vitest";
import { travelGuides, guideDirectory } from "@/data/travelGuides";
import { travelGuidePaths } from "@/data/travel-guide-paths";
import { affiliateConfig } from "@/data/registry";
import { telAvivBethlehemTourCards } from "@/data/telAvivBethlehemTourOffers";

describe("Tel Aviv to Bethlehem guide", () => {
  it("provides the distinct route, six related guides and the essential planning sections", () => {
    const guide = travelGuides.telAvivBethlehem;
    expect(travelGuidePaths.telAvivBethlehem).toBe("/travel-blog/tel-aviv-to-bethlehem/");
    expect(guide.photo.src).not.toBe(travelGuides.bethlehem.photo.src);
    expect(guide.related).toHaveLength(6);
    expect(guideDirectory.some((entry) => entry.id === guide.id)).toBe(true);
    expect(guide.sections.map((section) => section.id)).toEqual([
      "entry-rules",
      "distance",
      "tours",
      "public-transport",
      "private",
      "driving",
      "shabbat",
      "visit",
    ]);
  });

  it("uses six distinct exact-product Travelpayouts links and page-specific SubIDs", () => {
    expect(telAvivBethlehemTourCards).toHaveLength(6);
    const urls = telAvivBethlehemTourCards.map((tour) => affiliateConfig[tour.id]?.trackingUrl);
    expect(new Set(urls).size).toBe(6);
    expect(new Set(telAvivBethlehemTourCards.map((tour) => tour.subId)).size).toBe(6);
    for (const tour of telAvivBethlehemTourCards) {
      expect(tour.subId).toMatch(/^tlv_bethlehem_/);
      expect(tour.sourceUrl).toMatch(/^https:\/\/www\.(viator|getyourguide)\.com\//);
      const link = affiliateConfig[tour.id]?.trackingUrl;
      expect(link).toMatch(/^https:\/\/(viator|getyourguide)\.(tpk\.lv|tpm\.li)\//);
    }
  });
});
