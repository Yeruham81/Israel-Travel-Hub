import type { HotelCategoryGuide } from "@/data/content";
import { eilatHotelData } from "@/data/eilatHotelData";

const categoryPickCopy: Record<string, string> = {
  "king-solomon-eilat":
    "Compare family room capacity and the water attractions for children of different ages.",
  "royal-garden-eilat":
    "A suite-style option to compare when separate sleeping space or a kitchenette matters.",
  "dan-eilat": "Compare the room view and pool facilities when choosing a premium beach holiday.",
  "royal-beach-eilat":
    "Compare sea-facing room categories and access to the resort's leisure facilities.",
  "herods-palace-eilat": "A large resort to compare for a family or multigenerational celebration.",
  "herods-vitalis-eilat":
    "Compare guest eligibility and spa access when planning a quiet wellness break.",
  "queen-of-sheba-eilat":
    "Consider the room outlook and central promenade location when comparing premium stays.",
  "leonardo-club-eilat": "Compare the water park, activity schedule and inclusive meal package.",
  "lagoona-eilat":
    "A central inclusive option when you also plan walks around the marina and North Beach.",
  "u-coral-beach-club-eilat":
    "Compare beach activities and the included program at this southern resort.",
  "orchid-eilat":
    "Check the exact inclusive rate and hillside room access when comparing southern resorts.",
};

function pick(hotelId: string, watch: string): HotelCategoryGuide["picks"][number] {
  const hotel = eilatHotelData.find((item) => item.id === hotelId);
  if (!hotel) throw new Error("Unknown Eilat hotel: " + hotelId);
  return {
    hotelId,
    summary: categoryPickCopy[hotelId] ?? hotel.summary,
    bestFor: hotel.bestFor,
    watch,
  };
}

const categoryGuides: HotelCategoryGuide[] = [
  {
    id: "family",
    destinationId: "eilat",
    path: "/accommodation/eilat/family/",
    title: "Eilat family hotels: pools, suites and beach access",
    shortTitle: "Family hotels",
    metaDescription:
      "Compare six Eilat family hotels for room space, swimming pools, beach access and meal plans. Find practical booking tips for holidays with children.",
    summary:
      "Compare six family resorts, from suite-style stays near North Beach to all-inclusive hotels on the lagoon and southern coast.",
    photo: {
      src: "/images/attractions/eilat.webp",
      alt: "Families enjoying a shaded beach beside the Red Sea in Eilat",
      sourceUrl: "",
      label: "Eilat family beach setting",
    },
    overviewTitle: "Choose a hotel that works for the whole family",
    detailNavLabel: "Rooms & activities",
    checklistTitle: "Children, rooms & pools",
    overview: [
      "For a family holiday I would first decide how much time you expect to spend at the hotel. A central base makes evening walks easy, while a resort with meals and activities can simplify days with younger children.",
      "Royal Garden is a suite-style option, King Solomon focuses on family stays, and Dan Eilat combines a beach resort setting with upscale facilities. Leonardo Club, Lagoona and U Coral Beach Club are worth comparing if you prefer included meals.",
      "The location matters as much as the advertised facilities. Check the walking route from the hotel to the beach, the actual room capacity and the dates when pools or children's activities operate.",
    ],
    decisions: [
      {
        title: "Choose the room first",
        text: "Enter every guest and child's age. Check beds, separate sleeping space and whether connecting rooms are guaranteed.",
      },
      {
        title: "Match the daily routine",
        text: "Compare a walkable northern hotel with a southern resort where you may spend more time on site.",
      },
      {
        title: "Check pool access",
        text: "Ask about seasonal opening, slide height restrictions, supervision and any pool heating.",
      },
      {
        title: "Compare meals",
        text: "Include children's meal prices, snacks and drinks when comparing room-only and inclusive packages.",
      },
    ],
    comparison: [
      { key: "location", label: "Hotel district" },
      { key: "children", label: "Family considerations" },
      { key: "meals", label: "Meals" },
    ],
    picks: [
      pick("king-solomon-eilat", "Confirm the room layout and the current children's program."),
      pick("royal-garden-eilat", "Check the suite's actual beds and any kitchen equipment."),
      pick("dan-eilat", "Compare room categories, occupancy and access to leisure facilities."),
      pick("leonardo-club-eilat", "Check slide restrictions and the exact all-inclusive package."),
      pick("lagoona-eilat", "Confirm meals, drinks and walking access to the beach."),
      pick("u-coral-beach-club-eilat", "Check beach activities, age limits and transport to town."),
    ],
    detailTitle: "Room layouts, pools and family activities",
    details: [
      {
        title: "A suite is not always a separate bedroom",
        text: "Compare floor plans and sleeping arrangements rather than relying on the room name. Ask about cots and connecting rooms before paying.",
      },
      {
        title: "Plan around the weather",
        text: "Eilat can be very hot in summer. Schedule outdoor activities early and check shaded pool areas and indoor alternatives.",
      },
      {
        title: "Keep the beach journey manageable",
        text: "Confirm the walking route with a stroller and whether the beach has the facilities you need. Southern hotels may require a ride to central attractions.",
      },
    ],
    checklist: [
      "Enter every child and age in your room search",
      "Confirm beds, cots and room capacity",
      "Check pool hours and activity age limits",
      "Compare meal inclusions and child supplements",
      "Confirm beach access and transport",
      "Check cancellation terms for the whole family",
    ],
    faqs: [
      {
        q: "Which Eilat hotels are worth comparing for a family?",
        a: "King Solomon, Royal Garden, Dan Eilat, Leonardo Club, Lagoona and U Coral Beach Club offer different family holiday styles. Check the room and facilities for your dates.",
      },
      {
        q: "Is an all-inclusive family hotel always cheaper?",
        a: "Not necessarily. Compare the total for your party, including drinks, snacks and meals you would otherwise buy outside the hotel.",
      },
      {
        q: "Is North Beach or Coral Beach better with children?",
        a: "North Beach is convenient for central walks and shops. Coral Beach can suit families interested in marine activities and a quieter resort setting.",
      },
    ],
    sourceIds: ["eilat-hotels-listings"],
  },
  {
    id: "luxury",
    destinationId: "eilat",
    path: "/accommodation/eilat/luxury/",
    title: "Eilat luxury hotels: beach resorts and spa retreats",
    shortTitle: "Luxury hotels",
    metaDescription:
      "Compare five luxury hotels in Eilat for beachfront locations, spa facilities, guest policies and room choices. Plan an upscale Red Sea stay.",
    summary:
      "Compare five upscale North Beach hotels, from large family-friendly resorts to a quieter adults-only spa retreat.",
    photo: {
      src: "/images/attractions/eilat-at-dusk.webp",
      alt: "Eilat marina surrounded by illuminated waterfront hotels at dusk",
      sourceUrl: "",
      label: "Eilat waterfront hotel district",
    },
    overviewTitle: "Find the kind of luxury stay you want",
    detailNavLabel: "Spa & room choices",
    checklistTitle: "Rooms, guest ages & wellness",
    overview: [
      "Luxury in Eilat can mean a large beach resort with pools and dining, or a quieter hotel focused on wellness. Decide which atmosphere suits your trip before comparing room rates.",
      "Dan Eilat, Royal Beach and Herods Palace suit a resort-style holiday near North Beach. Queen of Sheba is convenient for the marina and central promenade. Herods Vitalis is an adults-only option for a spa-focused break.",
      "Compare sea views, room layouts, beach routes and wellness access separately. An upscale hotel name does not guarantee a particular view, spa treatment or meal plan.",
    ],
    decisions: [
      {
        title: "Resort or retreat",
        text: "Choose between a lively resort and a quieter adults-only atmosphere.",
      },
      {
        title: "Pick a view deliberately",
        text: "Check whether your exact room category guarantees a sea view or balcony.",
      },
      {
        title: "Compare spa inclusions",
        text: "Distinguish included facility entry from separately charged treatments.",
      },
      {
        title: "Consider the surroundings",
        text: "Check beach access, promenade noise and how often you plan to dine outside the hotel.",
      },
    ],
    comparison: [
      { key: "location", label: "Hotel district" },
      { key: "agePolicy", label: "Guest policy" },
      { key: "spa", label: "Wellness" },
    ],
    picks: [
      pick("dan-eilat", "Check room orientation, meal plan and the leisure facilities included."),
      pick("royal-beach-eilat", "Confirm the view, beach arrangements and any lounge access."),
      pick("herods-palace-eilat", "Compare room types and family occupancy before booking."),
      pick("herods-vitalis-eilat", "Confirm the minimum guest age and exact spa inclusions."),
      pick("queen-of-sheba-eilat", "Check the room outlook, pool access and walking route."),
    ],
    detailTitle: "Spa access, room views and guest policies",
    details: [
      {
        title: "Book the experience, not just the rating",
        text: "Check which pool, wellness and dining facilities will be available for your dates. Reserve essential treatments in advance.",
      },
      {
        title: "Check adults-only rules",
        text: "Herods Vitalis is an adults-only property. Confirm the current minimum guest age directly before booking.",
      },
      {
        title: "Compare the complete stay",
        text: "Add meals, treatments, parking and transport to the room price. A higher room category may be worthwhile if you will spend most of the day at the hotel.",
      },
    ],
    checklist: [
      "Confirm the room view and balcony",
      "Check guest-age rules",
      "Ask which wellness facilities are included",
      "Compare breakfast and other dining costs",
      "Confirm beach access and parking",
      "Check cancellation and treatment charges",
    ],
    faqs: [
      {
        q: "Which Eilat luxury hotel suits a quiet spa break?",
        a: "Herods Vitalis is an adults-only spa-focused option. Royal Beach is another upscale hotel to compare if you prefer a larger resort.",
      },
      {
        q: "Do luxury hotels guarantee sea views?",
        a: "No. Check the exact room description, view and balcony before booking.",
      },
      {
        q: "Can families stay at luxury hotels in Eilat?",
        a: "Several upscale North Beach resorts welcome families, including Dan Eilat and Herods Palace. Check room occupancy and age limits for individual facilities.",
      },
    ],
    sourceIds: ["eilat-hotels-listings"],
  },
  {
    id: "all-inclusive",
    destinationId: "eilat",
    path: "/accommodation/eilat/all-inclusive/",
    title: "Eilat all-inclusive hotels: compare resort packages",
    shortTitle: "All-inclusive hotels",
    metaDescription:
      "Compare four Eilat all-inclusive resorts by location, activities and package inclusions. Check meals, drinks and family facilities before booking.",
    summary:
      "Compare all-inclusive options near the marina and along Eilat's southern coast, with practical advice on exactly what your booking includes.",
    photo: {
      src: "/images/attractions/eilat-coral-beach.webp",
      alt: "Coral Beach coastline, turquoise Red Sea water and desert mountains",
      sourceUrl: "",
      label: "Eilat southern resort coast",
    },
    overviewTitle: "Compare packages as well as properties",
    detailNavLabel: "Package inclusions",
    checklistTitle: "Meals, drinks & activities",
    overview: [
      "An all-inclusive resort can make an Eilat holiday easier to budget, particularly when traveling with children. But meal times, drinks, snacks and activities vary by hotel and rate.",
      "Leonardo Club and Lagoona are northern hotel district options. U Coral Beach Club suits a southern-coast resort holiday. Orchid Eilat is a hillside resort to compare for inclusive packages when available.",
      "I would compare the total cost for the same dates and guests, including anything you expect to buy separately. Verify inclusions directly before relying on a package label.",
    ],
    decisions: [
      {
        title: "Check meals and drinks",
        text: "Confirm meal times, snacks, selected alcoholic drinks and whether specialty dining costs extra.",
      },
      {
        title: "Choose the area",
        text: "Compare central marina access with a more self-contained southern-coast stay.",
      },
      {
        title: "Check activity schedules",
        text: "Ask what is operating during your dates and whether activities have age or height restrictions.",
      },
      {
        title: "Compare the full rate",
        text: "Use the same guest ages and cancellation terms when comparing packages.",
      },
    ],
    comparison: [
      { key: "location", label: "Hotel district" },
      { key: "meals", label: "Package considerations" },
      { key: "beach", label: "Beach location" },
    ],
    picks: [
      pick(
        "leonardo-club-eilat",
        "Confirm water-slide hours and the meals and drinks in your rate.",
      ),
      pick("lagoona-eilat", "Check snack service, package hours and the route to North Beach."),
      pick("u-coral-beach-club-eilat", "Confirm which beach activities and sports are included."),
      pick(
        "orchid-eilat",
        "Verify that your rate includes the advertised package and check hillside access.",
      ),
    ],
    detailTitle: "What does your all-inclusive rate cover?",
    details: [
      {
        title: "Compare exact booking conditions",
        text: "The hotel name is not the contract. Confirm the rate's meal plan, drink restrictions, check-in and check-out day inclusions.",
      },
      {
        title: "Activities may be seasonal",
        text: "Pools, water sports and entertainment can depend on weather, season and age restrictions. Ask about the program for your dates.",
      },
      {
        title: "Consider meals outside the hotel",
        text: "If you plan full-day excursions or frequent restaurant visits, a different meal plan may be better value.",
      },
    ],
    checklist: [
      "Confirm the exact meal plan",
      "Check drinks, snacks and package hours",
      "Confirm children's activity restrictions",
      "Compare supplements and cancellation terms",
      "Plan beach access and transport",
      "Check arrival and departure day meals",
    ],
    faqs: [
      {
        q: "Which Eilat hotels offer all-inclusive holidays?",
        a: "Leonardo Club, Lagoona and U Coral Beach Club are examples. Compare Orchid Eilat as well and confirm its current package for your dates.",
      },
      {
        q: "Are all drinks and activities included?",
        a: "Not always. Check the package description for excluded beverages, treatments, sports and specialty dining.",
      },
      {
        q: "Is an all-inclusive hotel worth it for sightseeing?",
        a: "It can be convenient if you spend most of the day at the resort. Compare a flexible meal plan if you expect to take several full-day trips.",
      },
    ],
    sourceIds: ["eilat-hotels-listings"],
  },
];

export const eilatCategoryGuides: HotelCategoryGuide[] = categoryGuides.map((guide) => ({
  ...guide,
  sourceIds: [...guide.sourceIds, ...guide.picks.map((pick) => `hotel-${pick.hotelId}-official`)],
}));
