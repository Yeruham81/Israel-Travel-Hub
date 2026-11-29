import { guideHeroPhotos } from "@/data/generated/guide-directory";

export type GuideHeroPhoto = { src: string; alt: string };

/** The generated lookup preserves the primary image of every linked destination. */
export function guideHeroPhotoForPath(to: string): GuideHeroPhoto | undefined {
  const path = to.replace(/\/+$/, "") + "/";
  return Object.hasOwn(guideHeroPhotos, path) ? guideHeroPhotos[path] : undefined;
}
