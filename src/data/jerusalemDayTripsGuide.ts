import type { TravelGuide } from "@/data/travelGuides";

export const jerusalemDayTripsGuide: TravelGuide = {
  id: "jerusalemDayTrips",
  title: "The 5 Best Day Trips from Jerusalem",
  description:
    "Five day trips from Jerusalem: Tel Aviv and Jaffa, Masada and the Dead Sea, Caesarea and Haifa, Nazareth and the Sea of Galilee, Akko and Rosh Hanikra.",
  intro:
    "Jerusalem makes an excellent base for exploring the rest of Israel. These are five of my favorite day trips, each starting in Jerusalem and returning the same evening.",
  answer:
    "I recommend Masada and the Dead Sea for a classic desert excursion, and Tel Aviv and Jaffa for city life by the sea. Choose Caesarea and Haifa for coastal history, Nazareth and the Sea of Galilee for Christian heritage, or Akko and Rosh Hanikra for historic architecture and striking sea caves.",
  updatedAt: "2026-12-23",
  topics: ["itineraries", "destinations", "attractions"],
  photo: {
    src: "/images/day-trips/jerusalem/hero-landscape.webp",
    alt: "A panoramic view of farmland and hills in Israel",
    credit: "Photo provided by the publisher",
  },
  facts: [
    { label: "Base", text: "Jerusalem, with same-day return" },
    { label: "Time to allow", text: "A full day, usually 7–13 hours" },
    {
      label: "Travel options",
      text: "Guided tours, private driver, rental car or public transport",
    },
  ],
  comparison: {
    caption: "Compare the Five Day Trips",
    headers: ["Destination", "Highlights", "Allow", "Best for"],
    rows: [
      [
        "Tel Aviv & Jaffa",
        "Old Jaffa, Carmel Market, beachfront",
        "7–9 hrs",
        "City life, food and the beach",
      ],
      [
        "Masada & the Dead Sea",
        "Judean Desert, fortress, floating",
        "8–10 hrs",
        "Archaeology and desert scenery",
      ],
      [
        "Caesarea & Haifa",
        "Roman harbor, aqueduct, Bahá’í Gardens",
        "10–12 hrs",
        "History and coastal scenery",
      ],
      [
        "Nazareth & the Sea of Galilee",
        "Annunciation, Capernaum, lakeside churches",
        "10–12 hrs",
        "Christian heritage and landscapes",
      ],
      [
        "Akko (Acre) & Rosh Hanikra",
        "Crusader halls, Old City, limestone grottoes",
        "11–13 hrs",
        "Coastal nature and historic architecture",
      ],
    ],
    rowAnchors: [
      "tel-aviv-jaffa",
      "masada-dead-sea",
      "caesarea-haifa",
      "nazareth-galilee",
      "akko-rosh-hanikra",
    ],
  },
  sections: [
    {
      id: "tel-aviv-jaffa",
      title: "1. Tel Aviv & Jaffa",
      paragraphs: [
        "For a change of scenery, travel west from Jerusalem to the Mediterranean. Tel Aviv combines beaches, lively markets and Bauhaus architecture, while Old Jaffa offers historic alleys, a picturesque harbor and a lively flea market.",
        "The direct train from Jerusalem Yitzhak Navon is a practical choice on regular service days. Use local buses, the Red Line or taxis to reach the coast and Jaffa. See my guide to getting around Tel Aviv and my Old Jaffa guide.",
      ],
      photo: {
        src: "/images/day-trips/jerusalem/editorial-telaviv.webp",
        alt: "Aerial view of the Tel Aviv skyline and the Mediterranean",
        credit: "Photo provided by the publisher",
      },
      additionalPhoto: {
        src: "/images/day-trips/jerusalem/editorial-jaffa.webp",
        alt: "The old port of Jaffa seen across the sea",
        credit: "Photo provided by the publisher",
      },
      subsections: [
        {
          id: "tel-aviv-jaffa-itinerary",
          title: "Suggested Itinerary",
          paragraphs: [],
          bullets: [
            "Morning: Travel to Tel Aviv and begin in Old Jaffa. Explore the Clock Tower, the old town lanes, St Peter’s Church and the harbor.",
            "Midday: Walk through Neve Tzedek and stop for lunch around Carmel Market or the nearby streets.",
            "Afternoon: Stroll along Rothschild Boulevard or the beachfront promenade before returning to Jerusalem.",
          ],
          boldBulletLabels: true,
        },
      ],
      inlineLinks: [
        {
          text: "getting around Tel Aviv",
          to: "/travel-blog/getting-around-tel-aviv/",
        },
        {
          text: "Old Jaffa guide",
          to: "/attractions/jaffa/",
        },
      ],
      tip: "The train is convenient for this trip. Check the last return service, especially on Fridays and holidays.",
    },
    {
      id: "masada-dead-sea",
      title: "2. Masada & the Dead Sea",
      paragraphs: [
        "Jerusalem is an excellent starting point for a journey through the Judean Desert. Pair a visit to the ancient fortress at Masada with time to relax in the mineral-rich waters of the Dead Sea.",
        "A private driver or organized day trip makes it easy to combine the sites and keep time for breaks. Read my Jerusalem to the Dead Sea guide for transport options and visitor beaches.",
      ],
      photo: {
        src: "/images/day-trips/jerusalem/editorial-masada.webp",
        alt: "Aerial view of Masada fortress above the Judean Desert",
        credit: "Photo provided by the publisher",
      },
      additionalPhoto: {
        src: "/images/day-trips/jerusalem/editorial-deadsea.webp",
        alt: "A tree on a salt island in the Dead Sea",
        credit: "Photo provided by the publisher",
      },
      subsections: [
        {
          id: "masada-dead-sea-itinerary",
          title: "Suggested Itinerary",
          paragraphs: [],
          bullets: [
            "Morning: Head down into the desert early and take the cable car to Masada. Explore the fortifications, palace remains and panoramic viewpoints.",
            "Midday: Stop for lunch and relax at an official Dead Sea bathing beach, such as Ein Bokek.",
            "Afternoon: If time and park access permit, visit Ein Gedi Nature Reserve on the way north before returning to Jerusalem.",
          ],
          boldBulletLabels: true,
        },
      ],
      inlineLinks: [
        {
          text: "Jerusalem to the Dead Sea guide",
          to: "/travel-blog/jerusalem-to-the-dead-sea/",
        },
      ],
      tip: "Pack sun protection, plenty of water, a swimsuit and water shoes. Check park opening hours and use designated bathing beaches.",
    },
    {
      id: "caesarea-haifa",
      title: "3. Caesarea & Haifa",
      paragraphs: [
        "This day trip contrasts the ancient port of Caesarea with the gardens and hillside neighborhoods of Haifa. It is a rewarding choice for travelers who enjoy Mediterranean history and sea views.",
        "Allow a full day for the drive north from Jerusalem. A private car or organized tour is particularly convenient when combining the two cities. Explore my Caesarea guide and guide to getting around Haifa for more ideas.",
      ],
      photo: {
        src: "/images/day-trips/jerusalem/editorial-caesarea.webp",
        alt: "Ancient ruins by the Mediterranean at Caesarea National Park",
        credit: "Photo provided by the publisher",
      },
      additionalPhoto: {
        src: "/images/day-trips/jerusalem/editorial-haifa.webp",
        alt: "Bahá’í Gardens and Haifa Bay seen from Mount Carmel",
        credit: "Photo provided by the publisher",
      },
      subsections: [
        {
          id: "caesarea-haifa-itinerary",
          title: "Suggested Itinerary",
          paragraphs: [],
          bullets: [
            "Morning: Visit Caesarea National Park, including the Roman theater, harbor and palace remains. Stop at the aqueduct beach if time allows.",
            "Midday: Continue to Haifa for lunch in the German Colony.",
            "Afternoon: Enjoy the Bahá’í Gardens viewpoint and choose Stella Maris or Wadi Nisnas for your final visit before returning to Jerusalem.",
          ],
          boldBulletLabels: true,
        },
      ],
      inlineLinks: [
        {
          text: "Caesarea guide",
          to: "/attractions/caesarea/",
        },
        {
          text: "getting around Haifa",
          to: "/travel-blog/getting-around-haifa/",
        },
      ],
      tip: "Check garden access and opening times, and prioritize two or three stops in Haifa to allow a comfortable return.",
    },
    {
      id: "nazareth-galilee",
      title: "4. Nazareth & the Sea of Galilee",
      paragraphs: [
        "Travel north to the landscapes associated with the life and teachings of Jesus. Nazareth’s churches and the historic villages along the Sea of Galilee make this a memorable day for pilgrims and anyone interested in biblical history.",
        "Start early and focus on the sites you most want to see. A guided tour or private driver helps manage the longer road journey from Jerusalem. Read my Sea of Galilee guide and Christian tours in Israel guide.",
      ],
      photo: {
        src: "/images/day-trips/jerusalem/editorial-nazareth.webp",
        alt: "Exterior of the Basilica of the Annunciation in Nazareth",
        credit: "Photo provided by the publisher",
      },
      additionalPhoto: {
        src: "/images/day-trips/jerusalem/editorial-galilee.webp",
        alt: "A boat on the Sea of Galilee",
        credit: "Photo provided by the publisher",
      },
      subsections: [
        {
          id: "nazareth-galilee-itinerary",
          title: "Suggested Itinerary",
          paragraphs: [],
          bullets: [
            "Morning: Visit the Basilica of the Annunciation in Nazareth and explore the nearby historic streets.",
            "Midday: Continue to the Sea of Galilee for lunch and a visit to Capernaum, including the ancient synagogue.",
            "Afternoon: Choose Tabgha, the Mount of Beatitudes or Yardenit on the Jordan River, then return to Jerusalem.",
          ],
          boldBulletLabels: true,
        },
      ],
      inlineLinks: [
        {
          text: "Sea of Galilee guide",
          to: "/attractions/sea-of-galilee/",
        },
        {
          text: "Christian tours in Israel guide",
          to: "/travel-blog/christian-tours-in-israel/",
        },
      ],
      tip: "Confirm church opening hours. For a more relaxed visit, choose two lakeside sites rather than trying to cover the entire lake.",
    },
    {
      id: "akko-rosh-hanikra",
      title: "5. Akko (Acre) & Rosh Hanikra",
      paragraphs: [
        "Akko’s historic port, Crusader halls and busy market offer a very different experience from Jerusalem. Farther north, the white cliffs and sea grottoes of Rosh Hanikra make a striking coastal stop.",
        "This is the longest of my recommended routes from Jerusalem. Some organized tours also include Caesarea and Haifa. For more time in Akko and at the grottoes, I recommend a private driver or rental car.",
      ],
      photo: {
        src: "/images/day-trips/jerusalem/editorial-akko.webp",
        alt: "Stone arches and vaulted interior of the Knights’ Halls in Akko",
        credit: "Photo provided by the publisher",
      },
      additionalPhoto: {
        src: "/images/day-trips/jerusalem/editorial-rosh.webp",
        alt: "Turquoise seawater inside a limestone grotto at Rosh Hanikra",
        credit: "Photo provided by the publisher",
      },
      subsections: [
        {
          id: "akko-rosh-hanikra-itinerary",
          title: "Suggested Itinerary",
          paragraphs: [],
          bullets: [
            "Morning: Leave Jerusalem early and explore the Knights’ Halls, Templar Tunnel and historic market in Akko.",
            "Midday: Walk the sea walls and harbor and enjoy lunch in the Old City.",
            "Afternoon: Continue to Rosh Hanikra for the coastal scenery and grottoes when the visitor site is operating. Allow time for the drive back to Jerusalem.",
          ],
          boldBulletLabels: true,
        },
      ],
      inlineLinks: [
        {
          text: "Akko",
          to: "/attractions/akko-acre/",
        },
        {
          text: "Rosh Hanikra",
          to: "/attractions/rosh-hanikra/",
        },
      ],
      tip: "Confirm that the cable car and grottoes are operating. Consider visiting Rosh Hanikra first when the opening hours suit your plans.",
    },
    {
      id: "travel-options",
      title: "How to Choose Your Day Trip",
      paragraphs: [
        "If you have one free day, Masada and the Dead Sea make an ideal excursion from Jerusalem. Add Tel Aviv and Jaffa for a day of urban life, or choose a longer trip north for coastal history and biblical sites.",
        "Organized day trips offer scheduled transport, with guided and self-guided options available. A private driver is ideal for families, small groups, hotel pickup and a flexible schedule. A rental car is useful if you prefer to drive yourself. Public transport is especially practical for Tel Aviv and Jaffa.",
        "The tours above are operated by independent providers. Published starting prices and ratings, where available, were checked in December 2026. Confirm current availability, pickup and return arrangements, admission fees and cancellation policies before booking.",
        "If your trip falls on a Friday, Saturday or Jewish holiday, read my Shabbat in Israel guide. Staying in Tel Aviv as well? See my guide to the best day trips from Tel Aviv.",
      ],
      inlineLinks: [
        { text: "Public transport", to: "/travel-blog/getting-around-israel/" },
        { text: "Shabbat in Israel guide", to: "/travel-blog/shabbat-in-israel/" },
        { text: "best day trips from Tel Aviv", to: "/travel-blog/day-trips-from-tel-aviv/" },
      ],
      tip: "Book an early pickup for Galilee and the northern coast. A comfortable itinerary allows time for lunch, walking and the return journey.",
    },
  ],
  checklist: [
    "Confirm your departure and return time, especially for longer routes north.",
    "Check opening hours and whether admission fees are included.",
    "Pack comfortable shoes, water and season-appropriate clothing.",
    "Confirm transport, guiding and meal arrangements with the tour operator.",
    "Check the Shabbat and holiday timetable for your travel date.",
  ],
  faqs: [
    {
      q: "What is the best day trip from Jerusalem for a first visit?",
      a: "Masada and the Dead Sea are my first recommendation for their combination of desert scenery, archaeology and relaxation. Tel Aviv and Jaffa are a great second choice.",
    },
    {
      q: "Can I visit Tel Aviv and Jaffa by train from Jerusalem?",
      a: "Yes. Take the train from Jerusalem Yitzhak Navon to Tel Aviv, then use public transport or a taxi to the waterfront and Jaffa. Check the return timetable before leaving.",
    },
    {
      q: "Can I take a day trip from Jerusalem on Shabbat?",
      a: "Yes. Arrange a confirmed operating tour, private driver or rental car, and check the opening hours of your chosen sites.",
    },
    {
      q: "Are hotel pickup and return included in every tour?",
      a: "Pickup arrangements vary. Some tours collect passengers at selected hotels, while others use a central meeting point. Select a Jerusalem departure and confirm the return details before booking.",
    },
    {
      q: "What is included in a private day trip?",
      a: "I can arrange a private driver and vehicle for a customized round trip from Jerusalem. Tell me your preferred sights and travel date so I can confirm an itinerary, price and any additional guiding or admission arrangements.",
    },
    {
      q: "Can I tailor a trip for children or older travelers?",
      a: "Yes. Choose fewer stops, allow time for breaks and tell me about any mobility requirements or child-seat needs when you contact me.",
    },
  ],
  sourceIds: [
    "inpa-masada",
    "inpa-caesarea",
    "ds-ein-gedi",
    "guide-shabbat-national-parks",
    "guide-shabbat-rail-holidays",
  ],
  related: [
    "telAvivDayTrips",
    "jerusalemDeadSea",
    "jerusalem",
    "telAviv",
    "shabbatIsrael",
    "christianTours",
  ],
  services: [],
};
