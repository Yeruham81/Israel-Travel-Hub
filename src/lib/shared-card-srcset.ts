import { tourSrcSet } from "@/lib/tour-variants";
import { attractionSrcSet } from "@/lib/attraction-variants";
import { jerusalemStaySrcSet } from "@/lib/jerusalem-stay-variants";
import { telAvivStaySrcSet } from "@/lib/tel-aviv-stay-variants";
import { homeCardSrcSet } from "@/lib/home-card-variants";
import { stage5PhotoSrcSet } from "@/lib/stage5-photo-variants";

// Match only the exact canonical source; never substitute a different photograph.
// Prefer the fidelity-checked, finer-grained home derivatives when available.
export function sharedCardSrcSet(src: string | undefined): string | undefined {
  if (!src) return undefined;
  const previous = jerusalemStaySrcSet(
    src,
    telAvivStaySrcSet(src, homeCardSrcSet(src) ?? stage5PhotoSrcSet(src)),
  );
  return tourSrcSet(src, attractionSrcSet(src, previous));
}
