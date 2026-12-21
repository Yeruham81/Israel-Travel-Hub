import type { TravelGuide } from "@/data/travelGuides";
import hero from "@/assets/guides/bethlehem/nativity-courtyard.jpg";
import mangerSquare from "@/assets/guides/bethlehem/manger-square.jpg";

export const telAvivBethlehemGuide: TravelGuide = {
  id: "telAvivBethlehem",
  title: "How to Get from Tel Aviv to Bethlehem",
  description:
    "Compare guided Bethlehem day tours from Tel Aviv, public transport via Jerusalem, private transfers and Shabbat options, with entry and return arrangements.",
  intro:
    "Visiting Bethlehem from Tel Aviv is possible as a day trip. Compare organised tours, independent travel via Jerusalem and private transport, and check the entry requirements before booking.",
  answer:
    "An organised tour with return transport to Tel Aviv is the simplest choice for eligible visitors who want to see the Nativity sites in one day. Independent travelers can take a train or bus to Jerusalem and continue on an East Jerusalem bus. Allow approximately 1½–2 hours by road each way before delays, and longer by public transport. Check your government's travel advice, entry eligibility and checkpoint arrangements before making plans.",
  updatedAt: "2026-12-21",
  topics: ["transportation", "destinations", "tips", "religion"],
  photo: {
    src: hero,
    alt: "The Church of the Nativity courtyard and bell tower in Bethlehem",
    credit: "Photo supplied by the site owner",
  },
  facts: [
    { label: "Road journey", text: "Allow roughly 1½–2 hours each way, plus traffic and checks" },
    { label: "Public transport", text: "Change in Jerusalem for East Jerusalem bus 231 or 234" },
    { label: "Organised tours", text: "Bethlehem-only, private and full-day combined options" },
  ],
  comparison: {
    caption: "Tel Aviv to Bethlehem: Ways to Travel",
    headers: ["Option", "Best for", "Journey and cost basis", "What to check"],
    rowAnchors: [
      "tours",
      "public-transport",
      "tel-aviv-bethlehem-tour-options",
      "private",
      "driving",
    ],
    rows: [
      [
        "Organised day tour",
        "First-time visitors and same-day returns",
        "Most shared excursions take a full day, from US$85 per person",
        "Tel Aviv pickup and return, church access, admissions",
      ],
      [
        "Train or bus via Jerusalem",
        "Budget travelers comfortable with connections",
        "Allow 2–3 hours or longer each way, separate local fares",
        "All connections, cash or travel card, last return",
      ],
      [
        "Private guided tour",
        "Families or small groups wanting flexibility",
        "From approx. US$700 per group of up to four (as of December 2026)",
        "Authorised transport, local guide, waiting and return",
      ],
      [
        "Taxi or private transfer",
        "Flexible pickup or onward travel",
        "Obtain a quote for each leg or the complete journey",
        "Driver and vehicle permits, insurance, meeting point",
      ],
      [
        "Rental car",
        "Other parts of an Israel itinerary",
        "Choose authorised transport for entry",
        "Written rental permission, insurance and entry eligibility",
      ],
    ],
  },
  sections: [
    {
      id: "entry-rules",
      title: "Before You Go: Entry Rules and Travel Advice",
      paragraphs: [
        "Bethlehem is in Area A of the West Bank. Israeli citizens, including dual citizens, are generally prohibited from entering. Other travelers should check the rules that apply to their nationality and immigration status. Carry your original passport and any required entry documents. Drivers and vehicles need the appropriate permissions and insurance.",
        "Check your government's current travel advice and local instructions before departure. Checkpoint access and transport can change at short notice. Travel advice and entry restrictions still apply with a confirmed tour. Follow any applicable advice against travel.",
      ],
      richParagraphs: [
        [
          {
            text: "Bethlehem is in Area A of the West Bank. Israeli citizens, including dual citizens, are generally prohibited from entering. Other travelers should check the rules that apply to their nationality and immigration status. Carry your original passport and any required entry documents. Drivers and vehicles need the appropriate permissions and insurance.",
          },
        ],
        [
          { text: "Check your government's current travel advice (" },
          {
            text: "U.S. State Department",
            href: "https://travel.state.gov/en/international-travel/travel-advisories/the-west-bank.html",
          },
          { text: " or " },
          {
            text: "UK FCDO",
            href: "https://www.gov.uk/foreign-travel-advice/palestine",
          },
          {
            text: ") and local instructions before departure. Checkpoint access and transport can change at short notice. Travel advice and entry restrictions still apply with a confirmed tour. Follow any applicable advice against travel.",
          },
        ],
      ],
      sourceIds: [
        "m26-bethlehem-entry",
        "guide-tlv-bethlehem-us-advisory",
        "guide-tlv-bethlehem-uk-advisory",
      ],
    },
    {
      id: "distance",
      title: "Distance and Travel Time from Tel Aviv",
      paragraphs: [
        "The drive from central Tel Aviv towards Bethlehem normally takes around 1½–2 hours in each direction, depending on the pickup point and route. Allow additional time for traffic, checkpoint checks and any vehicle change. The difference between driving time and the advertised tour duration is sightseeing, stops and transfers.",
        "If traveling independently, allow roughly 2–3 hours or longer each way for the journey via Jerusalem, including station transfers and the local bus. There is no passenger railway to Bethlehem. Plan a full day if you want to return to Tel Aviv after visiting the main sites.",
      ],
      inlineExternalLinks: [
        { text: "local bus", href: "https://south-buses.com/lines-and-stations/?lang=en" },
      ],
      sourceIds: ["israel-rail", "m26-south-buses"],
    },
    {
      id: "tours",
      title: "Organised Bethlehem Tours from Tel Aviv",
      paragraphs: [
        "A guided excursion is particularly practical from Tel Aviv because transport, local guiding and the return are arranged together. A Bethlehem-only trip leaves more time for Manger Square, the Church of the Nativity and nearby Christian sites. Choose a private tour if you prefer a flexible itinerary or need to discuss mobility and luggage requirements.",
        "A combined Jerusalem and Bethlehem tour suits travelers with only one sightseeing day. Bethlehem, Jericho and the Jordan River is an alternative focused on biblical sites. The Jerusalem, Bethlehem and Dead Sea combination covers three destinations but allows less time in each city.",
        "Check the actual Tel Aviv meeting point and the return city before booking. Some half-day listings that start in Tel Aviv end in Jerusalem instead. Those suit travelers moving on to Jerusalem. Choose a Tel Aviv return if staying there overnight. The six options below are selected for their listed Tel Aviv departure and return arrangements. For the private tour, choose Tel Aviv as your pickup option and confirm the return.",
      ],
      tips: [
        "Check whether entry to the Grotto of the Nativity is included. Religious services, restoration, queues and local restrictions can affect access.",
        "Check church and Grotto visiting hours for your date and allow extra time for queues, especially around religious celebrations.",
      ],
    },
    {
      id: "public-transport",
      title: "Public Transport via Jerusalem",
      paragraphs: [
        "For public transport to Bethlehem, first take an Israel Railways train from Tel Aviv to Jerusalem Yitzhak Navon, or bus 480 from Savidor Center towards Jerusalem Central Bus Station. The railway and bus stations are close to one another. Allow time to exit the deep railway station.",
        "Continue by Jerusalem light rail or a local taxi to the East Jerusalem bus terminals near Damascus Gate. My Getting Around Jerusalem guide explains the city network. My Tel Aviv to Jerusalem guide covers the intercity journey and train voucher. Check the precise East Jerusalem departure stop in advance.",
        "Bus 231 travels via Beit Jala towards Bab al-Zaqaq, near central Bethlehem. Continue on foot or take a local taxi to Manger Square. Bus 234 terminates at Checkpoint 300, where eligible visitors may continue on foot when the pedestrian crossing operates and arrange transport on the Bethlehem side. My Jerusalem to Bethlehem guide explains each route and local return options in detail.",
        "A standard adult single fare from Tel Aviv to Jerusalem is ₪27 by train or ₪19 on bus 480. Load your Rav-Kav through Rav-Kav Online or use a supported payment app for this leg. Check local and onward fares and payment methods separately, including the East Jerusalem bus.",
        "Check the Tel Aviv–Jerusalem fare and local connection fare in the official journey planner. South Buses lists routes and departure information separately. Budget for each leg separately and check which connections your ticket or travel pass covers. Confirm the full return itinerary before leaving Tel Aviv.",
      ],
      tip: "When using the train to or from Jerusalem Yitzhak Navon, check whether a free travel voucher is required in addition to your ticket. Reserve one for each traveler and train when required.",
      inlineLinks: [
        { text: "Getting Around Jerusalem guide", to: "/travel-blog/getting-around-jerusalem/" },
        { text: "Tel Aviv to Jerusalem guide", to: "/travel-blog/tel-aviv-to-jerusalem/" },
        { text: "Jerusalem to Bethlehem guide", to: "/travel-blog/jerusalem-to-bethlehem/" },
      ],
      inlineExternalLinks: [
        { text: "Israel Railways", href: "https://www.rail.co.il/" },
        { text: "Rav-Kav Online", href: "https://ravkavonline.co.il/en/" },
        {
          text: "Jerusalem Yitzhak Navon",
          href: "https://www.google.com/maps/search/?api=1&query=Jerusalem%20Yitzhak%20Navon%20Railway%20Station%20Jerusalem%20Israel",
        },
        {
          text: "Jerusalem Central Bus Station",
          href: "https://www.google.com/maps/search/?api=1&query=Jerusalem%20Central%20Bus%20Station%20Jerusalem%20Israel",
        },
        {
          text: "Savidor Center",
          href: "https://www.google.com/maps/search/?api=1&query=Arlozorov%20Bus%20Terminal%20Tel%20Aviv%20Israel",
        },
        {
          text: "Damascus Gate",
          href: "https://www.google.com/maps/search/?api=1&query=Damascus%20Gate%20Jerusalem%20Israel",
        },
        {
          text: "Bab al-Zaqaq",
          href: "https://www.google.com/maps/search/?api=1&query=Bab%20al%20Zqaq%20Bethlehem%20Palestine",
        },
        {
          text: "Checkpoint 300",
          href: "https://www.google.com/maps/search/?api=1&query=Checkpoint%20300%20Bethlehem",
        },
        { text: "official journey planner", href: "https://bus.gov.il/en/home" },
        { text: "South Buses", href: "https://south-buses.com/lines-and-stations/?lang=en" },
      ],
      sourceIds: ["israel-rail", "guide-bus-planner", "m26-south-buses", "m26-cicts-buses"],
    },
    {
      id: "private",
      title: "Private Transfers and Taxis",
      paragraphs: [
        "A taxi from Tel Aviv can take you to Jerusalem or an agreed legal meeting point. Continuing from there into Area A requires the relevant permissions for the driver and vehicle and appropriate insurance. Arrange a permitted onward driver in advance if the first vehicle cannot complete the trip.",
        "For a private sightseeing trip, confirm whether transport is door-to-door or involves a change of vehicle, whether a local guide is included and where the return journey ends. Ask for the full price covering pickup, passengers, luggage, waiting time and return, not just a one-way fare.",
        "For transport within Israel, see my private driver service and taxi fares guide. Any arrangements involving Bethlehem must be confirmed separately with a suitably authorised operator.",
      ],
      inlineLinks: [
        { text: "private driver service", to: "/private-driver-in-israel/" },
        { text: "taxi fares guide", to: "/travel-blog/taxi-fares-in-israel/" },
      ],
      tips: [
        "Agree on the exact return pickup point and exchange contact details with your driver before exploring.",
        "Shepherds' Field is in Beit Sahour, beyond central Bethlehem. Arrange onward travel with a driver authorised for the area and confirm your return.",
      ],
      sourceIds: ["m26-bethlehem-entry"],
    },
    {
      id: "driving",
      title: "Driving from Tel Aviv to Bethlehem",
      paragraphs: [
        "For Bethlehem, choose transport authorised for Area A. Standard Israeli rental agreements often prohibit entry, and insurance or roadside assistance may not apply. Entry eligibility is a separate requirement from vehicle permission.",
        "Entry by rental car requires written permission from the rental company, confirmed insurance coverage and the required entry authorisation. For a short visit, a properly authorised organised tour is usually more practical. See my car rental guide for other parts of your itinerary.",
      ],
      inlineLinks: [{ text: "car rental guide", to: "/car-rental/" }],
      sourceIds: ["m26-bethlehem-entry"],
    },
    {
      id: "shabbat",
      title: "Visiting Bethlehem on Shabbat",
      paragraphs: [
        "Regular intercity trains and buses between Tel Aviv and Jerusalem generally pause from Friday afternoon until Saturday evening. East Jerusalem's Bethlehem buses may operate on Saturday, so arrange the Tel Aviv–Jerusalem connection separately.",
        "For eligible visitors, choose a tour explicitly operating on your date with its return confirmed, or arrange authorised private transport in both directions. On Fridays, check the last intercity service, and on Sundays check the church visiting hours. See my Getting Around Tel Aviv guide for local weekend transport.",
      ],
      inlineLinks: [
        { text: "Getting Around Tel Aviv guide", to: "/travel-blog/getting-around-tel-aviv/" },
      ],
      tip: "Allow a generous margin for checkpoint checks and the final Jerusalem–Tel Aviv connection. If relying on intercity public transport, Sunday through Thursday offers more choice.",
      sourceIds: ["guide-bus-planner", "israel-rail", "m26-south-buses"],
    },
    {
      id: "visit",
      title: "What to See in Bethlehem and Practical Tips",
      photo: {
        src: mangerSquare,
        alt: "Christmas decorations and tree at Manger Square, Bethlehem",
      },
      paragraphs: [
        "For a first visit, focus on Bethlehem's Old City. The Church of the Nativity and its pilgrimage route are a UNESCO World Heritage site.",
      ],
      inlineExternalLinks: [
        { text: "UNESCO World Heritage site", href: "https://whc.unesco.org/en/list/1433/" },
      ],
      subsections: [
        {
          id: "bethlehem-main-sites",
          title: "Main Sites to Visit",
          paragraphs: [],
          boldBulletLabels: true,
          inlineExternalLinks: [
            {
              text: "Church of the Nativity",
              href: "https://www.google.com/maps/search/?api=1&query=Church%20of%20the%20Nativity%20Bethlehem",
            },
            {
              text: "Manger Square",
              href: "https://www.google.com/maps/search/?api=1&query=Manger%20Square%20Bethlehem",
            },
            {
              text: "Milk Grotto",
              href: "https://www.google.com/maps/search/?api=1&query=Milk%20Grotto%20Bethlehem",
            },
            {
              text: "Shepherds' Field",
              href: "https://www.google.com/maps/search/?api=1&query=Shepherds%20Field%20Chapel%20Beit%20Sahour",
            },
          ],
          bullets: [
            "Church of the Nativity and Grotto: the ancient basilica and traditional birthplace of Jesus, at the heart of the pilgrimage route.",
            "Manger Square: the central square beside the basilica and a convenient starting point for exploring the Old City.",
            "Church of St Catherine: the adjoining Franciscan church, known for its Christmas services and underground chapels.",
            "Milk Grotto: a small Marian pilgrimage sanctuary a short walk from Manger Square.",
            "Star Street: Bethlehem's historic pilgrimage route, lined with traditional buildings, shops and workshops.",
            "Shepherds' Field: churches and grottoes commemorating the biblical shepherds in nearby Beit Sahour, a short drive from central Bethlehem.",
          ],
        },
        {
          id: "bethlehem-practical-tips",
          title: "Practical Tips",
          paragraphs: [
            "The basilica and Grotto of the Nativity can have different visiting hours. Check the Christian Information Center for the latest schedule, dress modestly and allow time for queues. Christmas and other religious celebrations affect access and demand.",
            "Agree on your return pickup location before sightseeing. If traveling independently, allow extra time for checks and the Jerusalem–Tel Aviv connection. Keep your driver's number, booking confirmation and return timetable available offline.",
          ],
          inlineExternalLinks: [
            {
              text: "Christian Information Center",
              href: "https://www.cicts.org/bethlehem-basilica-of-the-nativity-cts/",
            },
          ],
        },
      ],
      sourceIds: ["m26-unesco-nativity", "m26-cicts-grotto-hours"],
    },
  ],
  checklist: [
    "Check the entry rules and security advice for your nationality and date.",
    "Carry your original passport and required immigration documents.",
    "Confirm your Tel Aviv pickup, return city and transport permissions.",
    "Check church hours, walking requirements and any separate admissions.",
  ],
  faqs: [
    {
      q: "Can I take a day trip from Tel Aviv to Bethlehem?",
      a: "Yes, if current security advice, entry rules and transport arrangements permit. Organised tours with a Tel Aviv return are a practical option for first-time visitors.",
    },
    {
      q: "Is there a direct public bus or train to Bethlehem from Tel Aviv?",
      a: "Travel via Jerusalem, then continue on an East Jerusalem bus or with an authorised driver. The complete journey requires a connection.",
    },
    {
      q: "What is the cheapest way to get from Tel Aviv to Bethlehem?",
      a: "Public transport via Jerusalem is normally the lowest-cost option for eligible independent visitors. Check all fares and return services before travel.",
    },
    {
      q: "Do Bethlehem tours return to Tel Aviv?",
      a: "Many full-day tours return to Tel Aviv, but some half-day products end in Jerusalem. Check the exact pickup option and end point on the product page.",
    },
    {
      q: "Can I visit Jerusalem and Bethlehem in one day from Tel Aviv?",
      a: "Yes, combined full-day tours are available, subject to current access and entry rules. Expect less time at each destination than on a Bethlehem-only tour.",
    },
    {
      q: "Can I visit on Saturday?",
      a: "A Saturday tour or authorised private transport may be possible. Regular Tel Aviv–Jerusalem intercity services generally pause during Shabbat. Confirm transport and opening hours for your date.",
    },
    {
      q: "Do I need my passport?",
      a: "Bring your original passport and required entry documents. Eligibility depends on your citizenship and status. Israeli citizens are generally prohibited from entering Area A.",
    },
  ],
  sourceIds: [
    "m26-bethlehem-entry",
    "guide-tlv-bethlehem-us-advisory",
    "guide-tlv-bethlehem-uk-advisory",
    "israel-rail",
    "guide-bus-planner",
    "m26-south-buses",
    "m26-cicts-buses",
    "m26-cicts-grotto-hours",
    "m26-unesco-nativity",
  ],
  related: [
    "bethlehem",
    "telAviv",
    "jerusalemTransport",
    "telAvivJerusalem",
    "christianTours",
    "telAvivDeadSea",
  ],
  services: [
    {
      label: "Where to Stay in Tel Aviv",
      to: "/travel-blog/where-to-stay-in-tel-aviv/",
      note: "Find a convenient base for day trips.",
    },
    {
      label: "Bethlehem, Jericho & Jordan River Tours",
      to: "/tours/bethlehem-jericho-jordan-river/",
      note: "Compare regional excursions.",
    },
    {
      label: "Jerusalem Tours",
      to: "/tours/jerusalem/",
      note: "Explore the Old City with a guide.",
    },
    {
      label: "Getting Around Israel",
      to: "/travel-blog/getting-around-israel/",
      note: "Compare trains, buses and private travel.",
    },
    {
      label: "Ben Gurion Airport to Tel Aviv",
      to: "/travel-blog/ben-gurion-airport-to-tel-aviv/",
      note: "Plan your arrival.",
    },
    {
      label: "Private Driver in Israel",
      to: "/private-driver-in-israel/",
      note: "Discuss onward travel within Israel.",
    },
  ],
};
