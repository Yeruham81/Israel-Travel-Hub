/** Property-specific editorial notes, checked against hotel operators on 2026-12-06.
 * Rates, restrictions and seasonal services still require confirmation at booking.
 */
export const eilatHotelFacts: Record<
  string,
  {
    publisher: string;
    officialUrl: string;
    beach: string;
    spa: string;
    agePolicy: string;
    children: string;
    meals: string;
    watch: string;
  }
> = {
  "dan-eilat": {
    publisher: "Dan Hotels",
    officialUrl: "https://www.danhotels.com/EilatHotels/DanEilatHotel/BusinessServices",
    beach: "North Beach resort beside the shoreline",
    spa: "JAH wellness spa and separate relaxation pool",
    agePolicy: "Family resort with pools; check room capacity",
    children: "Family pool facilities; confirm activity dates",
    meals: "Compare room rates with dining included",
    watch: "Compare room orientation and pool access; spa treatments may cost extra.",
  },
  "royal-beach-eilat": {
    publisher: "Isrotel",
    officialUrl: "https://www.isrotel.com/isrotel-hotels/eilat/royal-beach/",
    beach: "North Beach promenade, beside Royal Beach",
    spa: "Upscale resort; compare spa admission and treatments",
    agePolicy: "Family resort; check access rules for premium facilities",
    children: "Family stays near promenade and beach",
    meals: "Compare dining options for the chosen room",
    watch: "Check the room view and whether any beach or lounge benefits apply.",
  },
  "herods-palace-eilat": {
    publisher: "Fattal Hotels",
    officialUrl: "https://www.fattal.co.il/hotel/herods-palace-eilat-hotel/facilities-and-services",
    beach: "North Beach promenade resort",
    spa: "Fitness facilities; Vitalis spa is a separate paid option",
    agePolicy: "Family resort with children's club",
    children: "Organized children's activities; check schedules",
    meals: "Compare meal plans at booking",
    watch: "Check the room category, children's program and any separate spa fee.",
  },
  "herods-vitalis-eilat": {
    publisher: "Fattal Hotels",
    officialUrl: "https://www.fattal.co.il/hotel/herods-vitalis-eilat-hotel",
    beach: "Direct sea access in the Herods complex",
    spa: "Spa-focused retreat with treatment facilities",
    agePolicy: "Adults only; confirm current minimum age",
    children: "Not a family option",
    meals: "Compare the wellness and dining package",
    watch: "Confirm guest eligibility and whether treatments are included in the chosen rate.",
  },
  "queen-of-sheba-eilat": {
    publisher: "Queen of Sheba Hotel",
    officialUrl: "https://www.queeneilathotel.co.il/en/",
    beach: "Promenade location, a short walk to the beach",
    spa: "Spa and pool; compare access and treatments",
    agePolicy: "Rooms and suites; confirm occupancy",
    children: "Central location for walks and dining",
    meals: "Compare hotel dining with nearby restaurants",
    watch: "Ask about the view, room layout and route from reception to the beach.",
  },
  "king-solomon-eilat": {
    publisher: "Isrotel",
    officialUrl: "https://www.isrotel.com/isrotel-hotels/eilat/isrotel-king-solomon",
    beach: "North Beach lagoon; walk to the seafront",
    spa: "Family-focused resort; check wellness facilities",
    agePolicy: "Family resort with water attractions",
    children: "Water complex with slides; confirm age and height limits",
    meals: "Compare family meal options",
    watch: "Check pool and slide operation, child supervision and the actual sleeping layout.",
  },
  "royal-garden-eilat": {
    publisher: "Isrotel",
    officialUrl: "https://www.isrotel.com/isrotel-hotels/eilat/isrotel-royal-garden/",
    beach: "North Beach hotel district; short walk toward the sea",
    spa: "Suite resort focused on family pools",
    agePolicy: "Suite accommodation; confirm beds and occupancy",
    children: "Suites and water attractions for families",
    meals: "Compare dining and suite kitchen equipment",
    watch: "Choose a suite by its floor plan and check whether the kitchenette suits your needs.",
  },
  "leonardo-club-eilat": {
    publisher: "Fattal Hotels",
    officialUrl: "https://www.fattal.co.il/city/eilat-hotels",
    beach: "Northern hotel district; walk or ride to the beach",
    spa: "Entertainment and water park rather than a spa retreat",
    agePolicy: "Family-oriented all-inclusive hotel",
    children: "Water slides and entertainment; check restrictions",
    meals: "All-inclusive plus; confirm specific inclusions",
    watch: "Check slide rules and whether the package covers drinks, snacks and arrival-day meals.",
  },
  "lagoona-eilat": {
    publisher: "Isrotel",
    officialUrl: "https://www.isrotel.com/isrotel-hotels/eilat/isrotel-lagoona/",
    beach: "Near North Beach promenade and beach",
    spa: "Central resort; check available leisure facilities",
    agePolicy: "Family-friendly inclusive resort",
    children: "Central base for beach walks and shopping",
    meals: "All-inclusive; check meal and snack schedule",
    watch: "Confirm the exact inclusive package and room layout for your party.",
  },
  "u-coral-beach-club-eilat": {
    publisher: "Fattal Hotels",
    officialUrl: "https://www.fattal.co.il/hotel/u-coral-beach-club-eilat-hotel",
    beach: "Almog Beach resort with private beach",
    spa: "Sports and entertainment-oriented resort",
    agePolicy: "Family resort; confirm activity age limits",
    children: "Beach sports and entertainment; check program",
    meals: "Ultra all-inclusive; verify package details",
    watch: "Check which beach activities are included and allow travel time into town.",
  },
  "herbert-samuel-reef-eilat": {
    publisher: "Herbert Samuel Hotels",
    officialUrl: "https://herbertsamuel.com/en/herbert-samuel-the-reef-eilat-hotel/",
    beach: "On Almog Beach, away from the northern promenade",
    spa: "Quiet beach stay; confirm available facilities",
    agePolicy: "Check room occupancy for families",
    children: "Beach base for independent coastal activities",
    meals: "Compare breakfast and other dining arrangements",
    watch: "Check the beach gate access and nearby dining options before choosing a room.",
  },
  "yam-suf-eilat": {
    publisher: "Isrotel",
    officialUrl: "https://www.isrotel.com/isrotel-hotels/eilat/isrotel-yam-suf/",
    beach: "Southern Coral Beach, a short walk to the shore",
    spa: "Diving-focused resort with Manta diving center",
    agePolicy: "Families and divers; confirm occupancy",
    children: "Pools and diving nearby; check lesson age rules",
    meals: "Compare room and meal options",
    watch: "Book diving separately if needed and check access to the beach and equipment storage.",
  },
  "orchid-eilat": {
    publisher: "Orchid Hotels",
    officialUrl: "https://orchidhotels.com/en/orchid-eilat/",
    beach: "Hillside opposite Coral Beach",
    spa: "Thai-inspired rooms and villas; check facilities",
    agePolicy: "Family room options; confirm exact age and bed rules",
    children: "Hillside layout and some gallery beds; check suitability",
    meals: "All-inclusive Extra advertised; verify the selected rate",
    watch: "Ask about steep paths, internal transport and any gallery beds before booking.",
  },
  "sahara-hotel-eilat": {
    publisher: "Hotel Sahara",
    officialUrl: "https://hotelsahara.co.il/en/",
    beach: "City-center base inland from the resort beaches",
    spa: "Simple city accommodation rather than a spa resort",
    agePolicy: "Check room size and capacity",
    children: "Independent city base; plan trips to the beach",
    meals: "Budget for meals outside unless included",
    watch: "Check the walking route, room facilities and total cost of beach transport.",
  },
  "abraham-eilat": {
    publisher: "Abraham",
    officialUrl: "https://www.abraham.travel/eilat/",
    beach: "Central town, Shfifon Street",
    spa: "Social hostel-style accommodation",
    agePolicy: "Private rooms and dormitories; choose the right room type",
    children: "Independent travelers; check privacy and bed arrangements",
    meals: "Compare room offer and meals separately",
    watch: "Choose private or shared accommodation deliberately and check the house rules.",
  },
};

export const eilatOfficialSourceIds = Object.keys(eilatHotelFacts).map(
  (id) => `hotel-${id}-official`,
);
