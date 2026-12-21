import type { TravelGuide } from "@/data/travelGuides";
import hero from "@/assets/guides/tel-aviv-jerusalem-road-sign.webp";
import navon from "@/assets/airport-journeys/jerusalem-navon-platform.webp";
import tram from "@/assets/guides/2026-11/jerusalem-old-city-light-rail-2018.webp";
import lane from "@/assets/guides/2026-11/jerusalem-jewish-quarter-stone-lane.webp";
import market from "@/assets/jerusalem/mahane-yehuda.webp";

export const telAvivJerusalemGuide: TravelGuide = {
  id: "telAvivJerusalem",
  title: "How to Get from Tel Aviv to Jerusalem",
  description:
    "Plan a Jerusalem day trip from Tel Aviv. Compare trains, buses, guided tours, taxis, private drivers and car rental, with costs and Shabbat tips.",
  intro:
    "Staying in Tel Aviv and planning a day in Jerusalem? Compare the fastest and most practical ways to reach the city, explore its main sights and return to your hotel the same day.",
  answer:
    "The fast train to Jerusalem Yitzhak Navon is usually the best independent option: around 35–50 minutes on board and ₪27 for an adult single journey. Egged buses 480 and 405 are cheaper at ₪19. A guided day tour is convenient for a first visit with transport included. On Shabbat, arrange a private ride, rental car or confirmed operating tour in advance.",
  updatedAt: "2026-12-21",
  topics: ["transportation", "destinations", "itineraries"],
  photo: {
    src: hero,
    alt: "Road sign for Jerusalem on Highway 1 in Hebrew, Arabic and English",
    credit: "Illustrative image supplied by the publisher",
  },
  facts: [
    {
      label: "Fast train",
      text: "35–50 minutes on board, ₪27 one way",
    },
    {
      label: "Road distance",
      text: "Approximately 60–70 km depending on your addresses",
    },
    {
      label: "Day trip",
      text: "Allow a full day including local transfers and return",
    },
  ],
  comparison: {
    caption: "Tel Aviv to Jerusalem: Ways to Travel",
    headers: ["Transport", "Best for", "Journey time and cost", "What to check"],
    rowAnchors: ["train", "bus", "tours", "private-tour", "driving"],
    rows: [
      [
        "Train",
        "Independent sightseeing",
        "35–50 min on board, ₪27 each way",
        "Free train voucher, local connection and return timetable",
      ],
      [
        "Intercity bus",
        "Lowest-cost regular public transport",
        "About 1–1½ hrs, ₪19 each way",
        "480 or 405, exact stops and return time",
      ],
      [
        "Organised day tour",
        "First-time visitors who want a guide",
        "Usually 7.5–10 hrs including travel, from US$70 per person",
        "Round-trip transport, guide, admissions",
      ],
      [
        "Taxi or private driver",
        "Door-to-door travel, families and flexible day trips",
        "About 1–1½ hrs, ₪340–440 one way per vehicle, full-day quote",
        "Pickup, return and waiting time",
      ],
      [
        "Rental car",
        "Several stops outside the city",
        "About 1–1½ hrs driving, plus rental, insurance, fuel and parking",
        "Parking, traffic and return arrangements",
      ],
    ],
  },
  sections: [
    {
      id: "train",
      title: "By Train: The Fastest Independent Option",
      paragraphs: [
        "Israel Railways operates direct services from Tel Aviv to Jerusalem Yitzhak Navon via Ben Gurion Airport railway station. Choose the closest station with a direct departure: Tel Aviv University, Savidor Center, HaShalom (near Azrieli) or HaHagana. Savidor and HaShalom are convenient for many central Tel Aviv hotels. Check your actual departure in the Israel Railways journey planner.",
        "Allow around 35–50 minutes on board, depending on your station. Up to three trains per hour run during peak periods (06:00–09:00 and 15:00–19:00). Check the timetable for your travel date and allow extra time for the journey to the station, security checks and the exit at Navon.",
        "A standard adult train ticket costs ₪27 each way. A ₪42 daily pass covering trains, buses and light rail is usually the best value for a return day trip, compared with ₪54 for two single train fares. It can also cover eligible local rides in both cities. Load the appropriate pass before departure or use a supported payment app, and validate at the station gates on entry and exit.",
      ],
      photo: {
        src: navon,
        alt: "Israel Railways train at the underground platform of Jerusalem Yitzhak Navon station",
      },
      subsections: [
        {
          id: "train-voucher",
          title: "Free Advance Travel Voucher",
          paragraphs: [
            "For the Jerusalem line, Israel Railways currently requires an additional free travel voucher for each passenger and each selected train. From 72 hours before the journey, search for your train, choose Order Travel Voucher and follow the mobile verification steps. Obtain the voucher in addition to your paid ticket or pass. Arrange vouchers for both directions and keep them available for inspection. Recheck the requirement before you travel.",
          ],
          inlineExternalLinks: [
            {
              text: "Order Travel Voucher",
              href: "https://rail.co.il/?lan=en&page=vouchers-jerusalem",
            },
          ],
          sourceIds: ["guide-jerusalem-train-voucher"],
        },
      ],
      inlineExternalLinks: [
        {
          text: "Israel Railways journey planner",
          href: "https://www.rail.co.il/",
        },
        {
          text: "Jerusalem Yitzhak Navon",
          href: "https://www.google.com/maps/search/?api=1&query=Jerusalem%20Yitzhak%20Navon%20Railway%20Station%2C%20Jerusalem%2C%20Israel",
        },
        {
          text: "Ben Gurion Airport railway station",
          href: "https://www.google.com/maps/search/?api=1&query=Ben%20Gurion%20Airport%20Railway%20Station%2C%20Israel",
        },
        {
          text: "Tel Aviv University",
          href: "https://www.google.com/maps/search/?api=1&query=Tel%20Aviv%20University%20Railway%20Station%2C%20Tel%20Aviv%2C%20Israel",
        },
        {
          text: "Savidor Center",
          href: "https://www.google.com/maps/search/?api=1&query=Tel%20Aviv%20Savidor%20Center%20Railway%20Station%2C%20Tel%20Aviv%2C%20Israel",
        },
        {
          text: "HaShalom",
          href: "https://www.google.com/maps/search/?api=1&query=Tel%20Aviv%20HaShalom%20Railway%20Station%2C%20Tel%20Aviv%2C%20Israel",
        },
        {
          text: "HaHagana",
          href: "https://www.google.com/maps/search/?api=1&query=Tel%20Aviv%20HaHagana%20Railway%20Station%2C%20Tel%20Aviv%2C%20Israel",
        },
      ],
      sourceIds: [
        "israel-rail",
        "guide-jerusalem-public-transport-fares",
        "guide-tlv-jerusalem-rail-upgrade",
        "guide-jerusalem-train-voucher",
      ],
      tip: "Consider combining transport options. Travelling to Jerusalem by train and arranging a private ride back to your Tel Aviv hotel can give you greater flexibility at the end of a long sightseeing day.",
    },
    {
      id: "bus",
      title: "By Public Bus: Egged 480 and 405",
      paragraphs: [
        "Egged line 480 departs from the Arlozorov bus terminal beside Tel Aviv Savidor Center railway station. Line 405 departs from the upper bus platforms of Tel Aviv Central Bus Station (near HaHagana). The usual services arrive at Jerusalem Central Bus Station, near Navon station and the light rail.",
        "Allow around 60–90 minutes in normal traffic, with extra time at busy times. A standard adult bus ticket costs ₪19 each way. A ₪37.50 bus and light rail daily pass is usually better value for a return trip, especially if you also use local transport. Check your departure, platform and arrival stop in the Egged or national journey planner.",
        "Pay using a loaded Rav-Kav or a supported mobile payment app. You can buy an anonymous Rav-Kav at participating kiosks or service centres and load it through Rav-Kav Online, the app or a loading point. Validate each ride, including those covered by your pass. My Getting Around Tel Aviv guide explains local transport to either terminal.",
      ],
      inlineLinks: [
        {
          text: "Getting Around Tel Aviv guide",
          to: "/travel-blog/getting-around-tel-aviv/",
        },
      ],
      inlineExternalLinks: [
        {
          text: "Egged",
          href: "https://www.egged.co.il/",
        },
        {
          text: "national journey planner",
          href: "https://bus.gov.il/en/home",
        },
        {
          text: "Rav-Kav Online",
          href: "https://ravkavonline.co.il/en/",
        },
        {
          text: "Arlozorov bus terminal",
          href: "https://www.google.com/maps/search/?api=1&query=Arlozorov%20Bus%20Terminal%20(Terminal%202000)%2C%20Tel%20Aviv%2C%20Israel",
        },
        {
          text: "Tel Aviv Savidor Center railway station",
          href: "https://www.google.com/maps/search/?api=1&query=Tel%20Aviv%20Savidor%20Center%20Railway%20Station%2C%20Tel%20Aviv%2C%20Israel",
        },
        {
          text: "Tel Aviv Central Bus Station",
          href: "https://www.google.com/maps/search/?api=1&query=Tel%20Aviv%20Central%20Bus%20Station%2C%20Tel%20Aviv%2C%20Israel",
        },
        {
          text: "HaHagana",
          href: "https://www.google.com/maps/search/?api=1&query=Tel%20Aviv%20HaHagana%20Railway%20Station%2C%20Tel%20Aviv%2C%20Israel",
        },
        {
          text: "Jerusalem Central Bus Station",
          href: "https://www.google.com/maps/search/?api=1&query=Jerusalem%20Central%20Bus%20Station%2C%20Jerusalem%2C%20Israel",
        },
        {
          text: "Navon station",
          href: "https://www.google.com/maps/search/?api=1&query=Jerusalem%20Yitzhak%20Navon%20Railway%20Station%2C%20Jerusalem%2C%20Israel",
        },
      ],
      sourceIds: [
        "guide-bus-planner",
        "guide-tlv-jerusalem-bus-routes",
        "guide-jerusalem-public-transport-fares",
        "guide-public-transport-payments",
        "guide-ravkav-visitor",
      ],
    },
    {
      id: "arrival",
      title: "From Jerusalem Station to the Old City",
      paragraphs: [
        "Yitzhak Navon railway station and Jerusalem Central Bus Station are opposite each other at the western entrance to Jerusalem. Continue from either station to the Old City by light rail or taxi. Allow time for the lifts or escalators from Navon’s underground platforms to the tram stop.",
        "Take the light rail L1 toward Neve Yaakov or an appropriate L3 service toward Damascus Gate from the Central Station or Binyanei HaUma light rail stops. Get off at City Hall stop for New Gate (Christian Quarter) or Jaffa Gate via Mamilla, or at Damascus Gate stop for the northern markets and Muslim Quarter. For Mahane Yehuda Market, alight at Mahane Yehuda stop. Allow about 15–25 minutes including the walk, plus waiting time and the station exit.",
        "A standard short local ride costs ₪8. Eligible bus/light rail transfers within 90 minutes are covered when using the same Rav-Kav or app. Validate each leg. The local fare may already be covered by your appropriate daily pass. A licensed taxi from the station is convenient for mobility needs or the Mount of Olives. My Getting Around Jerusalem guide explains the city's light rail lines and connections.",
      ],
      photo: {
        src: tram,
        alt: "Jerusalem light rail tram running alongside the Old City walls",
      },
      inlineLinks: [
        {
          text: "Getting Around Jerusalem guide",
          to: "/travel-blog/getting-around-jerusalem/",
        },
      ],
      inlineExternalLinks: [
        {
          text: "light rail L1",
          href: "https://cfir.co.il/",
        },
        {
          text: "Yitzhak Navon railway station",
          href: "https://www.google.com/maps/search/?api=1&query=Jerusalem%20Yitzhak%20Navon%20Railway%20Station%2C%20Jerusalem%2C%20Israel",
        },
        {
          text: "Jerusalem Central Bus Station",
          href: "https://www.google.com/maps/search/?api=1&query=Jerusalem%20Central%20Bus%20Station%2C%20Jerusalem%2C%20Israel",
        },
        {
          text: "Central Station",
          href: "https://www.google.com/maps/search/?api=1&query=Central%20Station%20Light%20Rail%20Station%2C%20Jerusalem%2C%20Israel",
        },
        {
          text: "Binyanei HaUma",
          href: "https://www.google.com/maps/search/?api=1&query=Binyanei%20HaUma%20Light%20Rail%20Station%2C%20Jerusalem%2C%20Israel",
        },
        {
          text: "City Hall stop",
          href: "https://www.google.com/maps/search/?api=1&query=City%20Hall%20Light%20Rail%20Station%2C%20Jerusalem%2C%20Israel",
        },
        {
          text: "Damascus Gate stop",
          href: "https://www.google.com/maps/search/?api=1&query=Damascus%20Gate%20Light%20Rail%20Station%2C%20Jerusalem%2C%20Israel",
        },
        {
          text: "Mahane Yehuda stop",
          href: "https://www.google.com/maps/search/?api=1&query=Mahane%20Yehuda%20Light%20Rail%20Station%2C%20Jerusalem%2C%20Israel",
        },
      ],
      sourceIds: [
        "guide-jerusalem-light-rail-operating",
        "guide-jerusalem-light-rail-stations",
        "guide-jerusalem-public-transport-fares",
      ],
      tip: "I recommend taking a taxi to the Mount of Olives viewpoint and, if you are comfortable walking downhill, continuing on foot towards the Garden of Gethsemane.",
    },
    {
      id: "tours",
      title: "Organised Jerusalem Day Tours from Tel Aviv",
      paragraphs: [
        "A shared guided excursion is a convenient way to visit the Old City and other main sights without arranging transport yourself. Most full-day trips take around 7.5–10 hours including travel. Choose a Jerusalem-only itinerary if this is your first visit and you want more time in the city.",
        "Choose a tour with round-trip transport from Tel Aviv, or travel independently by train and meet a guide in Jerusalem for a shorter walking tour. Check the pickup point, guiding language, walking requirements, meal and admission inclusions, and cancellation conditions. For more options, see my Jerusalem tours page.",
        "If you are considering Jerusalem and Bethlehem in one excursion, check current entry eligibility and travel advice in my Tel Aviv to Bethlehem guide. Combining destinations leaves less time in Jerusalem.",
      ],
      inlineLinks: [
        {
          text: "Tel Aviv to Bethlehem guide",
          to: "/travel-blog/tel-aviv-to-bethlehem/",
        },
        {
          text: "Jerusalem tours page",
          to: "/tours/jerusalem/",
        },
      ],
    },
    {
      id: "private-tour",
      title: "By Taxi or Private Driver",
      paragraphs: [
        "A taxi or private driver offers convenient pickup at your Tel Aviv hotel and drop-off near your first sightseeing stop. Book a one-way or return transfer, or arrange a driver to accompany you throughout the day. Choose your own pace, stops and return time, with flexibility for families, small groups and visitors who prefer less walking.",
        "Most major sights in Jerusalem can be explored independently. A private driver can take you between the Old City, Mount of Olives, museums and other areas, with time at each stop tailored to your plans. Most of the Old City is explored on foot. If you would like more historical or religious context, a licensed local guide can be arranged separately.",
        "A daytime taxi ride from Tel Aviv to Jerusalem costs approximately ₪340–440 per vehicle (as of December 2026). For a full-day driver, I can prepare a personalised quote covering your itinerary, waiting time and return to Tel Aviv. Send me your date, preferred itinerary and passenger count using the contact form.",
      ],
      inlineLinks: [
        {
          text: "private driver",
          to: "/private-driver-in-israel/",
        },
        {
          text: "contact form",
          to: "/travel-blog/tel-aviv-to-jerusalem/",
          hash: "contact",
        },
      ],
      sourceIds: ["guide-tlv-deadsea-taxi"],
      tip: "When exploring the Old City independently, arrange to meet your driver at a different gate from the one you entered. This allows you to explore more of the city without retracing your steps.",
    },
    {
      id: "driving",
      title: "By Rental Car: Driving and Parking",
      paragraphs: [
        "Highway 1 connects Tel Aviv and Jerusalem. Allow around 60–90 minutes in normal conditions, longer with rush-hour traffic. A rental car is useful if your itinerary includes additional stops outside Jerusalem. For an Old City-focused visit, the train and light rail are particularly convenient.",
        "Access to vehicle routes inside the Old City is restricted to taxis and authorised vehicles during the day. Park outside the walls at Mamilla Parking or Karta Parking for Jaffa Gate, or Givati Parking near Dung Gate and the Western Wall. Continue on foot and check parking hours, availability and prices. Budget for rental, insurance, fuel, parking and any tolls.",
        "Check driving-license requirements, rental conditions and office hours if returning the car on Friday evening or Saturday. See my car rental guide for practical advice.",
      ],
      inlineLinks: [
        {
          text: "car rental guide",
          to: "/car-rental/",
        },
      ],
      inlineExternalLinks: [
        {
          text: "Mamilla Parking",
          href: "https://www.google.com/maps/search/?api=1&query=Mamilla%20Parking%2C%20Jerusalem%2C%20Israel",
        },
        {
          text: "Karta Parking",
          href: "https://www.google.com/maps/search/?api=1&query=Karta%20Parking%2C%20Jerusalem%2C%20Israel",
        },
        {
          text: "Givati Parking",
          href: "https://www.google.com/maps/search/?api=1&query=Givati%20Parking%20Lot%2C%20Jerusalem%2C%20Israel",
        },
      ],
      sourceIds: ["guide-tlv-jerusalem-old-city-access"],
    },
    {
      id: "sights",
      title: "Main Sites to Visit in Jerusalem",
      paragraphs: [
        "For a first visit, prioritise the Old City and one additional area. Most of the historic centre is best explored on foot. Allow extra time for security checks, religious services, crowds and uneven stone lanes. Visitors with limited mobility may prefer taxi drop-off near Jaffa Gate or Dung Gate and a shorter walking route.",
      ],
      photo: {
        src: lane,
        alt: "A stone-paved lane in the Jewish Quarter of Jerusalem’s Old City",
      },
      bullets: [
        "Old City: Jaffa Gate, the four quarters, the Western Wall, the Via Dolorosa and the Church of the Holy Sepulchre.",
        "Temple Mount: Non-Muslim visitors can visit the open compound during designated visiting hours, generally Sunday to Thursday. Check access and dress requirements in advance.",
        "Panoramic viewpoints: The Mount of Olives offers views of the Old City and historic churches. A taxi or organised tour helps on the steep slopes.",
        "Sacred sites: On Mount Zion, visit the Room of the Last Supper, King David's Tomb and the Dormition Abbey area.",
        "Food and markets: Mahane Yehuda Market has food stalls, restaurants and a lively local atmosphere. A useful lunch or afternoon stop.",
        "Art and history: Choose one of Jerusalem's museums, such as the Israel Museum or Yad Vashem, if you have several hours. Reserve a visit at Yad Vashem in advance and check opening hours.",
      ],
      boldBulletLabels: true,
      inlineLinks: [
        {
          text: "Old City",
          to: "/attractions/old-city-jerusalem/",
        },
        {
          text: "Via Dolorosa",
          to: "/attractions/via-dolorosa/",
        },
        {
          text: "Mount of Olives",
          to: "/attractions/mount-of-olives/",
        },
        {
          text: "Mount Zion",
          to: "/attractions/mount-zion/",
        },
        {
          text: "Mahane Yehuda Market",
          to: "/travel-blog/shopping-in-jerusalem/",
        },
        {
          text: "museums",
          to: "/travel-blog/museums-in-jerusalem/",
        },
      ],
      inlineExternalLinks: [
        {
          text: "designated visiting hours",
          href: "https://www.itraveljerusalem.com/en/attraction/temple-mount",
        },
        {
          text: "Reserve a visit at Yad Vashem",
          href: "https://online-reservations.yadvashem.org/en/reservations",
        },
      ],
      sourceIds: [
        "guide-tlv-jerusalem-old-city-access",
        "guide-tlv-jerusalem-temple-mount",
        "guide-tlv-jerusalem-yad-vashem",
      ],
      tip: "If visiting the Temple Mount is important to you, plan your morning around its visiting hours and arrange the rest of your itinerary accordingly.",
      tips: [
        "Check the weather forecast for Jerusalem separately from Tel Aviv. Jerusalem can be considerably cooler, particularly during winter and in the evening, so bring an extra layer of clothing.",
      ],
    },
    {
      id: "itinerary",
      title: "Suggested One-Day Itinerary",
      paragraphs: [
        "Leave your Tel Aviv hotel early and plan to reach the Old City in the morning. Use this flexible weekday itinerary and adjust it to your pace, site opening times and return service.",
      ],
      photo: {
        src: market,
        alt: "Food and produce stalls inside Jerusalem’s Mahane Yehuda Market",
      },
      tables: [
        {
          caption: "A Realistic Full Day in Jerusalem",
          headers: ["Part of the day", "Suggested plan"],
          rows: [
            ["Morning", "Train or bus to Jerusalem, light rail to City Hall, enter via Jaffa Gate"],
            ["Late morning", "Explore the Old City quarters, Holy Sepulchre and Western Wall"],
            ["Lunch", "Eat in the Old City or Mamilla"],
            ["Afternoon", "Mahane Yehuda Market, Mount of Olives or a museum (choose one)"],
            [
              "Late afternoon / evening",
              "Return to Navon railway station or Central Bus Station and travel back to Tel Aviv",
            ],
          ],
        },
      ],
      tip: "Allow enough time to reach the station and choose a return service with a later departure available as a backup.",
      tips: [
        "Mahane Yehuda Market is a convenient final stop before returning to Tel Aviv, with plenty of places to eat and easy access to the light rail towards Yitzhak Navon railway station.",
      ],
    },
    {
      id: "shabbat",
      title: "Travel on Friday, Saturday and Holidays",
      paragraphs: [
        "Regular trains, Egged intercity buses and Jerusalem light rail generally pause from Friday afternoon until Saturday evening. Friday's last departures can be much earlier than expected. Check the complete return journey before leaving Tel Aviv. Tel Aviv's free weekend bus network serves the metropolitan area.",
        "For Saturday daytime, pre-book a taxi, private driver, rental car or a tour that explicitly operates on that date and returns to Tel Aviv. Some Old City businesses and holy sites remain accessible, but Jewish businesses, many restaurants and museums may close or have different hours. Religious sites can also restrict access during services or festivals.",
        "Read my Shabbat in Israel guide for practical advice. Check current opening hours, your government's travel guidance (such as the UK FCDO advice) and official transport announcements before setting off.",
      ],
      inlineLinks: [
        {
          text: "Shabbat in Israel guide",
          to: "/travel-blog/shabbat-in-israel/",
        },
      ],
      inlineExternalLinks: [
        { text: "UK FCDO advice", href: "https://www.gov.uk/foreign-travel-advice/israel" },
      ],
      sourceIds: [
        "israel-rail",
        "guide-bus-planner",
        "guide-jerusalem-light-rail-operating",
        "guide-tlv-jerusalem-travel-advice",
      ],
      tip: "If you are relying on public transport, I recommend visiting Jerusalem between Sunday and Thursday. With a rental car or private driver, weekends and holidays can be a better choice, with less road traffic and often fewer crowds at the sights. Check opening hours and religious events, especially on major holidays.",
    },
  ],
  checklist: [
    "Check outward and return schedules, including any required train travel vouchers.",
    "Compare the appropriate daily pass with individual fares and prepare your Rav-Kav or payment app.",
    "Choose your first stop, check site opening hours and dress modestly when visiting religious sites.",
    "Wear comfortable footwear, carry drinking water and allow extra time for hills and steps.",
  ],
  faqs: [
    {
      q: "Can you visit Jerusalem from Tel Aviv in one day?",
      a: "Yes. A full day is enough for a first visit to the Old City and one additional area. Leave early and choose a confirmed return service.",
    },
    {
      q: "What is the fastest way to get from Tel Aviv to Jerusalem?",
      a: "The direct Israel Railways train usually takes 35–50 minutes on board. Add hotel-to-station travel and time to reach the Old City from Yitzhak Navon.",
    },
    {
      q: "How much does the train or bus cost?",
      a: "A standard adult ticket costs ₪27 by train or ₪19 by bus each way. For return travel, a combined train, bus and light rail daily pass costs ₪42, or ₪37.50 for bus and light rail. Check the appropriate pass when buying.",
    },
    {
      q: "Do I need to book the train in advance?",
      a: "Check the Jerusalem line voucher requirement. Israel Railways currently asks each passenger to obtain a free travel voucher for their chosen train, separately from payment. Vouchers can be requested up to 72 hours in advance.",
    },
    {
      q: "Which station is closest to the Old City?",
      a: "Yitzhak Navon is the main railway station for the direct train. Continue by light rail to City Hall or Damascus Gate, or by taxi.",
    },
    {
      q: "Can I visit Jerusalem from Tel Aviv on Saturday?",
      a: "Yes, with a confirmed operating tour, pre-booked private transport or rental car. Regular intercity bus, railway and light rail service generally pause during Shabbat.",
    },
    {
      q: "Is it worth renting a car for a Jerusalem day trip?",
      a: "The train and light rail are convenient for an Old City-focused visit. A rental car is useful if you plan additional stops outside Jerusalem, with parking outside the walls.",
    },
  ],
  sourceIds: [
    "israel-rail",
    "guide-tlv-jerusalem-rail-upgrade",
    "guide-jerusalem-train-voucher",
    "guide-jerusalem-public-transport-fares",
    "guide-bus-planner",
    "guide-tlv-jerusalem-bus-routes",
    "guide-public-transport-payments",
    "guide-jerusalem-light-rail-operating",
    "guide-jerusalem-light-rail-stations",
    "guide-tlv-deadsea-taxi",
    "guide-ravkav-visitor",
    "guide-tlv-jerusalem-old-city-access",
    "guide-tlv-jerusalem-temple-mount",
    "guide-tlv-jerusalem-yad-vashem",
    "guide-tlv-jerusalem-travel-advice",
  ],
  related: [
    "jerusalemTransport",
    "jerusalem",
    "telAviv",
    "shabbatIsrael",
    "jerusalemChurches",
    "jerusalemShopping",
  ],
  services: [
    {
      label: "Jerusalem Tours",
      to: "/tours/jerusalem/",
      note: "Guided walks and full-day excursions.",
    },
    {
      label: "Private Driver",
      to: "/private-driver-in-israel/",
      note: "Arrange a flexible trip from your hotel.",
    },
    {
      label: "Rent a Car",
      to: "/car-rental/",
      note: "Compare rental options for an independent trip.",
    },
    {
      label: "Old City of Jerusalem",
      to: "/attractions/old-city-jerusalem/",
      note: "Discover the historic quarters and main sights.",
    },
    {
      label: "Where to Stay in Jerusalem",
      to: "/travel-blog/where-to-stay-in-jerusalem/",
      note: "Plan an overnight stay if you prefer more time.",
    },
    {
      label: "Tel Aviv to Bethlehem",
      to: "/travel-blog/tel-aviv-to-bethlehem/",
      note: "Plan another day trip or a combined excursion.",
    },
  ],
};
