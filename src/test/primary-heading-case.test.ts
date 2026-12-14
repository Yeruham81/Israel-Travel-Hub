import { describe, expect, it } from "vitest";
import { originalPrimaryHeadingText, primaryHeadingText } from "@/lib/primary-heading-case";

describe("reviewed primary heading case", () => {
  it("changes only explicitly reviewed full strings", () => {
    const source = "Private transfer from Ben Gurion Airport to Jerusalem";
    const title = "Private Transfer from Ben Gurion Airport to Jerusalem";
    expect(primaryHeadingText(source)).toBe(title);
    expect(primaryHeadingText(title)).toBe(title);
    expect(originalPrimaryHeadingText(title)).toBe(source);
    expect(primaryHeadingText("Contact me for a private transfer")).toBe(
      "Contact me for a private transfer",
    );
  });

  it("preserves special names and technical text", () => {
    for (const value of [
      "Best eSIM for Israel: Prices, Providers & Data Plans",
      "Qasr el-Yahud: Jordan River Baptism Site & Visitor Guide",
      "Before you go: Area A",
      "/airport-transfers/jerusalem/",
      "https://example.com/guide?source=AreaA",
    ]) {
      expect(primaryHeadingText(value)).toBe(value);
      expect(originalPrimaryHeadingText(value)).toBe(value);
    }
    expect(primaryHeadingText("Bethlehem, Jericho & Qasr al-Yahud tours")).toBe(
      "Bethlehem, Jericho & Qasr al-Yahud Tours",
    );
  });
});
