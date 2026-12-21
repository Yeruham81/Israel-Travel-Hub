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
    const links = guide.sections.find((section) => section.id === "connections")?.inlineExternalLinks;
    expect(links?.some((link) => link.text === "free travel voucher")).toBe(true);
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

  it("uses three affiliate products, one direct private product, and two search links", () => {
    expect(telAvivDeadSeaTourCards).toHaveLength(4);
    const privateTour = telAvivDeadSeaTourCards.find((tour) => tour.directBooking);
    expect(privateTour).toMatchObject({
      priceBasis: "per_group",
      maxPartySize: 4,
      fromUsd: 1199,
    });
    expect(privateTour?.sourceUrl).toContain("30489P53");
    expect(telAvivDeadSeaSearchLinks).toHaveLength(2);
    const links = [
      ...telAvivDeadSeaTourCards.filter((tour) => !tour.directBooking),
      ...telAvivDeadSeaSearchLinks,
    ];
    expect(new Set(links.map((link) => link.subId)).size).toBe(5);
    expect(new Set(links.map((link) => affiliateConfig[link.id]?.trackingUrl)).size).toBe(5);
    for (const link of links) {
      expect(link.subId).toMatch(/^tlv_dead_sea_/);
      expect(affiliateConfig[link.id]?.trackingUrl).toMatch(
        /^https:\/\/(viator|getyourguide)\.(tpk\.lv|tpm\.li)\//,
      );
    }
  });
});
