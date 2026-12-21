import type { TravelGuide } from "@/data/travelGuides";
import hero from "@/assets/guides/tel-aviv-dead-sea-road.webp";
import road from "@/assets/guides/dead-sea-route-road.webp";
import shore from "@/assets/guides/dead-sea-ein-bokek-shore.webp";

export const telAvivDeadSeaGuide: TravelGuide = {
  id: "telAvivDeadSea",
  title: "How to Get from Tel Aviv to the Dead Sea",
  description:
    "Compare bus 421, connections via Jerusalem, taxis, tours and rental cars from Tel Aviv to Ein Bokek, Ein Gedi and Masada, including Shabbat travel.",
  intro:
    "Planning a Dead Sea day trip or hotel stay from Tel Aviv? Choose your destination first, then compare direct buses, connections via Jerusalem, private transport, tours and rental cars.",
  answer:
    "For an Ein Bokek hotel stay or a beach visit, reserve direct Egged bus 421 (₪19 one way). For Ein Gedi or the northern shore, connect via Jerusalem. Choose a rental car or organised tour for several stops, and a taxi or private driver for luggage or family travel. On Shabbat, arrange a car or private ride in advance. Driving to Ein Bokek takes around 2–2½ hours.",
  updatedAt: "2026-12-21",
  topics: ["transportation", "destinations", "itineraries"],
  photo: {
    src: hero,
    alt: "Route 90 along the Dead Sea with the Ein Bokek hotels in the distance",
    credit: "Ian and Wendy Sewell / Wikimedia Commons · CC BY-SA 2.5 · converted to WebP",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Dead_Sea-14.jpg",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/2.5/",
  },
  facts: [
    { label: "Direct bus", text: "Egged 421 from Savidor Center, ₪19 one way, reserve seats" },
    { label: "Drive to Ein Bokek", text: "Around 2–2½ hours in normal conditions" },
    { label: "Beach access", text: "Ein Bokek Central Beach is free to enter" },
  ],
  comparison: {
    caption: "Tel Aviv to the Dead Sea: Ways to Travel",
    headers: ["Transport", "Best for", "Journey time or fare", "Booking and planning"],
    rowAnchors: ["bus", "connections", "private", "tours", "driving"],
    rows: [
      [
        "Egged 421",
        "Ein Bokek hotels or Masada",
        "About 2–2¼ hours, ₪19 one way",
        "Reserve a seat for each direction",
      ],
      [
        "Via Jerusalem",
        "Ein Gedi, northern shore or alternative departures",
        "Allow 3–4 hours or more, about ₪38 by bus or ₪46 by train and bus to Ein Bokek",
        "Check both legs and return connections",
      ],
      [
        "Taxi or private driver",
        "Direct pickup, luggage or flexible sightseeing",
        "Around 2–2½ hours to Ein Bokek, indicative daytime taxi ₪800–950",
        "Confirm price basis, waiting and return",
      ],
      [
        "Organised day tour",
        "Masada, Ein Gedi and beach in one day",
        "Full day, from US$93 per person",
        "Confirm Tel Aviv departure and admissions",
      ],
      [
        "Rental car",
        "Independent multi-stop trip",
        "Around 2–2½ hours to Ein Bokek plus stops",
        "Budget for rental, insurance, fuel, tolls and parking",
      ],
    ],
  },
  sections: [
    {
      id: "destinations",
      title: "Choose Your Dead Sea Destination",
      paragraphs: [
        "The northern beaches and Qumran lie closer to Jerusalem. Ein Gedi is farther south, followed by Masada and Ein Bokek. The Dead Sea is not a single bus stop. Choose the exact beach, hotel or park entrance before booking.",
        "These are approximate planning times from central Tel Aviv in normal traffic, excluding stops. The best route depends on the destination and road conditions.",
      ],
      tables: [
        {
          caption: "Approximate Driving Times from Tel Aviv",
          headers: ["Destination", "One-way drive", "What to visit"],
          rows: [
            ["Kalia / northern shore", "1½–2 hours", "Managed beaches with paid facilities"],
            ["Qumran", "1½–2 hours", "Archaeological park"],
            [
              "Ein Gedi Nature Reserve",
              "1¾–2½ hours",
              "Desert trails. Check which trails are open",
            ],
            ["Masada – east entrance", "2–2½ hours", "Cable car and Snake Path"],
            ["Ein Bokek Central Beach", "2–2½ hours", "Free public beach, promenade and hotels"],
          ],
          rowLinks: [
            { href: "https://kaliadeadsea.com/en/kalia-beach-en/" },
            { href: "https://en.parks.org.il/reserve-park/qumran-park" },
            { to: "/attractions/ein-gedi/" },
            { to: "/attractions/masada/" },
            { to: "/attractions/dead-sea/" },
          ],
        },
      ],
      tips: [
        "With a rental car or private driver, visiting Masada early, then Ein Gedi and the beach, makes good use of the cooler morning. Check park access and daylight hours first.",
        "For a comfortable beach stop, choose a managed beach with showers, toilets and supervised bathing, and check its current hours.",
      ],
      sourceIds: ["inpa-masada", "guide-ein-gedi", "m26-ein-bokek"],
    },
    {
      id: "bus",
      title: "By Public Bus: Direct Egged Line 421",
      paragraphs: [
        "Egged 421 departs from the bus terminal beside Tel Aviv Savidor Center railway station (platform A). It runs via Arad and Neve Zohar to the Ein Bokek hotel district and finishes at Masada on the eastern side. It does not continue north to Ein Gedi or Qumran.",
        "This is a reserved-seat route with limited service. Buses typically leave Tel Aviv at 09:00 and 12:00 from Sunday to Thursday, with an additional 09:30 departure on Sundays. On Fridays there is usually only one departure at 09:00. There is no regular Saturday daytime service. Confirm the schedule for your travel date. Allow about two hours to Ein Bokek and 2 hours 15 minutes to Masada, plus time to reach Savidor. See my Getting Around Tel Aviv guide for local connections to the terminal. Arrive at least 15 minutes before departure and book the return separately before travelling. A late outbound bus may leave too little sightseeing time before the last return.",
        "Egged lists a standard adult one-way fare of ₪19 from Tel Aviv to the Dead Sea on line 421. Check the fare for your exact stop and reserve seats in Egged's booking system. Keep your ticket ready. Ordinary Rav-Kav validation alone does not reserve a seat.",
      ],
      inlineLinks: [
        { text: "Getting Around Tel Aviv guide", to: "/travel-blog/getting-around-tel-aviv/" },
      ],
      inlineExternalLinks: [
        {
          text: "reserved-seat route",
          href: "https://www.egged.co.il/en/information-for-passengers/tickets-information",
        },
        { text: "Egged's booking system", href: "https://reserved-seats.egged.co.il/" },
        {
          text: "bus terminal beside Tel Aviv Savidor Center railway station",
          href: "https://www.google.com/maps/search/?api=1&query=Arlozorov%20Bus%20Terminal%20Tel%20Aviv%20Israel",
        },
      ],
      externalLinks: [
        {
          label: "Ministry of Transport – fare bands",
          href: "https://www.gov.il/he/pages/prices_update_2025",
        },
        { label: "National public transport planner", href: "https://bus.gov.il/en/home" },
      ],
      tips: [
        "If you are staying in Ein Bokek, select the stop nearest your hotel rather than the final stop at Masada.",
        "For a day trip by public transport, focus on one destination such as Ein Bokek and reserve the return before setting out.",
      ],
      sourceIds: [
        "guide-tlv-deadsea-421",
        "guide-tlv-deadsea-frequency",
        "guide-tlv-deadsea-fares",
        "guide-bus-planner",
      ],
    },
    {
      id: "connections",
      title: "Public Transport via Jerusalem or Be'er Sheva",
      paragraphs: [
        "For Ein Gedi, Qumran or a northern beach, take an Israel Railways train from a Tel Aviv station to Jerusalem Yitzhak Navon (around 35–50 minutes on board), or bus 480 from the Savidor terminal to Jerusalem Central Bus Station. The railway station and bus station are opposite each other. Allow time to exit the deep railway station and find your bus platform. My Tel Aviv to Jerusalem guide explains the train and bus journey, including the free train voucher.",
        "From Jerusalem Central Bus Station, Egged 486 serves the Dead Sea corridor, including Ein Gedi, Masada and Ein Bokek. Reserved-seat line 444 toward Eilat serves selected Dead Sea stops. Check whether your particular bus stops at Qumran or the junction nearest your chosen northern beach. Some stops require a further walk or taxi. My Jerusalem to the Dead Sea guide explains this leg in more detail.",
        "An alternative for Ein Bokek and Masada is to travel by train or bus to Be'er Sheva and continue on Egged 384 via Arad when a suitable connection is available. Check the national planner for the exact stops and return times. There is no railway station at the Dead Sea.",
        "For travel to or from Jerusalem Yitzhak Navon, check whether Israel Railways requires a free travel voucher in addition to your paid ticket. Obtain a separate voucher for each passenger and train when required.",
        "Allow roughly 3–4 hours or longer in each direction. For an adult travelling to Ein Bokek via Jerusalem, budget about ₪38 one way by bus 480 and 486 (₪19 each), or ₪46 by train from Savidor (₪27) and bus 486 (₪19). Confirm exact fares for your stops. Compare a suitable day pass if returning the same day, and reserve any required seat separately.",
      ],
      inlineLinks: [
        { text: "Tel Aviv to Jerusalem guide", to: "/travel-blog/tel-aviv-to-jerusalem/" },
        {
          text: "Jerusalem to the Dead Sea guide",
          to: "/travel-blog/jerusalem-to-the-dead-sea/",
        },
      ],
      inlineExternalLinks: [
        { text: "Israel Railways", href: "https://www.rail.co.il/" },
        {
          text: "free travel voucher",
          href: "https://rail.co.il/?lan=en&page=vouchers-jerusalem",
        },
        {
          text: "Jerusalem Yitzhak Navon",
          href: "https://www.google.com/maps/search/?api=1&query=Jerusalem%20Yitzhak%20Navon%20Railway%20Station%20Jerusalem%20Israel",
        },
        {
          text: "Jerusalem Central Bus Station",
          href: "https://www.google.com/maps/search/?api=1&query=Jerusalem%20Central%20Bus%20Station%20Jerusalem%20Israel",
        },
        { text: "national planner", href: "https://bus.gov.il/en/home" },
      ],
      sourceIds: [
        "israel-rail",
        "m26-egged",
        "m26-egged-444-reservation",
        "guide-tlv-deadsea-fares",
        "guide-bus-planner",
      ],
      tip: "Search the complete return journey first, including the last train or bus from Jerusalem to Tel Aviv. Arrange a confirmed return connection before departure, especially for evening travel.",
    },
    {
      id: "private",
      title: "By Taxi or Private Driver",
      paragraphs: [
        "A licensed taxi or pre-booked private transfer takes you directly from your Tel Aviv hotel to a named beach, hotel or attraction. It is particularly convenient with luggage, children or an early departure.",
        "A one-way taxi ride from Tel Aviv to Ein Bokek costs approximately ₪800–950 during weekday daytime hours. Traffic, route, night or weekend rates, booking fees and tolls can raise the total. This is not a fixed quote. A private day trip has a different price basis, including the vehicle, stops and waiting time.",
        "For a return ride or multi-stop trip, agree on pickup, vehicle size, luggage, stops, waiting time and the return before departure. Send me your travel date, pickup address, passenger count and preferred itinerary through the contact form for a personal quote. See my taxi fares guide and private driver service.",
      ],
      inlineLinks: [
        { text: "contact form", to: "/travel-blog/tel-aviv-to-the-dead-sea/", hash: "contact" },
        { text: "taxi fares guide", to: "/travel-blog/taxi-fares-in-israel/" },
        { text: "private driver service", to: "/private-driver-in-israel/" },
      ],
      sourceIds: ["guide-tlv-deadsea-taxi"],
    },
    {
      id: "tours",
      title: "By Organised Day Tour",
      paragraphs: [
        "A full-day tour from Tel Aviv is a convenient way to visit Masada, Ein Gedi and a managed Dead Sea beach without arranging separate buses. Expect an early start and a long day. Shorter beach-only excursions may suit travelers who prefer more time by the water.",
        "Some tours include a guide at the attractions, while others provide transport and time to explore independently. Check the meeting point, return arrangements, park and beach admission, cable-car tickets and meals. Compare the Masada and Dead Sea tours before booking.",
      ],
      inlineLinks: [{ text: "Masada and Dead Sea tours", to: "/tours/masada-dead-sea/" }],
    },
    {
      id: "driving",
      title: "By Rental Car: Routes and Costs",
      photo: { src: road, alt: "Route 90 beside the Dead Sea and Judean Desert cliffs" },
      paragraphs: [
        "For Kalia, Qumran and Ein Gedi, the usual northern approach is Highway 1 east past Jerusalem toward the Jordan Valley, then Route 90 south. For Ein Bokek or Masada's eastern entrance, compare the northern approach with the southern route via the Arad area (Road 31) and Route 90. The latter can be convenient for the southern hotel district. Let current navigation and road restrictions determine the route.",
        "Masada's east entrance and cable car are on the Route 90 side. Road 3199 from Arad leads to the western Roman Ramp entrance. The two sides are not connected by a through road across the mountain. Set your navigation to the exact entrance.",
        "Compare rental quotes including insurance, deposit and mileage. Budget approximately ₪160–185 for petrol for a return drive to Ein Bokek in a typical petrol car (December 2026), plus rental, any Route 6 tolls and parking. Check the rental agreement's permitted roads and insurance coverage, especially for routes through the West Bank.",
        "Desert flash floods can close roads even when Tel Aviv is sunny. Check weather warnings and road access before departure. See my car rental guide for pickup hours, insurance and fuel policies.",
      ],
      inlineLinks: [{ text: "car rental guide", to: "/car-rental/" }],
      inlineExternalLinks: [
        { text: "weather warnings", href: "https://ims.gov.il/en" },
        {
          text: "east entrance",
          href: "https://www.google.com/maps/search/?api=1&query=Masada%20National%20Park%20East%20Entrance%20Israel",
        },
        {
          text: "western Roman Ramp entrance",
          href: "https://en.parks.org.il/reserve-park/masada-national-park/",
        },
      ],
      tip: "For the cable car, set your navigation to Masada's east entrance on Route 90. The western Roman Ramp entrance is reached separately from Arad.",
      sourceIds: ["inpa-masada", "guide-tlv-deadsea-fuel"],
    },
    {
      id: "beach",
      title: "Ein Bokek, Ein Gedi and Masada",
      photo: { src: shore, alt: "Ein Bokek shoreline and the Dead Sea landscape" },
      paragraphs: [
        "With public transport, choose one main destination. With a rental car, private driver or organised tour, you can combine several stops. Use designated supervised bathing areas and check lifeguard hours, as unregulated shores can have sinkholes and unstable ground. See my Dead Sea visitor guide for bathing advice and Dead Sea hotels for an overnight spa stay.",
      ],
      bullets: [
        "Ein Bokek Central Beach: Free entry, basic facilities and council-provided chairs and umbrellas. Nearby parking and hotel facilities may cost extra. See the local beach information.",
        "Ein Gedi Nature Reserve: Desert oasis, waterfalls and hiking trails. Check current access and trail closures before visiting, and read my Ein Gedi guide.",
        "Masada National Park: Herod's mountaintop fortress with separate admission and optional cable-car charges. See my Masada guide for entrance and visit details.",
        "Qumran National Park: Archaeological remains near the caves associated with the Dead Sea Scrolls. Check the Qumran park information for opening hours and admission.",
        "Kalia Beach: Managed northern-shore beach with paid facilities. Check the Kalia Beach website before travelling.",
      ],
      boldBulletLabels: true,
      inlineLinks: [
        { text: "Dead Sea visitor guide", to: "/attractions/dead-sea/" },
        { text: "Dead Sea hotels", to: "/travel-blog/best-dead-sea-hotels/" },
        { text: "Ein Gedi guide", to: "/attractions/ein-gedi/" },
        { text: "Masada guide", to: "/attractions/masada/" },
      ],
      inlineExternalLinks: [
        {
          text: "local beach information",
          href: "https://www.deadsea.co.il/attractions/ein-bokek-central-beach/?lang=en",
        },
        {
          text: "current access",
          href: "https://en.parks.org.il/reserve-park/en-gedi-nature-reserve/",
        },
        {
          text: "Qumran park information",
          href: "https://en.parks.org.il/reserve-park/qumran-park",
        },
        { text: "Kalia Beach website", href: "https://kaliadeadsea.com/en/kalia-beach-en/" },
        {
          text: "Ein Bokek Central Beach",
          href: "https://www.google.com/maps/search/?api=1&query=Ein%20Bokek%20Beach%20Israel",
        },
        {
          text: "Ein Gedi Nature Reserve",
          href: "https://www.google.com/maps/search/?api=1&query=Ein%20Gedi%20Nature%20Reserve%20Israel",
        },
        {
          text: "Masada National Park",
          href: "https://www.google.com/maps/search/?api=1&query=Masada%20National%20Park%20East%20Entrance%20Israel",
        },
      ],
      sourceIds: ["m26-deadsea-ein-bokek-council", "guide-ein-gedi", "inpa-masada"],
    },
    {
      id: "shabbat",
      title: "Travel from Tel Aviv on Shabbat",
      paragraphs: [
        "Regular intercity buses and trains generally stop for Shabbat, from Friday afternoon until Saturday evening. For a Saturday daytime trip using line 421 or a connection via Jerusalem, check that the official planner confirms the complete journey. Friday departures and return options are limited.",
        "Tel Aviv's local weekend buses do not reach the Dead Sea. See my Getting Around Tel Aviv guide for city travel. Arrange a rental car before the rental office closes, book a private driver or licensed taxi, or choose a tour explicitly operating on Saturday. Confirm both directions and the applicable weekend rate in advance.",
        "Managed beaches and national parks may operate on Saturdays, but opening and lifeguard hours, weather closures and admission arrangements still need checking.",
      ],
      inlineLinks: [
        { text: "Getting Around Tel Aviv guide", to: "/travel-blog/getting-around-tel-aviv/" },
        { text: "rental car", to: "/car-rental/" },
        { text: "private driver", to: "/private-driver-in-israel/" },
      ],
      tip: "For public transport, Sunday through Thursday offers the broadest choice of departures. A rental car or private driver offers flexibility on weekends and holidays; check attraction opening hours and traffic for your date.",
      sourceIds: ["guide-bus-planner", "israel-rail", "inpa-masada"],
    },
  ],
  checklist: [
    "Reserve both bus directions or arrange a return pickup.",
    "Bring drinking water, sun protection, a towel and sturdy shoes for hiking.",
    "Check park access, weather, Route 90 conditions and beach supervision before leaving.",
  ],
  faqs: [
    {
      q: "Is there a direct bus from Tel Aviv to the Dead Sea?",
      a: "Yes. Egged 421 leaves Savidor Center for Ein Bokek and Masada via Arad. Reserve seats in both directions and check the limited timetable.",
    },
    {
      q: "How much does the bus cost?",
      a: "The standard adult one-way fare from Tel Aviv to the Dead Sea on Egged 421 is ₪19. Confirm the fare for your exact stop when reserving your seat.",
    },
    {
      q: "Can I get to Ein Gedi directly from Tel Aviv?",
      a: "Line 421 does not serve Ein Gedi. Connect via Jerusalem on a suitable 486 or reserved 444 service, or use a car, tour or private driver.",
    },
    {
      q: "Can I visit the Dead Sea and Masada in one day?",
      a: "Yes, but a rental car, private driver or organised tour is easier than coordinating limited public buses between attractions.",
    },
    {
      q: "Can I visit the Dead Sea from Tel Aviv and return on the same day by bus?",
      a: "Yes, if the early outbound bus and a later return both operate and have seats available. Ein Bokek is a practical choice for a short visit. Reserve both journeys before leaving. Friday offers less time at the beach.",
    },
    {
      q: "Which Dead Sea beach is easiest to reach from Tel Aviv?",
      a: "Ein Bokek Central Beach is a convenient option by direct bus 421, with free entry and supervised bathing during lifeguard hours. Get off at a nearby hotel-district stop and check the return bus before travelling.",
    },
    {
      q: "Is there a train to the Dead Sea?",
      a: "No. Take a train to Jerusalem or Be'er Sheva and continue by bus if a suitable connection exists.",
    },
    {
      q: "Can I travel on Shabbat?",
      a: "Use a pre-booked taxi, private driver, rental car or confirmed Saturday tour. Ordinary intercity bus and rail services generally pause.",
    },
  ],
  sourceIds: [
    "guide-tlv-deadsea-421",
    "guide-tlv-deadsea-frequency",
    "guide-tlv-deadsea-fuel",
    "guide-tlv-deadsea-fares",
    "guide-tlv-deadsea-taxi",
    "guide-bus-planner",
    "israel-rail",
    "m26-egged",
    "m26-egged-444-reservation",
    "m26-deadsea-ein-bokek-council",
    "guide-ein-gedi",
    "inpa-masada",
  ],
  related: ["jerusalemDeadSea", "telAviv", "israel", "deadSea", "telAvivJerusalem", "bestTime"],
  services: [
    {
      label: "Masada & Dead Sea Tours",
      to: "/tours/masada-dead-sea/",
      note: "Compare day trips and private excursions.",
    },
    {
      label: "Private Driver",
      to: "/private-driver-in-israel/",
      note: "Arrange direct pickup or a flexible day.",
    },
    { label: "Rent a Car", to: "/car-rental/", note: "Plan an independent desert drive." },
    {
      label: "Dead Sea Hotels",
      to: "/travel-blog/best-dead-sea-hotels/",
      note: "Choose a beach or spa stay.",
    },
    {
      label: "Dead Sea Attractions",
      to: "/travel-blog/dead-sea-attractions/",
      note: "Explore the region's major sights.",
    },
    {
      label: "Where to Stay in Tel Aviv",
      to: "/travel-blog/where-to-stay-in-tel-aviv/",
      note: "Choose a convenient base.",
    },
  ],
};
