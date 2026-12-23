// Editorial display order for the Travel Blog hub only. Guide IDs are stable;
// content updates, title changes and generated directory order must not move cards.
export const travelBlogCardOrder = [
  "travelTips",
  "bestTime",
  "topTen",
  "israel-itinerary-3",
  "israel-itinerary-5",
  "israel-itinerary-7",
  "israel-itinerary-10",
  "telAvivDayTrips",
  "jerusalemDayTrips",
  "calendar",
  "shabbatIsrael",
  "esim",
  "arrival",
  "airportTaxis",
  "shabbat",
  "sherut",
  "airport-journey-jerusalem",
  "airport-journey-tel-aviv",
  "airport-journey-haifa",
  "airport-journey-ein-bokek",
  "israel",
  "taxis",
  "taxiFares",
  "uber",
  "telAviv",
  "bethlehem",
  "jerusalemDeadSea",
  "stay-jerusalem",
  "stay-telaviv",
  "stay-haifa",
  "stay-tiberias",
  "stay-deadsea",
  "jerusalem",
  "jerusalemChurches",
  "attraction-museums-in-jerusalem",
  "jerusalemShopping",
  "attraction-attractions-in-tel-aviv",
  "telAvivBeaches",
  "telAvivMuseums",
  "haifaMuseums",
  "attraction-dead-sea-attractions",
  "baptism",
  "christianTours",
  "seniorTours",
  "food",
] as const;

const rank = new Map<string, number>(travelBlogCardOrder.map((id, index) => [id, index]));

// Unlisted guides appear after the curated list, with a stable ID tie-breaker.
export function orderTravelBlogCards<T extends { id: string }>(entries: readonly T[]): T[] {
  return [...entries].sort((a, b) => {
    const ar = rank.get(a.id) ?? travelBlogCardOrder.length;
    const br = rank.get(b.id) ?? travelBlogCardOrder.length;
    return ar - br || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  });
}
