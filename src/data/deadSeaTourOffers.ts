/**
 * Editorial snapshot for compact tour cards in the Jerusalem-to-Dead-Sea guide.
 *
 * This is NOT a live quote or inventory API. The individual product pages
 * below were checked on 2026-11-13. Prices are public, indicative USD "from"
 * values, not quotes for a selected departure; ratings and review counts
 * can also change. Keep vendor metadata separate from affiliate tracking URLs
 * so an approved Viator feed / GetYourGuide teaser integration can replace
 * this snapshot without rewriting the card layout.
 *
 * Booking links are resolved exclusively via affiliateConfig in registry.ts.
 */
export type DeadSeaTourCard = {
  id: string;
  provider: "Viator" | "GetYourGuide";
  title: string;
  subtitle: string;
  duration: string;
  fromUsd: number;
  priceBasis?: "per_person" | "per_group";
  maxPartySize?: number;
  directBooking?: boolean;
  rating: number;
  reviewCount: number;
  checkedAt: string;
  subId?: string;
  sourceUrl: string;
  photoId: "beach-mud" | "masada-palace" | "ein-gedi" | "salt-shore" | "sunrise" | "jordan-river";
};

export const deadSeaTourCards: DeadSeaTourCard[] = [
  {
    id: "jslm-deadsea-beach-viator",
    provider: "Viator",
    title: "Dead Sea Chill Out",
    subtitle: "Beach time with return transport",
    duration: "6 hrs",
    fromUsd: 49,
    rating: 4.6,
    reviewCount: 13,
    checkedAt: "2026-11-13",
    sourceUrl:
      "https://www.viator.com/tours/Jerusalem/Dead-Sea-Chill-Out-Day-Trip-from-Jerusalem/d921-6540P70",
    photoId: "beach-mud",
  },
  {
    id: "jslm-deadsea-masada-viator",
    provider: "Viator",
    title: "Masada & Dead Sea",
    subtitle: "Fortress visit and beach time",
    duration: "9 hrs",
    fromUsd: 115,
    rating: 4.3,
    reviewCount: 790,
    checkedAt: "2026-11-21",
    sourceUrl:
      "https://www.viator.com/tours/Jerusalem/Masada-and-the-Dead-Sea-Day-Trip-from-Jerusalem/d921-5209MASDSJ",
    photoId: "masada-palace",
  },
  {
    id: "jslm-deadsea-masada-eingedi-viator",
    provider: "Viator",
    title: "Masada, Ein Gedi & Dead Sea",
    subtitle: "Three highlights in one day",
    duration: "10 hrs",
    fromUsd: 108,
    rating: 4.4,
    reviewCount: 133,
    checkedAt: "2026-11-13",
    sourceUrl:
      "https://www.viator.com/tours/Jerusalem/Masada-Ein-Gedi-and-Dead-Sea-Tour-from-Jerusalem/d921-6540P7",
    photoId: "ein-gedi",
  },
  {
    id: "jslm-deadsea-masada-gyg",
    provider: "GetYourGuide",
    title: "Masada & Dead Sea Full-Day Tour",
    subtitle: "Guided fortress visit, cable car and beach",
    duration: "10 hrs",
    fromUsd: 111,
    rating: 4.4,
    reviewCount: 843,
    checkedAt: "2026-11-21",
    sourceUrl:
      "https://www.getyourguide.com/jerusalem-l97/masada-the-dead-sea-full-day-tour-from-jerusalem-t21495/",
    photoId: "salt-shore",
  },
  {
    id: "jslm-deadsea-sunrise-gyg",
    provider: "GetYourGuide",
    title: "Masada Sunrise, Ein Gedi & Dead Sea",
    subtitle: "Early Snake Path hike and Dead Sea stop",
    duration: "10 hrs",
    fromUsd: 114,
    rating: 4.6,
    reviewCount: 247,
    checkedAt: "2026-11-13",
    sourceUrl:
      "https://www.getyourguide.com/jerusalem-l97/from-jerusalem-masada-at-sunrise-ein-gedi-dead-sea-tour-t23458/",
    photoId: "sunrise",
  },
  {
    id: "jslm-deadsea-jericho-jordan-viator",
    provider: "Viator",
    title: "Jericho, Jordan River & Dead Sea",
    subtitle: "Jericho, Qasr al-Yahud and time to float",
    duration: "10–12 hrs",
    fromUsd: 116,
    rating: 4.2,
    reviewCount: 16,
    checkedAt: "2026-11-13",
    sourceUrl:
      "https://www.viator.com/tours/Jerusalem/Jericho-the-Jordan-river-and-the-Dead-Sea-from-Jerusalem/d921-5209P97",
    photoId: "jordan-river",
  },
];

/** Tel Aviv departures, verified against provider listings on 17 December 2026. */
export const telAvivDeadSeaTourCards: DeadSeaTourCard[] = [
  {
    id: "tlv-deadsea-beach-viator",
    subId: "tlv_dead_sea_beach_viator",
    provider: "Viator",
    title: "Dead Sea Relaxation Day from Tel Aviv",
    subtitle: "Beach time with round-trip transport and hotel pickup",
    duration: "10 hrs",
    fromUsd: 93,
    rating: 3.9,
    reviewCount: 41,
    checkedAt: "2026-12-17",
    sourceUrl:
      "https://www.viator.com/tours/Tel-Aviv/Dead-Sea-Spa-and-Wellness-Trip-from-Tel-Aviv/d920-5209SEAHEALTH",
    photoId: "beach-mud",
  },
  {
    id: "tlv-deadsea-masada-gyg",
    subId: "tlv_dead_sea_masada_gyg",
    provider: "GetYourGuide",
    title: "Masada & Dead Sea Full-Day Tour",
    subtitle: "Guided fortress visit with Masada entry, cable car and beach included",
    duration: "10 hrs",
    fromUsd: 125,
    rating: 4.5,
    reviewCount: 1549,
    checkedAt: "2026-12-17",
    sourceUrl:
      "https://www.getyourguide.com/tel-aviv-l487/masada-the-dead-sea-full-day-tour-from-tel-aviv-t21580/",
    photoId: "masada-palace",
  },
  {
    id: "tlv-deadsea-masada-eingedi-gyg",
    subId: "tlv_dead_sea_masada_eingedi_gyg",
    provider: "GetYourGuide",
    title: "Masada, Ein Gedi & Dead Sea",
    subtitle:
      "Self-guided visits and beach entry included. Masada and Ein Gedi entry and cable car cost extra.",
    duration: "12 hrs",
    fromUsd: 109,
    rating: 4.7,
    reviewCount: 117,
    checkedAt: "2026-12-17",
    sourceUrl:
      "https://www.getyourguide.com/tel-aviv-l487/masada-ein-gedi-and-dead-sea-day-trip-from-tel-aviv-t195356/",
    photoId: "ein-gedi",
  },
  {
    id: "tlv-deadsea-private-viator",
    provider: "Viator",
    title: "Private Masada & Dead Sea Tour",
    subtitle: "Private Tel Aviv pickup, Masada and beach time. Entrance fees are extra.",
    duration: "8 hrs",
    fromUsd: 1199,
    priceBasis: "per_group",
    maxPartySize: 4,
    directBooking: true,
    rating: 5,
    reviewCount: 6,
    checkedAt: "2026-12-21",
    sourceUrl:
      "https://www.viator.com/tours/Tel-Aviv/PRIVATE-TOUR-TO-MASADA-AND-QUMRAN-THROUGH-THE-JUDEAN-DESERT-AND-ALONG-THE-DEAD-SEA/d920-30489P53",
    photoId: "salt-shore",
  },
];

export const telAvivDeadSeaSearchLinks = [
  {
    id: "tlv-deadsea-search-viator",
    provider: "Viator",
    sourceUrl: "https://www.viator.com/searchResults/all?text=Dead%20Sea%20from%20Tel%20Aviv",
    subId: "tlv_dead_sea_search_viator",
  },
  {
    id: "tlv-deadsea-search-gyg",
    provider: "GetYourGuide",
    sourceUrl: "https://www.getyourguide.com/s/?q=Dead%20Sea%20from%20Tel%20Aviv",
    subId: "tlv_dead_sea_search_gyg",
  },
] as const;
