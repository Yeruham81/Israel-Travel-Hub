import { describe, expect, it } from "vitest";
import { eilatHotelData, eilatBrowse, eilatFeaturedHotelIds } from "@/data/eilatHotelData";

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
