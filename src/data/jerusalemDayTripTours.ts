import type { DayTripGroup } from "@/data/dayTripTours";

export const jerusalemDayTripTours: Record<string, DayTripGroup> = {
  "tel-aviv-jaffa": {
    name: "Tel Aviv and Jaffa",
    tours: [
      {
        id: "daytrip-jslm-jaffa-small",
        title: "Tel Aviv & Old Jaffa Small-Group Tour",
        description: "Guided sightseeing with hotel pickup and return in Jerusalem.",
        platform: "Viator",
        duration: "5–6 hrs",
        image: "/images/day-trips/jerusalem/telaviv.webp",
        alt: "Tree-lined Rothschild Boulevard in Tel Aviv",
        note: "Small-group tour",
        price: {
          amount: 289,
          currency: "USD",
          basis: "per_person",
        },
        sourceUrl:
          "https://www.viator.com/tours/Jerusalem/Tel-Aviv-and-Old-City-of-Jaffa-Tiny-group-from-Jerusalem/d921-58143P23",
      },
      {
        id: "daytrip-jslm-jaffa-highlights",
        title: "Tel Aviv & Old Jaffa Highlights",
        description: "Visit the White City and Old Jaffa. Select Jerusalem hotel pickup.",
        platform: "Viator",
        duration: "7 hrs",
        image: "/images/day-trips/jerusalem/jaffa.webp",
        alt: "Clock Tower Square in Jaffa",
        note: "Guided day trip",
        rating: {
          value: 5,
          count: 1,
        },
        sourceUrl:
          "https://www.viator.com/tours/Herzliya/Tel-Aviv-Old-Jaffa-Full-Day-Tour-from-Herzliya/d26384-7367P13",
      },
      {
        id: "daytrip-jslm-jaffa-private",
        title: "Private Tel Aviv & Jaffa Day Trip",
        description: "Explore Old Jaffa and Neve Tzedek with a private guide and return transport.",
        platform: "Viator",
        duration: "10 hrs",
        image: "/images/attractions/jaffa-port.webp",
        alt: "Historic harbor of Jaffa",
        note: "Private guided tour",
        rating: {
          value: 5,
          count: 1,
        },
        sourceUrl:
          "https://www.viator.com/tours/Tel-Aviv/Private-Tour-Old-Port-of-Jaffa-Tel-Aviv-and-Nalagaat-Center-Day-Trip-from-Jerusalem/d920-5209PRTAVIVJ",
      },
    ],
    searchLinks: [
      {
        id: "daytrip-jslm-tel-aviv-jaffa-search-viator",
        provider: "Viator",
        sourceUrl:
          "https://www.viator.com/searchResults/all?text=Tel%20Aviv%20and%20Jaffa%20from%20Jerusalem",
      },
      {
        id: "daytrip-jslm-tel-aviv-jaffa-search-gyg",
        provider: "GetYourGuide",
        sourceUrl: "https://www.getyourguide.com/s/?q=Tel%20Aviv%20and%20Jaffa%20from%20Jerusalem",
      },
    ],
  },
  "masada-dead-sea": {
    name: "Masada and the Dead Sea",
    tours: [
      {
        id: "daytrip-jslm-masada-classic",
        title: "Masada & Dead Sea Guided Day Trip",
        description: "Explore Masada before relaxing at a Dead Sea beach.",
        platform: "Viator",
        duration: "9 hrs",
        image: "/images/day-trips/jerusalem/masada.webp",
        alt: "Herod’s palace and the cliffs at Masada above the desert",
        note: "Guided day trip",
        rating: {
          value: 4.3,
          count: 790,
        },
        price: {
          amount: 115,
          currency: "USD",
          basis: "per_person",
        },
        sourceUrl:
          "https://www.viator.com/tours/Jerusalem/Masada-and-the-Dead-Sea-Day-Trip-from-Jerusalem/d921-5209MASDSJ",
      },
      {
        id: "daytrip-jslm-masada-ein-gedi",
        title: "Masada, Ein Gedi & Dead Sea",
        description: "Combine the fortress, nature reserve and a Dead Sea beach.",
        platform: "Viator",
        duration: "10 hrs",
        image: "/images/stage5-responsive/ein-gedi-waterfall-70d0d86cba-755.webp",
        alt: "Waterfall in Ein Gedi Nature Reserve",
        note: "Organized day trip",
        rating: {
          value: 4.4,
          count: 133,
        },
        price: {
          amount: 108,
          currency: "USD",
          basis: "per_person",
        },
        sourceUrl:
          "https://www.viator.com/tours/Jerusalem/Masada-Ein-Gedi-and-Dead-Sea-Tour-from-Jerusalem/d921-6540P7",
      },
      {
        id: "daytrip-jslm-masada-gyg",
        title: "Masada & Dead Sea Full-Day Tour",
        description: "Guided visit to the fortress, cable car and time at the Dead Sea.",
        platform: "GetYourGuide",
        duration: "10 hrs",
        image: "/images/day-trips/jerusalem/deadsea.webp",
        alt: "Salt formation on the shore of the Dead Sea",
        note: "Guided day trip",
        rating: {
          value: 4.4,
          count: 843,
        },
        price: {
          amount: 111,
          currency: "USD",
          basis: "per_person",
        },
        sourceUrl:
          "https://www.getyourguide.com/jerusalem-l97/masada-the-dead-sea-full-day-tour-from-jerusalem-t21495/",
      },
    ],
    searchLinks: [
      {
        id: "daytrip-jslm-masada-dead-sea-search-viator",
        provider: "Viator",
        sourceUrl:
          "https://www.viator.com/searchResults/all?text=Masada%20and%20the%20Dead%20Sea%20from%20Jerusalem",
      },
      {
        id: "daytrip-jslm-masada-dead-sea-search-gyg",
        provider: "GetYourGuide",
        sourceUrl:
          "https://www.getyourguide.com/s/?q=Masada%20and%20the%20Dead%20Sea%20from%20Jerusalem",
      },
    ],
  },
  "caesarea-haifa": {
    name: "Caesarea and Haifa",
    tours: [
      {
        id: "daytrip-jslm-coast-shared",
        title: "Caesarea, Haifa & Akko Tour",
        description: "Explore the archaeological park, Haifa and the historic port of Akko.",
        platform: "Viator",
        duration: "13 hrs",
        image: "/images/day-trips/jerusalem/caesarea.webp",
        alt: "Ancient coastal aqueduct at Caesarea",
        note: "Guided day trip",
        rating: {
          value: 4.1,
          count: 67,
        },
        price: {
          amount: 109,
          currency: "USD",
          basis: "per_person",
        },
        sourceUrl:
          "https://www.viator.com/tours/Jerusalem/Akko-Nazareth-and-Caesarea-Day-Tour/d921-26254P71",
      },
      {
        id: "daytrip-jslm-coast-small",
        title: "Caesarea, Haifa & Acre Small-Group Tour",
        description: "Visit the Roman port, the gardens in Haifa and the Old City of Acre.",
        platform: "Viator",
        duration: "9–11 hrs",
        image: "/images/day-trips/jerusalem/haifa.webp",
        alt: "Bahá’í Gardens in Haifa",
        note: "Small-group tour",
        price: {
          amount: 318,
          currency: "USD",
          basis: "per_person",
        },
        sourceUrl:
          "https://www.viator.com/tours/Tel-Aviv/Caesarea-Haifa-and-Acre-Tiny-group-from-Jerusalem/d920-58143P22",
      },
      {
        id: "daytrip-jslm-coast-private",
        title: "Private Caesarea, Haifa & Acre Day Trip",
        description: "A private guided itinerary with a return to your Jerusalem pickup point.",
        platform: "Viator",
        duration: "8–10 hrs",
        image: "/images/attractions/haifa-german-colony.webp",
        alt: "Haifa’s German Colony",
        note: "Private guided tour",
        rating: {
          value: 5,
          count: 1,
        },
        price: {
          amount: 833,
          currency: "USD",
          basis: "per_group",
          maxPartySize: 7,
        },
        sourceUrl:
          "https://www.viator.com/tours/Tel-Aviv/1-Day-Tel-Aviv-and-Caesarea/d920-101217P9",
      },
    ],
    searchLinks: [
      {
        id: "daytrip-jslm-caesarea-haifa-search-viator",
        provider: "Viator",
        sourceUrl:
          "https://www.viator.com/searchResults/all?text=Caesarea%20and%20Haifa%20from%20Jerusalem",
      },
      {
        id: "daytrip-jslm-caesarea-haifa-search-gyg",
        provider: "GetYourGuide",
        sourceUrl: "https://www.getyourguide.com/s/?q=Caesarea%20and%20Haifa%20from%20Jerusalem",
      },
    ],
  },
  "nazareth-galilee": {
    name: "Nazareth and the Sea of Galilee",
    tours: [
      {
        id: "daytrip-jslm-galilee-classic",
        title: "Nazareth, Tiberias & Sea of Galilee",
        description: "Visit biblical sites around Nazareth and the lake on a guided day trip.",
        platform: "Viator",
        duration: "12 hrs",
        image: "/images/day-trips/jerusalem/nazareth.webp",
        alt: "Interior of the Basilica of the Annunciation in Nazareth",
        note: "Guided day trip",
        rating: {
          value: 4.3,
          count: 469,
        },
        price: {
          amount: 108,
          currency: "USD",
          basis: "per_person",
        },
        sourceUrl:
          "https://www.viator.com/tours/Jerusalem/Nazareth-Tiberias-and-the-Sea-of-Galilee-Day-Trip-from-Jerusalem/d921-5209NAZAJ",
      },
      {
        id: "daytrip-jslm-galilee-jordan",
        title: "Galilee, Nazareth & Jordan River Tour",
        description:
          "Visit Christian heritage sites and choose the Jerusalem departure and return.",
        platform: "Viator",
        duration: "12 hrs",
        image: "/images/day-trips/jerusalem/galilee.webp",
        alt: "Green hills overlooking the Sea of Galilee",
        note: "Guided day trip",
        rating: {
          value: 4.4,
          count: 58,
        },
        price: {
          amount: 99,
          currency: "USD",
          basis: "per_person",
        },
        sourceUrl:
          "https://www.viator.com/tours/Tel-Aviv/Highlights-Around-the-Sea-of-Galilee-Tour/d920-26254P72",
      },
      {
        id: "daytrip-jslm-galilee-private",
        title: "Private Nazareth, Tiberias & Galilee Tour",
        description: "Customize a private excursion to churches and lakeside biblical sites.",
        platform: "Viator",
        duration: "10 hrs",
        image: "/images/attractions/capernaum-synagogue.webp",
        alt: "Ancient synagogue at Capernaum",
        note: "Private guided tour",
        rating: {
          value: 4.2,
          count: 25,
        },
        price: {
          amount: 740,
          currency: "USD",
          basis: "per_person",
        },
        sourceUrl:
          "https://www.viator.com/tours/Jerusalem/Private-Tour-Nazareth-Tiberias-and-Sea-of-Galilee-Day-Trip-from-Jerusalem/d921-5209PRVNAZAJ",
      },
    ],
    searchLinks: [
      {
        id: "daytrip-jslm-nazareth-galilee-search-viator",
        provider: "Viator",
        sourceUrl:
          "https://www.viator.com/searchResults/all?text=Nazareth%20and%20the%20Sea%20of%20Galilee%20from%20Jerusalem",
      },
      {
        id: "daytrip-jslm-nazareth-galilee-search-gyg",
        provider: "GetYourGuide",
        sourceUrl:
          "https://www.getyourguide.com/s/?q=Nazareth%20and%20the%20Sea%20of%20Galilee%20from%20Jerusalem",
      },
    ],
  },
  "akko-rosh-hanikra": {
    name: "Akko and Rosh Hanikra",
    tours: [
      {
        id: "daytrip-jslm-acre-coast",
        title: "Caesarea, Haifa, Acre & Rosh Hanikra",
        description: "Four coastal destinations on a full-day guided excursion.",
        platform: "Viator",
        duration: "12 hrs",
        image: "/images/attractions/akko-fishing-harbour.webp",
        alt: "Fishing harbor in Akko",
        note: "Guided day trip",
        rating: {
          value: 4,
          count: 81,
        },
        price: {
          amount: 105,
          currency: "USD",
          basis: "per_person",
        },
        sourceUrl:
          "https://www.viator.com/tours/Jerusalem/Caeserea-and-Rosh-Hanikra-Day-Trip-from-Jerusalem/d921-5209CAESERJ",
      },
      {
        id: "daytrip-jslm-acre-bahai-private",
        title: "Private Haifa, Acre & Rosh Hanikra Tour",
        description:
          "Explore Haifa, Old Acre and Rosh Hanikra with a private guide and Jerusalem pickup.",
        platform: "Viator",
        duration: "7–8 hrs",
        image: "/images/attractions/rosh-hanikra-cable-car.webp",
        alt: "Cable car at Rosh Hanikra",
        note: "Private guided tour",
        rating: {
          value: 5,
          count: 2,
        },
        price: {
          amount: 833,
          currency: "USD",
          basis: "per_group",
          maxPartySize: 7,
        },
        sourceUrl:
          "https://www.viator.com/en-CA/tours/Haifa/Coastal-Plain-Caesarea-Haifa-Acre-Rosh-Hanikra/d4472-101217P4",
      },
      {
        id: "daytrip-jslm-acre-private",
        title: "Private Mediterranean Coast Day Trip",
        description:
          "Private tour of Caesarea, Haifa, Rosh Hanikra and Acre with Jerusalem pickup.",
        platform: "Viator",
        duration: "Full day",
        image: "/images/attractions/haifa-stella-maris.webp",
        alt: "Stella Maris in Haifa",
        note: "Private guided tour",
        sourceUrl:
          "https://www.viator.com/tours/Tel-Aviv/Caesarea-Haifa-and-Acre-Private-Tour-from-Jerusalem/d920-88630P123",
      },
    ],
    searchLinks: [
      {
        id: "daytrip-jslm-akko-rosh-hanikra-search-viator",
        provider: "Viator",
        sourceUrl:
          "https://www.viator.com/searchResults/all?text=Akko%20and%20Rosh%20Hanikra%20from%20Jerusalem",
      },
      {
        id: "daytrip-jslm-akko-rosh-hanikra-search-gyg",
        provider: "GetYourGuide",
        sourceUrl:
          "https://www.getyourguide.com/s/?q=Akko%20and%20Rosh%20Hanikra%20from%20Jerusalem",
      },
    ],
  },
};
