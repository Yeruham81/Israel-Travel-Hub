import type { TravelGuide } from "@/data/travelGuides";
import hero from "@/assets/guides/tel-aviv-jerusalem-panorama.webp";
import navon from "@/assets/airport-journeys/jerusalem-navon-platform.webp";
import tram from "@/assets/guides/2026-11/jerusalem-old-city-light-rail-2018.webp";
import lane from "@/assets/guides/2026-11/jerusalem-jewish-quarter-stone-lane.webp";
import market from "@/assets/jerusalem/mahane-yehuda.webp";

export const telAvivJerusalemGuide: TravelGuide = {
  id: "telAvivJerusalem",
  title: "How to Get from Tel Aviv to Jerusalem",
  description: "Plan a Jerusalem day trip from Tel Aviv: compare trains, Egged buses 480 and 405, organised tours, taxis, private drivers and rental cars, with costs and Shabbat advice.",
  intro: "Staying in Tel Aviv and planning a day in Jerusalem? Compare the fastest and most practical ways to reach the city, explore its main sights and return to your hotel the same day.",
  answer: "The fast train to Jerusalem Yitzhak Navon is usually the best independent option: around 35–50 minutes on board and ₪27 for an adult single journey. Egged buses 480 and 405 are cheaper at ₪19. A guided day tour is easiest for a first visit with transport included. On Shabbat, arrange a private ride, rental car or confirmed operating tour in advance.",
  updatedAt: "2026-12-21",
  topics: [
    "transportation",
    "destinations",
    "itineraries"
  ],
  photo: {
    src: hero,
    alt: "Jerusalem’s Old City, the Dome of the Rock and city walls viewed from the Mount of Olives"
  },
  facts: [
    {
      label: "Fast train",
      text: "35–50 minutes on board, ₪27 one way"
    },
    {
      label: "Road distance",
      text: "Approximately 60–70 km depending on your addresses"
    },
    {
      label: "Day trip",
      text: "Allow a full day including local transfers and return"
    }
  ],
  comparison: {
    caption: "Tel Aviv to Jerusalem: Ways to Travel",
    headers: [
      "Transport",
      "Best for",
      "Journey time and cost",
      "What to check"
    ],
    rowAnchors: [
      "train",
      "bus",
      "tours",
      "private-tour",
      "taxi",
      "driving",
      "sherut"
    ],
    rows: [
      [
        "Train",
        "Independent sightseeing",
        "35–50 min on board, ₪27 each way",
        "Free train voucher, local connection and return timetable"
      ],
      [
        "Intercity bus",
        "Lowest-cost regular public transport",
        "About 1–1½ hrs, ₪19 each way",
        "480 or 405, exact stops and return time"
      ],
      [
        "Organised day tour",
        "First-time visitors who want a guide",
        "Usually 8–10 hrs including travel, per person",
        "Round-trip transport, guide, admissions"
      ],
      [
        "Private day tour",
        "Families and travelers wanting flexibility",
        "Full day, per group or vehicle",
        "Licensed guide, itinerary and inclusions"
      ],
      [
        "Taxi or private transfer",
        "Door-to-door travel",
        "About 1–1½ hrs, roughly ₪340–440 by daytime meter estimate",
        "Meter, waiting and return ride"
      ],
      [
        "Rental car",
        "Several stops outside the city",
        "About 1–1½ hrs driving, plus rental, insurance, fuel and parking",
        "Parking, traffic and return arrangements"
      ],
      [
        "Sherut (shared taxi)",
        "Possible alternative when regular services stop",
        "Variable, usually per passenger",
        "Confirm actual operation in both directions"
      ]
    ]
  },
  sections: [
    {
      id: "train",
      title: "By Train: The Fastest Independent Option",
      paragraphs: [
        "Israel Railways operates direct services from Tel Aviv to Jerusalem Yitzhak Navon via Ben Gurion Airport. Choose the closest station that has a direct departure: University, Savidor Center, HaShalom (near Azrieli) or HaHagana. Savidor and HaShalom are convenient for many central Tel Aviv hotels. Check your actual departure in the Israel Railways journey planner.",
        "Allow about 35–50 minutes on board, depending on the station and service. Since 29 November 2026, the railway has scheduled up to three trains per hour on the corridor during peak periods (06:00–09:00 and 15:00–19:00). Outside those periods, check the timetable for your date. Allow extra time to get to the station, pass security checks and reach street level at Navon.",
        "An adult single train journey in the 40–75 km fare band costs ₪27. For a return day trip, compare the ₪42 daily pass covering trains, buses and light rail within this distance band. This is less than two ₪27 single train fares and can cover eligible local rides in both cities. Confirm the exact fare and suitable pass for your stations before buying."
      ],
      photo: {
        src: navon,
        alt: "Israel Railways train at the underground platform of Jerusalem Yitzhak Navon station"
      },
      subsections: [
        {
          id: "train-voucher",
          title: "Free Advance Travel Voucher",
          paragraphs: [
            "For the Jerusalem line, Israel Railways currently requires an additional free travel voucher for each passenger and each selected train. From 72 hours before the journey, search for your train, choose Order Travel Voucher and follow the mobile verification steps. The voucher is not the train ticket. Arrange the outward and return vouchers separately and keep them available for inspection. Recheck the requirement before you travel."
          ],
          inlineExternalLinks: [
            {
              text: "Order Travel Voucher",
              href: "https://rail.co.il/?lan=en&page=vouchers-jerusalem"
            }
          ],
          sourceIds: [
            "guide-jerusalem-train-voucher"
          ]
        }
      ],
      inlineExternalLinks: [
        {
          text: "Israel Railways journey planner",
          href: "https://www.rail.co.il/"
        },
        {
          text: "scheduled up to three trains per hour",
          href: "https://rail.co.il/?lan=en&page=navon-291126"
        },
        {
          text: "40–75 km fare band",
          href: "https://www.gov.il/he/pages/prices_update_2025"
        }
      ],
      sourceIds: [
        "israel-rail",
        "guide-jerusalem-public-transport-fares",
        "guide-tlv-jerusalem-rail-upgrade",
        "guide-jerusalem-train-voucher"
      ]
    },
    {
      id: "bus",
      title: "By Public Bus: Egged 480 and 405",
      paragraphs: [
        "Egged line 480 departs from the Arlozorov bus terminal beside Tel Aviv Savidor Center railway station. Line 405 departs from the upper bus platforms of Tel Aviv Central Bus Station (near HaHagana). The usual services arrive at Jerusalem Central Bus Station, near Navon station and the light rail.",
        "Both routes are regular intercity services. Allow around 60–90 minutes in normal traffic, possibly longer at busy times. A standard adult ticket in the 40–75 km fare band is ₪19 each way. A bus and light rail daily pass for the same distance band is ₪37.50. Confirm the exact timetable, platform and fare in the Egged or national journey planner. Some route variants terminate elsewhere.",
        "Pay using a loaded Rav-Kav or supported mobile payment app. Contactless bank-card payment is offered on selected services only, so do not depend on it. Validate each ride, even if your pass covers it. You can read my Getting Around Tel Aviv guide for local transport to either terminal."
      ],
      inlineLinks: [
        {
          text: "Getting Around Tel Aviv guide",
          to: "/travel-blog/getting-around-tel-aviv/"
        }
      ],
      inlineExternalLinks: [
        {
          text: "Egged",
          href: "https://www.egged.co.il/"
        },
        {
          text: "national journey planner",
          href: "https://bus.gov.il/en/home"
        }
      ],
      sourceIds: [
        "guide-bus-planner",
        "guide-tlv-jerusalem-bus-routes",
        "guide-jerusalem-public-transport-fares",
        "guide-public-transport-payments"
      ]
    },
    {
      id: "arrival",
      title: "From Jerusalem Station to the Old City",
      paragraphs: [
        "Yitzhak Navon railway station and the Central Bus Station are opposite each other at the western entrance to Jerusalem. Neither is in the Old City. Navon is deep underground, so leave time for lifts or escalators and the walk to the tram stop.",
        "Take the light rail L1 toward Neve Yaakov or an appropriate L3 service toward Damascus Gate from the Central Station/Binyanei HaUma hub. Get off at City Hall for New Gate, Mamilla or Jaffa Gate, or at Damascus Gate for the northern Old City. For Mahane Yehuda Market, alight at Mahane Yehuda. The journey to the Old City normally takes around 15–25 minutes including a short walk, plus waiting time and the station exit.",
        "A standard short local ride costs ₪8. Eligible bus/light rail transfers within 90 minutes are covered when using the same Rav-Kav or app. Validate each leg. The local fare may already be covered by your appropriate daily pass. A licensed taxi from the station is convenient for mobility needs or the Mount of Olives. My Getting Around Jerusalem guide explains the city's light rail lines and connections."
      ],
      photo: {
        src: tram,
        alt: "Jerusalem light rail tram running alongside the Old City walls"
      },
      inlineLinks: [
        {
          text: "Getting Around Jerusalem guide",
          to: "/travel-blog/getting-around-jerusalem/"
        }
      ],
      inlineExternalLinks: [
        {
          text: "light rail L1",
          href: "https://cfir.co.il/"
        }
      ],
      sourceIds: [
        "guide-jerusalem-light-rail-operating",
        "guide-jerusalem-light-rail-stations",
        "guide-jerusalem-public-transport-fares"
      ]
    },
    {
      id: "tours",
      title: "Organised Jerusalem Day Tours from Tel Aviv",
      paragraphs: [
        "A shared guided excursion is a convenient way to visit the Old City and other main sights without arranging transport yourself. Most full-day trips take around 8–10 hours including travel. Choose a Jerusalem-only itinerary if this is your first visit and you want more time in the city.",
        "Check that your booking includes both departure from and return to Tel Aviv, rather than a tour that finishes in Jerusalem. Verify hotel pickup or the meeting point, guiding language, amount of walking, lunch, entrance fees and cancellation arrangements. An alternative is to take the train yourself and meet a local guide in Jerusalem for a shorter walking tour.",
        "If you are considering Jerusalem and Bethlehem in one excursion, check current entry eligibility and travel advice in my Tel Aviv to Bethlehem guide. Combining destinations leaves less time in Jerusalem."
      ],
      inlineLinks: [
        {
          text: "Tel Aviv to Bethlehem guide",
          to: "/travel-blog/tel-aviv-to-bethlehem/"
        },
        
      ]
    },
    {
      id: "private-tour",
      title: "Private Day Trips and Licensed Guides",
      paragraphs: [
        "A private day trip lets you choose the pickup time, pace, sightseeing stops and return to your Tel Aviv hotel. It is especially useful for families, small groups or travelers who prefer less walking and more flexibility. You can combine an Old City visit with a viewpoint on the Mount of Olives, a museum or a longer lunch.",
        "A private driver provides transport and can help with logistics, but transport alone is not a licensed guided tour. If you want historical or religious commentary at the sites, ask about arranging a licensed guide separately or book an excursion that explicitly includes one. Confirm the hours, number of passengers, vehicle, waiting time, guiding and admissions before booking.",
        "I can arrange a private driver for your day in Jerusalem. Send me your preferred itinerary, date and passenger count using the contact form."
      ],
      inlineLinks: [
        {
          text: "private driver",
          to: "/private-driver-in-israel/"
        },
        {
          text: "contact form",
          to: "/travel-blog/tel-aviv-to-jerusalem/",
          hash: "contact"
        }
      ]
    },
    {
      id: "taxi",
      title: "By Taxi or Private Transfer",
      paragraphs: [
        "A licensed taxi or pre-booked private transfer is convenient for direct pickup at your Tel Aviv hotel and drop-off near your first sightseeing stop. Jerusalem's historic streets have restricted vehicle access, so agree on a suitable meeting place for your return.",
        "An indicative weekday daytime metered fare for 60–70 km and 60–90 minutes is around ₪340–440 per vehicle, before permitted extras. Traffic, pickup address, time of day, weekends, tolls and dispatch charges affect the final fare. This is an estimate from the April 2026 regulated tariff, not a fixed quote. See my taxi fares guide.",
        "If you want a vehicle waiting throughout your visit, ask for a day-trip quote rather than assuming two single taxi fares include waiting. Book the return ride in advance, particularly on Friday or Saturday."
      ],
      inlineLinks: [
        {
          text: "taxi fares guide",
          to: "/travel-blog/taxi-fares-in-israel/"
        },
        {
          text: "licensed taxi",
          to: "/travel-blog/taxis-in-israel/"
        }
      ],
      sourceIds: [
        "guide-tlv-deadsea-taxi"
      ]
    },
    {
      id: "driving",
      title: "By Rental Car: Driving and Parking",
      paragraphs: [
        "Highway 1 connects Tel Aviv and Jerusalem. Allow around 60–90 minutes in normal conditions, longer with rush-hour traffic. A rental car can make sense when your itinerary includes stops outside the city, but it is rarely the easiest option for an Old City-only day trip.",
        "Park outside the Old City walls, for example at a suitable public garage near Mamilla or the city center, and continue on foot or by light rail. Check opening hours, prices and the availability of spaces. Do not assume you can drive into the Old City or park on narrow streets. Budget for rental, insurance, fuel, parking and any tolls.",
        "Check driving-license requirements, rental conditions and office hours if returning the car on Friday evening or Saturday. See my car rental guide for practical advice."
      ],
      inlineLinks: [
        {
          text: "car rental guide",
          to: "/car-rental/"
        }
      ]
    },
    {
      id: "sherut",
      title: "Shared Taxis (Sherut)",
      paragraphs: [
        "Intercity shared taxis have historically operated between Tel Aviv and Jerusalem from the area around Tel Aviv Central Bus Station, departing when enough passengers are ready. Current availability and departure points can vary. Confirm directly with a licensed operator that the service is running on your specific date, what fare applies and where you can board in each city.",
        "Do not rely on an unconfirmed sherut as your only Saturday return plan. If you cannot confirm both directions, reserve a private ride or operating excursion instead."
      ],
      sourceIds: [
        "guide-tlv-jerusalem-sherut"
      ]
    },
    {
      id: "sights",
      title: "Main Sites to Visit in Jerusalem",
      paragraphs: [
        "For a first visit, prioritize the Old City and one additional area rather than trying to see every major site. Most of the historic center is best explored on foot. Allow extra time for security checks, religious services, crowds, stairs and uneven stone lanes."
      ],
      photo: {
        src: lane,
        alt: "A stone-paved lane in the Jewish Quarter of Jerusalem’s Old City"
      },
      bullets: [
        "Old City: Jaffa Gate, the four quarters, the Western Wall, the Via Dolorosa and the Church of the Holy Sepulchre.",
        "Mount of Olives: Panoramic views of the Old City and historic churches. A taxi or organised tour helps on the steep slopes.",
        "Mount Zion: The Room of the Last Supper, King David's Tomb and the Dormition Abbey area.",
        "Mahane Yehuda Market: Food stalls, restaurants and a lively local atmosphere. A useful lunch or afternoon stop.",
        "Museums: Choose the Israel Museum or Yad Vashem if you have several hours. Check opening hours and advance-ticket or reservation requirements."
      ],
      boldBulletLabels: true,
      inlineLinks: [
        {
          text: "Old City",
          to: "/attractions/old-city-jerusalem/"
        },
        {
          text: "Via Dolorosa",
          to: "/attractions/via-dolorosa/"
        },
        {
          text: "Mount of Olives",
          to: "/attractions/mount-of-olives/"
        },
        {
          text: "Mount Zion",
          to: "/attractions/mount-zion/"
        },
        {
          text: "Mahane Yehuda Market",
          to: "/travel-blog/shopping-in-jerusalem/"
        },
        {
          text: "Museums",
          to: "/travel-blog/museums-in-jerusalem/"
        }
      ]
    },
    {
      id: "itinerary",
      title: "Suggested One-Day Itinerary",
      paragraphs: [
        "Leave your Tel Aviv hotel early and plan to reach the Old City in the morning. This is a sample for a weekday independent trip, not a fixed timetable. Adjust the day to your pace, season, site opening times and your confirmed return service."
      ],
      photo: {
        src: market,
        alt: "Food and produce stalls inside Jerusalem’s Mahane Yehuda Market"
      },
      tables: [
        {
          caption: "A Realistic Full Day in Jerusalem",
          headers: [
            "Part of the day",
            "Suggested plan"
          ],
          rows: [
            [
              "Morning",
              "Train or bus to Jerusalem, light rail to City Hall, enter via Jaffa Gate"
            ],
            [
              "Late morning",
              "Explore the Old City quarters, Holy Sepulchre and Western Wall"
            ],
            [
              "Lunch",
              "Eat in the Old City or Mamilla"
            ],
            [
              "Afternoon",
              "Mahane Yehuda Market, Mount of Olives or a museum (choose one)"
            ],
            [
              "Late afternoon / evening",
              "Return to Navon railway station or Central Bus Station and travel back to Tel Aviv"
            ]
          ]
        }
      ],
      tip: "Leave enough time to reach the station and use an earlier return service rather than depending on the final departure."
    },
    {
      id: "shabbat",
      title: "Travel on Friday, Saturday and Holidays",
      paragraphs: [
        "Regular trains, Egged intercity buses and Jerusalem light rail generally pause from Friday afternoon until Saturday evening. Friday's last departures can be much earlier than expected. Check the complete return journey before leaving Tel Aviv. The free weekend buses inside the Tel Aviv area do not provide regular service to Jerusalem.",
        "For Saturday daytime, pre-book a taxi, private driver, rental car or a tour that explicitly operates on that date and returns to Tel Aviv. Some Old City businesses and holy sites remain accessible, but Jewish businesses, many restaurants and museums may close or have different hours. Religious sites can also restrict access during services or festivals.",
        "Read my Shabbat in Israel guide for practical advice. Check current opening hours, your government's travel guidance (such as the UK FCDO advice) and official transport announcements before setting off."
      ],
      inlineLinks: [
        {
          text: "Shabbat in Israel guide",
          to: "/travel-blog/shabbat-in-israel/"
        }
      ],
      inlineExternalLinks: [{ text: "UK FCDO advice", href: "https://www.gov.uk/foreign-travel-advice/israel" }],
      sourceIds: [
        "israel-rail",
        "guide-bus-planner",
        "guide-jerusalem-light-rail-operating",
        "guide-tlv-jerusalem-travel-advice"
      ]
    }
  ],
  checklist: [
    "Check outward and return schedules, including any required train travel vouchers.",
    "Compare the appropriate daily pass with individual fares and prepare your Rav-Kav or payment app.",
    "Choose your first stop, check site opening hours and dress modestly when visiting religious sites.",
    "Wear comfortable footwear, carry drinking water and allow extra time for hills and steps."
  ],
  faqs: [
    {
      q: "Can you visit Jerusalem from Tel Aviv in one day?",
      a: "Yes. A full day is enough for a first visit to the Old City and one additional area. Leave early and choose a confirmed return service."
    },
    {
      q: "What is the fastest way to get from Tel Aviv to Jerusalem?",
      a: "The direct Israel Railways train usually takes 35–50 minutes on board. Add hotel-to-station travel and time to reach the Old City from Yitzhak Navon."
    },
    {
      q: "How much does the train or bus cost?",
      a: "Standard adult fares in the 40–75 km band are ₪27 by train or ₪19 by bus. A combined train, bus and light rail daily pass is ₪42, or ₪37.50 without national rail. Check the precise fare for your trip."
    },
    {
      q: "Do I need to book the train in advance?",
      a: "Check the Jerusalem line voucher requirement. Israel Railways currently asks each passenger to obtain a free travel voucher for their chosen train, separately from payment. Vouchers can be requested up to 72 hours in advance."
    },
    {
      q: "Which station is closest to the Old City?",
      a: "Yitzhak Navon is the main railway station for the direct train. Continue by light rail to City Hall or Damascus Gate, or by taxi."
    },
    {
      q: "Can I visit Jerusalem from Tel Aviv on Saturday?",
      a: "Yes, with a confirmed operating tour, pre-booked private transport or rental car. Regular intercity bus, railway and light rail service generally pause during Shabbat."
    },
    {
      q: "Is it worth renting a car for a Jerusalem day trip?",
      a: "Usually not for the Old City alone. The train and light rail avoid traffic and parking. A car can be useful if you plan additional stops beyond Jerusalem."
    }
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
    "guide-tlv-jerusalem-sherut",
    "guide-tlv-jerusalem-travel-advice"
  ],
  related: [
    "jerusalemTransport",
    "jerusalem",
    "telAviv",
    "shabbatIsrael",
    "jerusalemChurches",
    "jerusalemShopping"
  ],
  services: [
    {
      label: "Jerusalem Tours",
      to: "/tours/jerusalem/",
      note: "Guided walks and full-day excursions."
    },
    {
      label: "Private Driver",
      to: "/private-driver-in-israel/",
      note: "Arrange a flexible trip from your hotel."
    },
    {
      label: "Rent a Car",
      to: "/car-rental/",
      note: "Compare rental options for an independent trip."
    },
    {
      label: "Old City of Jerusalem",
      to: "/attractions/old-city-jerusalem/",
      note: "Discover the historic quarters and main sights."
    },
    {
      label: "Where to Stay in Jerusalem",
      to: "/travel-blog/where-to-stay-in-jerusalem/",
      note: "Plan an overnight stay if you prefer more time."
    },
    {
      label: "Tel Aviv to Bethlehem",
      to: "/travel-blog/tel-aviv-to-bethlehem/",
      note: "Plan another day trip or a combined excursion."
    }
  ]
};
