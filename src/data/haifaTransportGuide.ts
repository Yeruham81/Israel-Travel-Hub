import type { TravelGuide } from "@/data/travelGuides";
import metronit from "@/assets/guides/haifa-metronit.webp";
import carmelit from "@/assets/guides/haifa-carmelit.webp";
import rakavlit from "@/assets/guides/haifa-rakavlit.webp";
import touristCableCar from "@/assets/guides/haifa-tourist-cable-car.webp";
import hofHaCarmel from "@/assets/guides/haifa-hof-hacarmel.webp";

export const haifaTransportGuide: TravelGuide = {
  id: "haifaTransport",
  title: "Getting Around Haifa: Metronit, Carmelit, Cable Car & Shabbat Travel",
  description:
    "Explore Haifa by Metronit, Carmelit, Rakavlit cable car, bus and train. Find fares, useful stops, Shabbat services and tips for Mount Carmel.",
  intro:
    "Explore Haifa’s waterfront, downtown and Mount Carmel using public transport, with useful stops, local fares and weekend travel options.",
  answer:
    "Use the Metronit for coastal and downtown journeys, the Carmelit to climb from the Lower City to Carmel Center, and buses for other hillside neighborhoods. The Rakavlit connects HaMifratz with the Technion and university. Selected buses and Metronit services operate on Shabbat.",
  updatedAt: "2026-12-17",
  topics: ["transportation", "destinations", "tips"],
  photo: {
    src: metronit,
    alt: "Superbus Metronit articulated bus at a Haifa transport terminal",
    credit: "TitanRax / Wikimedia Commons · CC BY-SA 4.0 · resized WebP",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Metronit-Superbus-haifa.jpg",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
  },
  facts: [
    {
      label: "Standard local fare",
      text: "₪8 up to 15 km, with eligible 90-minute transfers",
    },
    {
      label: "Downtown to Carmel Center",
      text: "Six Carmelit stations, with a ride of less than 8 minutes end to end",
    },
    {
      label: "Shabbat transport",
      text: "Selected Metronit and city bus routes, plus taxis",
    },
  ],
  comparison: {
    caption: "Getting Around Haifa at a Glance",
    headers: ["Option", "Best for", "Fare basis", "Shabbat availability", "Useful detail"],
    rows: [
      [
        "Walking",
        "German Colony, downtown and nearby sights",
        "Free",
        "Available",
        "Steep slopes between districts",
      ],
      [
        "City buses",
        "Hillside neighborhoods and attractions",
        "₪8 up to 15 km",
        "Selected routes",
        "Check Saturday departures",
      ],
      [
        "Metronit",
        "Downtown, coast and Haifa Bay",
        "Standard local fare",
        "Selected routes",
        "Line 1 is a key weekend option",
      ],
      [
        "Carmelit",
        "Lower City, Hadar and Carmel Center",
        "Standard local fare",
        "Saturday evening only",
        "Six underground stations",
      ],
      [
        "Rakavlit",
        "HaMifratz, Technion and university",
        "Standard local fare",
        "Saturday evening only",
        "Check weather and service notices",
      ],
      [
        "Israel Railways",
        "Airport and intercity travel",
        "Distance-based",
        "Generally suspended",
        "Coastal stations. Onward travel uphill",
      ],
      [
        "Licensed taxis",
        "Luggage, hills and direct trips",
        "Metered fare",
        "Usually available",
        "Confirm pickup and payment",
      ],
      [
        "Tourist cable car",
        "Bat Galim to Stella Maris",
        "Separate attraction ticket",
        "Normally available",
        "Weather-dependent",
      ],
      [
        "Rental car",
        "Day trips outside Haifa",
        "Rental, fuel and parking",
        "Driving possible",
        "Check parking near attractions",
      ],
    ],
  },
  sections: [
    {
      id: "choose",
      title: "Choosing Transport and Walking Routes",
      photo: {
        src: "/images/attractions/haifa-german-colony.webp",
        alt: "Ben Gurion Boulevard and the Bahá’í Gardens rising behind Haifa’s German Colony",
        credit: "Lizzy Shaanan / PikiWiki Israel · CC BY 2.5, resized and converted to WebP",
        sourceUrl:
          "https://commons.wikimedia.org/wiki/File:150421_haifa_-_ben_gurion_boulevard_PikiWiki_Israel.jpg",
        licenseUrl: "https://creativecommons.org/licenses/by/2.5/",
      },
      paragraphs: [
        "Haifa stretches along the coast and up Mount Carmel. Walk within each district, but use public transport or a taxi between the Lower City, Hadar and the upper Carmel. A short distance on a map can involve a steep climb or stairs.",
        "Choose a hotel near the places you plan to visit. My best hotels in Haifa guide compares the main areas, and my Haifa attractions guide covers the city's sights.",
      ],
      inlineLinks: [
        {
          text: "best hotels in Haifa guide",
          to: "/travel-blog/best-hotels-in-haifa/",
        },
        {
          text: "Haifa attractions guide",
          to: "/attractions/haifa/",
        },
      ],
      tables: [
        {
          caption: "Getting to Haifa's Main Attractions",
          headers: ["Destination", "Recommended transport", "Useful stop or area"],
          rows: [
            [
              "German Colony & lower Bahá’í Gardens",
              "Metronit 1, then walk",
              "German Colony / Ben Gurion Boulevard",
            ],
            [
              "Downtown & port area",
              "Metronit 1 or 2, or Carmelit",
              "Paris Square or Haifa Center HaShmona",
            ],
            [
              "Wadi Nisnas",
              "Walk from downtown or take a city bus",
              "Wadi Nisnas / Solel Boneh area",
            ],
            [
              "Hadar & Talpiot Market",
              "City bus or Carmelit",
              "HaNevi'im, then walk to the market",
            ],
            [
              "Carmel Center & Louis Promenade",
              "Carmelit or city bus",
              "Gan HaEm, then continue on foot",
            ],
            [
              "Upper Bahá’í Gardens viewpoint",
              "City bus or taxi",
              "Yefe Nof Street. Check the entrance",
            ],
            ["Bat Galim & Rambam", "Train, Metronit 2 or bus", "Bat Galim railway station"],
            ["Stella Maris", "City bus, taxi or tourist cable car", "Stella Maris upper station"],
            ["Dado Beach & MATAM", "Train or Metronit 1, then walk or bus", "Hof HaCarmel"],
            [
              "Technion & University of Haifa",
              "Rakavlit or city bus",
              "Technion Center / University of Haifa",
            ],
          ],
          note: "The upper and lower Bahá’í Gardens entrances are at different elevations. Confirm the entrance and tour arrangements before travelling.",
        },
      ],
    },
    {
      id: "paying",
      title: "City Buses, Fares and Payment",
      paragraphs: [
        "City buses reach neighborhoods and attractions beyond the Metronit and Carmelit routes. Check the route, direction and nearest stop before boarding.",
        "A standard journey of up to 15 km costs ₪8 on buses, Metronit, Carmelit and Rakavlit. Eligible transfers within 90 minutes are included when you use the same Rav-Kav or approved payment app. Validate every journey. Israel Railways uses separate distance-based fares.",
      ],
      tables: [
        {
          caption: "Paying for Public Transport",
          headers: ["Payment", "Where to use it", "Main limitation"],
          rows: [
            [
              "Anonymous Rav-Kav",
              "Bus, Metronit, Carmelit, Rakavlit and train",
              "Load stored value or an appropriate pass",
            ],
            [
              "Approved payment app",
              "Supported buses, urban transport and trains",
              "Set up a compatible phone and account",
            ],
            [
              "Contactless bank card",
              "Participating Egged buses in Haifa",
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
            "Visitors can buy an anonymous Rav-Kav without an Israeli ID and load it at kiosks, machines or with a compatible phone. Use an individual card or supported payment app for each traveler. Drivers generally do not accept cash.",
            "A local day pass up to 15 km costs ₪17.50 without Israel Railways or ₪23 including the train. Load the appropriate pass before travel or use an approved app that calculates applicable daily fares.",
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
            "Participating Egged buses in Haifa accept contactless bank cards and supported digital wallets. Tap and confirm successful validation. This pays for a single full-fare ride without free transfers or profile discounts. Do not assume the same bank card works on other operators.",
          ],
          externalLinks: [
            {
              label: "Egged – payment methods",
              href: "https://www.egged.com/en/information-for-passengers/rav-kav-and-payment-apps",
            },
          ],
        },
      ],
      sourceIds: ["guide-ravkav-visitor", "guide-egged-card-payment-2026", "guide-bus-planner"],
    },
    {
      id: "metronit",
      title: "Metronit: Routes and Useful Stops",
      paragraphs: [
        "The Metronit is Haifa's bus rapid transit system, running mainly in dedicated lanes. It is particularly useful along the coast, in the Lower City and around Haifa Bay. It does not climb to Carmel Center.",
        "Validate your Rav-Kav at a working platform validator or onboard reader as directed. If using a payment app, scan the onboard QR code and complete validation. Check the service number and direction before boarding.",
      ],
      tables: [
        {
          caption: "Useful Metronit Routes",
          headers: ["Line", "Main corridor", "Useful for"],
          rows: [
            [
              "1",
              "Hof HaCarmel – downtown – HaMifratz – Krayot",
              "German Colony, Lower City and coastal connections",
            ],
            ["2", "Bat Galim – downtown – HaMifratz – Kiryat Ata", "Bat Galim and downtown"],
            ["3", "Hadar – HaMifratz – Krayot", "Hadar and northern suburbs"],
            [
              "4",
              "Hof HaCarmel – Carmel Tunnels – HaMifratz – Krayot",
              "Cross-city trips bypassing downtown",
            ],
            [
              "5 / 5A",
              "Hadar – Nesher – Yagur corridor",
              "Hadar and Nesher. Check the specific variant",
            ],
          ],
        },
      ],
      externalLinks: [
        {
          label: "Metronit – routes and timetables",
          href: "https://metronit.co.il/",
        },
      ],
      sourceIds: ["guide-haifa-metronit"],
    },
    {
      id: "carmelit",
      title: "Carmelit: Underground Funicular",
      photo: {
        src: carmelit,
        alt: "Carmelit funicular train at the Downtown station in Haifa",
        credit: "Vcohen / Wikimedia Commons · CC BY-SA 4.0 · resized WebP",
        sourceUrl: "https://commons.wikimedia.org/wiki/File:Carmelit_2018_Downtown_train.jpg",
        licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
      },
      paragraphs: [
        "The Carmelit connects Paris Square in the Lower City with Gan HaEm in Carmel Center through Hadar. The full ride takes less than eight minutes. Validate at the station entrance. Keep your card or phone ready.",
        "Regular hours are Sunday–Thursday 06:00–midnight and Friday 06:00–15:00. The operator lists Saturday service from 20:00 to midnight. Check holiday and service notices. Stations have stairs, so check access if travelling with a wheelchair or stroller.",
      ],
      tables: [
        {
          caption: "Carmelit Stations",
          headers: ["Station", "Useful for"],
          rows: [
            ["Paris Square (Kikar Paris)", "Lower City, port area and rail connections"],
            ["Solel Boneh", "Wadi Nisnas and municipal district"],
            ["HaNevi'im", "Hadar and shops"],
            ["Massada", "Massada Street cafés and galleries"],
            ["Golomb", "Residential area and Bnai Zion hospital"],
            ["Gan HaEm", "Carmel Center, hotels and Louis Promenade"],
          ],
        },
      ],
      externalLinks: [
        {
          label: "Carmelit – opening hours and tickets",
          href: "https://www.carmelithaifa.com/carmelit-haifa/timetables-tickets/",
        },
      ],
      sourceIds: ["guide-haifa-carmelit", "guide-haifa-carmelit-hours"],
    },
    {
      id: "rakavlit",
      title: "Rakavlit and the Bat Galim Cable Car",
      photo: {
        src: rakavlit,
        alt: "Blue Rakavlit public transport gondolas above Haifa Bay",
        credit: "מקף־עברי / Wikimedia Commons · CC BY-SA 4.0 · resized WebP",
        sourceUrl:
          "https://commons.wikimedia.org/wiki/File:Rakavlit_ride_from_the_University_of_Haifa_to_HaMifratz_Central_Bus_Station,_8_September_2025_20.jpg",
        licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
      },
      paragraphs: [
        "The Rakavlit is a public-transport cable car between HaMifratz Central, Technion Center and the University of Haifa. The 4.4 km journey takes about 19 minutes end to end. Cabins depart frequently. Use a valid public transport fare and validate at the entrance. It normally closes for Shabbat and resumes on Saturday evening. Check the operator before travelling, especially in strong winds or during maintenance.",
      ],
      tables: [
        {
          caption: "Which Cable Car Should You Take?",
          headers: ["Service", "Route", "Ticket"],
          rows: [
            ["Rakavlit", "HaMifratz – Technion – University", "Standard public transport fare"],
            [
              "Bat Galim tourist cable car",
              "Bat Galim promenade – Stella Maris",
              "Separate attraction ticket",
            ],
          ],
        },
      ],
      externalLinks: [
        {
          label: "Cable Express – Rakavlit service updates",
          href: "https://cableexpress.co/",
        },
        {
          label: "Bat Galim cable car – opening hours",
          href: "https://cablecar-haifa.co.il/",
        },
      ],
      subsections: [
        {
          id: "bat-galim-cable-car",
          title: "Bat Galim Tourist Cable Car",
          paragraphs: [
            "The separate tourist cable car runs between the end of the Bat Galim promenade and Stella Maris. It takes about five minutes, uses its own tickets rather than Rav-Kav and normally operates on Saturdays, weather permitting.",
          ],
          photo: {
            src: touristCableCar,
            alt: "Orange tourist cable car cabins above the Bat Galim coastline in Haifa",
          },
        },
      ],
      sourceIds: ["guide-haifa-rakavlit", "guide-haifa-tourist-cable-car"],
    },
    {
      id: "national-rail",
      title: "Haifa Railway Stations and Central Bus Terminals",
      photo: {
        src: hofHaCarmel,
        alt: "Aerial view of Hof HaCarmel railway station and central bus terminal in Haifa",
        credit: "Gal Ben-David / Wikimedia Commons · CC BY-SA 4.0 · resized WebP",
        sourceUrl:
          "https://commons.wikimedia.org/wiki/File:Hof_HaCarmel_railway_station_and_Merkazit_2.jpg",
        licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
      },
      paragraphs: [
        "Israel Railways serves Haifa along the coast and bay. Choose your station according to your final destination rather than simply the first stop in the city. National train fares depend on distance. Validate at the entrance and exit gates.",
        "Hof HaCarmel and HaMifratz Central are major bus and rail interchanges. Hotels on Mount Carmel usually require an uphill bus or taxi. My Ben Gurion Airport to Haifa guide compares airport trains, buses and private transfers.",
      ],
      inlineLinks: [
        {
          text: "Ben Gurion Airport to Haifa guide",
          to: "/travel-blog/ben-gurion-airport-to-haifa/",
        },
      ],
      tables: [
        {
          caption: "Haifa Railway Stations",
          headers: ["Station", "Best for"],
          rows: [
            ["Hof HaCarmel", "Southern beaches, MATAM and southern bus terminal"],
            ["Bat Galim", "Rambam hospital and Bat Galim neighborhood"],
            ["Haifa Center HaShmona", "Downtown, port and German Colony"],
            [
              "HaMifratz Central",
              "Rakavlit, Metronit, buses and Jezreel Valley railway connections",
            ],
            ["Hutzot HaMifratz", "Bay shopping and industrial area"],
            ["Kiryat Haim", "Northern residential districts"],
          ],
        },
      ],
      externalLinks: [
        {
          label: "Israel Railways – journey planner",
          href: "https://www.rail.co.il/",
        },
      ],
      sourceIds: ["israel-rail"],
    },
    {
      id: "taxis",
      title: "Licensed Taxis, Parking and Private Transfers",
      paragraphs: [
        "Use a licensed taxi from a taxi stand, your hotel or a supported booking app such as Gett or Yango. Check the meter, pickup point and payment method. My taxis in Israel guide and taxi fares guide explain the rules.",
        "A rental car is useful for day trips to the Carmel forest, Druze villages or other destinations beyond Haifa. For city sightseeing, public transport avoids parking and hillside driving. A private driver can be convenient for luggage, cruise passengers or several attractions.",
      ],
      inlineLinks: [
        {
          text: "taxis in Israel guide",
          to: "/travel-blog/taxis-in-israel/",
        },
        {
          text: "taxi fares guide",
          to: "/travel-blog/taxi-fares-in-israel/",
        },
        {
          text: "private driver",
          to: "/private-driver-in-israel/",
        },
        {
          text: "rental car",
          to: "/car-rental/",
        },
      ],
    },
    {
      id: "shabbat",
      title: "Getting Around Haifa on Shabbat",
      paragraphs: [
        "Unlike most Israeli cities, Haifa has selected regular city buses and Metronit services during Shabbat. Metronit line 1 is a useful weekend option. Line 5A and selected city bus routes also operate on Saturdays. Timetables and frequency vary, so check the exact departure and return journey.",
        "The Carmelit and Rakavlit do not operate during Saturday daytime. Israel Railways generally pauses from Friday afternoon until Saturday evening. For an airport journey during this period, see my Ben Gurion Airport on Shabbat guide.",
      ],
      inlineLinks: [
        {
          text: "Ben Gurion Airport on Shabbat guide",
          to: "/travel-blog/from-ben-gurion-airport-on-shabbat/",
        },
      ],
      tables: [
        {
          caption: "Weekend Transport in Haifa",
          headers: ["Service", "Shabbat availability", "Planning detail"],
          rows: [
            [
              "Metronit and city buses",
              "Selected routes operate",
              "Check exact Saturday timetable",
            ],
            ["Carmelit", "Saturday evening only", "Check reopening time"],
            ["Rakavlit", "Saturday evening only", "Check operator notices"],
            ["Israel Railways", "Generally suspended", "Check first Saturday evening train"],
            ["Tourist cable car", "Normally operates", "Confirm weather and hours"],
            [
              "Licensed taxis and private transfers",
              "Usually available / by arrangement",
              "Book ahead for important connections",
            ],
          ],
        },
      ],
      sourceIds: [
        "guide-haifa-metronit",
        "guide-haifa-carmelit-hours",
        "guide-haifa-rakavlit",
        "guide-bus-planner",
      ],
    },
    {
      id: "accessibility",
      title: "Accessibility and Practical Navigation",
      paragraphs: [
        "Use the national journey planner, Moovit or Google Maps to check your stop, direction and departure time. Check elevation as well as walking distance, particularly around Hadar and Mount Carmel. The Metronit and Rakavlit offer accessible facilities. Verify the entire route, including station access and the final walk.",
        "For longer journeys and payment options, see my getting around Israel guide.",
      ],
      inlineLinks: [
        {
          text: "getting around Israel guide",
          to: "/travel-blog/getting-around-israel/",
        },
      ],
      externalLinks: [
        {
          label: "National public transport journey planner",
          href: "https://bus.gov.il/en/home",
        },
      ],
      sourceIds: ["guide-bus-planner"],
    },
  ],
  checklist: [],
  faqs: [
    {
      q: "Can I visit Haifa without a car?",
      a: "Yes. Combine walking within districts with Metronit, Carmelit, buses and taxis for hillside journeys.",
    },
    {
      q: "How much does public transport cost in Haifa?",
      a: "A standard urban ride up to 15 km costs ₪8 with eligible 90-minute transfers. A local day pass without national rail costs ₪17.50.",
    },
    {
      q: "Does Haifa have public transport on Shabbat?",
      a: "Selected Metronit and city bus services run on Saturdays. Carmelit and Rakavlit resume on Saturday evening. National trains generally pause.",
    },
    {
      q: "Which station is best for the German Colony?",
      a: "Use the German Colony Metronit stop or Haifa Center HaShmona railway station, then walk or take a taxi depending on your destination.",
    },
    {
      q: "How do I get from downtown to Carmel Center?",
      a: "Take the Carmelit from Paris Square to Gan HaEm or use a city bus or taxi.",
    },
    {
      q: "Are the two Haifa cable cars the same?",
      a: "No. Rakavlit serves the Technion and university as public transport. The Bat Galim cable car is a separately ticketed tourist attraction to Stella Maris.",
    },
    {
      q: "Can I pay by credit card on Haifa buses?",
      a: "Participating Egged buses accept contactless cards for individual full-fare trips. Rav-Kav or a supported app is preferable for eligible transfers.",
    },
  ],
  sourceIds: [
    "guide-haifa-metronit",
    "guide-haifa-carmelit-hours",
    "guide-haifa-rakavlit",
    "guide-haifa-tourist-cable-car",
    "guide-bus-planner",
    "guide-ravkav-visitor",
    "guide-egged-card-payment-2026",
    "israel-rail",
  ],
  related: ["israel", "telAviv", "jerusalemTransport", "taxis", "taxiFares", "shabbat"],
  services: [
    {
      label: "Airport to Haifa",
      to: "/travel-blog/ben-gurion-airport-to-haifa/",
      note: "Train, taxi and private airport pickup.",
    },
    {
      label: "Private Driver",
      to: "/private-driver-in-israel/",
      note: "Direct rides and flexible day trips.",
    },
    {
      label: "Haifa Attractions",
      to: "/attractions/haifa/",
      note: "Discover the city and Mount Carmel.",
    },
    {
      label: "Haifa Shore Excursions",
      to: "/shore-excursions/haifa/",
      note: "Plan your time ashore.",
    },
    {
      label: "Museums in Haifa",
      to: "/travel-blog/museums-in-haifa/",
      note: "Art, culture and local history.",
    },
    {
      label: "Where to Stay",
      to: "/travel-blog/best-hotels-in-haifa/",
      note: "Choose the right neighborhood.",
    },
  ],
};
