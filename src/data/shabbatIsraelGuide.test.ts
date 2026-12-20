import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import { travelGuides, guideDirectory } from "@/data/travelGuides";
import { travelGuidePaths } from "@/data/travel-guide-paths";
import { linksForPage, publicSources } from "@/data/registry";
import { stage5PhotoSrcSet } from "@/lib/stage5-photo-variants";
import { travelBlogHubImageSets } from "@/data/travelBlogHubResponsivePhotos";

describe("Shabbat in Israel travel guide", () => {
  it("has a distinct canonical guide, six related guides and the dedicated airport linkage", () => {
    const guide = travelGuides.shabbatIsrael;
    expect(travelGuidePaths.shabbatIsrael).toBe("/travel-blog/shabbat-in-israel/");
    expect(guideDirectory.filter((entry) => entry.id === guide.id)).toHaveLength(1);
    expect(guide.related).toEqual([
      "shabbat",
      "israel",
      "telAviv",
      "jerusalemTransport",
      "haifaTransport",
      "taxis",
    ]);
    expect(guide.sections.find((section) => section.id === "airport")?.inlineLinks?.[0]?.to).toBe(
      travelGuidePaths.shabbat,
    );
    const availabilitySection = guide.sections.find((section) => section.id === "open-and-closed");
    const availability = availabilitySection?.tables?.[0];
    expect(availability?.rows).toHaveLength(19);
    expect(availability?.rowAnchors).toHaveLength(availability?.rows.length ?? 0);
    const sectionIds = new Set(
      guide.sections.flatMap((section) => [
        section.id,
        ...(section.subsections ?? []).map((subsection) => subsection.id),
      ]),
    );
    for (const anchor of availability?.rowAnchors ?? []) {
      expect(anchor !== null && sectionIds.has(anchor)).toBe(true);
    }
    expect(
      guide.sections.find((section) => section.id === "planning")?.tables?.[0]?.rows,
    ).toHaveLength(4);
    expect(
      guide.sections.find((section) => section.id === "holidays")?.tables?.[0]?.rows,
    ).toHaveLength(8);
    expect(
      guide.sections
        .find((section) => section.id === "holidays")
        ?.subsections?.some((sub) => sub.id === "yom-kippur"),
    ).toBe(true);
    expect(publicSources(guide.sourceIds)).toHaveLength(guide.sourceIds.length);
  });

  it("provides responsive licensed local hero variants and two tour search destinations", () => {
    const guide = travelGuides.shabbatIsrael;
    const srcset = stage5PhotoSrcSet(guide.photo.src)!;
    expect(srcset).toBe(travelBlogHubImageSets[guide.photo.src]);
    expect(srcset.split(", ").map((item) => Number(item.match(/ (\d+)w$/)?.[1]))).toEqual([
      384, 768, 1200,
    ]);
    for (const item of srcset.split(", "))
      expect(existsSync("public" + item.replace(/ \d+w$/, ""))).toBe(true);
    expect(guide.photo.licenseUrl).toBe("https://creativecommons.org/licenses/by-sa/4.0/");
    for (const id of ["jerusalemTransport", "haifaTransport"] as const) {
      const relatedSrcSet = stage5PhotoSrcSet(travelGuides[id].photo.src)!;
      const widths = relatedSrcSet.split(", ").map((item) => Number(item.match(/ (\d+)w$/)?.[1]));
      expect(widths.slice(0, 3)).toEqual([320, 512, 768]);
      expect(widths[3]).toBe(id === "jerusalemTransport" ? 1024 : 960);
      for (const item of relatedSrcSet.split(", ").slice(0, 3))
        expect(existsSync("public" + item.replace(/ \d+w$/, ""))).toBe(true);
    }
    const providers = linksForPage("guide-shabbat-israel");
    expect(providers.map((provider) => provider.partnerId)).toEqual(["getyourguide", "viator"]);
  });
});
