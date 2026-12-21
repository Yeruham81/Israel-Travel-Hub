import { describe, expect, it } from "vitest";
import { travelGuides, guideDirectory } from "@/data/travelGuides";
import { travelGuidePaths } from "@/data/travel-guide-paths";
import { affiliateConfig, publicSources } from "@/data/registry";
import {
  telAvivJerusalemSearchLinks,
  telAvivJerusalemTours,
} from "@/components/TelAvivJerusalemTourOptions";
import { stage5PhotoSrcSet } from "@/lib/stage5-photo-variants";

describe("Tel Aviv to Jerusalem guide", () => {
  const guide = travelGuides.telAvivJerusalem;
  it("has a dedicated route, unique hero and responsive local image", () => {
    expect(travelGuidePaths.telAvivJerusalem).toBe("/travel-blog/tel-aviv-to-jerusalem/");
    const entry = guideDirectory.find((item) => item.id === guide.id);
    expect(entry?.photo?.src).toBe(guide.photo.src);
    expect(guideDirectory.filter((item) => item.photo?.src === guide.photo.src)).toHaveLength(1);
    expect(stage5PhotoSrcSet(guide.photo.src)).toContain("road-sign-384.webp 384w");
    expect(stage5PhotoSrcSet(guide.photo.src)).toContain("road-sign-768.webp 768w");
    expect(stage5PhotoSrcSet(guide.photo.src)).toContain("1200w");
    expect(guide.sections.filter((section) => section.photo)).toHaveLength(4);
  });

  it("anchors every comparison option and keeps the visitor information complete", () => {
    expect(guide.comparison.rowAnchors).toEqual([
      "train",
      "bus",
      "tours",
      "private-tour",
      "driving",
    ]);
    expect(guide.comparison.rowAnchors).toHaveLength(guide.comparison.rows.length);
    expect(JSON.stringify(guide)).not.toMatch(/sherut|shared taxi/i);
    for (const anchor of guide.comparison.rowAnchors ?? []) {
      expect(guide.sections.some((section) => section.id === anchor)).toBe(true);
    }
    expect(guide.sections.find((section) => section.id === "train")?.subsections?.[0]?.id).toBe(
      "train-voucher",
    );
    expect(guide.sections.find((section) => section.id === "shabbat")).toBeDefined();
    expect(guide.related).toHaveLength(6);
    expect(guide.services).toHaveLength(6);
    expect(publicSources(guide.sourceIds).length).toBeGreaterThan(5);
  });

  it("uses distinct affiliate links for six priced and rated tours and two searches", () => {
    expect(telAvivJerusalemTours).toHaveLength(6);
    expect(telAvivJerusalemSearchLinks).toHaveLength(2);
    const links = [...telAvivJerusalemTours, ...telAvivJerusalemSearchLinks].map((offer) => {
      const href = affiliateConfig[offer.id]?.trackingUrl;
      expect(href).toMatch(/^https:\/\/(viator|getyourguide)\.(tpm\.li|tpk\.lv)\//);
      if (href?.includes("sub_id=")) expect(href).toContain("sub_id=tlv_jerusalem_");
      return href;
    });
    expect(new Set(links).size).toBe(8);
    for (const tour of telAvivJerusalemTours) {
      expect(tour.price.amount).toBeGreaterThan(0);
      expect(tour.rating.value).toBeGreaterThan(0);
      expect(tour.rating.value).toBeLessThanOrEqual(5);
      expect(tour.rating.count).toBeGreaterThan(0);
      if (tour.price.basis === "per_group") {
        expect(tour.id).toBe("tlv-jerusalem-private-viator");
        expect(tour.price.maxPartySize).toBe(4);
      } else {
        expect(tour.price.basis).toBe("per_person");
      }
    }
    expect(
      telAvivJerusalemTours.find((tour) => tour.id === "tlv-jerusalem-local-walk-viator")
        ?.description,
    ).toContain("your own return transport");
  });

  it("includes seven new practical tips and retains the return-planning tip", () => {
    const tipsFor = (id: string) => {
      const section = guide.sections.find((item) => item.id === id);
      return [section?.tip, ...(section?.tips ?? [])].filter(Boolean).join(" ");
    };
    expect(tipsFor("train")).toContain("private ride back");
    expect(tipsFor("arrival")).toContain("Garden of Gethsemane");
    expect(tipsFor("private-tour")).toContain("a different gate");
    expect(tipsFor("sights")).toContain("Temple Mount");
    expect(tipsFor("sights")).toContain("weather forecast for Jerusalem");
    expect(tipsFor("itinerary")).toContain("Mahane Yehuda Market");
    expect(tipsFor("itinerary")).toContain("later departure available as a backup");
    expect(tipsFor("shabbat")).toContain("Sunday and Thursday");
    expect(tipsFor("shabbat")).toContain("weekends and holidays");
    const allTips = guide.sections.flatMap((section) => [
      ...(section.tip ? [section.tip] : []),
      ...(section.tips ?? []),
    ]);
    expect(allTips).toHaveLength(8);
  });

  it("provides navigable Google Maps links for the named transport facilities and parking", () => {
    const queries = new Set<string>();
    const labels = new Set<string>();
    for (const section of guide.sections) {
      for (const link of section.inlineExternalLinks ?? []) {
        if (!link.href.startsWith("https://www.google.com/maps/search/")) continue;
        expect(section.paragraphs.some((paragraph) => paragraph.includes(link.text))).toBe(true);
        const url = new URL(link.href);
        expect(url.searchParams.get("api")).toBe("1");
        const query = url.searchParams.get("query");
        expect(query).toContain("Israel");
        queries.add(query ?? "");
        labels.add(link.text);
      }
    }
    expect(queries.size).toBeGreaterThanOrEqual(14);
    for (const label of [
      "Jerusalem Yitzhak Navon",
      "Tel Aviv University",
      "Savidor Center",
      "HaShalom",
      "HaHagana",
      "Arlozorov bus terminal",
      "Tel Aviv Central Bus Station",
      "Jerusalem Central Bus Station",
      "Central Station",
      "Binyanei HaUma",
      "City Hall stop",
      "Damascus Gate stop",
      "Mahane Yehuda stop",
      "Mamilla Parking",
      "Karta Parking",
      "Givati Parking",
    ]) {
      expect(labels.has(label)).toBe(true);
    }
  });
});
