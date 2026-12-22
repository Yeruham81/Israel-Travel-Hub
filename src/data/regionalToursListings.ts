export const regionalToursCheckDate = "2026-12-22" as const;

// Public USD starting prices and review counts checked on the exact supplier listings.
export const regionalToursListings = {
  "nazareth-galilee-tel-aviv": {
    sourceUrl:
      "https://www.getyourguide.com/tel-aviv-l487/jerusalem-nazareth-tiberias-and-sea-of-galilee-tour-t21581/",
    rating: { value: 4.4, count: 836 },
    price: { amount: 98, currency: "USD", basis: "per_person" },
  },
  "galilee-nazareth-jordan": {
    sourceUrl:
      "https://www.viator.com/tours/Tel-Aviv/Highlights-Around-the-Sea-of-Galilee-Tour/d920-26254P72",
    rating: { value: 4.4, count: 57 },
    price: { amount: 99, currency: "USD", basis: "per_person" },
  },
  "nazareth-galilee-jerusalem": {
    sourceUrl:
      "https://www.viator.com/tours/Jerusalem/Nazareth-Tiberias-and-the-Sea-of-Galilee-Day-Trip-from-Jerusalem/d921-5209NAZAJ",
    rating: { value: 4.3, count: 469 },
    price: { amount: 108, currency: "USD", basis: "per_person" },
  },
  "galilee-private-tel-aviv": {
    sourceUrl:
      "https://www.viator.com/tours/Tel-Aviv/Private-Tour-Nazareth-Tiberias-and-Sea-of-Galilee-Day-Trip-from-Tel-Aviv/d920-5209PRVNAZAT",
    rating: { value: 4.5, count: 25 },
    price: { amount: 512.5, currency: "USD", basis: "per_person" },
  },
  "galilee-private-jerusalem": {
    sourceUrl:
      "https://www.viator.com/tours/Jerusalem/Private-Tour-Nazareth-Tiberias-and-Sea-of-Galilee-Day-Trip-from-Jerusalem/d921-5209PRVNAZAJ",
    rating: { value: 4.2, count: 25 },
    price: { amount: 740, currency: "USD", basis: "per_person" },
  },
  "nazareth-magdala-private": {
    sourceUrl:
      "https://www.viator.com/tours/Tel-Aviv/Nazareth-Tiberias-and-the-Sea-of-Galilee/d920-29414P6",
    rating: { value: 5, count: 5 },
    price: { amount: 1700, currency: "USD", basis: "per_group", maxPartySize: 5 },
  },
  "caesarea-haifa-akko": {
    sourceUrl:
      "https://www.getyourguide.com/tel-aviv-l487/israel-s-mediterranean-coast-full-day-tour-from-tel-aviv-t22120/",
    rating: { value: 4.3, count: 761 },
    price: { amount: 95, currency: "USD", basis: "per_person" },
  },
  "north-coast-small-group": {
    sourceUrl:
      "https://www.viator.com/tours/Tel-Aviv/Caesarea-Haifa-and-Acre-Tiny-group-from-Tel-aviv/d920-58143P8",
    rating: { value: 5, count: 8 },
    price: { amount: 289, currency: "USD", basis: "per_person" },
  },
  "coast-coach-tel-aviv": {
    sourceUrl:
      "https://www.viator.com/tours/Tel-Aviv/Caeserea-Rosh-Hanikra-and-Acre-Day-Trip-from-Tel-Aviv/d920-5209CAESER",
    rating: { value: 4.4, count: 409 },
    price: { amount: 99, currency: "USD", basis: "per_person" },
  },
  "coast-coach-jerusalem": {
    sourceUrl:
      "https://www.viator.com/tours/Jerusalem/Caeserea-and-Rosh-Hanikra-Day-Trip-from-Jerusalem/d921-5209CAESERJ",
    rating: { value: 4, count: 81 },
    price: { amount: 105, currency: "USD", basis: "per_person" },
  },
  "coast-akko-jerusalem": {
    sourceUrl:
      "https://www.viator.com/tours/Jerusalem/Akko-Nazareth-and-Caesarea-Day-Tour/d921-26254P71",
    rating: { value: 4.1, count: 67 },
    price: { amount: 109, currency: "USD", basis: "per_person" },
  },
  "coast-private-cross-israel": {
    sourceUrl: "https://www.viator.com/tours/Tel-Aviv/1-Day-Tel-Aviv-and-Caesarea/d920-101217P9",
    rating: { value: 5, count: 1 },
    price: { amount: 833, currency: "USD", basis: "per_group", maxPartySize: 7 },
  },
  "coast-private-rosh-hanikra": {
    sourceUrl:
      "https://www.viator.com/tours/Haifa/Caesarea-Haifa-Akko-and-Rosh-Hanikra-Private-Tour-from-Tel-Aviv/d4472-368992P3",
    rating: { value: 5, count: 9 },
    price: { amount: 1450, currency: "USD", basis: "per_group", maxPartySize: 7 },
  },
  "carmel-market-cooking": {
    sourceUrl:
      "https://www.viator.com/tours/Tel-Aviv/Jons-Carmel-Market-Cooking-Class-and-Food-Tour/d920-129348P1",
    rating: { value: 5, count: 15 },
  },
  "galilee-entry-included-tel-aviv": {
    sourceUrl:
      "https://www.getyourguide.com/tel-aviv-l487/from-tel-aviv-nazareth-and-sea-of-galilee-with-entry-fees-a-t20528/",
    rating: { value: 4.1, count: 60 },
    price: { amount: 103, currency: "USD", basis: "per_person" },
  },
  "galilee-custom-private": {
    sourceUrl:
      "https://www.getyourguide.com/tel-aviv-l487/private-tour-to-nazareth-and-galilee-t27857/",
    rating: { value: 4.9, count: 20 },
    price: { amount: 550, currency: "USD", basis: "per_person" },
  },
  "nazareth-local-private": {
    sourceUrl: "https://www.getyourguide.com/nazareth-l211/nazareth-private-tour-t482737/",
    rating: { value: 5, count: 3 },
    price: { amount: 183, currency: "USD", basis: "per_person" },
  },
  "haifa-local-private": {
    sourceUrl: "https://www.getyourguide.com/haifa-l2051/haifa-tour-with-a-private-guide-t480182/",
    rating: { value: 5, count: 1 },
    price: { amount: 183, currency: "USD", basis: "per_person" },
  },
  "caesarea-ezraider": {
    sourceUrl:
      "https://www.getyourguide.com/caesarea-l1515/caesarea-ez-raider-guided-tour-2025-t881738/",
    rating: { value: 4.8, count: 8 },
    price: { amount: 150, currency: "USD", basis: "per_person" },
  },
  "jerusalem-culinary-private": {
    sourceUrl:
      "https://www.viator.com/tours/Jerusalem/Private-Guided-Tour-to-the-Culinary-World-of-Jerusalem-Market/d921-149476P2",
    rating: { value: 5, count: 19 },
    price: { amount: 246, currency: "USD", basis: "per_person" },
  },
  "jerusalem-shabbat-dinner": {
    sourceUrl:
      "https://www.viator.com/tours/Jerusalem/Spiritual-Shabbat-Dinner-In-Jerusalem/d921-75909P603",
    rating: { value: 4.3, count: 6 },
    price: { amount: 236, currency: "USD", basis: "per_person" },
  },
  "tel-aviv-food-drink-private": {
    sourceUrl: "https://www.viator.com/tours/Tel-Aviv/Tel-Avivs-Hidden-Culinary-Gems/d920-436940P1",
    rating: { value: 5, count: 3 },
    price: { amount: 85, currency: "USD", basis: "per_person" },
  },
} as const;
