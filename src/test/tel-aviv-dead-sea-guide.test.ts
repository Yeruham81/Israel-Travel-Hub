import { describe, expect, it } from "vitest";
import { travelGuides } from "@/data/travelGuides";
import { affiliateConfig } from "@/data/registry";
import { telAvivDeadSeaSearchLinks, telAvivDeadSeaTourCards } from "@/data/deadSeaTourOffers";

describe("Tel Aviv to the Dead Sea guide", () => {
  it("provides maps, practical tips, and the Jerusalem route", () => {
    const guide = travelGuides.telAvivDeadSea;
    expect(guide.related).toHaveLength(6);
    expect(guide.related).toContain("telAvivJerusalem");
    expect(guide.sections.find((section) => section.id === "destinations")?.tips).toHaveLength(2);
    const links = guide.sections.find(
      (section) => section.id === "connections",
    )?.inlineExternalLinks;
    expect(links?.some((link) => link.text === "free travel voucher")).toBe(true);
  });

  it("dates estimated costs and links to Rav-Kav loading alongside separate reservations", () => {
    const guide = travelGuides.telAvivDeadSea;
    const bus = guide.sections.find((section) => section.id === "bus");
    expect(bus?.paragraphs.join(" ")).toContain("Reserve your seat separately");
    expect(bus?.inlineExternalLinks).toContainEqual({
      text: "Rav-Kav Online",
      href: "https://ravkavonline.co.il/en/",
    });
    const taxi = guide.sections.find((section) => section.id === "private");
    expect(taxi?.paragraphs.join(" ")).toContain("₪800–950 (as of December 2026)");
    expect(taxi?.paragraphs.join(" ")).not.toContain("different price basis");
    expect(guide.comparison.rows.flat().join(" ")).toContain(
      "₪800–950 one way (as of December 2026)",
    );
    const driving = guide.sections.find((section) => section.id === "driving");
    expect(driving?.paragraphs.join(" ")).toContain(
      "₪160–185 for petrol for a return drive to Ein Bokek in a typical petrol car (as of December 2026)",
    );
  });

  it("links each transport option to its corresponding section", () => {
    const guide = travelGuides.telAvivDeadSea;
    const anchors = guide.comparison.rowAnchors;
    expect(anchors).toEqual(["bus", "connections", "private", "tours", "driving"]);
    expect(anchors).toHaveLength(guide.comparison.rows.length);
    for (const anchor of anchors ?? []) {
      expect(guide.sections.some((section) => section.id === anchor)).toBe(true);
    }
  });

  it("lists five named destinations with inline links and positive return advice", () => {
    const guide = travelGuides.telAvivDeadSea;
    const sights = guide.sections.find((section) => section.id === "beach");
    expect(sights?.bullets).toHaveLength(5);
    expect(sights?.boldBulletLabels).toBe(true);
    const links = [...(sights?.inlineLinks ?? []), ...(sights?.inlineExternalLinks ?? [])];
    for (const bullet of sights?.bullets ?? []) {
      expect(links.some((link) => bullet.includes(link.text))).toBe(true);
    }
    expect(guide.sections.find((section) => section.id === "connections")?.tip).toContain(
      "Arrange a confirmed return connection before departure, especially for evening travel.",
    );
  });

  it("keeps prices and distinguishes admission inclusions for the two Masada tours", () => {
    expect(telAvivDeadSeaTourCards.map((tour) => tour.fromUsd)).toEqual([93, 125, 109, 1199]);
    expect(telAvivDeadSeaTourCards[1]?.subtitle).toContain("included");
    expect(telAvivDeadSeaTourCards[2]?.subtitle).toContain("cost extra");
  });

  it("uses four Travelpayouts product links and two affiliate search links", () => {
    expect(telAvivDeadSeaTourCards).toHaveLength(4);
    const privateTour = telAvivDeadSeaTourCards.find(
      (tour) => tour.id === "tlv-deadsea-private-viator",
    );
    expect(privateTour).toMatchObject({
      priceBasis: "per_group",
      maxPartySize: 4,
      fromUsd: 1199,
    });
    expect(privateTour?.sourceUrl).toContain("30489P53");
    expect(telAvivDeadSeaSearchLinks).toHaveLength(2);
    const links = [...telAvivDeadSeaTourCards, ...telAvivDeadSeaSearchLinks];
    expect(new Set(links.map((link) => link.subId)).size).toBe(6);
    expect(new Set(links.map((link) => affiliateConfig[link.id]?.trackingUrl)).size).toBe(6);
    for (const link of links) {
      expect(link.subId).toMatch(/^tlv_dead_sea_/);
      expect(affiliateConfig[link.id]?.trackingUrl).toMatch(
        /^https:\/\/(viator|getyourguide)\.(tpk\.lv|tpm\.li)\//,
      );
    }
  });
});
