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
  "tel-aviv-home-cooking": {
    sourceUrl:
      "https://www.viator.com/tours/Tel-Aviv/Israeli-Cuisine-Cooking-Class-and-Workshop/d920-75909P274",
    price: { amount: 168.06, currency: "USD", basis: "per_person" },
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
  "ramon-jeep-adventure": {
    sourceUrl:
      "https://www.viator.com/tours/Sde-Boker/Two-hour-guided-jeep-tour-in-to-and-around-the-Ramon-crater/d29363-107499P1",
    rating: { value: 5, count: 58 },
    price: { amount: 315, currency: "USD", basis: "per_group", maxPartySize: 6 },
  },
  "ramon-guided-jeep": {
    sourceUrl: "https://www.viator.com/tours/Sde-Boker/Ramon-crater-jeep-tour/d29363-13060P1",
    rating: { value: 5, count: 50 },
    price: { amount: 323, currency: "USD", basis: "per_group", maxPartySize: 8 },
  },
  "ramon-twilight-stars": {
    sourceUrl:
      "https://www.viator.com/tours/Sde-Boker/Twilight-time-Jeep-tour-and-stargazing-and-bonfire-in-Ramon-Crater/d29363-13060P4",
    rating: { value: 5, count: 6 },
    price: { amount: 649, currency: "USD", basis: "per_group", maxPartySize: 8 },
  },
  "ramon-cliff-rappelling": {
    sourceUrl:
      "https://www.viator.com/tours/Sde-Boker/Rappelling-Down-the-Ramon-Crater-Cliff/d29363-67385P1",
    rating: { value: 5, count: 64 },
    price: { amount: 142, currency: "USD", basis: "per_person" },
  },
  "ramon-geology-private": {
    sourceUrl:
      "https://www.viator.com/tours/Sde-Boker/Get-To-Know-the-Ramon-Crater-tour/d29363-67385P3",
    rating: { value: 5, count: 48 },
    price: { amount: 160, currency: "USD", basis: "per_person" },
  },
  "ramon-in-depth": {
    sourceUrl:
      "https://www.viator.com/tours/Sde-Boker/In-Depth-Introduction-of-the-Ramon-Crater/d29363-67385P6",
    rating: { value: 5, count: 13 },
    price: { amount: 250, currency: "USD", basis: "per_person" },
  },
  "ramon-jeep-rappelling": {
    sourceUrl:
      "https://www.viator.com/tours/Sde-Boker/The-Ramon-Crater-and-rappelling-package-tour-an-exciting-combo-tour/d29363-107499P2",
    rating: { value: 5, count: 7 },
    price: { amount: 595, currency: "USD", basis: "per_group", maxPartySize: 6 },
  },
  "ramon-heart-negev": {
    sourceUrl:
      "https://www.viator.com/tours/Sde-Boker/The-Heart-of-the-Negev-One-day-tour/d29363-13060P5",
    rating: { value: 5, count: 1 },
    price: { amount: 695, currency: "USD", basis: "per_group", maxPartySize: 6 },
  },
  "ramon-day-tel-aviv": {
    sourceUrl:
      "https://www.viator.com/tours/Tel-Aviv/KEDEM-Premium-Off-Road-Negev-Desert-Adventure/d920-35509P7",
    rating: { value: 5, count: 4 },
    price: { amount: 739.65, currency: "USD", basis: "per_person" },
  },
  "golan-coach-tel-aviv": {
    sourceUrl:
      "https://www.viator.com/tours/Tel-Aviv/Golan-Heights-Day-Trip-from-Tel-Aviv/d920-5209TELGOLAN",
    rating: { value: 4.5, count: 65 },
    price: { amount: 128, currency: "USD", basis: "per_person" },
  },
  "golan-coach-jerusalem": {
    sourceUrl:
      "https://www.viator.com/tours/Jerusalem/Golan-Heights-Day-Trip-from-Jerusalem/d921-5209JERGOLAN",
    rating: { value: 4.4, count: 20 },
    price: { amount: 138, currency: "USD", basis: "per_person" },
  },
  "golan-jeep-private": {
    sourceUrl:
      "https://www.viator.com/tours/Galilee/Golan-Heights-private-site-seeing-Jeep-Tour/d24328-176202P1",
    rating: { value: 5, count: 2 },
    price: { amount: 769.24, currency: "USD", basis: "per_group", maxPartySize: 5 },
  },
  "golan-private-tel-aviv": {
    sourceUrl:
      "https://www.viator.com/tours/Tel-Aviv/Golan-Heights-Private-Tour-from-Tel-Aviv/d920-30489P63",
    rating: { value: 5, count: 2 },
    price: { amount: 1199, currency: "USD", basis: "per_group", maxPartySize: 4 },
  },
  "golan-north-premium": {
    sourceUrl:
      "https://www.viator.com/tours/Tel-Aviv/KEDEM-Premium-Off-Road-North-Golan-Adventure/d920-35509P6",
    rating: { value: 5, count: 8 },
    price: { amount: 539, currency: "USD", basis: "per_person" },
  },
  "golan-small-group": {
    // Viator's own product link spells the slug "Hights". Product 58143P7 was verified.
    sourceUrl:
      "https://www.viator.com/tours/Tel-Aviv/Galilee-and-Golan-Hights-Tiny-group-from-Tel-Aviv/d920-58143P7",
    rating: { value: 5, count: 1 },
    price: { amount: 289, currency: "USD", basis: "per_person" },
  },
  "golan-safed-private": {
    sourceUrl: "https://www.viator.com/tours/Tel-Aviv/The-Golan-heights/d920-29414P7",
    rating: { value: 5, count: 4 },
    price: { amount: 1600, currency: "USD", basis: "per_group", maxPartySize: 5 },
  },
  "golan-national-parks": {
    sourceUrl:
      "https://www.viator.com/tours/Tel-Aviv/Caesarea-Philippi-and-National-Parks-Dan-and-Nimrod-Tour-of-the-Northern-israel/d920-30489P47",
    rating: { value: 5, count: 3 },
    price: { amount: 838, currency: "USD", basis: "per_group", maxPartySize: 4 },
  },
  "golan-two-day": {
    sourceUrl:
      "https://www.viator.com/tours/Jerusalem/2-Day-Northern-Israel-Tour-from-Jerusalem-Golan-Heights-Nazareth-and-the-Sea-of-Galilee/d921-5209JERGALI2D",
    rating: { value: 4.4, count: 9 },
    price: { amount: 330, currency: "USD", basis: "per_person" },
  },
  "eilat-glass-bottom-boat": {
    sourceUrl:
      "https://www.getyourguide.com/eilat-l2663/eilat-2-hour-glass-bottom-boat-tour-t373525/",
    rating: { value: 4.3, count: 91 },
    price: { amount: 23, currency: "USD", basis: "per_person" },
  },
  "eilat-snorkeling": {
    sourceUrl:
      "https://www.viator.com/tours/Eilat/Snorkeling-on-Coral-Reef-in-Eilat/d23242-70978P8",
    rating: { value: 4.8, count: 9 },
    price: { amount: 70, currency: "USD", basis: "per_person" },
  },
  "eilat-timna-jeep": {
    sourceUrl: "https://www.viator.com/tours/Eilat/Timna-park-Jeep-tour-adventure/d23242-104982P2",
    rating: { value: 4.7, count: 23 },
    price: { amount: 98, currency: "USD", basis: "per_person" },
  },
  "eilat-red-canyon-jeep": {
    sourceUrl: "https://www.viator.com/tours/Eilat/Red-canyon-jeep-tour-in-Eilat/d23242-104982P4",
    rating: { value: 4.8, count: 34 },
    price: { amount: 98, currency: "USD", basis: "per_person" },
  },
  "eilat-mountains-jeep": {
    sourceUrl:
      "https://www.viator.com/tours/Eilat/Jeep-tour-adventure-Eilat-mountains/d23242-104982P1",
    rating: { value: 4.9, count: 74 },
    price: { amount: 75, currency: "USD", basis: "per_person" },
  },
  "eilat-morning-jeep": {
    sourceUrl:
      "https://www.viator.com/tours/Eilat/Morning-jeep-tour-in-Eilat-mountains/d23242-104982P3",
    rating: { value: 5, count: 2 },
    price: { amount: 75, currency: "USD", basis: "per_person" },
  },
  "eilat-intro-dive": {
    sourceUrl:
      "https://www.getyourguide.com/eilat-l2663/eilat-40-minute-introductory-scuba-dive-t226297/",
    rating: { value: 4.7, count: 74 },
    price: { amount: 83, currency: "USD", basis: "per_person" },
  },
  "eilat-night-jeep": {
    sourceUrl:
      "https://www.getyourguide.com/eilat-l2663/eilat-summer-night-guided-tour-with-picnic-in-the-mountains-t388972/",
    rating: { value: 4.5, count: 13 },
    price: { amount: 63, currency: "USD", basis: "per_person" },
  },
  "eilat-ebike": {
    sourceUrl: "https://www.viator.com/tours/Eilat/Desert-Riders-Eilat/d23242-339224P1",
    rating: { value: 5, count: 1 },
    price: { amount: 70, currency: "USD", basis: "per_person" },
  },
} as const;
