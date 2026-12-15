import { describe, expect, it } from "vitest";
import { sectionHeadingText } from "@/lib/section-heading-case";

describe("reviewed Section H2 casing", () => {
  it("uses exact reviewed labels only", () => {
    expect(sectionHeadingText("Guided tours and private visits")).toBe(
      "Guided Tours and Private Visits",
    );
    expect(sectionHeadingText("Before you book")).toBe("Before You Book");
    expect(sectionHeadingText("Before you book a hotel")).toBe("Before you book a hotel");
    expect(sectionHeadingText("Area A")).toBe("Area A");
  });
});
