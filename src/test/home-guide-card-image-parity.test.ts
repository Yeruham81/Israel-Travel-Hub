import { expect, it } from "vitest";
import { homeGuideCards } from "@/routes/index";
import { homeCardSrcSet } from "@/lib/home-card-variants";
import { sharedCardSrcSet } from "@/lib/shared-card-srcset";

it("preserves the exact previous responsive image candidates of all home guide cards", () => {
  const cards = [...homeGuideCards.first, ...homeGuideCards.second];
  expect(cards).toHaveLength(6);
  for (const guide of cards) {
    const src = guide.photo?.src;
    expect(src, guide.id).toBeTruthy();
    const home = src ? homeCardSrcSet(src) : undefined;
    const previous = home ?? sharedCardSrcSet(src);
    expect(home, guide.id).toBeTruthy();
    expect(home, guide.id).toEqual(previous);
  }
});
