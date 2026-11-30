import { tourProducts, shoreDestinations, shoreServices } from "@/data/registry";
import { guideDirectory, travelGuides } from "@/data/travelGuides";
import { attractionGuides } from "@/data/attractionGuides";
import { guideHeroPhotoForPath, guideHeroPaths } from "./guide-hero-source";
// The full editorial modules remain the sole source of truth.
export const snapshot = {
  guideHeroPhotos: Object.fromEntries(
    guideHeroPaths
      .map((path) => [path.replace(/\/+$/, "") + "/", guideHeroPhotoForPath(path)])
      .filter(([, photo]) => photo !== undefined),
  ),
  guideDirectory,
  travelGuidePhotos: Object.fromEntries(
    Object.entries(travelGuides).map(([id, g]) => [id, g.photo]),
  ),
  attractionGuidePhotos: Object.fromEntries(
    Object.entries(attractionGuides).map(([id, g]) => [id, g.image ?? null]),
  ),
  travelGuideCardPhotos: Object.fromEntries(
    Object.entries(travelGuides).map(([id, g]) => [id, g.cardPhoto ?? g.photo]),
  ),
};

/** Build-only index of exactly the IDs accepted by the existing search validators. */
export const serviceSearchIndex = {
  privateTourIds: tourProducts
    .filter((tour) => tour.operatorId === "moshe-barak" && tour.status === "published")
    .map((tour) => tour.id),
  shoreSearchIds: shoreDestinations
    .filter((item) =>
      shoreServices.some(
        (service) =>
          service.status === "published" &&
          service.kind !== "transfer" &&
          service.destinationIds.includes(item.id),
      ),
    )
    .map((item) => item.id),
};
