import {
  tourPlaces,
  tourTags,
  type TourFormat,
  type TourLength,
  type TourPlaceId,
  type TourTagId,
} from "@/data/tourTypes";

export type TourSearch = {
  origin?: TourPlaceId;
  destination?: TourPlaceId;
  tag?: TourTagId;
  format?: TourFormat;
  length?: TourLength;
  q?: string;
  sort?: "duration" | "title";
};
export function parseTourSearch(raw: Record<string, unknown>): TourSearch {
  const origin = tourPlaces.find((place) => place.id === raw["origin"])?.id;
  const destination = tourPlaces.find((place) => place.id === raw["destination"])?.id;
  const tag = tourTags.find((tag) => tag.id === raw["tag"])?.id;
  const format =
    raw["format"] === "shared" || raw["format"] === "private" || raw["format"] === "independent"
      ? raw["format"]
      : undefined;
  const length =
    raw["length"] === "short" || raw["length"] === "full-day" ? raw["length"] : undefined;
  // eslint-disable-next-line no-control-regex -- Strip control characters from the search query before using it.
  const queryControlCharacters = /[\u0000-\u001f\u007f]/g;
  const q =
    typeof raw["q"] === "string"
      ? raw["q"].replace(queryControlCharacters, "").slice(0, 80)
      : undefined;
  const sort = raw["sort"] === "duration" || raw["sort"] === "title" ? raw["sort"] : undefined;
  return {
    ...(origin && { origin }),
    ...(destination && { destination }),
    ...(tag && { tag }),
    ...(format && { format }),
    ...(length && { length }),
    ...(q?.trim() && { q }),
    ...(sort && { sort }),
  };
}

/** Destination tags reuse the matching product records across topic pages. */
export type TourHubSearch = Pick<TourSearch, "destination">;
export function parseTourHubSearch(raw: Record<string, unknown>): TourHubSearch {
  const { destination } = parseTourSearch(raw);
  return destination ? { destination } : {};
}
