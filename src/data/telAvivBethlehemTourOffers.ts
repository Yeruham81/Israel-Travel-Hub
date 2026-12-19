import type { ExternalTourPrice, ExternalTourRating } from "@/components/ExternalProviderTourCard";

export type TelAvivBethlehemTourCard = {
  id: string;
  provider: "Viator" | "GetYourGuide";
  title: string;
  subtitle: string;
  duration: string;
  sourceUrl: string;
  subId: string;
  photoId: "shepherds-field" | "nativity" | "milk-grotto" | "jerusalem" | "jordan" | "dead-sea";
  rating?: ExternalTourRating;
  price?: ExternalTourPrice;
};

// Exact product pages reviewed on 2026-12-19. Prices and reviews are snapshots,
// not live inventory. No Jerusalem-origin price is copied to a Tel Aviv option.
export const telAvivBethlehemTourCards: TelAvivBethlehemTourCard[] = [
  {
    id: "tlv-bethlehem-day-viator",
    provider: "Viator",
    title: "Bethlehem Day Tour from Tel Aviv",
    subtitle: "Church of the Nativity, Milk Grotto and Shepherds' Field, returning to Tel Aviv.",
    duration: "7.5 hrs",
    photoId: "shepherds-field",
    price: {
      amount: 85,
      currency: "USD",
      basis: "per_person",
    },
    sourceUrl:
      "https://www.viator.com/tours/Tel-Aviv/Bethlehem-and-Jerusalem-Day-Tour-from-Tel-Aviv/d920-6540P98",
    subId: "tlv_bethlehem_day_viator",
  },
  {
    id: "tlv-bethlehem-nativity-gyg",
    provider: "GetYourGuide",
    title: "Bethlehem & Church of the Nativity Tour",
    subtitle:
      "Bethlehem's sacred sites, with a focus on the Grotto of the Nativity. Tel Aviv return.",
    duration: "8 hrs",
    photoId: "nativity",
    rating: {
      value: 5,
      count: 1,
    },
    price: {
      amount: 90,
      currency: "USD",
      basis: "per_person",
    },
    sourceUrl: "https://www.getyourguide.com/bethlehem-l13226/bethlehem-full-day-tour-t615538/",
    subId: "tlv_bethlehem_nativity_gyg",
  },
  {
    id: "tlv-bethlehem-private-viator",
    provider: "Viator",
    title: "Private Bethlehem Half-Day Tour",
    subtitle:
      "Private local guiding and flexible transport. Select Tel Aviv pickup and confirm the return.",
    duration: "3–5 hrs (listed)",
    photoId: "milk-grotto",
    rating: {
      value: 5,
      count: 56,
    },
    price: {
      amount: 700,
      currency: "USD",
      basis: "per_group",
      maxPartySize: 4,
      approximate: true,
    },
    sourceUrl:
      "https://www.viator.com/tours/Jerusalem/Bethlehem-Half-Day-Private-Tour-Free-Hotel-Pick-up-and-Drop-Off-from-Tel-Aviv/d921-115730P7",
    subId: "tlv_bethlehem_private_viator",
  },
  {
    id: "tlv-bethlehem-jerusalem-gyg",
    provider: "GetYourGuide",
    title: "Jerusalem & Bethlehem Guided Day Trip",
    subtitle: "Jerusalem Old City and the Nativity Church in one day, with Tel Aviv pickup.",
    duration: "10 hrs",
    photoId: "jerusalem",
    rating: {
      value: 4.3,
      count: 1366,
    },
    price: {
      amount: 121,
      currency: "USD",
      basis: "per_person",
    },
    sourceUrl:
      "https://www.getyourguide.com/tel-aviv-l487/jerusalem-and-bethlehem-full-day-trip-from-tel-aviv-t22202/",
    subId: "tlv_bethlehem_jerusalem_gyg",
  },
  {
    id: "tlv-bethlehem-jericho-viator",
    provider: "Viator",
    title: "Bethlehem, Jericho & Jordan River Tour",
    subtitle: "Bethlehem, ancient Jericho and Qasr al-Yahud with return to Tel Aviv.",
    duration: "11 hrs",
    photoId: "jordan",
    rating: {
      value: 4.2,
      count: 102,
    },
    price: {
      amount: 135,
      currency: "USD",
      basis: "per_person",
    },
    sourceUrl:
      "https://www.viator.com/tours/Tel-Aviv/Bethlehem-and-Jericho-Day-Trip-from-Tel-Aviv/d920-5209TEL214",
    subId: "tlv_bethlehem_jericho_viator",
  },
  {
    id: "tlv-bethlehem-deadsea-tourist-israel-viator",
    provider: "Viator",
    title: "Jerusalem, Bethlehem & Dead Sea Tour",
    subtitle:
      "Jerusalem's Old City, Church of the Nativity and the Dead Sea. Beach admission is extra.",
    duration: "10 hrs",
    photoId: "dead-sea",
    rating: {
      value: 4,
      count: 308,
    },
    price: {
      amount: 109,
      currency: "USD",
      basis: "per_person",
    },
    sourceUrl:
      "https://www.viator.com/tours/Tel-Aviv/Jerusalem-Dead-Sea-and-Bethlehem-from-Tel-Aviv/d920-26254P11",
    subId: "tlv_bethlehem_deadsea_touristisrael_viator",
  },
];

export const telAvivBethlehemSearchLinks = [
  {
    id: "tlv-bethlehem-search-viator",
    provider: "Viator",
    sourceUrl: "https://www.viator.com/Tel-Aviv/Bethlehem/day-trips-d920-d22419",
    subId: "tlv_bethlehem_search_viator",
  },
  {
    id: "tlv-bethlehem-search-gyg",
    provider: "GetYourGuide",
    sourceUrl: "https://www.getyourguide.com/s/?q=Bethlehem%20from%20Tel%20Aviv",
    subId: "tlv_bethlehem_search_gyg",
  },
] as const;
