import { HeavyResponsiveImage } from "@/components/HeavyResponsiveImage";
import { createContext, useContext, type ComponentPropsWithRef } from "react";
import { guideImageSrcSet } from "@/lib/guide-variants";

// Only the canonical travel blog routes opt in; elsewhere retain the original image props.
export const GuideImageScope = createContext(false);

export function GuideResponsiveImage(props: ComponentPropsWithRef<"img"> & { alt: string }) {
  const enabled = useContext(GuideImageScope);
  const { src, srcSet, sizes, loading, fetchPriority, alt } = props;
  if (
    !enabled ||
    typeof src !== "string" ||
    (!sizes && loading !== "lazy" && fetchPriority !== "high")
  ) {
    return <HeavyResponsiveImage {...props} alt={alt} />;
  }
  const responsive = guideImageSrcSet(src, srcSet);
  if (!responsive || responsive === srcSet) return <HeavyResponsiveImage {...props} alt={alt} />;
  const responsiveSizes =
    sizes ??
    (loading === "lazy"
      ? "auto, (min-width: 1024px) 755px, calc(100vw - 34px)"
      : "(min-width: 1024px) 420px, (min-width: 640px) 600px, calc(100vw - 34px)");
  return <HeavyResponsiveImage {...props} alt={alt} srcSet={responsive} sizes={responsiveSizes} />;
}
