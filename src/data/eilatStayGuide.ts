import { eilatOfficialSourceIds } from "@/data/eilatHotelFacts";
import type { HotelStayDestination, StayGuidePhoto } from "@/data/content";
import { eilatHotelData } from "@/data/eilatHotelData";
import { eilatCategoryGuides } from "@/data/eilatCategoryGuides";
import waterfront from "@/assets/eilat/waterfront.webp";
import coralReef from "@/assets/eilat/coral-reef.webp";

export const eilatStayPhotos = {
  waterfront: {
    src: waterfront,
    alt: "Eilat Red Sea shoreline, North Beach promenade and palm trees in daylight",
    sourceUrl: "",
    label: "Eilat waterfront",
  },
  reef: {
    src: coralReef,
    alt: "Coral reef in the Red Sea at Eilat",
    sourceUrl: "",
    label: "Eilat coral reef",
  },
} satisfies Record<string, StayGuidePhoto>;

export const eilatEditorialPhoto: StayGuidePhoto = {
  src: "/images/eilat-stays/marina-overview.webp",
  alt: "Eilat marina and northern resort district seen from above",
  sourceUrl: "",
  label: "Eilat marina and resort district",
};

const styles = [
  { id: "luxury", title: "Luxury", intro: "Compare upscale resorts and quieter retreats." },
  {
    id: "family",
    title: "Family",
    intro: "Compare pools, room layouts and children's activities.",
  },
  {
    id: "all-inclusive",
    title: "All-inclusive",
    intro: "Check which meals, drinks and activities your rate includes.",
  },
  {
    id: "couples-spa",
    title: "Couples & Spa",
    intro: "Compare quieter hotels and wellness facilities.",
  },
  { id: "value", title: "Value", intro: "Choose a practical base for independent travel." },
  {
    id: "diving",
    title: "Diving & Snorkeling",
    intro: "Stay near the southern coast and its marine attractions.",
  },
];

export const eilatStayGuide: HotelStayDestination = {
  id: "eilat",
  name: "Eilat",
  path: "/accommodation/eilat/",
  title: "Eilat Hotels: Browse Resorts & Beachfront Stays",
  metaDescription:
    "Compare 15 Eilat hotels, from luxury beach resorts and all-inclusive family stays to Coral Beach and budget city hotels. Filter by area and style.",
  intro:
    "Browse my selected hotels in Eilat, from luxury beachfront resorts and all-inclusive family hotels to quieter stays near Coral Beach and affordable city-center accommodation. Filter by location and travel style to find the right hotel for your Red Sea holiday.",
  reviewedAt: "2026-12-06",
  photo: eilatStayPhotos.waterfront,
  categoryIntro: "Compare hotels by the kind of holiday you want.",
  comparisonIntro: "Compare the location, beach access, guest policies and included meals.",
  comparison: [
    { key: "location", label: "Location" },
    { key: "beach", label: "Beach access" },
    { key: "meals", label: "Meals" },
  ],
  locationLinkText: "Compare North Beach, the marina, the city center and the southern coast.",
  overview: [
    "I would start by choosing the part of Eilat that suits your holiday. North Beach and the marina are convenient for restaurants, shops and family entertainment. The southern coast is a better base for exploring the coral reef, while city-center accommodation can suit a smaller budget.",
    "Compare the exact room offer rather than assuming every stay at a resort includes the same meals, spa facilities or activities. Check the walking route to the beach and the room capacity for your group.",
  ],
  map: {
    lat: 29.532,
    lon: 34.954,
    bounds: [34.91, 29.49, 34.99, 29.58],
    reference: "Eilat — northern hotel district, city center and southern coast",
  },
  locations: [
    {
      name: "North Beach & Promenade",
      text: "A convenient resort district for beach days, restaurants and evening walks. Check whether your hotel is directly on the beach or a short walk away.",
    },
    {
      name: "Marina & Lagoon",
      text: "A central base near shopping, restaurants and the northern waterfront, with several family and all-inclusive resorts.",
    },
    {
      name: "City Center",
      text: "A practical base for independent travelers who prefer a more affordable room and local shops. Allow for the walk or ride to the beach.",
    },
    {
      name: "Coral Beach & South Coast",
      text: "Choose this quieter stretch for diving, snorkeling and marine attractions. Plan transport to the northern promenade and city center.",
    },
  ],
  arrival: [
    "If you fly into Ramon Airport, check the current bus services or arrange a taxi to your hotel. Confirm the exact property entrance, especially for the southern resorts.",
    "For sightseeing beyond Eilat, compare a rental car, organized tours and private transport. Check schedules for Friday evenings, Saturdays and holidays.",
  ],
  groups: styles.map((style) => {
    const category = eilatCategoryGuides.find((guide) => guide.id === style.id);
    return {
      ...style,
      hotelIds: eilatHotelData
        .filter((hotel) => hotel.styles.some((tag) => tag === style.title))
        .map((hotel) => hotel.id),
      photo:
        category?.photo ??
        (style.id === "diving" ? eilatStayPhotos.reef : eilatStayPhotos.waterfront),
      ...(category ? { guidePath: category.path, guideLabel: category.shortTitle } : {}),
    };
  }),
  checklist: [
    "Choose the hotel district and check the actual route to the beach",
    "Enter all guests and children's ages when searching for rooms",
    "Check the room layout, bed types and accessibility requirements",
    "Confirm meal plans, drinks, spa admission and seasonal activities",
    "Compare the final total, taxes, parking and cancellation conditions",
    "Plan the airport transfer and transport to the places you want to visit",
  ],
  faqs: [
    {
      q: "Where should I stay for a first visit to Eilat?",
      a: "North Beach and the marina are convenient for a classic resort holiday, restaurants and evening walks. Choose the southern coast if snorkeling and marine attractions are your main priorities.",
    },
    {
      q: "Which Eilat hotels suit families with children?",
      a: "King Solomon, Royal Garden, Leonardo Club and U Coral Beach Club are among my family picks. Compare room occupancy, children's ages, pools, activities and meal inclusions for your dates.",
    },
    {
      q: "Which hotels offer all-inclusive stays?",
      a: "Leonardo Club, Lagoona and U Coral Beach Club are examples of resorts offering all-inclusive packages. Use the filter above and check the exact room rate and package conditions.",
    },
    {
      q: "How do I reach my hotel from Ramon Airport?",
      a: "Check current bus services or arrange a taxi to the exact hotel. Allow extra travel time for hotels on the southern coast.",
    },
    {
      q: "Do I need a car in Eilat?",
      a: "A car is not essential for a central beach holiday. It can be useful for exploring the southern coast or desert attractions such as Timna Park; taxis and local buses are alternatives.",
    },
    {
      q: "Is Eilat suitable for a winter holiday?",
      a: "Winter can be pleasant for sightseeing and desert walks. Check the forecast, sea conditions and whether your chosen hotel pools are heated or operating before booking.",
    },
  ],
  sourceIds: ["eilat-hotels-listings", ...eilatOfficialSourceIds],
  related: [
    { label: "Things to do in Eilat", to: "/attractions/eilat/" },
    { label: "Eilat & Red Sea tours", to: "/tours/eilat-red-sea/" },
    { label: "Car rental in Israel", to: "/car-rental/" },
  ],
};
