import { HeavyPictureSource, HeavyResponsiveImage } from "@/components/HeavyResponsiveImage";
import { GuideResponsiveImage } from "@/components/GuideResponsiveImage";
import { shoreHeroSrcSet } from "@/lib/shore-variants";
import { tourSrcSet } from "@/lib/tour-variants";
import { attractionSrcSet } from "@/lib/attraction-variants";
import { jerusalemStaySrcSet } from "@/lib/jerusalem-stay-variants";
import telAvivCoastlineHero from "@/assets/home/hero-refresh-tel-aviv-coastline-v2-medium.webp";
import { telAvivStaySrcSet } from "@/lib/tel-aviv-stay-variants";
import { stage5PhotoSrcSet } from "@/lib/stage5-photo-variants";
import { useLayoutEffect, useRef, type ReactNode } from "react";

export function introFitsFourLines(height: number, lineHeight: number): boolean {
  return (
    Number.isFinite(height) &&
    height > 0 &&
    Number.isFinite(lineHeight) &&
    lineHeight > 0 &&
    height <= lineHeight * 4 + 1
  );
}

/**
 * The shared guide introduction: readable title and copy on the left, a small
 * photo on the right on desktop. On phones and tablets the photo stacks below
 * the text, without narrowing the heading.
 */
export function GuideHeroLayout({ children, image }: { children: ReactNode; image?: ReactNode }) {
  const layoutRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const layout = layoutRef.current;
    const intro = layout?.querySelector<HTMLElement>("[data-guide-intro]");
    if (!layout || !image || !intro) return;

    // A slightly wider photo is allowed only when the COMPLETE introduction
    // still fits into four lines. Do not truncate the text to make it fit.
    const measure = () => {
      const desktop =
        window.matchMedia?.("(min-width: 1024px)").matches ?? window.innerWidth >= 1024;
      if (!desktop) {
        layout.classList.remove("guide-hero-photo-expanded");
        return;
      }
      layout.classList.add("guide-hero-photo-expanded");
      const lineHeight = Number.parseFloat(window.getComputedStyle(intro).lineHeight);
      const introHeight = intro.getBoundingClientRect().height;
      layout.classList.toggle(
        "guide-hero-photo-expanded",
        introFitsFourLines(introHeight, lineHeight),
      );
    };

    measure();
    let lastWidth = -1;
    const observer =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(([entry]) => {
            const width = entry?.contentRect.width ?? 0;
            if (Math.abs(width - lastWidth) < 1) return;
            lastWidth = width;
            measure();
          });
    observer?.observe(layout);
    window.addEventListener("resize", measure);
    let mounted = true;
    document.fonts?.ready.then(() => {
      if (mounted) measure();
    });
    return () => {
      mounted = false;
      observer?.disconnect();
      window.removeEventListener("resize", measure);
      layout.classList.remove("guide-hero-photo-expanded");
    };
  });

  return (
    <div
      ref={layoutRef}
      className={`guide-hero-layout mt-6 grid min-w-0 items-start gap-5 ${image ? "lg:grid-cols-[minmax(0,1.85fr)_minmax(0,0.9fr)] lg:gap-7" : ""}`}
      data-testid="guide-hero-layout"
    >
      <div className="min-w-0">{children}</div>
      {image && <div className="min-w-0">{image}</div>}
    </div>
  );
}

/**
 * Shared small editorial cover photo.
 * Maintain a predictable height across guides rather than using large,
 * full-page image banners. Contain is used for significant landmark details.
 */
export function GuideHeroMedia({
  src,
  alt,
  children,
  caption,
  fit = "cover",
  compact = false,
  shoreResponsive = false,
  srcSet,
  mobileSrc,
  mobileSrcSet,
  sizes,
  width = 1200,
  height = 675,
}: {
  src: string;
  alt: string;
  children?: ReactNode;
  caption?: string | undefined;
  fit?: "cover" | "contain";
  /** Smaller cover reserved for compact editorial landing-page intros. */
  compact?: boolean;
  shoreResponsive?: boolean;
  srcSet?: string | undefined;
  mobileSrc?: string | undefined;
  mobileSrcSet?: string | undefined;
  sizes?: string | undefined;
  width?: number;
  height?: number;
}) {
  // A 3:1 panorama in the 16:9 / 4:3 cover frame needs pixels for the
  // cropped height, not just the visible CSS width.
  const defaultSizes =
    src === telAvivCoastlineHero && fit === "cover"
      ? "(min-width: 1024px) 780px, (min-width: 640px) 900px, calc(168.75vw - 54px)"
      : "(min-width: 1024px) 420px, (min-width: 640px) 600px, calc(100vw - 34px)";
  const previousSrcSet = jerusalemStaySrcSet(src, telAvivStaySrcSet(src, stage5PhotoSrcSet(src)));
  const existingSrcSet = tourSrcSet(src, attractionSrcSet(src, previousSrcSet));
  const responsiveSrcSet =
    srcSet ?? (shoreResponsive ? shoreHeroSrcSet(src, existingSrcSet) : existingSrcSet);
  return (
    <figure className="w-full max-w-2xl lg:max-w-none" data-testid="guide-hero-media">
      {mobileSrc || mobileSrcSet ? (
        <picture className="block">
          <HeavyPictureSource
            media="(max-width: 480px)"
            srcSet={mobileSrcSet ?? mobileSrc}
            sizes={mobileSrcSet ? "calc(100vw - 34px)" : undefined}
            type="image/webp"
          />
          <HeavyResponsiveImage
            src={src}
            srcSet={responsiveSrcSet}
            sizes={sizes ?? (responsiveSrcSet ? defaultSizes : undefined)}
            alt={alt}
            width={width}
            height={height}
            fetchPriority="high"
            decoding="async"
            className={`block aspect-[16/9] w-full rounded-2xl ${compact ? "max-h-[185px] lg:max-h-[175px]" : "max-h-[300px] lg:aspect-[4/3] lg:max-h-[260px]"} ${fit === "contain" ? "bg-secondary/30 object-contain" : "object-cover"}`}
          />
        </picture>
      ) : (
        <GuideResponsiveImage
          src={src}
          srcSet={responsiveSrcSet}
          sizes={sizes ?? (responsiveSrcSet ? defaultSizes : undefined)}
          alt={alt}
          width={width}
          height={height}
          fetchPriority="high"
          decoding="async"
          className={`block aspect-[16/9] w-full rounded-2xl ${compact ? "max-h-[185px] lg:max-h-[175px]" : "max-h-[300px] lg:aspect-[4/3] lg:max-h-[260px]"} ${fit === "contain" ? "bg-secondary/30 object-contain" : "object-cover"}`}
        />
      )}
      {caption && (
        <figcaption className="mt-2 text-xs leading-relaxed text-muted-foreground">
          {caption}
        </figcaption>
      )}
      {children}
    </figure>
  );
}
