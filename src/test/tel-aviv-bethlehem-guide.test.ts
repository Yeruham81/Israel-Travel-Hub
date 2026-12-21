import { describe, expect, it } from "vitest";
import { travelGuides, guideDirectory } from "@/data/travelGuides";
import { travelGuidePaths } from "@/data/travel-guide-paths";
import { affiliateConfig } from "@/data/registry";
import {
  telAvivBethlehemSearchLinks,
  telAvivBethlehemTourCards,
} from "@/data/telAvivBethlehemTourOffers";
import exterior from "@/assets/guides/bethlehem/nativity-courtyard.jpg";
import { stage5PhotoSrcSet } from "@/lib/stage5-photo-variants";

describe("Tel Aviv to Bethlehem guide", () => {
  it("adds practical tips and links to Jerusalem and transport locations", () => {
    const guide = travelGuides.telAvivBethlehem;
    expect(guide.related).toContain("telAvivJerusalem");
    const transport = guide.sections.find((section) => section.id === "public-transport");
    expect(transport?.paragraphs.join(" ")).toContain("₪27");
    expect(transport?.paragraphs.join(" ")).toContain("₪19");
    const internal = transport?.inlineLinks ?? [];
    expect(internal.some((link) => link.to === "/travel-blog/tel-aviv-to-jerusalem/")).toBe(true);
    const external = transport?.inlineExternalLinks ?? [];
    expect(external.some((link) => link.text === "Jerusalem Yitzhak Navon")).toBe(true);
  });

  it("dates the group estimate and links Rav-Kav only for the Tel Aviv–Jerusalem leg", () => {
    const guide = travelGuides.telAvivBethlehem;
    expect(guide.comparison.rows.flat().join(" ")).toContain(
      "US$700 per group of up to four (as of December 2026)",
    );
    const transport = guide.sections.find((section) => section.id === "public-transport");
    expect(transport?.paragraphs.join(" ")).toContain(
      "Check local and onward fares and payment methods separately",
    );
    expect(transport?.inlineExternalLinks).toContainEqual({
      text: "Rav-Kav Online",
      href: "https://ravkavonline.co.il/en/",
    });
    const driving = guide.sections.find((section) => section.id === "driving");
    expect(driving?.paragraphs.join(" ")).toContain(
      "insurance or roadside assistance may not apply",
    );
  });

  it("provides the distinct route, six related guides and the essential planning sections", () => {
    const guide = travelGuides.telAvivBethlehem;
    expect(travelGuidePaths.telAvivBethlehem).toBe("/travel-blog/tel-aviv-to-bethlehem/");
    expect(guide.photo.src).toBe(exterior);
    // The owner explicitly approved the same photograph for both Bethlehem routes.
    const srcSet = stage5PhotoSrcSet(guide.photo.src);
    expect(srcSet).toContain("384.webp 384w");
    expect(srcSet).toContain("768.webp 768w");
    expect(srcSet).toContain("1152.webp 1152w");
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

  it("uses six distinct exact-product and two search Travelpayouts links with page-specific SubIDs", () => {
    expect(telAvivBethlehemTourCards).toHaveLength(6);
    expect(telAvivBethlehemSearchLinks).toHaveLength(2);
    const links = [...telAvivBethlehemTourCards, ...telAvivBethlehemSearchLinks];
    const urls = links.map((tour) => affiliateConfig[tour.id]?.trackingUrl);
    expect(new Set(urls).size).toBe(8);
    expect(new Set(links.map((tour) => tour.subId)).size).toBe(8);
    for (const tour of links) {
      expect(tour.subId).toMatch(/^tlv_bethlehem_/);
      expect(tour.sourceUrl).toMatch(/^https:\/\/www\.(viator|getyourguide)\.com\//);
      const link = affiliateConfig[tour.id]?.trackingUrl;
      expect(link).toMatch(/^https:\/\/(viator|getyourguide)\.(tpk\.lv|tpm\.li)\//);
    }
  });

  it("provides a verified price for each offer, with the private price tied to Tel Aviv pickup", () => {
    expect(telAvivBethlehemTourCards.map((tour) => tour.price?.amount)).toEqual([
      85, 90, 700, 121, 135, 109,
    ]);
    expect(telAvivBethlehemTourCards[2]?.price).toMatchObject({
      basis: "per_group",
      maxPartySize: 4,
    });
    expect(telAvivBethlehemTourCards[5]?.sourceUrl).toContain("26254P11");
  });

  it("links every comparison option to the guide and lists the main sights", () => {
    const guide = travelGuides.telAvivBethlehem;
    expect(guide.comparison.rowAnchors).toEqual([
      "tours",
      "public-transport",
      "tel-aviv-bethlehem-tour-options",
      "private",
      "driving",
    ]);
    expect(guide.comparison.rowAnchors).toHaveLength(guide.comparison.rows.length);
    const sights = guide.sections.find((section) => section.id === "visit");
    expect(sights?.subsections?.[0]?.bullets).toHaveLength(6);
    expect(sights?.subsections?.[0]?.boldBulletLabels).toBe(true);
    expect(sights?.subsections?.[0]?.bullets?.every((b) => b.indexOf(":") > 0)).toBe(true);
  });
});
