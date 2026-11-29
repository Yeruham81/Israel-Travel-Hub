import { GuideImageScope } from "@/components/GuideResponsiveImage";
import { guideImageSrcSet } from "@/lib/guide-variants";
import type { ReactNode } from "react";

/** Only Travel Blog routes require this additional responsive image registry. */
export default function GuideImageProvider({ children }: { children: ReactNode }) {
  return <GuideImageScope.Provider value={guideImageSrcSet}>{children}</GuideImageScope.Provider>;
}
