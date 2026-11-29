import { type ComponentPropsWithRef } from "react";
import { heavyImages } from "@/lib/heavy-image-variants";

function lookup(url: string) {
  return heavyImages.get(url.replace(/^https:\/\/www\.israel-taxi\.com(?=\/)/, ""));
}

function sameWidth(url: string) {
  const entry = lookup(url);
  return entry?.candidates.find((candidate) => candidate.width === entry.width)?.url ?? url;
}

// Keep each art-directed source separate. Density descriptors and unrecognized
// sets are preserved rather than guessed.
function rewriteSet(value: string | undefined): string | undefined {
  if (!value || value.includes("data:")) return value;
  const tokens = value.split(",").map((part) => part.trim().match(/^(\S+)\s+(\d+)w$/));
  if (tokens.some((token) => !token)) return value;
  const byWidth = new Map<number, string>();
  let changed = false;
  for (const token of tokens) {
    if (!token || !token[1] || !token[2]) return value;
    const width = Number(token[2]);
    const entry = lookup(token[1]);
    const replacement = entry?.candidates.find((candidate) => candidate.width === width);
    if (replacement && replacement.url !== token[1]) changed = true;
    byWidth.set(width, replacement?.url ?? token[1]);
  }
  for (const token of tokens) {
    if (!token || !token[1] || !token[2]) return value;
    const width = Number(token[2]);
    const entry = lookup(token[1]);
    if (entry?.width !== width) continue;
    for (const candidate of entry.candidates) {
      if (candidate.width < width && !byWidth.has(candidate.width)) {
        byWidth.set(candidate.width, candidate.url);
        changed = true;
      }
    }
  }
  if (!changed) return value;
  return [...byWidth]
    .sort(([a], [b]) => a - b)
    .map(([width, url]) => url + " " + width + "w")
    .join(", ");
}

export function HeavyResponsiveImage(props: ComponentPropsWithRef<"img"> & { alt: string }) {
  const { src, srcSet, sizes, loading, alt } = props;
  if (typeof src !== "string") return <img {...props} alt={alt} />;
  const entry = lookup(src);
  let responsive = rewriteSet(srcSet);
  let responsiveSizes = sizes;
  if (!srcSet && entry && (sizes || loading === "lazy")) {
    const byWidth = new Map(entry.candidates.map((candidate) => [candidate.width, candidate.url]));
    if (!byWidth.has(entry.width)) byWidth.set(entry.width, src);
    responsive = [...byWidth]
      .sort(([a], [b]) => a - b)
      .map(([width, url]) => url + " " + width + "w")
      .join(", ");
    responsiveSizes = sizes ?? "auto, 100vw";
  }
  const fallback = sameWidth(src);
  if (fallback === src && responsive === srcSet && responsiveSizes === sizes) {
    return <img {...props} alt={alt} />;
  }
  return <img {...props} alt={alt} src={fallback} srcSet={responsive} sizes={responsiveSizes} />;
}

export function HeavyPictureSource(props: ComponentPropsWithRef<"source">) {
  return <source {...props} srcSet={rewriteSet(props.srcSet)} />;
}
