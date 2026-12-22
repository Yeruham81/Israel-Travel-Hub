// Editorial snapshots keyed by product. Only amounts listed in USD are included.
export const jerusalemCheckDate = "2026-12-21";
export const jerusalemListings = {
  "jerusalem-day-tel-aviv": {
    sourceUrl:
      "https://www.viator.com/tours/Tel-Aviv/Old-and-New-Jerusalem-Day-Trip-from-Tel-Aviv/d920-5209TEL211",
    rating: { value: 4.4, count: 307 },
    price: { currency: "USD", amount: 95, basis: "per_person" },
  },
  "jerusalem-old-city-walk": {
    sourceUrl: "https://www.viator.com/tours/Jerusalem/Old-Jerusalem-Holy-City-Tour/d921-6540P86",
    rating: { value: 4.8, count: 74 },
    price: { currency: "USD", amount: 53, basis: "per_person" },
  },
  "jerusalem-bethlehem-shared": {
    sourceUrl:
      "https://www.getyourguide.com/tel-aviv-l487/jerusalem-and-bethlehem-full-day-trip-from-tel-aviv-t22202/",
    rating: { value: 4.3, count: 1366 },
    price: { currency: "USD", amount: 121, basis: "per_person" },
  },
  "jerusalem-bethlehem-private": {
    sourceUrl:
      "https://www.getyourguide.com/jerusalem-l97/jerusalem-and-bethlehem-private-tour-t411126/",
    price: { currency: "USD", amount: 999, basis: "per_group", maxPartySize: 3 },
  },
  "jerusalem-private-oldcity-walk": {
    sourceUrl: "https://www.viator.com/tours/Jerusalem/Jerusalem-Walking-Tour/d921-254618P1",
    rating: { value: 4.5, count: 30 },
    price: { currency: "USD", amount: 89.99, basis: "per_person" },
  },
  "jerusalem-street-art-walk": {
    sourceUrl:
      "https://www.viator.com/tours/Jerusalem/Graffiti-and-Street-Art-tour-in-the-center-of-Jerusalem/d921-136771P4",
    rating: { value: 5, count: 16 },
  },
  "mahane-yehuda-tasting": {
    sourceUrl:
      "https://www.viator.com/tours/Jerusalem/Mahane-Yehuda-Market-Tasting-Tour/d921-6540P10",
    rating: { value: 5, count: 4 },
  },
  "jerusalem-beyond-walls": {
    sourceUrl: "https://www.viator.com/tours/Jerusalem/Beyond-the-Walls/d921-41304P1",
    rating: { value: 5, count: 3 },
  },
  "jerusalem-full-local": {
    sourceUrl:
      "https://www.viator.com/tours/Jerusalem/Old-and-New-Jerusalem-Full-Day-Tour/d921-5209JER111",
    rating: { value: 4.2, count: 286 },
    price: { currency: "USD", amount: 75, basis: "per_person" },
  },
  "jerusalem-guided-private": {
    sourceUrl: "https://www.viator.com/tours/Jerusalem/Highlights-of-Jerusalem/d921-239141P1",
    rating: { value: 5, count: 21 },
    price: { currency: "USD", amount: 550, basis: "per_group", maxPartySize: 15 },
  },
  "jerusalem-christian-zion": {
    sourceUrl:
      "https://www.viator.com/tours/Jerusalem/Jerusalem-Old-City-and-Mount-Zion-from-Jerusalem/d921-5209P125",
    rating: { value: 4.3, count: 7 },
    price: { currency: "USD", amount: 70, basis: "per_person" },
  },
  "jerusalem-olives-city": {
    sourceUrl:
      "https://www.viator.com/tours/Jerusalem/Jerusalem-Half-Day-Tour-Dome-of-the-Rock-and-Western-Wall/d921-5209JERHALFJ",
    rating: { value: 4.3, count: 84 },
    price: { currency: "USD", amount: 50, basis: "per_person" },
  },
  "jerusalem-private-market-food": {
    sourceUrl:
      "https://www.viator.com/tours/Jerusalem/Private-Jerusalems-market-Culinary-Tour/d921-268670P2",
    rating: { value: 5, count: 12 },
    price: { currency: "USD", amount: 225, basis: "per_person" },
  },
  "jerusalem-market-food-walk": {
    sourceUrl:
      "https://www.viator.com/tours/Jerusalem/Mahane-Yehuda-Market-Food-Tour-Taste-Jerusalems-Flavors/d921-5677355P3",
    checkedAt: "2026-12-22",
    price: { currency: "USD", amount: 117, basis: "per_person" },
  },
  "jerusalem-city-market": {
    sourceUrl:
      "https://www.viator.com/tours/Jerusalem/Best-of-Jerusalem-Tour-in-a-Day-From-Jerusalem/d921-26254P67",
    rating: { value: 4.8, count: 24 },
    price: { currency: "USD", amount: 69, basis: "per_person" },
  },
  "jerusalem-silk-workshop": {
    sourceUrl:
      "https://www.viator.com/tours/Jerusalem/Private-Silk-Painting-Workshop-in-Jerusalem-Wall-Hanging/d921-328751P2",
    rating: { value: 4.9, count: 16 },
    price: { currency: "USD", amount: 80, basis: "per_person" },
  },
} as const;
