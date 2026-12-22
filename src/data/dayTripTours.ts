import type { ExternalProviderTourCardProps } from "@/components/ExternalProviderTourCard";

type DayTripTour = Omit<ExternalProviderTourCardProps, "href"> & { id: string; sourceUrl: string };
type DayTripGroup = { name: string; tours: DayTripTour[]; searchLinks: { id: string; provider: string; sourceUrl: string }[] };

export const telAvivDayTripTours: Record<string, DayTripGroup> = {
  "jerusalem": {
    "name": "Jerusalem",
    "tours": [
      {
        "id": "daytrip-tlv-jerusalem-classic",
        "title": "Jerusalem Full-Day Tour from Tel Aviv",
        "description": "Old City, Mount of Olives and guided sightseeing with return transport.",
        "platform": "Viator",
        "duration": "10 hrs",
        "image": "/images/attractions/old-jerusalem-western-wall.webp",
        "alt": "Western Wall",
        "rating": {
          "value": 4.4,
          "count": 307
        },
        "price": {
          "amount": 95,
          "currency": "USD",
          "basis": "per_person"
        },
        "sourceUrl": "https://www.viator.com/tours/Tel-Aviv/Old-and-New-Jerusalem-Day-Trip-from-Tel-Aviv/d920-5209TEL211"
      },
      {
        "id": "daytrip-tlv-jerusalem-old-city",
        "title": "Jerusalem Old City Guided Day Tour",
        "description": "Guided walking tour and return transport from a central Tel Aviv meeting point.",
        "platform": "GetYourGuide",
        "duration": "7.5 hrs",
        "image": "/images/attractions/old-jerusalem-cardo.webp",
        "alt": "Historic Cardo",
        "rating": {
          "value": 4.7,
          "count": 64
        },
        "price": {
          "amount": 84,
          "currency": "USD",
          "basis": "per_person"
        },
        "sourceUrl": "https://www.getyourguide.com/tel-aviv-l487/jerusalem-guided-day-tour-from-tel-aviv-t148005/"
      },
      {
        "id": "daytrip-tlv-jerusalem-zion",
        "title": "Jerusalem Old City & Mount Zion",
        "description": "Guided visit to the Old City and Mount Zion with a later morning departure.",
        "platform": "Viator",
        "duration": "8–10 hrs",
        "image": "/images/jerusalem/mount-zion/zion-gate.webp",
        "alt": "Zion Gate",
        "rating": {
          "value": 4.9,
          "count": 12
        },
        "price": {
          "amount": 70,
          "currency": "USD",
          "basis": "per_person"
        },
        "sourceUrl": "https://www.viator.com/tours/Tel-Aviv/Jerusalem-Old-City-and-Mount-Zion-from-Tel-Aviv/d920-5209P124"
      }
    ],
    "searchLinks": [
      {
        "id": "daytrip-tlv-jerusalem-search-viator",
        "provider": "Viator",
        "sourceUrl": "https://www.viator.com/searchResults/all?text=Jerusalem%20from%20Tel%20Aviv"
      },
      {
        "id": "daytrip-tlv-jerusalem-search-gyg",
        "provider": "GetYourGuide",
        "sourceUrl": "https://www.getyourguide.com/s/?q=Jerusalem%20from%20Tel%20Aviv"
      }
    ]
  },
  "masada-dead-sea": {
    "name": "Masada and the Dead Sea",
    "tours": [
      {
        "id": "daytrip-tlv-masada-classic",
        "title": "Masada & Dead Sea Full-Day Tour",
        "description": "Guided visit to Masada and time to float in the Dead Sea.",
        "platform": "GetYourGuide",
        "duration": "10 hrs",
        "image": "/images/tours/masada-ruins.webp",
        "alt": "Masada ruins",
        "rating": {
          "value": 4.5,
          "count": 1550
        },
        "price": {
          "amount": 125,
          "currency": "USD",
          "basis": "per_person"
        },
        "sourceUrl": "https://www.getyourguide.com/tel-aviv-l487/masada-the-dead-sea-full-day-tour-from-tel-aviv-t21580/"
      },
      {
        "id": "daytrip-tlv-masada-ein-gedi",
        "title": "Masada, Ein Gedi & Dead Sea Day Trip",
        "description": "Visit the fortress, desert nature reserve and Dead Sea on a full-day excursion.",
        "platform": "GetYourGuide",
        "duration": "11 hrs",
        "image": "/images/day-trips/tel-aviv/masada.webp",
        "alt": "Masada above the Judean Desert",
        "rating": {
          "value": 4.7,
          "count": 117
        },
        "price": {
          "amount": 109,
          "currency": "USD",
          "basis": "per_person"
        },
        "sourceUrl": "https://www.getyourguide.com/tel-aviv-l487/masada-ein-gedi-and-dead-sea-day-trip-from-tel-aviv-t195356/"
      },
      {
        "id": "daytrip-tlv-masada-sunrise",
        "title": "Masada Sunrise, Ein Gedi & Dead Sea",
        "description": "Early departure for the sunrise hike, oasis visit and Dead Sea.",
        "platform": "Viator",
        "duration": "12 hrs",
        "image": "/images/attractions/dead-sea.webp",
        "alt": "Dead Sea waters",
        "rating": {
          "value": 4.2,
          "count": 118
        },
        "price": {
          "amount": 99,
          "currency": "USD",
          "basis": "per_person"
        },
        "sourceUrl": "https://www.viator.com/tours/Tel-Aviv/Masada-Sunrise-Ein-Gedi-Dead-Sea/d920-26254P4"
      }
    ],
    "searchLinks": [
      {
        "id": "daytrip-tlv-masada-dead-sea-search-viator",
        "provider": "Viator",
        "sourceUrl": "https://www.viator.com/searchResults/all?text=Masada%20and%20the%20Dead%20Sea%20from%20Tel%20Aviv"
      },
      {
        "id": "daytrip-tlv-masada-dead-sea-search-gyg",
        "provider": "GetYourGuide",
        "sourceUrl": "https://www.getyourguide.com/s/?q=Masada%20and%20the%20Dead%20Sea%20from%20Tel%20Aviv"
      }
    ]
  },
  "caesarea-haifa": {
    "name": "Caesarea and Haifa",
    "tours": [
      {
        "id": "daytrip-tlv-coast-highlights",
        "title": "Mediterranean Coast Full-Day Tour",
        "description": "See Caesarea, Haifa and Akko on a broader coastal itinerary.",
        "platform": "GetYourGuide",
        "duration": "10 hrs",
        "image": "/images/day-trips/tel-aviv/caesarea.webp",
        "alt": "Ancient Caesarea",
        "rating": {
          "value": 4.3,
          "count": 761
        },
        "price": {
          "amount": 95,
          "currency": "USD",
          "basis": "per_person"
        },
        "sourceUrl": "https://www.getyourguide.com/tel-aviv-l487/israel-s-mediterranean-coast-full-day-tour-from-tel-aviv-t22120/"
      },
      {
        "id": "daytrip-tlv-coast-small-group",
        "title": "Caesarea, Haifa & Acre Small-Group Tour",
        "description": "A small-group excursion to the archaeological park, Haifa and historic Acre.",
        "platform": "Viator",
        "duration": "10 hrs",
        "image": "/images/attractions/haifa-bahai-gardens.webp",
        "alt": "Bahá’í Gardens in Haifa",
        "rating": {
          "value": 5,
          "count": 8
        },
        "price": {
          "amount": 289,
          "currency": "USD",
          "basis": "per_person"
        },
        "sourceUrl": "https://www.viator.com/tours/Tel-Aviv/Caesarea-Haifa-and-Acre-Tiny-group-from-Tel-aviv/d920-58143P8"
      },
      {
        "id": "daytrip-tlv-coast-private",
        "title": "Private Caesarea & Northern Coast Tour",
        "description": "Private coastal sightseeing with Caesarea and other stops according to the tour itinerary.",
        "platform": "Viator",
        "duration": "6–7 hrs",
        "image": "/images/attractions/haifa-coast.webp",
        "alt": "Mediterranean coast near Haifa",
        "rating": {
          "value": 4.9,
          "count": 8
        },
        "price": {
          "amount": 1099,
          "currency": "USD",
          "basis": "per_group",
          "maxPartySize": 4
        },
        "sourceUrl": "https://www.viator.com/tours/Tel-Aviv/Coastline-tour-to-Caesarea-and-Zikhron-Yaakov/d920-30489P17"
      }
    ],
    "searchLinks": [
      {
        "id": "daytrip-tlv-caesarea-haifa-search-viator",
        "provider": "Viator",
        "sourceUrl": "https://www.viator.com/searchResults/all?text=Caesarea%20and%20Haifa%20from%20Tel%20Aviv"
      },
      {
        "id": "daytrip-tlv-caesarea-haifa-search-gyg",
        "provider": "GetYourGuide",
        "sourceUrl": "https://www.getyourguide.com/s/?q=Caesarea%20and%20Haifa%20from%20Tel%20Aviv"
      }
    ]
  },
  "nazareth-galilee": {
    "name": "Nazareth and the Sea of Galilee",
    "tours": [
      {
        "id": "daytrip-tlv-galilee-guided",
        "title": "Nazareth & Sea of Galilee Full-Day Tour",
        "description": "Visit Nazareth and biblical sites around the Sea of Galilee.",
        "platform": "GetYourGuide",
        "duration": "10 hrs",
        "image": "/images/attractions/nazareth-galilee.webp",
        "alt": "Nazareth and the Galilee",
        "rating": {
          "value": 4.4,
          "count": 836
        },
        "price": {
          "amount": 98,
          "currency": "USD",
          "basis": "per_person"
        },
        "sourceUrl": "https://www.getyourguide.com/tel-aviv-l487/jerusalem-nazareth-tiberias-and-sea-of-galilee-tour-t21581/"
      },
      {
        "id": "daytrip-tlv-galilee-lakeside",
        "title": "Highlights Around the Sea of Galilee",
        "description": "Full-day excursion to Nazareth and lakeside biblical landmarks.",
        "platform": "Viator",
        "duration": "12 hrs",
        "image": "/images/attractions/capernaum-synagogue.webp",
        "alt": "Ancient synagogue at Capernaum",
        "rating": {
          "value": 4.4,
          "count": 57
        },
        "price": {
          "amount": 99,
          "currency": "USD",
          "basis": "per_person"
        },
        "sourceUrl": "https://www.viator.com/tours/Tel-Aviv/Highlights-Around-the-Sea-of-Galilee-Tour/d920-26254P72"
      },
      {
        "id": "daytrip-tlv-galilee-private",
        "title": "Private Nazareth, Tiberias & Galilee Tour",
        "description": "A private excursion to Christian heritage sites with return from Tel Aviv.",
        "platform": "Viator",
        "duration": "10 hrs",
        "image": "/images/attractions/sea-of-galilee.webp",
        "alt": "Sea of Galilee",
        "rating": {
          "value": 4.5,
          "count": 25
        },
        "price": {
          "amount": 512.5,
          "currency": "USD",
          "basis": "per_person"
        },
        "sourceUrl": "https://www.viator.com/tours/Tel-Aviv/Private-Tour-Nazareth-Tiberias-and-Sea-of-Galilee-Day-Trip-from-Tel-Aviv/d920-5209PRVNAZAT"
      }
    ],
    "searchLinks": [
      {
        "id": "daytrip-tlv-nazareth-galilee-search-viator",
        "provider": "Viator",
        "sourceUrl": "https://www.viator.com/searchResults/all?text=Nazareth%20and%20the%20Sea%20of%20Galilee%20from%20Tel%20Aviv"
      },
      {
        "id": "daytrip-tlv-nazareth-galilee-search-gyg",
        "provider": "GetYourGuide",
        "sourceUrl": "https://www.getyourguide.com/s/?q=Nazareth%20and%20the%20Sea%20of%20Galilee%20from%20Tel%20Aviv"
      }
    ]
  },
  "akko-rosh-hanikra": {
    "name": "Akko and Rosh Hanikra",
    "tours": [
      {
        "id": "daytrip-tlv-acre-coast",
        "title": "Caesarea, Haifa, Acre & Rosh Hanikra",
        "description": "Visit historic Acre and Rosh Hanikra as part of a full northern coast tour.",
        "platform": "Viator",
        "duration": "10 hrs",
        "image": "/images/day-trips/tel-aviv/rosh.webp",
        "alt": "White cliffs at Rosh Hanikra",
        "rating": {
          "value": 4.4,
          "count": 409
        },
        "price": {
          "amount": 99,
          "currency": "USD",
          "basis": "per_person"
        },
        "sourceUrl": "https://www.viator.com/tours/Tel-Aviv/Caeserea-Rosh-Hanikra-and-Acre-Day-Trip-from-Tel-Aviv/d920-5209CAESER"
      },
      {
        "id": "daytrip-tlv-acre-private",
        "title": "Private Haifa, Acre & Rosh Hanikra Tour",
        "description": "Private northern coast tour with historic Acre and the sea caves.",
        "platform": "Viator",
        "duration": "8 hrs",
        "image": "/images/attractions/akko-knights-halls.webp",
        "alt": "Knights’ Halls in Acre",
        "rating": {
          "value": 5,
          "count": 5
        },
        "price": {
          "amount": 1199,
          "currency": "USD",
          "basis": "per_group",
          "maxPartySize": 4
        },
        "sourceUrl": "https://www.viator.com/tours/Tel-Aviv/To-the-North-of-Israel-Haifa-Acre-and-Rosh-Ha-Nikra-Private-Tour/d920-30489P16"
      },
      {
        "id": "daytrip-tlv-acre-private-full",
        "title": "Private Caesarea, Haifa, Akko & Rosh Hanikra",
        "description": "A private full-day itinerary combining four northern coastal destinations.",
        "platform": "Viator",
        "duration": "8–10 hrs",
        "image": "/images/attractions/rosh-hanikra-cliffs.webp",
        "alt": "Rosh Hanikra cliffs",
        "rating": {
          "value": 5,
          "count": 9
        },
        "price": {
          "amount": 1450,
          "currency": "USD",
          "basis": "per_group",
          "maxPartySize": 7
        },
        "sourceUrl": "https://www.viator.com/tours/Haifa/Caesarea-Haifa-Akko-and-Rosh-Hanikra-Private-Tour-from-Tel-Aviv/d4472-368992P3"
      }
    ],
    "searchLinks": [
      {
        "id": "daytrip-tlv-akko-rosh-hanikra-search-viator",
        "provider": "Viator",
        "sourceUrl": "https://www.viator.com/searchResults/all?text=Akko%20and%20Rosh%20Hanikra%20from%20Tel%20Aviv"
      },
      {
        "id": "daytrip-tlv-akko-rosh-hanikra-search-gyg",
        "provider": "GetYourGuide",
        "sourceUrl": "https://www.getyourguide.com/s/?q=Akko%20and%20Rosh%20Hanikra%20from%20Tel%20Aviv"
      }
    ]
  }
};
