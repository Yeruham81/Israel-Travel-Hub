import type { TravelGuide } from "@/data/travelGuides";

export const telAvivDayTripsGuide: TravelGuide = {
  id: "telAvivDayTrips",
  title: "The 5 Best Day Trips from Tel Aviv",
  description:
    "Explore Jerusalem, Masada and the Dead Sea, Caesarea and Haifa, Nazareth and Galilee, and Akko with Rosh Hanikra on day trips from Tel Aviv.",
  intro:
    "Tel Aviv is a great base for exploring Israel. These are my five favorite day trips for discovering historic cities, biblical sites, Mediterranean landscapes and the Dead Sea, with time to return to your hotel the same evening.",
  answer:
    "For a first visit, I recommend Jerusalem or Masada and the Dead Sea. Caesarea and Haifa offer a relaxed coastal day, Nazareth and the Sea of Galilee are ideal for Christian heritage, and Akko and Rosh Hanikra combine a historic port with spectacular sea caves. Each itinerary starts and ends in Tel Aviv.",
  updatedAt: "2026-12-22",
  topics: ["itineraries", "destinations", "attractions"],
  photo: {
    src: "/images/day-trips/tel-aviv/hero.webp",
    alt: "View of the Sea of Galilee and surrounding hills",
    credit: "From the publisher's photo archive",
  },
  facts: [
    {
      label: "Base",
      text: "Tel Aviv, with same-day return",
    },
    {
      label: "Time to allow",
      text: "A full day, usually 8–12 hours",
    },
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
        "Jerusalem",
        "Old City, Mount of Olives, Mount Zion",
        "8–10 hrs",
        "History, culture and religion",
      ],
      [
        "Masada & the Dead Sea",
        "Desert fortress, floating, Ein Gedi",
        "9–12 hrs",
        "Nature and archaeology",
      ],
      [
        "Caesarea & Haifa",
        "Roman ruins, Bahá’í Gardens, Mediterranean coast",
        "8–10 hrs",
        "History and coastal views",
      ],
      [
        "Nazareth & the Sea of Galilee",
        "Basilica, Capernaum, lakeside sites",
        "10–12 hrs",
        "Christian heritage and scenery",
      ],
      [
        "Akko & Rosh Hanikra",
        "Crusader halls, markets, sea grottoes",
        "9–11 hrs",
        "Historic towns and coastal nature",
      ],
    ],
    rowAnchors: [
      "jerusalem",
      "masada-dead-sea",
      "caesarea-haifa",
      "nazareth-galilee",
      "akko-rosh-hanikra",
    ],
  },
  sections: [
    {
      id: "jerusalem",
      title: "1. Jerusalem",
      paragraphs: [
        "Jerusalem is my first choice for a day trip, especially for visitors exploring Israel for the first time. The Old City brings together the religious and cultural heritage of Judaism, Christianity and Islam in a compact historic area.",
        "The fast train is an excellent independent option on regular service days. For more flexible pickups and visits to several parts of the city, choose a private driver or a guided full-day tour. Read my Tel Aviv to Jerusalem transport guide and Jerusalem travel guide.",
      ],
      photo: {
        src: "/images/day-trips/tel-aviv/jerusalem.webp",
        alt: "Panoramic view of the Old City of Jerusalem",
        credit: "From the publisher's photo archive",
      },
      subsections: [
        {
          id: "jerusalem-itinerary",
          title: "Suggested Itinerary",
          paragraphs: [],
          bullets: [
            "Morning: Begin at the Mount of Olives viewpoint for a panoramic view of the Old City. Continue to Jaffa Gate and explore the Old City on foot.",
            "Midday: Visit the Western Wall, the Jewish Quarter, the Church of the Holy Sepulchre and the lanes of the Old City market. Allow time for lunch.",
            "Afternoon: Explore Mount Zion, or spend the remaining time at Mahane Yehuda Market if you prefer modern city life. Return to Tel Aviv.",
          ],
          boldBulletLabels: true,
        },
      ],
      inlineLinks: [
        {
          text: "Tel Aviv to Jerusalem transport guide",
          to: "/travel-blog/tel-aviv-to-jerusalem/",
        },
        {
          text: "Jerusalem travel guide",
          to: "/travel-blog/jerusalem-travel-guide/",
        },
      ],
      tip: "Wear comfortable shoes and bring clothing that covers shoulders and knees for religious sites.",
    },
    {
      id: "masada-dead-sea",
      title: "2. Masada & the Dead Sea",
      paragraphs: [
        "Head into the Judean Desert for a day of dramatic scenery, ancient history and a float in the mineral-rich waters of the Dead Sea. Masada is the spectacular hilltop fortress overlooking the desert and the lake.",
        "A guided tour or private vehicle makes this combination particularly convenient. For route choices, public transport and beach access, see my Tel Aviv to the Dead Sea guide. Choose a sunrise tour if you want a very early start and a hike.",
      ],
      photo: {
        src: "/images/day-trips/tel-aviv/masada.webp",
        alt: "Aerial view of the ancient fortress on the flat summit of Masada",
        credit: "From the publisher's photo archive",
      },
      additionalPhoto: {
        src: "/images/day-trips/tel-aviv/dead-sea.webp",
        alt: "Dead Sea shoreline at Ein Bokek",
        credit: "From the publisher's photo archive",
      },
      subsections: [
        {
          id: "masada-dead-sea-itinerary",
          title: "Suggested Itinerary",
          paragraphs: [],
          bullets: [
            "Morning: Leave Tel Aviv early and visit Masada National Park. Take the cable car to the summit and explore the remains of Herod’s palaces, the synagogue and the Roman siege landscape.",
            "Midday: Enjoy lunch and a swim or float at an official Dead Sea beach, such as Ein Bokek.",
            "Afternoon: If time and access permit, add a short visit to Ein Gedi Nature Reserve or a desert viewpoint before returning to Tel Aviv.",
          ],
          boldBulletLabels: true,
        },
      ],
      inlineLinks: [
        {
          text: "Tel Aviv to the Dead Sea guide",
          to: "/travel-blog/tel-aviv-to-the-dead-sea/",
        },
      ],
      tip: "Bring water, sun protection, a swimsuit and water shoes. Check park access and permitted bathing areas before travelling.",
    },
    {
      id: "caesarea-haifa",
      title: "3. Caesarea & Haifa",
      paragraphs: [
        "This route follows Israel’s Mediterranean coast, combining the Roman-era harbor city of Caesarea with the hillside city of Haifa. It is a good choice for archaeological sites, sea views and a more relaxed pace.",
        "Caesarea and Haifa are both accessible by train with local connections. For the two destinations in one day, a guided tour or private driver is usually simpler. Read my guide to getting around Haifa.",
      ],
      photo: {
        src: "/images/day-trips/tel-aviv/caesarea.webp",
        alt: "Archaeological ruins along the Mediterranean coast at Caesarea",
        credit: "From the publisher's photo archive",
      },
      additionalPhoto: {
        src: "/images/day-trips/tel-aviv/haifa.webp",
        alt: "Bahá’í Gardens and Haifa Bay",
        credit: "From the publisher's photo archive",
      },
      subsections: [
        {
          id: "caesarea-haifa-itinerary",
          title: "Suggested Itinerary",
          paragraphs: [],
          bullets: [
            "Morning: Explore Caesarea National Park, including the Roman theater, ancient harbor, hippodrome and palace area. Stop at the aqueduct beach for a photo if time allows.",
            "Midday: Continue north to Haifa for lunch in the German Colony.",
            "Afternoon: Enjoy the view of the Bahá’í Gardens from the upper viewpoint and visit Stella Maris or Wadi Nisnas, depending on your interests. Drive back to Tel Aviv.",
          ],
          boldBulletLabels: true,
        },
      ],
      inlineLinks: [
        {
          text: "Caesarea",
          to: "/attractions/caesarea/",
        },
        {
          text: "getting around Haifa",
          to: "/travel-blog/getting-around-haifa/",
        },
      ],
      tip: "Garden tours and access to particular terraces depend on opening hours. Plan the visit before departure.",
    },
    {
      id: "nazareth-galilee",
      title: "4. Nazareth & the Sea of Galilee",
      paragraphs: [
        "The green landscape of northern Israel is rich in biblical history. Nazareth and the shores of the Sea of Galilee are especially rewarding for visitors interested in the life of Jesus, pilgrimage sites and lakeside scenery.",
        "This is one of the longer day trips. A full-day guided tour or private driver helps make the most of your time. For more ideas, see my Sea of Galilee guide and Christian tours in Israel guide.",
      ],
      photo: {
        src: "/images/day-trips/tel-aviv/galilee.webp",
        alt: "Aerial view of the Sea of Galilee and the surrounding landscape",
        credit: "From the publisher's photo archive",
      },
      additionalPhoto: {
        src: "/images/day-trips/tel-aviv/nazareth.webp",
        alt: "Basilica of the Annunciation in Nazareth",
        credit: "From the publisher's photo archive",
      },
      subsections: [
        {
          id: "nazareth-galilee-itinerary",
          title: "Suggested Itinerary",
          paragraphs: [],
          bullets: [
            "Morning: Visit the Basilica of the Annunciation in Nazareth and walk through the nearby old town.",
            "Midday: Continue to the Sea of Galilee. Enjoy lunch near the lake and visit Capernaum, with its ancient synagogue and remains associated with Peter’s house.",
            "Afternoon: Visit Tabgha or the Mount of Beatitudes. If a Jordan River baptism site is a priority, choose Yardenit instead of one of the northern-shore stops. Return to Tel Aviv.",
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
      tip: "Check church opening hours and choose a few meaningful sites rather than trying to visit every landmark.",
    },
    {
      id: "akko-rosh-hanikra",
      title: "5. Akko (Acre) & Rosh Hanikra",
      paragraphs: [
        "The northern Mediterranean coast is an excellent combination of history and natural beauty. Akko’s walled Old City preserves Crusader and Ottoman heritage, while Rosh Hanikra is known for its white cliffs and blue sea grottoes.",
        "For this long coastal route I recommend a private driver, rental car or a tour that includes both locations. Some organized tours add Caesarea and Haifa. Explore the old city and coastal cliffs at your own pace.",
      ],
      photo: {
        src: "/images/day-trips/tel-aviv/akko.webp",
        alt: "Aerial view of the walled Old City of Akko and Mediterranean harbor",
        credit: "From the publisher's photo archive",
      },
      additionalPhoto: {
        src: "/images/day-trips/tel-aviv/rosh.webp",
        alt: "Cable car above the coastal cliffs at Rosh Hanikra",
        credit: "From the publisher's photo archive",
      },
      subsections: [
        {
          id: "akko-rosh-hanikra-itinerary",
          title: "Suggested Itinerary",
          paragraphs: [],
          bullets: [
            "Morning: Explore the Knights’ Halls, the Templar Tunnel and the historic market in Old Akko.",
            "Midday: Walk along Akko’s sea walls and harbor and enjoy lunch in the Old City.",
            "Afternoon: Drive north to Rosh Hanikra for the cliffside views and grottoes when the visitor site is operating, then return to Tel Aviv.",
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
      tip: "Confirm the grottoes and cable car are operating before your trip. If needed, visit Rosh Hanikra first to suit the opening hours.",
    },
    {
      id: "travel-options",
      title: "How to Choose Your Day Trip",
      paragraphs: [
        "For a first visit to Israel, choose one day in Jerusalem and another by the Dead Sea. If you have a third day, pick the northern coast for history and scenery or the Galilee for biblical heritage.",
        "Organized tours are convenient for solo travelers and couples who want scheduled transport and guiding. A private driver is ideal for families, small groups, a flexible schedule and hotel pickup. A rental car works well if you are comfortable driving and planning parking. Public transport is particularly practical for a day focused on Jerusalem or Haifa.",
        "The tours listed above are operated by independent providers. Starting prices and ratings were checked in December 2026. Check current availability, pickup and return arrangements, admission fees and cancellation policies before booking.",
        "If your trip falls on a Friday, Saturday or Jewish holiday, read my Shabbat in Israel guide before booking.",
      ],
      bullets: [
        "Guided group tour: Check the pickup point, language, admission fees and return time.",
        "Private day trip: Tell me where you are staying, the sites you want to see and your preferred pace. I can arrange a customized itinerary and return to Tel Aviv.",
        "Independent travel: Check return connections, attraction hours and any local transport you will need.",
      ],
      boldBulletLabels: true,
      inlineLinks: [
        {
          text: "Public transport",
          to: "/travel-blog/getting-around-israel/",
        },
        {
          text: "Shabbat in Israel guide",
          to: "/travel-blog/shabbat-in-israel/",
        },
      ],
      tip: "For Shabbat or a public holiday, arrange a private ride, rental car or confirmed operating tour in advance.",
    },
  ],
  checklist: [
    "Choose an early departure and allow time for traffic and lunch.",
    "Check opening hours, tour pickup points and return arrangements.",
    "Pack comfortable shoes, water and season-appropriate clothing.",
    "Confirm what your tour price includes: guiding, transport, admission fees and meals.",
    "Check the Shabbat and holiday timetable for your travel date.",
  ],
  faqs: [
    {
      q: "What is the best day trip from Tel Aviv for a first visit?",
      a: "Jerusalem is my first recommendation for its historic and religious sites. Masada and the Dead Sea make a wonderful second day trip.",
    },
    {
      q: "Can I visit Jerusalem and the Dead Sea in one day?",
      a: "Some guided and private itineraries combine the two. I recommend a separate full day for Jerusalem and another for Masada and the Dead Sea if your schedule allows.",
    },
    {
      q: "Can I take a day trip from Tel Aviv on Shabbat?",
      a: "Yes. Arrange a confirmed operating tour, private driver or rental car, and check the opening hours of your chosen sites.",
    },
    {
      q: "Are hotel pickup and return included in every tour?",
      a: "Pickup arrangements vary. Some tours collect passengers at selected hotels, while others use a central meeting point. Check both pickup and return details before booking.",
    },
    {
      q: "What is included in a private day trip?",
      a: "I can arrange a private driver and vehicle for a customized round trip from Tel Aviv. Tell me your preferences so I can confirm the proposed itinerary, price and any additional guiding or admission arrangements.",
    },
    {
      q: "Can I tailor a trip for children or older travelers?",
      a: "Yes. Choose fewer stops, allow extra time for breaks and specify any mobility requirements or child-seat needs when you contact me.",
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
    "telAvivJerusalem",
    "telAvivDeadSea",
    "jerusalem",
    "telAviv",
    "shabbatIsrael",
    "travelTips",
  ],
  services: [],
};
