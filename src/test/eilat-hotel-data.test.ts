import { describe, expect, it } from "vitest";
import { eilatHotelFacts } from "@/data/eilatHotelFacts";
import { eilatHotelData, eilatBrowse, eilatFeaturedHotelIds } from "@/data/eilatHotelData";
import { eilatHotelRecommendations, linksForPage, getSource } from "@/data/registry";
import { hotelAffiliateUrl, hotelBrowseAffiliateUrl } from "@/lib/hotel-affiliate";

describe("Eilat hotel data", () => {
  it("contains 15 distinct properties and one distinct Expedia browse link", () => {
    expect(eilatHotelData).toHaveLength(15);
    expect(new Set(eilatHotelData.map((h) => h.id)).size).toBe(15);
    const urls = [...eilatHotelData.map((h) => h.affiliateUrl), eilatBrowse.affiliateUrl];
    expect(new Set(urls).size).toBe(16);
    for (const url of urls) expect(url).toMatch(/^https:\/\/expedia\.tpk\.lv\/[A-Za-z0-9]+$/);
    for (const h of eilatHotelData) expect(h.sourceUrl).toMatch(/\.h\d+\.Hotel-Information$/);
  });
  it("has six distinct featured properties and four location groups", () => {
    expect(new Set(eilatFeaturedHotelIds).size).toBe(6);
    expect(eilatFeaturedHotelIds.every((id) => eilatHotelData.some((h) => h.id === id))).toBe(true);
    expect(new Set(eilatHotelData.map((h) => h.area)).size).toBe(4);
    expect(eilatHotelData.some((h) => h.styles.length > 1)).toBe(true);
  });
});

describe("Eilat hotel registry", () => {
  it("resolves every hotel, source and affiliate offer in the shared registry", () => {
    const offers = linksForPage("stay-eilat");
    expect(offers).toHaveLength(15);
    for (const hotel of eilatHotelRecommendations) {
      const data = eilatHotelData.find((item) => item.id === hotel.id)!;
      const offer = offers.find((item) => item.id === `hotel-${hotel.id}-expedia`)!;
      expect(getSource(hotel.sourceId).url).toBe(data.sourceUrl);
      expect(getSource(`hotel-${hotel.id}-official`).url).toBe(
        eilatHotelFacts[hotel.id]!.officialUrl,
      );
      expect(hotel.resortFacts.beach).toBe(eilatHotelFacts[hotel.id]!.beach);
      expect(offer.isAffiliate).toBe(true);
      expect(offer.ctaLabel).toBe("Check rooms & rates");
      expect(offer.url).toBe(data.affiliateUrl);
      expect(
        new URL(hotelAffiliateUrl(offer, "stay-eilat", hotel.id)).searchParams.get("sub_id"),
      ).toBe(`itt_stay_eilat_${hotel.id.replaceAll("-", "_")}`);
    }
    for (const [category, code] of [
      ["family", "31LkIQxw"],
      ["luxury", "iNDr49tN"],
      ["all-inclusive", "oy6uGbFW"],
    ] as const) {
      const pageId = `stay-eilat-${category}`;
      const offers = linksForPage(`${pageId}-browse`);
      expect(offers).toHaveLength(1);
      const offer = offers[0]!;
      expect(offer.isAffiliate).toBe(true);
      expect(offer.url).toBe("https://expedia.tpk.lv/" + code);
      expect(new URL(hotelBrowseAffiliateUrl(offer, pageId)).searchParams.get("sub_id")).toBe(
        `itt_${pageId.replaceAll("-", "_")}_category_eilat_${category.replaceAll("-", "_")}_expedia`,
      );
    }
    const browse = linksForPage("stay-eilat-browse");
    expect(browse).toHaveLength(1);
    const browseOffer = browse[0];
    if (!browseOffer) throw new Error("Missing Eilat browse offer");
    expect(browseOffer.url).toBe(eilatBrowse.affiliateUrl);
    expect(browseOffer.isAffiliate).toBe(true);
    expect(
      new URL(hotelBrowseAffiliateUrl(browseOffer, "stay-eilat")).searchParams.get("sub_id"),
    ).toBe("itt_stay_eilat_hotels_eilat_expedia");
  });
});
