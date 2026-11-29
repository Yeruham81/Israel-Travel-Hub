import { describe, expect, it } from "vitest";
import { homeCardSrcSet } from "@/lib/home-card-variants";
import { stage5PhotoSrcSet } from "@/lib/stage5-photo-variants";
import { sharedCardSrcSet } from "@/lib/shared-card-srcset";
import { readFileSync } from "node:fs";
import { telAvivStaySrcSet } from "@/lib/tel-aviv-stay-variants";
import { jerusalemStaySrcSet } from "@/lib/jerusalem-stay-variants";
import telAviv from "@/assets/home/hero-tel-aviv-large.webp";

describe("shared responsive card image selection", () => {
  it("reuses the quality-checked home candidates for an exact original", () => {
    const home = homeCardSrcSet(telAviv);
    expect(home).toBeTruthy();
    const combined = sharedCardSrcSet(telAviv);
    expect(combined).toBe(telAvivStaySrcSet(telAviv, home));
    for (const candidate of home?.split(", ") ?? []) {
      expect(combined).toContain(candidate);
    }
    expect(sharedCardSrcSet(telAviv)).toContain("480w");
  });

  it("preserves the existing stage-5 fallback and unmatched originals", () => {
    const source = "/images/attractions/old-jerusalem-via-dolorosa.webp";
    const stage5 = stage5PhotoSrcSet(source);
    expect(stage5).toBeTruthy();
    const combined = sharedCardSrcSet(source);
    expect(combined).toBe(jerusalemStaySrcSet(source, telAvivStaySrcSet(source, stage5)));
    for (const candidate of stage5?.split(", ") ?? []) {
      expect(combined).toContain(candidate);
    }
    expect(combined).toContain("/images/jerusalem-stay-responsive/");
    expect(sharedCardSrcSet("/images/unregistered.webp")).toBeUndefined();
    expect(sharedCardSrcSet(undefined)).toBeUndefined();
  });

  it("uses the shared registry in the common card renderers", () => {
    for (const name of [
      "GuideCard",
      "AccommodationCard",
      "CityStayHub",
      "ExternalProviderTourCard",
      "StayHotelCard",
      "NeighborhoodStayPage",
      "AirportDestinationCard",
      "TourCatalog",
      "StayTripLinks",
    ]) {
      expect(readFileSync("src/components/" + name + ".tsx", "utf8")).toContain(
        "sharedCardSrcSet(",
      );
    }
  });
});
