// Reviewed exact matches from the 125-page heading inventory. Never transform arbitrary copy.
// Only call this at an H1 rendering site, after any page-specific editorial override.
const reviewedPrimaryHeadings = new Map<string, string>([
  ["Hotels near Mahane Yehuda & Nachlaot", "Hotels Near Mahane Yehuda & Nachlaot"],
  ["Let me help you discover Israel", "Let Me Help You Discover Israel"],
  [
    "Dead Sea family hotels: pools, all-inclusive and beaches",
    "Dead Sea Family Hotels: Pools, All-Inclusive and Beaches",
  ],
  [
    "Dead Sea spa hotels: pools, guest ages and inclusions",
    "Dead Sea Spa Hotels: Pools, Guest Ages and Inclusions",
  ],
  [
    "Eilat all-inclusive hotels: compare resort packages",
    "Eilat All-Inclusive Hotels: Compare Resort Packages",
  ],
  [
    "Eilat family hotels: pools, suites and beach access",
    "Eilat Family Hotels: Pools, Suites and Beach Access",
  ],
  [
    "Eilat luxury hotels: beach resorts and spa retreats",
    "Eilat Luxury Hotels: Beach Resorts and Spa Retreats",
  ],
  [
    "Haifa boutique hotels: German Colony and heritage stays",
    "Haifa Boutique Hotels: German Colony and Heritage Stays",
  ],
  [
    "Haifa family hotels: Carmel pools or beachfront stays?",
    "Haifa Family Hotels: Carmel Pools or Beachfront Stays?",
  ],
  [
    "Tel Aviv beachfront hotels: Gordon & Frishman Beach area",
    "Tel Aviv Beachfront Hotels: Gordon & Frishman Beach Area",
  ],
  [
    "Dizengoff & Tel Aviv city center hotels: car-free stays",
    "Dizengoff & Tel Aviv City Center Hotels: Car-Free Stays",
  ],
  [
    "Florentin hotels: nightlife, street art & Levinsky Market",
    "Florentin Hotels: Nightlife, Street Art & Levinsky Market",
  ],
  [
    "Jaffa hotels: Old Jaffa or the flea market area?",
    "Jaffa Hotels: Old Jaffa or the Flea Market Area?",
  ],
  [
    "Kerem HaTeimanim hotels: Carmel Market and the beach",
    "Kerem HaTeimanim Hotels: Carmel Market and the Beach",
  ],
  [
    "Neve Tzedek hotels: boutique stays in historic Tel Aviv",
    "Neve Tzedek Hotels: Boutique Stays in Historic Tel Aviv",
  ],
  [
    "Old North & Tel Aviv Port hotels: family and beach stays",
    "Old North & Tel Aviv Port Hotels: Family and Beach Stays",
  ],
  [
    "Rothschild Boulevard hotels: Tel Aviv White City stays",
    "Rothschild Boulevard Hotels: Tel Aviv White City Stays",
  ],
  [
    "Tiberias family hotels: pools, water parks and meal plans",
    "Tiberias Family Hotels: Pools, Water Parks and Meal Plans",
  ],
  [
    "Luxury hotels in Tiberias: Sea of Galilee spa and lake stays",
    "Luxury Hotels in Tiberias: Sea of Galilee Spa and Lake Stays",
  ],
  [
    "Private airport transfers from Ben Gurion Airport",
    "Private Airport Transfers from Ben Gurion Airport",
  ],
  [
    "Private transfer from Ben Gurion Airport to Ein Bokek",
    "Private Transfer from Ben Gurion Airport to Ein Bokek",
  ],
  [
    "Private transfer from Ben Gurion Airport to Haifa",
    "Private Transfer from Ben Gurion Airport to Haifa",
  ],
  [
    "Private transfer from Ben Gurion Airport to Jerusalem",
    "Private Transfer from Ben Gurion Airport to Jerusalem",
  ],
  [
    "Private transfer from Ben Gurion Airport to Tel Aviv",
    "Private Transfer from Ben Gurion Airport to Tel Aviv",
  ],
  ["Attractions & places to visit in Israel", "Attractions & Places to Visit in Israel"],
  ["Private driver in Israel", "Private Driver in Israel"],
  ["Shore excursions from Israel's cruise ports", "Shore Excursions from Israel's Cruise Ports"],
  [
    "Ashdod shore excursions: tours & private day trips",
    "Ashdod Shore Excursions: Tours & Private Day Trips",
  ],
  [
    "Haifa shore excursions: tours & private day trips",
    "Haifa Shore Excursions: Tours & Private Day Trips",
  ],
  ["Tours & day trips in Israel", "Tours & Day Trips in Israel"],
  ["Bethlehem, Jericho & Qasr al-Yahud tours", "Bethlehem, Jericho & Qasr al-Yahud Tours"],
  ["Caesarea, Haifa & Acre tours", "Caesarea, Haifa & Acre Tours"],
  ["Eilat & Red Sea activities", "Eilat & Red Sea Activities"],
  ["Food & market tours in Israel", "Food & Market Tours in Israel"],
  ["Golan Heights tours", "Golan Heights Tours"],
  ["Jerusalem tours & day trips", "Jerusalem Tours & Day Trips"],
  ["Masada & Dead Sea tours", "Masada & Dead Sea Tours"],
  ["Nazareth & Sea of Galilee tours", "Nazareth & Sea of Galilee Tours"],
  ["Negev Desert & Ramon Crater tours", "Negev Desert & Ramon Crater Tours"],
  ["Tel Aviv & Jaffa tours", "Tel Aviv & Jaffa Tours"],
  ["Travel guides & practical tips", "Travel Guides & Practical Tips"],
  ["Best Dead Sea hotels: where to stay", "Best Dead Sea Hotels: Where to Stay"],
  ["The best hotels in Tiberias: where to stay", "The Best Hotels in Tiberias: Where to Stay"],
  [
    "Israel's Calendar of events: A practical guide for visitors",
    "Israel's Calendar of Events: A Practical Guide for Visitors",
  ],
]);

const originalPrimaryHeadings = new Map(
  Array.from(reviewedPrimaryHeadings, ([before, after]) => [after, before]),
);

export function primaryHeadingText(value: string): string {
  return reviewedPrimaryHeadings.get(value) ?? value;
}

/** Preserve the existing quote source label when it is read from a recased H1. */
export function originalPrimaryHeadingText(value: string): string {
  return originalPrimaryHeadings.get(value) ?? value;
}
