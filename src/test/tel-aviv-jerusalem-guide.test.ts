import { describe, expect, it } from "vitest";
import { travelGuides, guideDirectory } from "@/data/travelGuides";
import { travelGuidePaths } from "@/data/travel-guide-paths";
import { affiliateConfig, publicSources } from "@/data/registry";
import { telAvivJerusalemTours } from "@/components/TelAvivJerusalemTourOptions";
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

  it("uses exact affiliate targets with separate guide-specific SubIDs", () => {
    expect(telAvivJerusalemTours).toHaveLength(3);
    for (const tour of telAvivJerusalemTours) {
      const href = affiliateConfig[tour.id]?.trackingUrl;
      expect(href).toMatch(/^https:\/\/(viator|getyourguide)\.(tpm\.li|tpk\.lv)\//);
      expect(href).toContain("sub_id=tlv_jerusalem_");
      expect(tour.price.amount).toBeGreaterThan(0);
      expect(tour.price.basis).toBe("per_person");
      expect(tour.rating.value).toBeGreaterThan(0);
      expect(tour.rating.count).toBeGreaterThan(0);
    }
    expect(telAvivJerusalemTours[1].description).toContain("your own return transport");
  });
});
