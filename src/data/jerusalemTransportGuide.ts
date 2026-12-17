import type { TravelGuide } from "@/data/travelGuides";
import { travelGuidePaths } from "@/data/travel-guide-paths";
import lightRail from "@/assets/guides/2026-11/jerusalem-old-city-light-rail-2018.webp";
import oldCityLane from "@/assets/guides/2026-11/jerusalem-jewish-quarter-stone-lane.webp";
import navonPlatform from "@/assets/airport-journeys/jerusalem-navon-platform.webp";

export const jerusalemTransportGuide: TravelGuide = {
  id: "jerusalemTransport",
  title: "Getting Around Jerusalem: Light Rail, Buses, Taxis & Shabbat Travel",
  description:
    "Getting around Jerusalem by light rail, bus, taxi or on foot: current fares, useful stations, Old City access and Shabbat transport tips.",
  intro:
    "Find the best transport for Jerusalem's hills, historic streets and major attractions, with local fares, useful stations and weekend options.",
  answer:
    "Walk in the Old City and central neighborhoods, take the light rail for longer trips along its routes, and use buses for destinations farther from the tracks. A taxi is useful for steep hills, luggage and Shabbat.",
  updatedAt: "2026-12-17",
  topics: ["transportation", "destinations", "tips"],
  photo: {
    src: lightRail,
    alt: "Jerusalem light rail beside the Old City walls",
    credit: "Photo: Gary Todd / Wikimedia Commons",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Jerusalem_Light_Rail_(41366371200).jpg",
    licenseUrl: "https://creativecommons.org/publicdomain/zero/1.0/",
  },
  facts: [
    { label: "Standard local fare", text: "₪8 up to 15 km, with eligible 90-minute transfers" },
    { label: "Light rail services", text: "L1, L3 and L4" },
    { label: "Shabbat transport", text: "Taxis, walking and selected East Jerusalem buses" },
  ],
  comparison: {
    caption: "Getting Around Jerusalem at a Glance",
    headers: ["Option", "Best for", "Fare basis", "Shabbat availability", "Useful detail"],
    rows: [
      [
        "Walking",
        "Old City, markets and central neighborhoods",
        "Free",
        "Available",
        "Allow for slopes and stairs",
      ],
      [
        "City buses",
        "Museums and neighborhoods beyond light rail",
        "₪8 up to 15 km",
        "Most routes pause",
        "Check the stop and direction",
      ],
      [
        "Light rail",
        "City center, markets and major connections",
        "Standard local fare",
        "Suspended",
        "Check the L1, L3 or L4 destination",
      ],
      [
        "Israel Railways",
        "Airport and intercity journeys",
        "Distance-based",
        "Generally suspended",
        "Allow time at Yitzhak Navon",
      ],
      [
        "Licensed taxis",
        "Luggage, steep hills and direct rides",
        "Metered fare",
        "Usually available",
        "Agree on an accessible pickup point",
      ],
      [
        "Private driver",
        "Several attractions and flexible day trips",
        "Agreed price",
        "By arrangement",
        "Book in advance",
      ],
      [
        "Bicycle",
        "Parks and suitable bike paths",
        "Rental-dependent",
        "Operator-dependent",
        "Check slopes and permitted paths",
      ],
      [
        "Rental car",
        "Day trips outside Jerusalem",
        "Rental, fuel and parking",
        "Driving possible",
        "Park outside the Old City",
      ],
    ],
  },
  sections: [
    {
      id: "choose",
      title: "Choosing Transport and Walking Routes",
      paragraphs: [
        "The Old City, Mamilla, Jaffa Road and Ben Yehuda Street are conveniently explored on foot. Jerusalem's hills, stairs and uneven stone surfaces can make short walks more demanding than they appear on a map.",
        "For easy access to the city center and Old City, choose accommodation near Jaffa Road, Mamilla or a light rail stop. My where to stay in Jerusalem guide compares the neighborhoods.",
      ],
      inlineLinks: [
        {
          text: "where to stay in Jerusalem guide",
          to: "/travel-blog/where-to-stay-in-jerusalem/",
        },
      ],
      photo: { src: oldCityLane, alt: "Stone pedestrian lane in Jerusalem's Jewish Quarter" },
      tables: [
        {
          caption: "Getting to Jerusalem's Main Attractions",
          headers: ["Destination", "Recommended transport", "Where to get off"],
          rows: [
            [
              "Old City – Jaffa Gate",
              "L1 or L3, then walk",
              "City Hall, then continue through Mamilla",
            ],
            ["Old City – Damascus Gate", "L1 or L3", "Damascus Gate"],
            [
              "Western Wall & City of David",
              "Bus or taxi to Dung Gate",
              "Bus 1 or 3 towards the Western Wall",
            ],
            ["Mahane Yehuda Market & Nachlaot", "L1 or L3", "Mahane Yehuda"],
            ["Ben Yehuda Street & Zion Square", "L1 or L3", "Jaffa Center"],
            ["Yad Vashem", "L1, then walk or arrange onward transport", "Mount Herzl"],
            ["Israel Museum", "Bus or taxi", "Israel Museum/Wise (for example, bus 7)"],
            ["Bloomfield Science Museum", "L3 or L4", "Leyada"],
            [
              "Mount of Olives",
              "East Jerusalem bus or taxi uphill",
              "Church of the Ascension or upper viewpoint",
            ],
            [
              "First Station & German Colony",
              "Bus or walk from nearby areas",
              "David Remez/Khan or Gan HaPa'amon",
            ],
          ],
        },
      ],
      subsections: [
        {
          id: "old-city-gates",
          title: "Getting Into Jerusalem's Old City",
          paragraphs: [
            "Most sightseeing inside the walls is on foot. Choose the gate closest to the sites you want to visit. For a taxi pickup, agree on a named gate and a nearby point accessible by road.",
            "My Old City guide covers the gates, quarters and main attractions in more detail.",
          ],
          inlineLinks: [{ text: "Old City guide", to: "/attractions/old-city-jerusalem/" }],
          tables: [
            {
              caption: "Choosing an Old City Gate",
              headers: ["Gate", "Convenient for"],
              rows: [
                ["Jaffa Gate", "Tower of David, Armenian and Christian Quarters"],
                ["Damascus Gate", "Muslim Quarter and northern Old City"],
                ["New Gate", "Christian Quarter from the city center"],
                ["Dung Gate", "Western Wall and City of David"],
                ["Zion Gate", "Mount Zion and southern Old City"],
                ["Lion's Gate", "Via Dolorosa, Gethsemane and eastern Old City"],
              ],
            },
          ],
        },
      ],
      sourceIds: [
        "guide-jerusalem-western-wall-directions",
        "guide-jerusalem-science-museum-directions",
        "guide-jerusalem-first-station-directions",
        "guide-jerusalem-israel-museum-stop",
        "guide-jerusalem-mount-of-olives-bus",
      ],
    },
    {
      id: "paying",
      title: "City Buses, Fares and Payment",
      paragraphs: [
        "Jerusalem's buses connect neighborhoods and attractions beyond the light rail network. Check the route, direction, nearest stop and last departure.",
        "A local bus or light rail ride up to 15 km costs ₪8. Eligible transfers within 90 minutes are free when using the same Rav-Kav or payment app. Validate each ride. Israel Railways has separate fares.",
      ],
      tables: [
        {
          caption: "Paying for Buses and Light Rail",
          headers: ["Payment", "Buses", "Light rail", "Main limitation"],
          rows: [
            [
              "Anonymous Rav-Kav",
              "Validate on boarding",
              "Validate at the platform or on board",
              "Load credit or a pass first",
            ],
            [
              "Approved payment app",
              "Validate on boarding",
              "Validate before boarding",
              "Compatible phone and payment account",
            ],
            [
              "Contactless bank card",
              "Participating Egged buses",
              "Not a general light rail ticket",
              "Single full-fare ride, with no free transfers",
            ],
          ],
        },
      ],
      subsections: [
        {
          id: "rav-kav",
          title: "Rav-Kav and Mobile Ticketing",
          paragraphs: [
            "Visitors can buy an anonymous Rav-Kav without an Israeli ID from designated kiosks or service points and load it at participating shops, machines or with a compatible phone. Each traveler should have a card or set up an approved payment app such as Moovit or Rav-Pass before travelling.",
            "For local travel up to 15 km, a day pass costs ₪17.50 for buses and light rail, or ₪23 including Israel Railways. A ₪17.50 pass is cheaper than three separate ₪8 fares outside the free-transfer window. Load the appropriate pass in advance on Rav-Kav. Approved apps calculate the applicable daily fare from your journeys. Ordinary city bus drivers generally do not accept cash.",
          ],
          externalLinks: [
            {
              label: "Rav-Kav Online – visitor information",
              href: "https://ravkavonline.co.il/en/public-transport-in-israel",
            },
          ],
        },
        {
          id: "bank-card",
          title: "Paying by Credit Card on Egged Buses",
          paragraphs: [
            "Participating Egged buses in Jerusalem accept contactless international Visa and Mastercard cards, as well as Apple Pay and Google Pay. Each passenger needs a separate supported card or payment method.",
            "Tap the card or device on the reader and wait for the successful validation indicator. A tap covers one full-fare journey, with no free transfers or profile discounts. Use Rav-Kav or an approved app if you plan to change buses or continue by light rail.",
          ],
          externalLinks: [
            {
              label: "Egged – payment methods",
              href: "https://www.egged.com/en/information-for-passengers/rav-kav-and-payment-apps",
            },
          ],
        },
      ],
      sourceIds: [
        "guide-jerusalem-light-rail-payment",
        "guide-egged-card-payment-2026",
        "guide-ravkav-visitor",
        "guide-jerusalem-public-transport-fares",
        "guide-mobile-payment-daily-cap",
      ],
    },
    {
      id: "light-rail",
      title: "Jerusalem Light Rail: Operating Lines and Useful Stations",
      paragraphs: [
        "Three light rail services link the city center, markets, Old City approaches and main transport hub. L1 uses the Red Line. L3 and L4 use the Green Line corridor and share some tracks with L1. Check the service number and destination on the platform display before boarding.",
        "On regular weekdays, L3 operates from around 05:15 to midnight, with trains about every 10 minutes at peak times. Check Cfir for the timetable of each service, especially on Fridays and Saturday evenings.",
      ],
      tables: [
        {
          caption: "Operating Light Rail Services",
          headers: ["Service", "Route", "Useful for"],
          rows: [
            [
              "L1 – Red",
              "Neve Yaakov – Hadassah Ein Kerem",
              "Old City, Mahane Yehuda and Mount Herzl",
            ],
            ["L3", "Damascus Gate – Malha", "City center, Givat Ram and Teddy Stadium"],
            ["L4", "HaTurim – Gilo", "Central transport hub, Givat Ram, Beit Safafa and Gilo"],
          ],
          note: "L4 opened in December 2026. The extension towards Mount Scopus is not yet open.",
        },
        {
          caption: "Useful Light Rail Stations for Visitors",
          headers: ["Station", "Services", "Nearby sights and connections"],
          rows: [
            ["Damascus Gate", "L1, L3", "Northern Old City and East Jerusalem bus connections"],
            ["City Hall", "L1, L3", "New Gate, Mamilla and Jaffa Gate approach"],
            ["Jaffa Center", "L1, L3", "Ben Yehuda Street, Zion Square and central hotels"],
            ["Davidka", "L1, L3", "Jaffa Road and nearby hotels"],
            ["Mahane Yehuda", "L1, L3", "Market and Nachlaot"],
            ["HaTurim", "L1, L3, L4", "Transfer between all three services"],
            [
              "Central Station / Binyanei HaUma",
              "L1, L3, L4",
              "Central Bus Station and Yitzhak Navon, with separate L1 and L3/L4 platforms",
            ],
            ["Mount Herzl", "L1", "Mount Herzl and onward access to Yad Vashem"],
            ["Government District", "L3, L4", "Government offices and museum district"],
            ["Leyada", "L3, L4", "Bloomfield Science Museum and Givat Ram"],
            ["Givat Ram – Safra Campus", "L3, L4", "Hebrew University"],
            ["Malha Sports Complex", "L3", "Teddy Stadium and Pais Arena"],
          ],
        },
      ],
      subsections: [
        {
          id: "validation",
          title: "Buying and Validating Light Rail Tickets",
          paragraphs: [
            "Load your Rav-Kav before travelling. Validate at a platform machine or immediately on boarding the tram. If using a payment app, validate on the platform before boarding.",
            "Validate again at every transfer, even when a pass or the 90-minute transfer window covers the fare. Keep the card or phone ready for inspection.",
          ],
          externalLinks: [
            { label: "Cfir – active route maps and timetables", href: "https://cfir.co.il/" },
            {
              label: "Jerusalem light rail stations and connections",
              href: "https://j-t.org.il/l3/stations",
            },
            { label: "Light rail payment and validation", href: "https://j-t.org.il/l4/payment" },
          ],
        },
      ],
      sourceIds: [
        "guide-jerusalem-light-rail-operating",
        "guide-jerusalem-light-rail-stations",
        "guide-jerusalem-light-rail-payment",
        "guide-jerusalem-light-rail-faq",
      ],
    },
    {
      id: "national-rail",
      title: "Jerusalem Railway and Central Bus Stations",
      paragraphs: [
        "Yitzhak Navon serves trains to Tel Aviv and Ben Gurion Airport, while the nearby Central Bus Station handles intercity buses. For journeys within Jerusalem, follow signs to the Central Station/Binyanei HaUma light rail stops or take a taxi.",
        "The L1 and L3/L4 platforms are separate at this hub. Use the pedestrian crossing near Yitzhak Navon to change lines. The national railway platforms are deep underground, so allow extra time to reach them, especially with luggage.",
      ],
      photo: {
        src: navonPlatform,
        alt: "Underground railway platform at Jerusalem Yitzhak Navon station",
      },
      subsections: [
        {
          id: "train-voucher",
          title: "Advance Travel Voucher",
          paragraphs: [
            "Israel Railways currently requires a free voucher for each passenger travelling to or from Yitzhak Navon, in addition to the train ticket. From 72 hours before departure, search for your journey on the Israel Railways website, choose the train and select Order Travel Voucher. Follow the mobile verification instructions and keep the voucher ready for inspection. It is valid only for the selected train.",
            "My Ben Gurion Airport to Jerusalem guide compares trains, buses, taxis and private transfers.",
          ],
          inlineLinks: [
            {
              text: "Ben Gurion Airport to Jerusalem guide",
              to: "/travel-blog/ben-gurion-airport-to-jerusalem/",
            },
          ],
          externalLinks: [
            { label: "Israel Railways – journey planner", href: "https://www.rail.co.il/" },
            {
              label: "Jerusalem train voucher instructions",
              href: "https://rail.co.il/?lan=en&page=vouchers-jerusalem",
            },
          ],
        },
      ],
      sourceIds: ["israel-rail", "guide-jerusalem-train-voucher"],
    },
    {
      id: "taxis",
      title: "Licensed Taxis and Private Transfers",
      paragraphs: [
        "Order a licensed taxi through Gett or Yango where available, at a taxi stand or through your hotel. Confirm the pickup point, meter and payment method. See my taxis in Israel guide and taxi fares guide.",
        "For the Mount of Olives, take a taxi to the upper viewpoint if you want to avoid the steep climb. Walk downhill towards Gethsemane only if the slopes suit your mobility.",
        "For several attractions, heavy luggage or a day trip outside Jerusalem, a private driver can provide flexible transport between road-accessible stops.",
      ],
      inlineLinks: [
        { text: "taxis in Israel guide", to: travelGuidePaths.taxis },
        { text: "taxi fares guide", to: travelGuidePaths.taxiFares },
        { text: "Mount of Olives", to: "/attractions/mount-of-olives/" },
        { text: "private driver", to: "/private-driver-in-israel/" },
      ],
      sourceIds: ["guide-gett-app", "guide-yango-israel"],
    },
    {
      id: "bikes",
      title: "Cycling, Parking and Rental Cars",
      paragraphs: [
        "Cycling is pleasant along designated routes such as the Railway Park. Steep streets and busy roads make it less practical for general sightseeing than in Tel Aviv. Check rental requirements and permitted paths.",
        "A car is usually unnecessary in central Jerusalem. For the Old City, use Mamilla or Karta parking on Yitzhak Kariv Street and walk through Mamilla to Jaffa Gate. Mount Zion parking is convenient for Zion Gate and the southern Old City. Check opening hours, posted rates and blue-and-white street parking restrictions. My car rental guide covers trips beyond the city.",
      ],
      inlineLinks: [{ text: "car rental guide", to: "/car-rental/" }],
      sourceIds: ["guide-jerusalem-old-city-parking", "guide-jerusalem-mount-zion-parking"],
    },
    {
      id: "shabbat",
      title: "Getting Around Jerusalem on Shabbat",
      paragraphs: [
        "Most regular city buses, light rail and national trains stop on Friday afternoon and resume on Saturday evening. Some East Jerusalem services depart near Damascus Gate from the Sultan Suleiman and Nablus Road area. Routes 255 and 275 are useful for the Mount of Olives. Check Saturday departures, boarding stops and return services in the national journey planner or Moovit.",
        "A taxi is more practical for cross-city journeys, steep hills or when no convenient Saturday bus serves your destination. For airport arrivals on Friday evening or Saturday, see my Ben Gurion Airport on Shabbat guide before arranging a transfer.",
      ],
      inlineLinks: [{ text: "Ben Gurion Airport on Shabbat guide", to: travelGuidePaths.shabbat }],
      tables: [
        {
          caption: "Weekend Transport in Jerusalem",
          headers: ["Service", "Shabbat availability", "Planning detail"],
          rows: [
            [
              "Light rail and regular buses",
              "Mostly suspended",
              "Check Friday's last and Saturday's first departures",
            ],
            [
              "East Jerusalem buses",
              "Selected routes operate",
              "Check the Saturday timetable and return journey",
            ],
            ["Israel Railways", "Generally suspended", "Check Saturday evening departures"],
            ["Licensed taxis", "Usually available", "Confirm pickup and fare"],
            ["Private transfers", "By arrangement", "Book in advance"],
            ["Walking", "Available", "Combine nearby sights"],
          ],
        },
      ],
      sourceIds: [
        "guide-jerusalem-weekend-buses",
        "guide-jerusalem-mount-of-olives-bus",
        "guide-bus-planner",
      ],
    },
    {
      id: "accessibility",
      title: "Accessibility and Practical Navigation",
      paragraphs: [
        "Light rail stations and vehicles offer accessible facilities, but slopes, steps and uneven pavement can affect the final walk. Check the full route if travelling with a wheelchair, stroller or luggage, and arrange an accessible taxi in advance if required.",
        "Use Google Maps, Moovit or the national journey planner to check your route, stop, direction and departure time. My getting around Israel guide covers longer journeys.",
      ],
      inlineLinks: [{ text: "getting around Israel guide", to: travelGuidePaths.israel }],
      externalLinks: [
        { label: "National public transport journey planner", href: "https://bus.gov.il/en/home" },
      ],
      sourceIds: ["guide-bus-planner", "guide-egged-accessibility"],
    },
  ],
  checklist: [],
  faqs: [
    {
      q: "Can I visit Jerusalem without a car?",
      a: "Yes. Combine walking in the center and Old City with buses, the light rail and taxis for longer journeys.",
    },
    {
      q: "How much does public transport cost in Jerusalem?",
      a: "A standard ride up to 15 km costs ₪8, with eligible 90-minute transfers using Rav-Kav or an approved app. A local day pass for buses and light rail costs ₪17.50.",
    },
    {
      q: "Can tourists use a Rav-Kav?",
      a: "Yes. Visitors can buy and load an anonymous Rav-Kav without an Israeli ID.",
    },
    {
      q: "Can I pay by credit card on Jerusalem buses?",
      a: "Yes, on participating Egged buses. A contactless tap covers one full-fare ride without free transfers.",
    },
    {
      q: "Which light rail station is best for the Old City?",
      a: "Damascus Gate is convenient for the northern entrance. City Hall serves New Gate and the approach to Jaffa Gate.",
    },
    {
      q: "Does public transport run during Shabbat?",
      a: "Most regular buses, trams and trains pause. Selected East Jerusalem buses, taxis and arranged private transfers may be available.",
    },
    {
      q: "How do I reach the Mount of Olives without a steep climb?",
      a: "Take a taxi to the upper viewpoint. Arrange a separate pickup if walking downhill is also difficult.",
    },
    {
      q: "Do I need a voucher for the train to Jerusalem?",
      a: "Currently yes: request a free personal voucher for the chosen train in addition to your fare. Check Israel Railways before travel.",
    },
  ],
  sourceIds: [
    "guide-jerusalem-light-rail-operating",
    "guide-jerusalem-light-rail-stations",
    "guide-jerusalem-light-rail-payment",
    "guide-jerusalem-weekend-buses",
    "guide-bus-planner",
    "guide-egged-card-payment-2026",
    "guide-ravkav-visitor",
    "israel-rail",
    "guide-jerusalem-train-voucher",
    "guide-gett-app",
    "guide-yango-israel",
    "guide-egged-accessibility",
    "guide-jerusalem-public-transport-fares",
    "guide-mobile-payment-daily-cap",
    "guide-jerusalem-light-rail-faq",
    "guide-jerusalem-western-wall-directions",
    "guide-jerusalem-science-museum-directions",
    "guide-jerusalem-first-station-directions",
    "guide-jerusalem-israel-museum-stop",
    "guide-jerusalem-mount-of-olives-bus",
    "guide-jerusalem-old-city-parking",
    "guide-jerusalem-mount-zion-parking",
  ],
  related: ["israel", "telAviv", "taxis", "taxiFares", "bethlehem", "jerusalemDeadSea"],
  services: [
    {
      label: "Airport to Jerusalem",
      to: "/travel-blog/ben-gurion-airport-to-jerusalem/",
      note: "Train, taxi and private airport pickup.",
    },
    {
      label: "Private Driver",
      to: "/private-driver-in-israel/",
      note: "Arrange a direct ride or flexible day trip.",
    },
    {
      label: "Jerusalem Travel Guide",
      to: travelGuidePaths.jerusalem,
      note: "Plan your sightseeing and stay.",
    },
    {
      label: "Explore the Old City",
      to: "/attractions/old-city-jerusalem/",
      note: "Historic landmarks and convenient gates.",
    },
    {
      label: "Mount of Olives",
      to: "/attractions/mount-of-olives/",
      note: "Viewpoints, churches and hillside routes.",
    },
    {
      label: "Where to Stay",
      to: "/travel-blog/where-to-stay-in-jerusalem/",
      note: "Choose a convenient neighborhood.",
    },
  ],
};
