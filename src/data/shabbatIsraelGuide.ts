import type { TravelGuide } from "@/data/travelGuides";
import { migrationPhotos } from "@/data/guideMigrationPhotos";
import archivedBuses from "@/assets/guides/2026-11/buses-in-tel-aviv.webp";

export const shabbatIsraelGuide: TravelGuide = {
  id: "shabbatIsrael",
  title: "Shabbat in Israel: A Tourist’s Guide to Transportation and What’s Open",
  description:
    "Planning a weekend in Israel? Find out what is open on Shabbat, how public transportation works, and how to travel during Saturdays and Jewish holidays.",
  intro:
    "Find out how Shabbat affects transportation, restaurants, shops and attractions, and how to plan your trip around weekends and Jewish holidays.",
  answer:
    "Shabbat begins on Friday evening and ends after nightfall on Saturday. During this period, trains, light rail and most regular bus routes pause. Taxis, pre-arranged private transfers, many attractions and selected weekend bus services remain available. Plan longer journeys in advance, check transportation in both directions and choose accommodation near the places you want to visit.",
  updatedAt: "2026-12-20",
  topics: ["transportation", "tips", "religion"],
  photo: {
    src: "/images/shabbat-in-israel/mahane-yehuda-shabbat.webp",
    alt: "Closed shops along Etz Hayyim Street in Jerusalem's Mahane Yehuda Market on Shabbat",
    credit: "Djampa / Wikimedia Commons · CC BY-SA 4.0 · resized and converted to WebP",
    sourceUrl:
      "https://commons.wikimedia.org/wiki/File:Jerusalem_Mahane_Yehuda_Market_Shabbat_2.jpg",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
  },
  facts: [],
  comparison: {
    caption: "Shabbat Services at a Glance",
    headers: [],
    rows: [],
  },
  sections: [
    {
      id: "shabbat-timing",
      title: "What Is Shabbat and When Does It Begin?",
      paragraphs: [
        "Shabbat, also known as the Jewish Sabbath, is the weekly day of rest. For observant Jews, it is a time for rest, prayer and family gatherings. For visitors, understanding the weekly rhythm makes planning transportation and sightseeing much easier.",
        "Shabbat begins at sunset on Friday and ends after nightfall on Saturday. It starts earlier in winter and later in summer. Transportation and businesses usually wind down before sunset, then gradually resume after Shabbat.",
        "Use the Hebcal Shabbat calendar to select your city and check candle-lighting and end times for your travel dates.",
      ],
      tables: [
        {
          caption: "The Israeli Weekend",
          headers: ["Day", "What to Expect"],
          rows: [
            ["Friday morning", "Most businesses and transport services operate."],
            ["Friday afternoon", "Shops close gradually and regular public transport winds down."],
            ["Friday evening", "Shabbat begins around sunset."],
            [
              "Saturday daytime",
              "Most regular public transport is suspended, with local exceptions.",
            ],
            ["Saturday evening", "Services gradually resume after nightfall."],
            ["Sunday", "A regular working day in Israel."],
          ],
        },
      ],
      inlineExternalLinks: [
        {
          text: "Hebcal Shabbat calendar",
          href: "https://www.hebcal.com/shabbat?city=IL-Jerusalem",
        },
      ],
      sourceIds: ["guide-shabbat-times"],
    },
    {
      id: "open-and-closed",
      title: "What Is Open and Closed on Shabbat in Israel?",
      paragraphs: [
        "Availability varies by city, neighborhood and operator. This overview applies to a regular Shabbat. Yom Kippur requires different arrangements.",
      ],
      tables: [
        {
          caption: "Shabbat Services at a Glance",
          headers: ["Service", "Shabbat Availability", "What to Know"],
          rows: [
            ["Trains", "Suspended", "Check the last Friday and first Saturday evening trains."],
            ["Intercity buses", "Mostly suspended", "Limited exceptions exist."],
            ["City buses", "Limited", "Selected routes operate in certain cities."],
            ["Light rail", "Suspended", "Regular Jerusalem and Tel Aviv area services pause."],
            ["Weekend buses", "Selected areas", "Available in participating municipalities."],
            ["Shared taxis (sherut)", "Limited", "Availability depends on the route."],
            ["Licensed taxis", "Usually available", "Higher tariffs may apply."],
            ["Private transfers", "By arrangement", "Book in advance."],
            ["Car rental offices", "Limited", "Check branch-specific collection and return times."],
            ["Hotels", "Open", "Some services follow a different schedule."],
            ["Restaurants and cafés", "Varies", "Depends on location and establishment."],
            ["Shops and supermarkets", "Partially open", "Check individual opening hours."],
            ["Tourist attractions", "Varies", "Many remain open."],
            ["Petrol stations", "Widely available", "Check individual station services."],
            ["Pharmacies", "Limited", "Find open or on-duty pharmacies."],
            ["Banks and ATMs", "Branches closed", "Use accessible ATMs and digital banking."],
            [
              "Post offices and government offices",
              "Generally closed",
              "Plan visits for weekdays.",
            ],
            [
              "Emergency services",
              "Operational",
              "Police, ambulance and fire services remain available.",
            ],
            [
              "Airports and flights",
              "Operational",
              "Check your airline's schedule and ground transport.",
            ],
          ],
          rowAnchors: [
            "railways",
            "intercity-buses",
            "city-buses",
            "city-buses",
            "weekend-buses",
            "shared-taxis",
            "taxis-apps",
            "private-transfers",
            "rental-car",
            "hotels",
            "food-shopping",
            "food-shopping",
            "attractions",
            "rental-car",
            "essential-services",
            "essential-services",
            "essential-services",
            "essential-services",
            "airport",
          ],
        },
      ],
    },
    {
      id: "public-transport",
      title: "Public Transportation in Israel on Shabbat",
      paragraphs: [
        "Most scheduled public transport pauses during Shabbat, with important exceptions in some cities and municipal weekend networks.",
      ],
      subsections: [
        {
          id: "railways",
          title: "Israel Railways",
          paragraphs: [
            "Train services generally stop on Friday afternoon. Saturday evening services vary by route, and some routes resume on Sunday.",
            "For journeys between Tel Aviv, Jerusalem, Haifa and other cities, check the last Friday train and first convenient departure after Shabbat. Allow time for the connection from the railway station to your hotel.",
          ],
          externalLinks: [
            {
              label: "Israel Railways Official Journey Planner",
              href: "https://www.rail.co.il/",
            },
          ],
          sourceIds: ["israel-rail"],
        },
        {
          id: "intercity-buses",
          title: "Intercity Bus Services",
          paragraphs: [
            "Most regular intercity bus routes pause for Shabbat, affecting trips between cities and to destinations such as the Galilee and the Dead Sea. Selected routes operate, so check departures in both directions.",
          ],
          externalLinks: [
            {
              label: "National Public Transport Authority",
              href: "https://bus.gov.il/en/home",
            },
          ],
          sourceIds: ["guide-shabbat-tourism-transport", "guide-shabbat-route-planner"],
        },
        {
          id: "city-buses",
          title: "City Buses and Light Rail",
          photo: {
            src: archivedBuses,
            alt: "City buses at a Tel Aviv metropolitan transport terminal",
          },
          paragraphs: [
            "Most municipal buses and regular light rail services in Jerusalem and the Tel Aviv area pause. Haifa has selected Saturday bus and Metronit services, and parts of East Jerusalem have bus routes operating on Saturdays.",
          ],
          sourceIds: ["guide-haifa-metronit", "guide-shabbat-east-jerusalem"],
        },
        {
          id: "weekend-buses",
          title: "Free Weekend Bus Services",
          paragraphs: [
            "Na'im Busofash links Tel Aviv with participating municipalities in the metropolitan area. Travel is free, including journeys involving a change between network routes.",
            "Typical operating hours are Friday 4:30 pm to Saturday 2 am, and Saturday 9 am to 5:30 pm. Check the route map and journey times for your date on the operator's website or in Moovit.",
            "Passengers with mobility disabilities can arrange accessible transportation through the service hotline at +972 3 731 3911, at least three hours before the requested pickup.",
          ],
          externalLinks: [
            {
              label: "Na'im Busofash Route Map and Timetables",
              href: "https://busofash.co.il/",
            },
          ],
          sourceIds: ["guide-telaviv-weekend-hours", "guide-weekend-network"],
        },
        {
          id: "shared-taxis",
          title: "Shared Taxis (Sherut)",
          paragraphs: [
            "A sherut is a shared minibus taxi carrying passengers along a particular route, with an individual fare per passenger. Some routes operate on Shabbat. Confirm the current service and luggage space before relying on it, especially for a time-sensitive journey.",
            "My sherut guide and getting around Israel guide explain the wider transport network.",
          ],
          inlineLinks: [
            {
              text: "sherut guide",
              to: "/travel-blog/sherut-in-israel/",
            },
            {
              text: "getting around Israel guide",
              to: "/travel-blog/getting-around-israel/",
            },
          ],
        },
      ],
    },
    {
      id: "alternative-transport",
      title: "Alternative Ways to Travel on Shabbat",
      paragraphs: [],
      subsections: [
        {
          id: "taxis-apps",
          title: "Taxis and Taxi Apps",
          photo: {
            src: "/images/travel-blog/taxi-in-tel-aviv.webp",
            alt: "Two white licensed taxis with yellow roof signs on a street in Tel Aviv",
          },
          paragraphs: [
            "Licensed taxis are often the simplest way to travel during Shabbat. Hail one at a taxi stand, ask your hotel to arrange one or use Gett or Yango. Availability is generally better in cities than in small towns and rural areas.",
            "Higher regulated meter tariffs apply at certain weekend and holiday times. My taxis in Israel guide, taxi fares guide and taxi apps guide explain booking, payment and pricing.",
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
              text: "taxi apps guide",
              to: "/travel-blog/uber-in-israel/",
            },
          ],
          sourceIds: ["taxi-fares-2026"],
        },
        {
          id: "private-transfers",
          title: "Private Transfers and Drivers",
          paragraphs: [
            "Pre-arranged transportation is especially helpful for city-to-city journeys, airport transfers, families with children or several suitcases, sightseeing stops and passengers requiring an accessible vehicle.",
            "A private driver lets you plan departure times, stops and the return journey. Request a suitable vehicle and confirm your booking before the weekend.",
          ],
          inlineLinks: [],
          links: [
            {
              label: "Private Driver in Israel",
              to: "/private-driver-in-israel/",
            },
          ],
        },
        {
          id: "rental-car",
          title: "Renting a Car and Driving",
          paragraphs: [
            "A rental car gives you flexibility, particularly outside the major cities. Main roads generally remain open during a regular Shabbat. Traffic can be lighter than on weekdays, although popular beaches, parks and attractions can be busy.",
            "Some religious neighborhood streets have vehicle restrictions. Check local signs, parking rules, petrol station services and the collection and return hours at your rental branch. My car rental guide covers the wider practical considerations.",
          ],
          inlineLinks: [
            {
              text: "car rental guide",
              to: "/car-rental/",
            },
          ],
        },
        {
          id: "organized-tours",
          title: "Organized Tours and Day Trips",
          paragraphs: [
            "A tour with transportation can make a Saturday day trip straightforward. Popular destinations include Masada and the Dead Sea, Jerusalem and Bethlehem, Nazareth and the Sea of Galilee, Caesarea, Haifa and Acre.",
            "Choose your departure city and exact date, look for a convenient pickup and confirm that the attractions in the itinerary are open. Compare tours in my tours and day trips guide.",
          ],
          inlineLinks: [
            {
              text: "tours and day trips guide",
              to: "/tours/",
            },
          ],
        },
        {
          id: "walking-cycling",
          title: "Walking, Cycling and Shared Mobility",
          paragraphs: [
            "Walking is convenient for shorter trips in central neighborhoods. Bicycles and electric scooters can also be useful where services operate. Check operator requirements and local rules, and use permitted routes.",
            "A hotel close to the sights you plan to visit can make a Saturday in Tel Aviv or Jerusalem especially convenient.",
          ],
        },
      ],
    },
    {
      id: "major-cities",
      title: "Getting Around Major Cities on Shabbat",
      paragraphs: [
        "Shabbat varies significantly between cities and communities. Some leisure districts remain lively, while religious residential areas are much quieter.",
      ],
      subsections: [
        {
          id: "tel-aviv",
          title: "Tel Aviv and the Metropolitan Area",
          photo: migrationPhotos["beaches-in-tel-aviv"],
          paragraphs: [
            "Many restaurants, cafés, beaches and leisure attractions remain active, particularly around the beachfront, Old Jaffa and entertainment districts. Selected free weekend buses, taxis and walking provide alternatives to regular public transport.",
            "For local routes and practical advice, see my getting around Tel Aviv guide.",
          ],
          inlineLinks: [
            {
              text: "getting around Tel Aviv guide",
              to: "/travel-blog/getting-around-tel-aviv/",
            },
          ],
        },
        {
          id: "jerusalem",
          title: "Jerusalem",
          photo: migrationPhotos["itinerary-jerusalem-old-city"],
          paragraphs: [
            "Many businesses in Jewish neighborhoods close on Friday afternoon. Most regular public transport pauses, but selected East Jerusalem buses operate, including services towards the Mount of Olives.",
            "Saturday is a rewarding time to explore the Old City on foot and visit open religious and historical sites. Plan transportation for cross-city trips, steep hills and longer walks. My getting around Jerusalem guide covers the local options.",
          ],
          inlineLinks: [
            {
              text: "getting around Jerusalem guide",
              to: "/travel-blog/getting-around-jerusalem/",
            },
          ],
          sourceIds: ["guide-shabbat-east-jerusalem"],
        },
        {
          id: "haifa",
          title: "Haifa",
          paragraphs: [
            "Selected regular buses and Metronit services operate on Saturday, including Metronit Line 1. The Carmelit and Rakavlit generally pause during Saturday daytime. Many restaurants and leisure destinations also remain accessible.",
            "Haifa's steep terrain makes checking the exact route and return journey particularly useful. Read my getting around Haifa guide for more detail.",
          ],
          inlineLinks: [
            {
              text: "getting around Haifa guide",
              to: "/travel-blog/getting-around-haifa/",
            },
          ],
          sourceIds: ["guide-haifa-metronit", "guide-haifa-carmelit-hours"],
        },
        {
          id: "other-destinations",
          title: "Eilat and Other Tourist Destinations",
          paragraphs: [
            "Resort destinations such as Eilat and the Dead Sea continue welcoming visitors on Shabbat. Hotels, beaches and many recreational facilities remain active. Arrange transportation to and from these resorts in advance.",
            "In the Galilee, Nazareth and Acre, restaurants, stores and local transport vary according to the character of each community. A rental car or confirmed driver is useful for trips between smaller destinations.",
          ],
          sourceIds: ["guide-shabbat-tourism-transport"],
        },
      ],
    },
    {
      id: "airport",
      title: "Getting to and from Ben Gurion Airport on Shabbat",
      paragraphs: [
        "Ben Gurion Airport operates during regular Shabbat weekends, with more limited transport to and from the airport. Licensed airport taxis, private transfers and selected weekend bus services are practical options.",
        "Flights operate on regular Shabbat weekends according to airline schedules. Check the Ben Gurion Airport flight board and confirm your flight with the airline.",
        "If your flight arrives or departs on Friday evening or Saturday, read my dedicated Ben Gurion Airport on Shabbat guide for current airport transport alternatives.",
      ],
      inlineLinks: [
        {
          text: "Ben Gurion Airport on Shabbat guide",
          to: "/travel-blog/from-ben-gurion-airport-on-shabbat/",
        },
      ],
      inlineExternalLinks: [
        {
          text: "Ben Gurion Airport flight board",
          href: "https://www.iaa.gov.il/en/airports/ben-gurion/flight-board",
        },
      ],
      sourceIds: ["guide-iaa", "guide-shabbat-flight-board"],
    },
    {
      id: "visitor-services",
      title: "Restaurants, Shops, Hotels and Tourist Attractions on Shabbat",
      paragraphs: [],
      subsections: [
        {
          id: "food-shopping",
          title: "Restaurants, Cafés and Food Shopping",
          paragraphs: [
            "Many restaurants and cafés operate on Saturdays in Tel Aviv, Haifa, Eilat and other tourist destinations. In Jerusalem and more religious communities, choices may be more limited. Kosher-certified restaurants generally close for Shabbat, while hotel dining and other restaurants may remain available.",
            "Reserve Friday evening meals where appropriate. If you are staying in an apartment or self-catering accommodation, buy groceries before Friday afternoon.",
          ],
        },
        {
          id: "hotels",
          title: "Hotels and Accommodation",
          paragraphs: [
            "Hotels operate throughout Shabbat, with some special arrangements in kosher hotels. These may include traditional Friday evening dinners, adjusted dining schedules, automatic Shabbat elevators and different opening hours for facilities.",
            "Check your hotel's meal arrangements, check-in and check-out times, and accessibility requirements before arrival.",
          ],
        },
        {
          id: "attractions",
          title: "Museums, National Parks and Attractions",
          photo: migrationPhotos["EXISTING:masada"],
          paragraphs: [
            "Saturday is a popular leisure day in Israel. Many national parks, nature reserves, beaches, museums and archaeological sites welcome visitors. Opening hours vary, especially at religious sites during services.",
            "Check the Israel Nature and Parks Authority website for site hours, access notices and reservations. Arrange suitable transport in both directions.",
          ],
          inlineExternalLinks: [
            {
              text: "Israel Nature and Parks Authority website",
              href: "https://en.parks.org.il/",
            },
          ],
          sourceIds: ["guide-shabbat-national-parks"],
        },
        {
          id: "essential-services",
          title: "Pharmacies and Essential Services",
          paragraphs: [
            "Some pharmacies operate with reduced hours, and designated on-duty pharmacies remain available. Emergency medical services continue operating.",
            "Buy essential supplies and regular medication before Shabbat. Your hotel can help you locate an open pharmacy.",
            "Bank branches, post offices and government counters generally close. Street-accessible ATMs and electronic banking remain available, although cash access can depend on the location.",
            "Emergency numbers in Israel are 100 for police, 101 for ambulance and 102 for fire and rescue.",
          ],
          sourceIds: [
            "guide-shabbat-pharmacies",
            "guide-shabbat-banking",
            "guide-shabbat-emergency",
          ],
        },
      ],
    },
    {
      id: "holidays",
      title: "Jewish Holidays and How They Affect Travel",
      paragraphs: [
        "Many Jewish religious holidays affect public transportation and business opening hours much like Shabbat. Intermediate festival days often have regular or modified schedules and busy attractions. When a holiday falls next to Shabbat, reduced transport may last several consecutive days.",
        "Check my calendar of events guide before finalizing your itinerary.",
      ],
      inlineLinks: [
        {
          text: "calendar of events guide",
          to: "/travel-blog/calendar-of-events/",
        },
      ],
      tables: [
        {
          caption: "Jewish Holidays and Transport",
          headers: ["Holiday", "General Effect on Travel"],
          rows: [
            ["Rosh Hashanah", "Shabbat-like restrictions across two days."],
            ["Yom Kippur", "Extensive suspension of transportation and commercial activity."],
            [
              "Sukkot",
              "Restrictions on the opening festival day and Shemini Atzeret/Simchat Torah.",
            ],
            ["Passover (Pesach)", "Restrictions on the first and seventh days."],
            ["Shavuot", "Shabbat-like restrictions for one day."],
            ["Hanukkah", "Most regular services operate."],
            ["Purim", "Most services operate, with local event-related traffic changes."],
            [
              "Independence Day (Yom HaAtzmaut)",
              "Special transport schedules and event-related road changes may apply.",
            ],
          ],
        },
      ],
      sourceIds: [
        "guide-shabbat-jewish-holidays",
        "guide-shabbat-rail-holidays",
        "guide-shabbat-independence-day",
      ],
      subsections: [
        {
          id: "yom-kippur",
          title: "Yom Kippur: A Special Case",
          paragraphs: [
            "Yom Kippur, the Jewish Day of Atonement, is unlike a regular Shabbat. Scheduled commercial passenger flights and regular public transportation are suspended, most shops, restaurants and attractions close, and ordinary road traffic is extremely limited. Emergency services remain operational.",
            "Avoid planning ordinary motorized journeys during Yom Kippur. Although there is no blanket national prohibition on driving, streets are often used by pedestrians and cyclists. Stay near your accommodation, buy supplies beforehand and confirm hotel meals and airport schedules.",
          ],
          sourceIds: [
            "guide-shabbat-yom-kippur",
            "guide-shabbat-aviation",
            "guide-shabbat-rail-holidays",
          ],
        },
      ],
    },
    {
      id: "planning",
      title: "How to Plan Your Trip Around Shabbat",
      paragraphs: [
        "With a few adjustments, Shabbat can be an enjoyable part of your visit to Israel.",
      ],
      tables: [
        {
          caption: "Practical Saturday Travel Examples",
          headers: ["Journey", "Suggested Transportation"],
          rows: [
            ["Within Tel Aviv", "Weekend buses, taxis or walking."],
            ["Tel Aviv to Jerusalem", "A pre-arranged transfer or rental car."],
            ["Tel Aviv to the Dead Sea", "An organized tour, private driver or rental car."],
            ["Between Galilee destinations", "A rental car, organized tour or private driver."],
          ],
          rowLinks: [
            { to: "/travel-blog/getting-around-tel-aviv/" },
            { to: "/private-driver-in-israel/" },
            { to: "/travel-blog/tel-aviv-to-the-dead-sea/" },
            { to: "/tours/" },
          ],
        },
      ],
      subsections: [
        {
          id: "choose-city",
          title: "Choose the Right Place to Spend Shabbat",
          paragraphs: [
            "Tel Aviv offers a lively weekend with beaches, restaurants and entertainment. Jerusalem offers a quieter atmosphere and an opportunity to experience Shabbat traditions. Haifa provides selected Saturday public transportation. Choose the city that suits your interests.",
          ],
        },
        {
          id: "long-journeys",
          title: "Plan Longer Journeys in Advance",
          paragraphs: [
            "Schedule longer transfers for Sunday through Thursday or Friday morning where possible. If you need to travel on Saturday, reserve transport and confirm the pickup time before the weekend.",
          ],
        },
        {
          id: "accommodation",
          title: "Stay Within Walking Distance of Attractions",
          paragraphs: [
            "Choose a hotel near the places you want to see and the restaurants you plan to visit. This is especially helpful for families and visitors with limited mobility.",
          ],
        },
        {
          id: "return-journey",
          title: "Confirm Your Return Journey",
          paragraphs: [
            "Check both directions when visiting a beach, national park or remote destination. Confirm the final departure and connections, and allow extra time if service is infrequent.",
          ],
        },
        {
          id: "local-customs",
          title: "Respect Local Customs",
          paragraphs: [
            "Respect the character of religious neighborhoods and places of worship. Follow posted road closures, dress guidance and photography rules, and keep noise low near religious services.",
          ],
        },
      ],
    },
  ],
  checklist: [
    "Check when Shabbat begins and ends.",
    "Check the last Friday bus or train.",
    "Confirm Saturday transportation and your return journey.",
    "Book airport transfers or day trips if needed.",
    "Verify restaurant and attraction opening hours.",
    "Purchase essential groceries and supplies.",
    "Confirm your next intercity journey on Saturday evening or Sunday.",
  ],
  faqs: [
    {
      q: "Do trains run on Saturdays in Israel?",
      a: "Regular train services are suspended during Shabbat. Some routes resume on Saturday evening and others on Sunday. Check Israel Railways for your exact journey.",
    },
    {
      q: "Does public transportation operate on Shabbat in Israel?",
      a: "Most light rail services and regular buses pause. Selected city bus services, weekend networks and shared taxis operate in certain areas.",
    },
    {
      q: "Can I get a taxi on Saturday in Israel?",
      a: "Yes. Taxis are generally available during regular Shabbat weekends, although availability varies by location and higher tariffs may apply.",
    },
    {
      q: "Can tourists drive in Israel on Shabbat?",
      a: "Yes. Most roads remain accessible during regular Shabbat weekends. Follow local street closures and parking signs. Yom Kippur requires different planning.",
    },
    {
      q: "Is everything closed in Israel on Saturdays?",
      a: "Hotels, many restaurants, national parks and leisure facilities remain open. Availability varies considerably between cities and neighborhoods.",
    },
    {
      q: "Are restaurants open on Shabbat?",
      a: "Many restaurants operate in Tel Aviv, Haifa and resort areas. Check your preferred restaurant's opening hours, especially in Jerusalem and religious areas.",
    },
    {
      q: "Is Tel Aviv or Jerusalem better for spending Shabbat?",
      a: "Tel Aviv offers a wider selection of weekend dining and entertainment, while Jerusalem provides opportunities to experience Shabbat traditions and a quieter atmosphere.",
    },
    {
      q: "Can I take a day trip on Shabbat?",
      a: "Yes. Organized tours, a rental car or a confirmed private driver can be suitable, depending on the destination and opening hours.",
    },
    {
      q: "When does public transport resume after Shabbat?",
      a: "Many services start again on Saturday evening. Exact departure times vary, and some routes resume on Sunday.",
    },
    {
      q: "Can I travel to Ben Gurion Airport on Shabbat?",
      a: "Yes. Taxis and confirmed private transfers are common options, and selected weekend bus services may be available.",
    },
    {
      q: "Is Yom Kippur the same as Shabbat?",
      a: "Yom Kippur has much more extensive travel and business restrictions, so plan to stay close to your accommodation.",
    },
  ],
  sourceIds: [
    "guide-shabbat-tourism-transport",
    "guide-shabbat-times",
    "israel-rail",
    "guide-shabbat-route-planner",
    "guide-telaviv-weekend-hours",
    "guide-weekend-network",
    "guide-haifa-metronit",
    "guide-haifa-carmelit-hours",
    "guide-shabbat-east-jerusalem",
    "taxi-fares-2026",
    "guide-iaa",
    "guide-shabbat-flight-board",
    "guide-shabbat-national-parks",
    "guide-shabbat-pharmacies",
    "guide-shabbat-banking",
    "guide-shabbat-emergency",
    "guide-shabbat-jewish-holidays",
    "guide-shabbat-independence-day",
    "guide-shabbat-rail-holidays",
    "guide-shabbat-yom-kippur",
    "guide-shabbat-aviation",
  ],
  related: ["shabbat", "israel", "telAviv", "jerusalemTransport", "haifaTransport", "taxis"],
  services: [
    {
      label: "Airport Transfers",
      to: "/airport-transfers/",
      note: "Arrange convenient transportation to or from Ben Gurion Airport.",
    },
    {
      label: "Private Driver in Israel",
      to: "/private-driver-in-israel/",
      note: "Plan a direct transfer or sightseeing journey.",
    },
    {
      label: "Tours and Day Trips",
      to: "/tours/",
      note: "Find tours with transport from your city.",
    },
    {
      label: "Car Rental in Israel",
      to: "/car-rental/",
      note: "Explore destinations at your own pace.",
    },
    {
      label: "Accommodation",
      to: "/accommodation/",
      note: "Choose a convenient place to stay.",
    },
    {
      label: "Israel Travel Tips",
      to: "/travel-blog/israel-travel-tips/",
      note: "Prepare for the practical details of your trip.",
    },
  ],
  providerPageId: "guide-shabbat-israel",
};
