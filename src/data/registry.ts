import { regionalToursListings, regionalToursCheckDate } from "@/data/regionalToursListings";
import { desertToursListings, desertToursCheckDate } from "@/data/desertToursListings";
import { telAvivListings, telAvivCheckDate } from "@/data/telAvivListings";
import { jerusalemListings, jerusalemCheckDate } from "@/data/jerusalemListings";
import { eilatHotelFacts } from "@/data/eilatHotelFacts";
import { HOTEL_BOOKING_LABEL } from "@/lib/hotel-booking-cta";
import { isPublisherUrl } from "@/data/site-identity";
import { eilatBrowse, eilatHotelData } from "@/data/eilatHotelData";
import { airportTransferContact, PRIVATE_DRIVER_CHECK_DATE } from "@/data/transport-basics";
import airportFares from "../../admin-app/private/src/airport-fares.json";
export {
  airportTransferRates,
  airportTransferContact,
  PRIVATE_DRIVER_CHECK_DATE,
  privateDriverServices,
  privateDriverContact,
  type AirportTransferRate,
  type PrivateDriverServiceId,
} from "@/data/transport-basics";
export { formatCheckDate } from "@/data/check-date";
import { referenceFxSource } from "@/data/reference-fx";
export { mosheBarakAuthor, isPublisherUrl, type AuthorProfile } from "@/data/site-identity";
export {
  referenceFxSource,
  referenceFxConfig,
  initialReferenceFx,
  type ExchangeRateSnapshot,
  type ForeignDisplayCurrency,
} from "@/data/reference-fx";
export { travelGuidePaths, type TravelGuideId } from "@/data/travel-guide-paths";
/**
 * Typed content registry. Every record here is shaped like a future database row
 * so it can be swapped for DB-backed queries without changing page components.
 */
import type { TourProduct, TourBookingOffer } from "@/data/tourTypes";
import { carRentalSources } from "@/data/carRentalGuide";
import { migrationSources } from "@/data/guideMigrationSources";
import { neighborhoodHotelAdditions, neighborhoodHotelSources } from "@/data/neighborhoodHotels";
import kiwitaxiLogo from "@/assets/providers/kiwitaxi.svg";
import welcomePickupsLogo from "@/assets/providers/welcome-pickups.svg";
import intuiLogo from "@/assets/providers/intui.webp";
import gettransferLogo from "@/assets/providers/gettransfer.svg";
import { DISCOVERCARS_ISRAEL_AFFILIATE_URL } from "@/lib/car-rental-affiliate";

export type ISODate = string; // YYYY-MM-DD

export interface SourceReference {
  id: string;
  title: string;
  publisher: string;
  url: string;
  checkedAt: ISODate | null; // null = linked but not fact-checked
  note: string;
}

/** The actual company performing the service (e.g. a driver business). */
export interface Operator {
  id: string;
  name: string;
  kind: "local_operator" | "authorized_taxi_system" | "tour_operator" | "official_site";
  disclosure?: string;
}

export type PartnerCapability =
  "editorial_only" | "affiliate_link" | "widget" | "content_api" | "live_quote_api";

/** A platform that sells/brokers services from many operators. */
export interface BookingPartner {
  id: string;
  name: string;
  capability: PartnerCapability;
  homepage: string;
  logo?: {
    src: string;
    width: number;
    height: number;
    sourceUrl: string;
    checkedAt: ISODate;
  };
}

export type PriceBasis = "per_vehicle" | "per_person" | "metered" | "unknown";

export interface IndicativePrice {
  kind: "published_starting_rate";
  currency: "ILS";
  amount: number;
  basis: PriceBasis;
  maxPartySize: number;
  conditions: string;
  sourceId: string;
}

export type OfferCategory = "prebooked" | "on_arrival";

/**
 * How a traveler continues with an offer.
 * - live_quote: a configured API returned a price for the traveler's exact context (none configured yet).
 * - provider_redirect: regular link to the provider's own site; traveler enters details there.
 * - provider_inquiry: traveler requests a quote / contacts the provider through a service page.
 * - official_info: official information / reservation page (e.g. national parks, airport authority).
 */
export type BookingMode = "live_quote" | "provider_redirect" | "provider_inquiry" | "official_info";

export interface Offer {
  id: string;
  productId: string;
  routeId: string;
  category: OfferCategory;
  mode: BookingMode;
  operatorId?: string;
  partnerId?: string;
  label: string;
  typeLabel: string;
  summary: string;
  priceLabel: string;
  price?: IndicativePrice;
  maxPassengersKnown: number | null; // null = confirm with provider
  ctaLabel: string;
  url: string;
  isAffiliate: boolean;
  isInformational: boolean;
  confirmOnOffer: string[];
  sourceIds: string[];
}

export interface RouteRecord {
  id: string;
  path: string;
  origin: { code: string; name: string };
  destination: { name: string };
  status: "draft" | "review" | "published";
}

export const INFO_CHECK_DATE: ISODate = "2026-10-16";
export const JERUSALEM_STAY_REVIEW_DATE: ISODate = "2026-10-17";
export const TELAVIV_STAY_REVIEW_DATE: ISODate = "2026-10-17";
export const DEAD_SEA_STAY_REVIEW_DATE: ISODate = "2026-10-17";
export const TIBERIAS_STAY_REVIEW_DATE: ISODate = "2026-10-17";
export const HAIFA_STAY_REVIEW_DATE: ISODate = "2026-10-17";
export const AIRPORT_TRANSFER_CHECK_DATE: ISODate = "2026-10-17";
export const TRAVEL_GUIDE_CHECK_DATE: ISODate = "2026-10-17";
export const SHORE_EXCURSION_CHECK_DATE: ISODate = "2026-10-21";

const travelGuideSources: SourceReference[] = [
  {
    id: "guide-shabbat-tourism-transport",
    title: "Shabbat and the Israeli working week",
    publisher: "Tel Aviv-Yafo Municipality",
    url: "https://www.tel-aviv.gov.il/en/WorkAndStudy/Pages/BusinessCultureinIsrael.aspx",
    checkedAt: "2026-12-20",
    note: "English overview of the Israeli working week, Shabbat and weekend transport interruptions.",
  },
  {
    id: "guide-shabbat-times",
    title: "Shabbat calendar by city",
    publisher: "Hebcal",
    url: "https://www.hebcal.com/shabbat?city=IL-Jerusalem",
    checkedAt: "2026-12-20",
    note: "City-specific candle-lighting and Havdalah times, with an annual calendar option.",
  },
  {
    id: "guide-shabbat-flight-board",
    title: "Ben Gurion Airport flight board",
    publisher: "Israel Airports Authority",
    url: "https://www.iaa.gov.il/en/airports/ben-gurion/flight-board",
    checkedAt: "2026-12-20",
    note: "Official arrival and departure information; confirm schedules with the airline.",
  },
  {
    id: "guide-shabbat-banking",
    title: "Banking office opening days",
    publisher: "Bank of Israel",
    url: "https://www.boi.org.il/media/dezcy213/401_et.pdf",
    checkedAt: "2026-12-20",
    note: "Official banking office opening-day rules.",
  },
  {
    id: "guide-shabbat-emergency",
    title: "Emergency information for tourists in Israel",
    publisher: "Israel Ministry of Tourism",
    url: "https://www.gov.il/BlobFolder/generalpage/emergency-information-for-tourists-in-israel/en/emergency-information-for-tourists-in-israel-new.pdf",
    checkedAt: "2026-12-20",
    note: "Official emergency contact numbers and tourist assistance.",
  },
  {
    id: "guide-shabbat-independence-day",
    title: "Memorial Day and Independence Day transport updates",
    publisher: "Moovit",
    url: "https://updates.moovit.com/atzmaut-zicaron-2026-eng/?filter=en",
    checkedAt: "2026-12-20",
    note: "Example of modified transport schedules for national events in 2026; verify the dates of future travel.",
  },
  {
    id: "guide-shabbat-route-planner",
    title: "Public transport journey planner",
    publisher: "National Public Transportation Authority",
    url: "https://bus.gov.il/en/home",
    checkedAt: "2026-12-20",
    note: "Check date-specific timetables, departures and arrivals.",
  },
  {
    id: "guide-shabbat-east-jerusalem",
    title: "Mount of Olives bus route 275 schedule",
    publisher: "Mount of Olives Bus Company",
    url: "https://mountofolivesbus.com/he/%D7%9C%D7%95%D7%97-%D7%96%D7%9E%D7%A0%D7%99%D7%9D-275/",
    checkedAt: "2026-12-20",
    note: "Operator timetable includes Saturday departures.",
  },
  {
    id: "guide-shabbat-national-parks",
    title: "National parks and nature reserves",
    publisher: "Israel Nature and Parks Authority",
    url: "https://en.parks.org.il/",
    checkedAt: "2026-12-20",
    note: "Official visitor information, opening hours, closures and reservations.",
  },
  {
    id: "guide-shabbat-pharmacies",
    title: "On-duty pharmacy schedules",
    publisher: "Tel Aviv-Yafo Municipality",
    url: "https://www.tel-aviv.gov.il/Residents/HealthAndSocial/Pages/Pharmacies.aspx",
    checkedAt: "2026-12-20",
    note: "Municipal information on open pharmacies and duty arrangements.",
  },
  {
    id: "guide-shabbat-jewish-holidays",
    title: "Employment guide: weekly rest and holiday days",
    publisher: "Government of Israel",
    url: "https://www.gov.il/BlobFolder/generalpage/employment_guides/en/employment_en.pdf",
    checkedAt: "2026-12-20",
    note: "Official list of Jewish holidays and intermediate festival days.",
  },
  {
    id: "guide-shabbat-rail-holidays",
    title: "Train schedules on holidays and special dates",
    publisher: "Israel Railways",
    url: "https://rail.co.il/?lan=he&page=holidays-information",
    checkedAt: "2026-12-20",
    note: "Operator guidance on holiday eves and restarting service.",
  },
  {
    id: "guide-shabbat-yom-kippur",
    title: "Safe Yom Kippur",
    publisher: "Israel Ministry of Health",
    url: "https://me.health.gov.il/en/parenting/raising-children/safe-environment/safety-during-the-holidays/safety-during-yom-kippur/",
    checkedAt: "2026-12-20",
    note: "Explains the convention of avoiding motorized travel and pedestrian/cyclist activity.",
  },
  {
    id: "guide-shabbat-aviation",
    title: "Aeronautical information publication: special-day restrictions",
    publisher: "Civil Aviation Authority of Israel",
    url: "https://www.gov.il/BlobFolder/guide/aip/he/%D7%90%27-01.pdf",
    checkedAt: "2026-12-20",
    note: "Official airspace closure guidance for Yom Kippur.",
  },
  ...(
    [
      [
        "taxi-fares-2026",
        "Taxi fares for 2026: official amendment and temporary rates",
        "Israel Ministry of Transport",
        "https://www.gov.il/BlobFolder/policy/taxi-rate-2026/he/taxi-rate-26.pdf",
        "Official government regulated taxi rates, published March 30, 2026. Interim schedule April 1, 2026–March 31, 2027 unless amended. Amounts stated before VAT.",
      ],
      [
        "taxi-tariff-hours",
        "Approved A/B/C taxi tariff periods",
        "Israel Ministry of Transport — Price Committee",
        "https://www.gov.il/blobFolder/dynamiccollectorresultitem/Decision_14032018/he/decision_and_directives_Decision_14032018.pdf",
        "Official tariff-period framework: Sunday–Wednesday, Thursday, Friday/holiday eve, and Saturday/recognized holidays. Confirm later amendments if any.",
      ],
      [
        "taxi-passenger-rights",
        "Taxi driver and passenger rights",
        "Israel Ministry of Transport",
        "https://www.gov.il/he/pages/rights_and_obligations_of_a_taxi_driver",
        "Official guidance on regulated licensed taxi service and passenger rights. Conditions may change.",
      ],
      [
        "taxi-complaints",
        "Complaints about public transportation, including taxis",
        "Israel Ministry of Transport",
        "https://www.gov.il/en/service/complaint_about_conduct_in_public_transportation",
        "Formal public transport complaints process, evidence and submission rules.",
      ],
      [
        "guide-iaa-terminal-2026",
        "Terminal 1 and Terminal 3 flight operations update, June 2026",
        "Israel Airports Authority",
        "https://www.iaa.gov.il/en/airports/ben-gurion/notifications-and-updates/",
        "IAA notice dated June 24, 2026: Terminal 1 reopened for domestic arrivals. International arriving flights continue to Terminal 3, although international departures may use either terminal. Check for later operational changes.",
      ],
      [
        "guide-blue-entry-card",
        "Blue entry card issued at passport control",
        "Population and Immigration Authority — Ben Gurion Airport",
        "https://www.iaa.gov.il/en/companies/government-offices/population-and-immigration-authority-%D7%A8%D7%A9%D7%95%D7%AA-%D7%94%D7%90%D7%95%D7%9B%D7%9C%D7%95%D7%A1%D7%99%D7%9F-%D7%95%D7%94%D7%94%D7%92%D7%99%D7%A8%D7%94/",
        "The airport immigration office describes blue entry cards and their use when tourists request VAT refunds upon departure.",
      ],
      [
        "guide-iaa-shuttle",
        "Free Terminal 1–Terminal 3 shuttle stops and frequency",
        "Israel Airports Authority",
        "https://www.iaa.gov.il/en/airports/ben-gurion/directions/directions-list/",
        "IAA lists the inter-terminal shuttle as approximately every 15 minutes, 24/7, Terminal 3 Level G Gate 01 and Terminal 1 opposite Gate 4. Timings are indicative.",
      ],
      [
        "guide-customs-tourists",
        "Customs guidance for tourists and foreign residents",
        "Israel Tax Authority",
        "https://www.gov.il/en/pages/guide-tourist-customs?chapterIndex=1",
        "Official guide updated July 2026 describes red and green customs lanes, declarations and restricted goods. When in doubt, use the red declaration channel.",
      ],
      [
        "guide-iaa-arrival-services",
        "Terminal 3 services and facilities",
        "Israel Airports Authority",
        "https://www.iaa.gov.il/en/airports/ben-gurion/terminal3sevices/",
        "Terminal services including ATMs, paid luggage porter assistance and other facilities. Individual locations and opening times can change.",
      ],
      [
        "guide-iaa-accessibility",
        "Accessible services at Ben Gurion Airport",
        "Israel Airports Authority",
        "https://www.iaa.gov.il/en/airports/ben-gurion/accessibility/",
        "Airport accessibility and accessible internal shuttle information. Airlines and ground handlers organize arriving passenger assistance.",
      ],
      [
        "guide-accessible-airport",
        "Accessible taxis at Terminal 3",
        "Access Israel",
        "https://aisrael.org/wp-content/uploads/2026/02/Neg.-Terminal-A5-12_25-Eng-1.pdf",
        "English Terminal 3 accessibility guide: ramp-equipped taxi requests through Gett, kiosks or dispatcher.",
      ],
      [
        "guide-gett",
        "Airport taxi pickup and payment instructions",
        "Gett",
        "https://www.gett.com/il/airport-en/",
        "Official on-demand code/queue process, Terminal 3 Exit 03 and the separate scheduled-ride pickup at Level 2, Exit 23. Check the actual booking instructions before travelling.",
      ],
      [
        "guide-iaa",
        "Airport ground transportation",
        "Israel Airports Authority",
        "https://www.iaa.gov.il/en/airports/ben-gurion/directions/directions-list/",
        "Official train, bus, airport shuttle and taxi information. The internal airport shuttle is not an airport-to-city sherut.",
      ],
      [
        "guide-lost-property",
        "Lost property and baggage contacts",
        "Israel Airports Authority",
        "https://www.iaa.gov.il/en/airports/ben-gurion/lost-found/",
        "Use the airline or its handler for checked-baggage issues and the airport's instructions for items lost elsewhere in the terminal.",
      ],
      [
        "guide-telaviv-transit",
        "Public transport and weekend services",
        "Tel Aviv-Yafo Municipality",
        "https://www.tel-aviv.gov.il/en/Live/Transportation/Pages/PublicTransportaiton.aspx",
        "Municipal information on Rav-Kav and the free weekend network. Routes and operating hours must be checked for the travel date.",
      ],
      [
        "guide-red-line",
        "Tel Aviv light rail",
        "Tel Aviv-Yafo Municipality",
        "https://www.tel-aviv.gov.il/en/Live/Transportation/Pages/lightrail.aspx",
        "The operating Red Line is distinguished from future lines. Use the operator's current map and timetable rather than a future-network map.",
      ],
      [
        "guide-esim-airalo",
        "Israel eSIM plans and setup",
        "Airalo",
        "https://www.airalo.com/israel-esim",
        "Published Israel plans and installation guidance. Check the exact package for data, validity, voice/text inclusions and activation conditions. No local speed test was performed.",
      ],
      [
        "guide-esim-saily",
        "Israel plans, hotspot and optional calling",
        "Saily",
        "https://saily.com/esim-israel/",
        "Israel data packages and optional US phone-number/call/text products. Publisher-observed USD unlimited prices on 26 November 2026: 7 days ($26.99), 15 days ($48.99), 30 days ($71.99). For an Israeli number, choose a service that explicitly includes one.",
      ],
      [
        "guide-esim-yesim",
        "Israel fixed and unlimited plans",
        "Yesim",
        "https://yesim.app/country/israel/",
        "Israel packages include fixed and unlimited options. The provider explains fair-use speed limitations. Unlimited does not guarantee continuous maximum speed.",
      ],
      [
        "guide-esim-gigsky",
        "Israel mobile-data plans",
        "GigSky",
        "https://www.gigsky.com/country/esim-in-israel",
        "Israel fixed-data and unlimited plans. Publisher-observed USD prices on 26 November 2026 include unlimited plans for 7 days ($18.79), 15 days ($33.99) and 30 days ($49.99).",
      ],
      [
        "guide-esim-drimsim",
        "Israel pay-as-you-use SIM and eSIM",
        "Drimsim",
        "https://drimsim.com/en/country/israel",
        "The country page lists usage-based data for physical SIM and eSIM. Compare the current per-unit rate and any setup or balance terms with a fixed package.",
      ],
    ] as const
  ).map(([id, title, publisher, url, note]): SourceReference => ({
    id,
    title,
    publisher,
    url,
    note,
    checkedAt: id.startsWith("guide-esim-") ? "2026-11-26" : TRAVEL_GUIDE_CHECK_DATE,
  })),
  {
    id: "guide-esim-saily-usd-price-nov26",
    title: "Saily Israel plans priced in USD, including 5GB / 30 days",
    publisher: "Saily",
    url: "https://saily.com/es-419/esim-israel/",
    checkedAt: "2026-11-26",
    note: "Published USD fixed data packages, corroborated by November price listings: 1GB/7 days $3.99, 3GB/30 days $5.99, 5GB/30 days $7.99, 10GB/30 days $11.99, 20GB/30 days $16.99.",
  },
  {
    id: "guide-esim-airalo-fixed",
    publisher: "Airalo",
    title: "Israel fixed-data packages",
    url: "https://www.airalo.com/israel-esim/annatel-3days-1gb",
    checkedAt: "2026-11-26",
    note: "USD fixed-data packages grouped by actual validity, including 50GB/30 days.",
  },
  {
    id: "guide-esim-airalo-mena",
    publisher: "Airalo",
    title: "Middle East and North Africa 5GB plan",
    url: "https://www.airalo.com/middle-east-and-north-africa-esim/mena-30days-5gb",
    checkedAt: "2026-11-26",
    note: "5GB/30 days at USD 18. Check included countries.",
  },
  {
    id: "guide-esim-airalo-fup",
    publisher: "Airalo",
    title: "Unlimited data fair-use policy",
    url: "https://www.airalo.com/m/resources/unlimited-data-plans-fair-use-policy",
    checkedAt: "2026-11-26",
    note: "Published daily speed threshold.",
  },
  {
    id: "guide-esim-saily-fup",
    publisher: "Saily",
    title: "Data allowances and speed limits",
    url: "https://support.saily.com/hc/en-us/articles/31092295169948-How-Saily-data-plans-work-total-vs-daily-data-Unlimited-plans-and-speed-limits",
    checkedAt: "2026-11-26",
    note: "Unlimited high-speed allowance depends on destination.",
  },
  {
    id: "guide-esim-gigsky-fup",
    publisher: "GigSky",
    title: "Unlimited plan fair-use FAQ",
    url: "https://support.gigsky.com/en/articles/16411928-unlimited-data-plans-faqs",
    checkedAt: "2026-11-26",
    note: "Daily 3.5GB high-speed allowance and reset.",
  },
  {
    id: "guide-esim-gigsky-activation",
    publisher: "GigSky",
    title: "Plan activation",
    url: "https://support.gigsky.com/en/articles/16388971-purchase-faqs",
    checkedAt: "2026-11-26",
    note: "Activation on connection to a covered network.",
  },
  {
    id: "guide-esim-yesim-15",
    publisher: "Yesim",
    title: "Israel unlimited 15-day plan",
    url: "https://yesim.app/country/israel/15days-unlimited-esim-data-plan/",
    checkedAt: "2026-11-26",
    note: "EUR 35.00 in the observed currency view.",
  },
  {
    id: "guide-esim-yesim-7",
    publisher: "Yesim",
    title: "Israel unlimited 7-day plan",
    url: "https://yesim.app/country/israel/7days-unlimited-esim-data-plan/",
    checkedAt: "2026-11-26",
    note: "EUR 21.70 in the observed currency view.",
  },
  {
    id: "guide-esim-yesim-30",
    publisher: "Yesim",
    title: "Israel unlimited 30-day plan",
    url: "https://yesim.app/country/israel/30days-unlimited-esim-data-plan/",
    checkedAt: "2026-11-26",
    note: "EUR 55.00 in the observed currency view.",
  },
  {
    id: "guide-esim-gigsky-price-nov26",
    title: "GigSky 5GB / 30 days, November 2026 listed price",
    publisher: "BetterSIM (independent eSIM comparison)",
    url: "https://www.bettersim.com/esim-destinations/israel",
    checkedAt: "2026-11-15",
    note: "Historical comparison price of $20.99, superseded by the publisher’s 26 November observation of $16.79 promotional price.",
  },
  {
    id: "guide-uber-availability",
    title: "Uber Israel availability",
    publisher: "Uber",
    url: "https://www.uber.com/il/en/",
    checkedAt: "2026-11-11",
    note: "Uber's official Israel page shows passenger rides unavailable. An app download is not an operating service.",
  },
  {
    id: "guide-lyft-cities",
    title: "Lyft supported rider cities",
    publisher: "Lyft",
    url: "https://www.lyft.com/rider/cities",
    checkedAt: "2026-11-11",
    note: "Lyft's listed rider cities are in the US and Canada, not Israel.",
  },
  {
    id: "guide-ridesharing-bill-2026",
    title: "Ride-sharing bill: first reading March 2026",
    publisher: "Knesset",
    url: "https://main.knesset.gov.il/News/PressReleases/pages/press24032026p.aspx",
    checkedAt: "2026-11-11",
    note: "Knesset report confirms the March 24, 2026 first reading and referral to committee, not final enactment or a commercial launch.",
  },
  {
    id: "guide-sherut-regulation",
    title: "Shared taxis and licensed taxi services in Israel",
    publisher: "National Public Transportation Authority / Ministry of Transport",
    url: "https://www.gov.il/he/pages/taxi_driver_and_passenger_information",
    checkedAt: "2026-11-11",
    note: "Official overview distinguishes regular licensed taxis from route-based monit sherut. This background source does not confirm live routes or that any historical airport service currently operates.",
  },
  {
    id: "guide-entry",
    title: "Official Israel entry and ETA-IL portal",
    publisher: "Population and Immigration Authority",
    url: "https://israel-entry.piba.gov.il/",
    checkedAt: null,
    note: "Official portal for passport-specific entry eligibility and ETA-IL applications. The published ETA-IL application fee is ₪25 as checked in November 2026. Approval does not guarantee admission at the border.",
  },
  {
    id: "guide-tourist-emergency",
    title: "Emergency Information for Tourists in Israel",
    publisher: "Israel Ministry of Tourism",
    url: "https://www.gov.il/BlobFolder/generalpage/emergency-information-for-tourists-in-israel/en/emergency-information-for-tourists-in-israel-new.pdf",
    checkedAt: null,
    note: "Official emergency instructions and tourist assistance information; consult for current conditions.",
  },
  {
    id: "guide-homefront-emergency",
    title: "Home Front Command emergency instructions",
    publisher: "Israel Home Front Command",
    url: "https://www.oref.org.il/eng",
    checkedAt: null,
    note: "Current location-specific safety guidance should be checked directly.",
  },
  {
    id: "guide-public-transport-payments",
    title: "Payment and validation in public transport",
    publisher: "National Public Transportation Authority",
    url: "https://bus.gov.il/en/home",
    checkedAt: TRAVEL_GUIDE_CHECK_DATE,
    note: "Rav-Kav cards and supported payment apps are primary payment/validation methods. Cash cannot be paid on-board for ordinary bus travel; credit-card tap is supported only on selected lines. Check the trip, operator and validation rules.",
  },
  {
    id: "guide-select-card-payment",
    title: "Credit card payment on selected public transport lines",
    publisher: "National Public Transportation Authority",
    url: "https://bus.gov.il/en/home",
    checkedAt: TRAVEL_GUIDE_CHECK_DATE,
    note: "Credit card and contactless wallet boarding are supported on selected operators/areas; single journey only, without ordinary transfer benefits or combined light rail ticketing. It is not nationwide tap-to-pay.",
  },
  {
    id: "guide-redline-tickets",
    title: "Tel Aviv light rail ticketing and validation",
    publisher: "NTA Metropolitan Mass Transit System",
    url: "https://www.nta.co.il/en/buying-tickets-and-validation-machines/",
    checkedAt: TRAVEL_GUIDE_CHECK_DATE,
    note: "Official Red Line operator describes Rav-Kav and approved app validation. Passengers must validate before boarding and cannot buy tickets aboard the train.",
  },
  {
    id: "guide-tlv-jerusalem-rail-upgrade",
    title: "High-speed Jerusalem rail service upgrade",
    publisher: "Israel Railways",
    url: "https://rail.co.il/?lan=en&page=navon-291126",
    checkedAt: "2026-12-21",
    note: "Service update effective November 29, 2026, increasing peak-hour frequency to three trains hourly. Check specific trains in the timetable.",
  },
  {
    id: "guide-tlv-jerusalem-bus-routes",
    title: "Travel from Tel Aviv to Jerusalem",
    publisher: "Tel Aviv municipality",
    url: "https://visit.tel-aviv.gov.il/move/jerusalem",
    checkedAt: "2026-12-21",
    note: "Confirms usual departure terminals and main 405/480 route numbers. Fares and hours on this page are older; verify using the national fare chart and current operator planner.",
  },
  {
    id: "guide-tlv-jerusalem-old-city-access",
    title: "Getting to the Old City",
    publisher: "iTravelJerusalem",
    url: "https://www.itraveljerusalem.com/article/getting-to-the-old-city",
    checkedAt: "2026-12-21",
    note: "Visitor access to the Old City, gates, daytime vehicle restrictions and nearby parking.",
  },
  {
    id: "guide-tlv-jerusalem-temple-mount",
    title: "Temple Mount visitor information",
    publisher: "iTravelJerusalem",
    url: "https://www.itraveljerusalem.com/en/attraction/temple-mount",
    checkedAt: "2026-12-21",
    note: "Visitor access, designated opening windows and security procedures.",
  },
  {
    id: "guide-tlv-jerusalem-yad-vashem",
    title: "Yad Vashem visitor reservations",
    publisher: "Yad Vashem",
    url: "https://online-reservations.yadvashem.org/en/reservations",
    checkedAt: "2026-12-21",
    note: "Official reservation service for individual visitors and groups.",
  },
  {
    id: "guide-tlv-jerusalem-travel-advice",
    title: "Israel travel advice",
    publisher: "UK Foreign, Commonwealth & Development Office",
    url: "https://www.gov.uk/foreign-travel-advice/israel",
    checkedAt: "2026-12-21",
    note: "Check current official national travel advice and restrictions for the travel date.",
  },
  {
    id: "guide-tlv-deadsea-421",
    title: "Egged reserved-seat routes 421 and 444",
    publisher: "Egged",
    url: "https://www.egged.co.il/en/information-for-passengers/tickets-information",
    checkedAt: "2026-12-17",
    note: "Official route list, stops and seat-reservation guidance; confirm dates and fares with the operator.",
  },
  {
    id: "guide-tlv-deadsea-fares",
    title: "Public transport distance-based fare bands",
    publisher: "Ministry of Transport",
    url: "https://www.gov.il/he/pages/prices_update_2025",
    checkedAt: "2026-12-17",
    note: "Published adult fare bands; exact origin-to-destination fare requires the operator's planner.",
  },
  {
    id: "guide-tlv-deadsea-frequency",
    title: "Egged 421 timetable and seat reservations",
    publisher: "Egged",
    url: "https://reserved-seats.egged.co.il/",
    checkedAt: "2026-12-17",
    note: "Typical departure pattern reported from the operator's booking system; confirm current departures and return seats for your date.",
  },
  {
    id: "guide-tlv-deadsea-fuel",
    title: "Official fuel prices",
    publisher: "Ministry of Energy and Infrastructure",
    url: "https://www.gov.il/en/pages/fuel_prices_xls",
    checkedAt: "2026-12-17",
    note: "December 2026 self-service petrol price: ₪7.61 per litre. Round-trip fuel estimates assume an ordinary petrol car.",
  },
  {
    id: "guide-tlv-deadsea-taxi",
    title: "Regulated taxi tariffs effective April 2026",
    publisher: "Ministry of Transport",
    url: "https://www.gov.il/he/pages/taxi-rate-2026",
    checkedAt: "2026-12-17",
    note: "Official meter tariff order; example journey estimates are not fixed quotes.",
  },
  {
    id: "guide-bus-planner",
    title: "National public-transport journey planner",
    publisher: "National Public Transportation Authority",
    url: "https://bus.gov.il/en/home",
    checkedAt: null,
    note: "Official journey planner for bus routes, departure times and fares on your travel date.",
  },
  {
    id: "guide-egged-card-payment-2026",
    title: "Contactless bank-card validation on Egged buses",
    publisher: "Egged",
    url: "https://www.egged.co.il/en/information-for-passengers/rav-kav-and-payment-apps",
    checkedAt: "2026-11-12",
    note: "Operator guidance lists Eilat, Jerusalem and Haifa metro rollout in January 2026, accepted international Visa/Mastercard and full-fare single journeys without passenger-profile discounts. This is not a nationwide or all-operator payment method.",
  },
  {
    id: "guide-ravkav-2026",
    title: "Public transport tickets, Rav-Kav cards and discounts",
    publisher: "Israel Ministry of Transport",
    url: "https://www.gov.il/he/pages/tickets_and_discounts",
    checkedAt: "2026-11-12",
    note: "Official fare types and differences between personal, semi-anonymous and anonymous Rav-Kav. Exact products and fares depend on date, mode and distance.",
  },
  {
    id: "guide-ravkav-visitor",
    title: "Rav-Kav basics, where to load and visitor travel",
    publisher: "Rav-Kav Online",
    url: "https://ravkavonline.co.il/en/public-transport-in-israel",
    checkedAt: "2026-11-12",
    note: "English guide to buying and loading a Rav-Kav card. Check the available options and fares for your journey.",
  },
  {
    id: "guide-train-nov-2026",
    title: "New national train timetable starting 14 November 2026",
    publisher: "Israel Railways",
    url: "https://rail.co.il/?lan=en&page=new-schedule-141126",
    checkedAt: "2026-11-12",
    note: "Official notice of additional through services and station changes from the stated date. It does not replace the journey planner for a specific service.",
  },
  {
    id: "guide-jerusalem-train-voucher",
    title: "Free personal train vouchers on the Jerusalem line",
    publisher: "Israel Railways",
    url: "https://rail.co.il/?lan=en&page=vouchers-jerusalem",
    checkedAt: "2026-11-12",
    note: "August 19, 2026 notice describes one free advance voucher per passenger for the selected Jerusalem train, in addition to the train ticket. Reconfirm applicability before travel.",
  },
  {
    id: "guide-egged-accessibility",
    title: "Bus accessibility and advance reservation requirements",
    publisher: "Egged",
    url: "https://www.egged.co.il/en/accessibility-statement",
    checkedAt: "2026-11-12",
    note: "Urban buses and a limited number of accessible intercity buses differ; wheelchair spaces on participating intercity services generally require advance booking.",
  },
  {
    id: "guide-egged-seat-reservations",
    title: "Advance seat reservations on selected intercity routes",
    publisher: "Egged",
    url: "https://www.egged.co.il/en/information-for-passengers/tickets-information",
    checkedAt: "2026-11-12",
    note: "Some long-distance routes require or allow seat reservation; verify availability on the selected service and departure.",
  },
  {
    id: "guide-rental-territory",
    title: "Rental vehicle territorial restrictions",
    publisher: "Hertz Israel",
    url: "https://www.hertz.co.il/en/GoodToKnow/IsraelContract/",
    checkedAt: "2026-11-12",
    note: "Example rental contract explicitly prohibits entering Area A. Other operators and policies may differ; read the actual signed contract and insurance terms.",
  },
  {
    id: "guide-haifa-metronit",
    title: "Metronit routes and timetables",
    publisher: "Superbus",
    url: "https://metronit.co.il/",
    checkedAt: "2026-12-17",
    note: "Check the operator for current fares, hours and service notices.",
  },
  {
    id: "guide-haifa-carmelit-hours",
    title: "Carmelit stations, operating hours and tickets",
    publisher: "Carmelit Haifa",
    url: "https://www.carmelithaifa.com/carmelit-haifa/timetables-tickets/",
    checkedAt: "2026-12-17",
    note: "Check the operator for current fares, hours and service notices.",
  },
  {
    id: "guide-haifa-rakavlit",
    title: "Rakavlit stations and service information",
    publisher: "Cable Express",
    url: "https://cableexpress.co/",
    checkedAt: "2026-12-17",
    note: "Check the operator for current fares, hours and service notices.",
  },
  {
    id: "guide-haifa-tourist-cable-car",
    title: "Bat Galim tourist cable car",
    publisher: "Haifa Cable Car",
    url: "https://cablecar-haifa.co.il/",
    checkedAt: "2026-12-17",
    note: "Check the operator for current fares, hours and service notices.",
  },
  {
    id: "guide-haifa-carmelit",
    title: "Haifa Carmelit underground funicular",
    publisher: "Haifa Municipality",
    url: "https://www.haifa.muni.il/city-and-muni/municipal-corporations/carmelit/",
    checkedAt: "2026-11-12",
    note: "Official municipal guide to six stations connecting the Lower City and Carmel Center. Do not rely on old price or service hours.",
  },
  {
    id: "guide-dan-bank-card-2026",
    title: "Dan contactless Visa/Mastercard payment and transfer restrictions",
    publisher: "Dan Public Transport",
    url: "https://www.dan.co.il/faq/credit-card-ride-validation",
    checkedAt: "2026-11-12",
    note: "Dan confirms international-issued contactless Visa and Mastercard, NIS 8 full-fare single rides, one passenger per card and no free 90-minute transfer or rail integration. Other operators may differ; fares can change.",
  },
  {
    id: "guide-red-line-stations-2026",
    title: "Tel Aviv light rail Red Line stations and service patterns",
    publisher: "NTA Metropolitan Mass Transit System",
    url: "https://www.nta.co.il/en/light-rail/red-line/",
    checkedAt: "2026-11-12",
    note: "Operator station list for Tel Aviv-Yafo and R1/R2/R3 service patterns; R2 is partially operated. Confirm live stop, destination, service availability and street exit for the travel date.",
  },
  {
    id: "guide-telaviv-bicycle-rules",
    title: "Bicycle and electric-scooter riding rules in Tel Aviv",
    publisher: "Tel Aviv-Yafo Municipality",
    url: "https://www.tel-aviv.gov.il/Residents/Transportation/Pages/BicycleEnforcement.aspx",
    checkedAt: "2026-11-12",
    note: "Official municipal guidance: electric riding from age 16 with a qualification requirement, helmets, designated lanes, sidewalk restrictions and prohibition on scooter passengers. Rules and enforcement can change.",
  },
  {
    id: "guide-telaviv-weekend-hours",
    title: "Na'im Busofash network timetable and route map",
    publisher: "Na'im Busofash official service",
    url: "https://busofash.co.il/",
    checkedAt: "2026-12-20",
    note: "Official service lists typical Friday 16:30–02:00 and Saturday 09:00–17:30 operation and accessible pickup by prior arrangement; check the route map and date-specific schedules.",
  },
  {
    id: "guide-weekend-network",
    title: "Na'im Busofash: free weekend routes",
    publisher: "Tel Aviv-Yafo Municipality",
    url: "https://www.tel-aviv.gov.il/Residents/Transportation/Pages/naimbesofash.aspx",
    checkedAt: "2026-11-12",
    note: "Municipal network covers selected metropolitan routes, not nationwide service. Route maps, accessibility arrangements and schedules may change.",
  },
  {
    id: "guide-urban-transit-validation",
    title: "Tel Aviv light rail Red Line ticket purchase and preboarding validation",
    publisher: "NTA Metropolitan Mass Transit System",
    url: "https://www.nta.co.il/en/buying-tickets-and-validation-machines/",
    checkedAt: "2026-11-12",
    note: "Official light-rail validation: complete validation before boarding, including transfers. Ticket machines and QR/app gates vary by station.",
  },

  ...(
    [
      [
        "guide-yango-israel",
        "Yango Israel taxi booking service",
        "Yango Israel — Appli Taxi",
        "https://appli.taxi/rider/",
        "Local operator's rider information for Yango taxi orders and listed cash/card payment choices. Driver and feature availability still depend on the location and actual booking.",
      ],
      [
        "guide-telaviv-apps",
        "Getting around Tel Aviv: local taxi apps",
        "Tel Aviv Global / Tel Aviv-Yafo Municipality",
        "https://visit.tel-aviv.gov.il/move/in-tel-aviv",
        "Municipal visitor guide naming Gett, Raxi and Yango as local taxi-booking apps. It is background guidance, not a guarantee of live pickup or app capabilities.",
      ],
      [
        "guide-gett-app",
        "Gett Israel taxi-booking app",
        "Gett",
        "https://www.gett.com/il/",
        "Local taxi app and dispatcher services. Pricing, methods of payment and availability should be checked in the current booking screen.",
      ],
      [
        "guide-711-hours",
        "Line 711 winter and summer weekend operating windows",
        "Noa Tanua (weekend transit route listing)",
        "https://www.noat.co.il/routes/line-711",
        "Winter operating hours checked in November 2026: Friday 15:45–01:30, Saturday 10:30–16:30, about every two hours. Saturday service may finish later in summer. Check the timetable for exact departures from Ben Gurion Terminal 1.",
      ],
      [
        "guide-weekend-711",
        "Weekend transport and Line 711",
        "Tel Aviv-Yafo Municipality",
        "https://www.tel-aviv.gov.il/Residents/Transportation/Pages/naimbesofash.aspx",
        "Municipal information on free Line 711 between Shoham and Tel Aviv via Ben Gurion Terminal 1. Check departure times, luggage space and holiday schedules before travel.",
      ],
      [
        "guide-weekend-timetable",
        "Na'im Besofash Line 711 timetable and airport stop",
        "Na'im Besofash",
        "https://busofash.co.il/?lines=711",
        "Official Line 711 timetable and Terminal 1 stop 34609. Winter-time and daylight-saving-time schedules differ. Check the exact stop, direction and date. Accessible journeys should be coordinated with the operator on 03-7313911 at least three hours before the requested pickup.",
      ],
      [
        "guide-jerusalem-tourism",
        "Jerusalem visitor information",
        "iTravelJerusalem / Jerusalem Development Authority",
        "https://www.itraveljerusalem.com/",
        "Official destination information for areas, museums, heritage sites and visitor planning. Individual site access, reservations and religious-event arrangements need a current check.",
      ],
      [
        "guide-jerusalem-shopping",
        "Shopping in Jerusalem",
        "iTravelJerusalem / Jerusalem Development Authority",
        "https://www.itraveljerusalem.com/lobby/shopping",
        "Destination shopping directory, used for area orientation. The old publisher guide's blanket opening hours, fixed bargaining percentages and weekly-fair address are not treated as verified current arrangements.",
      ],
      [
        "guide-mahane-yehuda",
        "Mahane Yehuda Market",
        "iTravelJerusalem / Jerusalem Development Authority",
        "https://www.itraveljerusalem.com/lobby/machane-yehuda-market",
        "Market location, food and nightlife. Individual stalls and restaurants set their own opening hours.",
      ],
      [
        "guide-first-station",
        "First Station visitor information",
        "The First Station Jerusalem",
        "https://www.firststation.co.il/en/contact-us/",
        "Visitor information for the complex, which also opens on Saturdays. Check opening hours and event dates with individual businesses.",
      ],
      [
        "guide-holy-sepulchre",
        "Basilica of the Holy Sepulchre",
        "Custodia di Terra Santa",
        "https://www.custodia.org/en/sanctuaries/basilica-of-the-holy-sepulchre/",
        "Sanctuary identity, Christian traditions and visitor information. The guide distinguishes tradition from historical certainty and does not extend one church's timetable to other sites.",
      ],
      [
        "guide-yardenit",
        "Baptism at Yardenit",
        "Yardenit Baptismal Site",
        "https://www.yardenit.com/baptism/",
        "The operator describes its location at the southern Sea of Galilee, designated baptism arrangements, changing facilities and required white robes. Ceremony/clergy arrangements and current charges must be confirmed separately.",
      ],
      [
        "guide-yardenit-about",
        "About Yardenit and visiting information",
        "Yardenit Baptismal Site",
        "https://www.yardenit.com/about/",
        "The operator's about page and other site pages display different hour sets. No single timetable or old robe price is copied; visitors are asked to confirm visit and last-baptism times directly.",
      ],
      [
        "guide-qasr",
        "Kasr el Yahud baptismal site",
        "Israel Nature and Parks Authority",
        "https://en.parks.org.il/reserve-park/baptismal-site-on-the-jordan-river-qasr-al-yahud/",
        "Primary site identity and visitor guidance for the lower Jordan near Jericho. Access and permitted activity depend on current instructions; an open information page is not confirmation of admission on a particular date.",
      ],
      [
        "guide-ein-gedi",
        "En Gedi Nature Reserve",
        "Israel Nature and Parks Authority",
        "https://en.parks.org.il/reserve-park/en-gedi-nature-reserve/",
        "Reserve and visitor-planning reference. Trails, weather closures, reservations and permitted routes must be checked for the actual visit; old assumptions of universal waterfall access are not repeated.",
      ],
      [
        "guide-jerusalem-deadsea",
        "Jerusalem to the Dead Sea and Masada",
        "iTravelJerusalem / Jerusalem Development Authority",
        "https://www.itraveljerusalem.com/en/article/travel-from-jerusalem-to-the-dead-sea-and-masada",
        "An overview of the journey from Jerusalem to the Dead Sea and Masada. Check current fares, stops and timetables before travelling.",
      ],
    ] as const
  ).map(([id, title, publisher, url, note]): SourceReference => ({
    id,
    title,
    publisher,
    url,
    note,
    checkedAt: TRAVEL_GUIDE_CHECK_DATE,
  })),
];

export const shorePorts = {
  haifa: {
    name: "Haifa",
    path: "/shore-excursions/haifa/",
    sourceId: "owner-haifa-shore",
    pageId: "shore-haifa",
  },
  ashdod: {
    name: "Ashdod",
    path: "/shore-excursions/ashdod/",
    sourceId: "owner-ashdod-shore",
    pageId: "shore-ashdod",
  },
} as const;
export type ShorePortId = keyof typeof shorePorts;

export interface ShoreExcursionRate {
  id: string;
  portId: ShorePortId;
  destination: string;
  price: IndicativePrice;
}

/** Published car-and-driver round-trip rates; never a live quote or guided-tour price. */
export const shoreExcursionRates: ShoreExcursionRate[] = (
  [
    ["ashdod-tel-aviv", "ashdod", "Tel Aviv & Jaffa", 1200],
    ["ashdod-jerusalem", "ashdod", "Classical Jerusalem", 1700],
    ["ashdod-masada", "ashdod", "Masada & the Dead Sea", 2200],
    ["ashdod-masada-jerusalem", "ashdod", "Masada, the Dead Sea & Jerusalem", 2400],
    ["haifa-akko", "haifa", "Akko & Rosh Hanikra", 1900],
    ["haifa-tel-aviv", "haifa", "Tel Aviv & Jaffa", 2100],
    ["haifa-galilee", "haifa", "Nazareth & the Sea of Galilee", 2300],
    ["haifa-jerusalem", "haifa", "Classical Jerusalem", 2700],
  ] as const
).map(([id, portId, destination, amount]) => ({
  id,
  portId,
  destination,
  price: {
    kind: "published_starting_rate",
    currency: "ILS",
    amount,
    basis: "per_vehicle",
    maxPartySize: 4,
    conditions:
      "Full-day return transportation with a private driver for up to 4 passengers on weekdays. Licensed guiding, admission, meals and tips are excluded. Extra charges may apply for night, weekend or holiday trips. Final itinerary, price and availability require confirmation.",
    sourceId: shorePorts[portId].sourceId,
  },
}));

export const shoreExcursionContact = {
  name: airportTransferContact.name,
  email: airportTransferContact.email,
  deliveryMode: "server_email" as const,
};

/** Port catalog records describe services, not date-specific availability. */
export const shoreServiceKinds = [
  { id: "private-driver", label: "Car & driver" },
  { id: "guided-tour", label: "Guided tours" },
  { id: "transfer", label: "Transfers" },
] as const;
export type ShoreServiceKind = (typeof shoreServiceKinds)[number]["id"];
export const shoreDestinations = [
  { id: "haifa", label: "Haifa" },
  { id: "caesarea", label: "Caesarea" },
  { id: "ein-gedi", label: "Ein Gedi" },
  { id: "jerusalem", label: "Jerusalem" },
  { id: "bethlehem", label: "Bethlehem" },
  { id: "tel-aviv", label: "Tel Aviv & Jaffa" },
  { id: "akko", label: "Akko (Acre)" },
  { id: "rosh-hanikra", label: "Rosh Hanikra" },
  { id: "nazareth", label: "Nazareth" },
  { id: "galilee", label: "Sea of Galilee" },
  { id: "masada", label: "Masada" },
  { id: "dead-sea", label: "Dead Sea" },
  { id: "airport", label: "Ben Gurion Airport" },
  { id: "hotels-cities", label: "Hotels & other cities" },
] as const;
export type ShoreDestinationId = (typeof shoreDestinations)[number]["id"];
export interface ShoreTourProduct {
  id: string;
  portIds: ShorePortId[];
  operatorId: string;
  partnerId?: string;
  destinationIds: ShoreDestinationId[];
  title: string;
  summary: string;
  publicUrl: string;
  groupFormat: "private" | "shared" | "confirm";
  seasonNote?: string;
  durationLabel?: string;
  includesLabel?: string;
  checkedAt?: ISODate;
  /** Verified product-specific booking-platform rating, not a platform or operator score. */
  rating?: { value: number; count: number; checkedAt: ISODate };
  listedPrice?: {
    kind: "published_snapshot";
    amount: number;
    currency: "USD";
    basis: "per_person" | "per_group";
    maxPartySize?: number;
    checkedAt: ISODate;
    sourceId: string;
  };
}

export const shoreBookingPlatforms = ["getyourguide", "viator"] as const;
export type ShoreBookingPlatform = (typeof shoreBookingPlatforms)[number];

/** Verified product pages, not live inventory. One identity can appear under several ports/destinations. */
export const shoreTourProducts: ShoreTourProduct[] = [
  {
    id: "shore-tourist-haifa-jerusalem",
    portIds: ["haifa"],
    operatorId: "tourist-israel",
    destinationIds: ["jerusalem"],
    title: "Private Jerusalem shore excursion from Haifa",
    summary:
      "Walk through Jerusalem's Old City and explore modern neighborhoods and market streets with a private guide.",
    publicUrl: "https://www.touristisrael.com/tours/jerusalem-tour-from-haifa-port/",
    groupFormat: "private",
  },
  {
    id: "shore-tourist-haifa-tel-aviv",
    portIds: ["haifa"],
    operatorId: "tourist-israel",
    destinationIds: ["tel-aviv"],
    title: "Private Jaffa & Tel Aviv shore excursion from Haifa",
    summary:
      "Explore Old Jaffa, Neve Tzedek and Tel Aviv's city neighborhoods with private guiding and port transportation.",
    publicUrl:
      "https://www.touristisrael.com/tours/caesarea-jaffa-and-tel-aviv-tour-from-haifa-port-shore-excursion/",
    groupFormat: "private",
  },
  {
    id: "shore-tourist-haifa-jerusalem-bethlehem",
    portIds: ["haifa"],
    operatorId: "tourist-israel",
    destinationIds: ["jerusalem", "bethlehem"],
    title: "Private Jerusalem & Bethlehem shore excursion from Haifa",
    summary:
      "Combine Jerusalem's Old City landmarks with Bethlehem's Church of the Nativity on a privately guided port excursion.",
    publicUrl:
      "https://www.touristisrael.com/tours/jerusalem-and-bethlehem-tour-from-haifa-port-shore-excursion/",
    groupFormat: "private",
  },
  {
    id: "shore-tourist-ashdod-jerusalem",
    portIds: ["ashdod"],
    operatorId: "tourist-israel",
    destinationIds: ["jerusalem"],
    title: "Private Jerusalem shore excursion from Ashdod",
    summary:
      "Walk through Jerusalem's Old City and explore modern neighborhoods and market streets with a private guide.",
    publicUrl: "https://www.touristisrael.com/tours/jerusalem-tour-from-ashdod-port/",
    groupFormat: "private",
  },
  {
    id: "shore-tourist-ashdod-tel-aviv",
    portIds: ["ashdod"],
    operatorId: "tourist-israel",
    destinationIds: ["tel-aviv"],
    title: "Private Jaffa & Tel Aviv shore excursion from Ashdod",
    summary:
      "Explore Old Jaffa, Neve Tzedek and Tel Aviv's city neighborhoods with private guiding and port transportation.",
    publicUrl: "https://www.touristisrael.com/tours/tel-aviv-jaffa-tour-from-ashdod-port/",
    groupFormat: "private",
  },
  {
    id: "shore-tourist-ashdod-jerusalem-bethlehem",
    portIds: ["ashdod"],
    operatorId: "tourist-israel",
    destinationIds: ["jerusalem", "bethlehem"],
    title: "Private Jerusalem & Bethlehem shore excursion from Ashdod",
    summary:
      "Combine Jerusalem's Old City landmarks with Bethlehem's Church of the Nativity on a privately guided port excursion.",
    publicUrl:
      "https://www.touristisrael.com/tours/jerusalem-and-bethlehem-shore-excursion-from-ashdod-port/",
    groupFormat: "private",
  },
  {
    id: "shore-tourist-haifa-galilee",
    portIds: ["haifa"],
    operatorId: "tourist-israel",
    destinationIds: ["nazareth", "galilee"],
    title: "Private Galilee & Nazareth from Haifa",
    summary:
      "Visit Nazareth and selected Christian heritage sites around the Sea of Galilee with a private guide and return to Haifa Port.",
    publicUrl: "https://www.touristisrael.com/tours/galilee-tour-from-haifa-port/",
    groupFormat: "private",
  },
  {
    id: "shore-tourist-haifa-jerusalem-dead-sea",
    portIds: ["haifa"],
    operatorId: "tourist-israel",
    destinationIds: ["jerusalem", "dead-sea"],
    title: "Private Jerusalem & Dead Sea from Haifa",
    summary:
      "A long private excursion combining Jerusalem's Old City with a Dead Sea beach stop. Ask whether the full route fits your ship's hours.",
    publicUrl:
      "https://www.touristisrael.com/tours/jerusalem-and-dead-sea-tour-from-haifa-port-shore-excursion/",
    groupFormat: "private",
  },
  {
    id: "shore-tourist-ashdod-masada",
    portIds: ["ashdod"],
    operatorId: "tourist-israel",
    destinationIds: ["masada", "dead-sea", "ein-gedi"],
    title: "Private Masada, Ein Gedi & Dead Sea from Ashdod",
    summary:
      "A private desert itinerary featuring Masada, Ein Gedi and the Dead Sea, with pickup and return at Ashdod Port. Confirm which sites are accessible on your date.",
    publicUrl: "https://www.touristisrael.com/tours/masada-ein-gedi-and-dead-sea-tour-from-ashdod/",
    groupFormat: "private",
  },
  {
    id: "shore-compass-jerusalem-bethlehem",
    portIds: ["haifa", "ashdod"],
    operatorId: "compass-travel",
    destinationIds: ["jerusalem", "bethlehem"],
    title: "Private Jerusalem & Bethlehem",
    summary:
      "A privately guided itinerary through Jerusalem and Bethlehem, with a local guide for the Bethlehem section and return to your departure port.",
    publicUrl:
      "https://compasstravelisrael.com/tours/jerusalem-bethlehem-private-tour-from-haifa-or-ashdod-ports/",
    groupFormat: "private",
    seasonNote: "2027 cruise program \u00b7 confirm your sailing",
  },
  {
    id: "shore-compass-tel-aviv-caesarea",
    portIds: ["haifa", "ashdod"],
    operatorId: "compass-travel",
    destinationIds: ["tel-aviv", "caesarea"],
    title: "Private Tel Aviv, Old Jaffa & Caesarea",
    summary:
      "Combine Caesarea's coastal archaeology with Tel Aviv and Old Jaffa on a private guided day from your cruise port.",
    publicUrl:
      "https://compasstravelisrael.com/tours/tel-aviv-old-jaffa-caesarea-private-tour-from-haifa-ashdod-port/",
    groupFormat: "private",
    seasonNote: "2027 cruise program \u00b7 confirm your sailing",
  },
  {
    id: "shore-compass-ashdod-masada",
    portIds: ["ashdod"],
    operatorId: "compass-travel",
    destinationIds: ["masada", "dead-sea"],
    title: "Private Masada & Dead Sea from Ashdod",
    summary:
      "Visit Masada and plan a Dead Sea stop with a private guide and transportation back to Ashdod Port. Site entry is arranged separately.",
    publicUrl:
      "https://compasstravelisrael.com/tours/masada-dead-sea-private-tour-from-ashdod-port/",
    groupFormat: "private",
    seasonNote: "2027 cruise program \u00b7 confirm your sailing",
  },
  {
    id: "shore-compass-haifa-galilee",
    portIds: ["haifa"],
    operatorId: "compass-travel",
    destinationIds: ["nazareth", "galilee"],
    title: "Private Nazareth & Sea of Galilee from Haifa",
    summary:
      "Explore Nazareth and selected Galilee pilgrimage sites on a private guided excursion returning to Haifa Port.",
    publicUrl: "https://compasstravelisrael.com/tours/haifa-shore-nazareth-sea-of-galilee-private/",
    groupFormat: "private",
    seasonNote: "2027 cruise program \u00b7 confirm your sailing",
  },
  {
    id: "shore-compass-haifa-akko",
    portIds: ["haifa"],
    operatorId: "compass-travel",
    destinationIds: ["akko", "rosh-hanikra"],
    title: "Private Akko & Rosh Hanikra from Haifa",
    summary:
      "A private guided northern-coast itinerary through Haifa and Akko, with Rosh Hanikra subject to confirmed site access.",
    publicUrl:
      "https://compasstravelisrael.com/tours/rosh-hanikra-akko-private-tour-from-haifa-port/",
    groupFormat: "private",
    seasonNote: "2027 cruise program \u00b7 confirm your sailing",
  },
  {
    id: "shore-gyg-haifa-akko",
    portIds: ["haifa"],
    operatorId: "ilya-pevzner",
    partnerId: "getyourguide",
    destinationIds: ["akko", "rosh-hanikra", "haifa"],
    title: "Haifa, Acre & Rosh Hanikra for cruise passengers",
    summary:
      "A guided coastal outing starting and finishing at Haifa Port, with Haifa viewpoints and Akko. Confirm access to the proposed Rosh Hanikra stop.",
    publicUrl:
      "https://www.getyourguide.com/haifa-l2051/haifa-acre-and-rosh-anikra-for-cruises-with-licensed-guide-t482201/",
    groupFormat: "shared",
    durationLabel: "6 hours",
    includesLabel: "Guide & return transport",
    listedPrice: {
      kind: "published_snapshot",
      amount: 547,
      currency: "USD",
      basis: "per_person",
      checkedAt: "2026-10-21",
      sourceId: "shore-gyg-haifa-akko",
    },
  },
  {
    id: "shore-gyg-haifa-galilee",
    portIds: ["haifa"],
    operatorId: "ilya-pevzner",
    partnerId: "getyourguide",
    destinationIds: ["nazareth", "galilee"],
    title: "Christian heritage in Galilee from Haifa Port",
    summary:
      "A guided day visiting Nazareth and Christian sites around the Sea of Galilee. The listing includes ship pickup and drop-off. Confirm the exact group arrangement.",
    publicUrl:
      "https://www.getyourguide.com/haifa-l2051/haifa-port-full-day-christianity-tour-to-galilee-t482329/",
    groupFormat: "confirm",
    durationLabel: "9 hours",
    includesLabel: "Guide & return transport",
    listedPrice: {
      kind: "published_snapshot",
      amount: 537,
      currency: "USD",
      basis: "per_person",
      checkedAt: "2026-10-21",
      sourceId: "shore-gyg-haifa-galilee",
    },
  },
  {
    id: "shore-gyg-ashdod-jerusalem-bethlehem",
    portIds: ["ashdod"],
    operatorId: "rent-a-guide",
    partnerId: "getyourguide",
    destinationIds: ["jerusalem", "bethlehem"],
    title: "Private Jerusalem & Bethlehem from Ashdod",
    summary:
      "Meet your guide at Ashdod's cruise terminal and combine Jerusalem's Old City with Bethlehem before returning to Ashdod Port.",
    publicUrl:
      "https://www.getyourguide.com/jerusalem-l97/private-shore-excursion-jerusalembethlehem-from-ashdod-port-t1219278/",
    groupFormat: "private",
    durationLabel: "9–11 hours",
    includesLabel: "Guide & return transport",
    listedPrice: {
      kind: "published_snapshot",
      amount: 1009,
      currency: "USD",
      basis: "per_group",
      maxPartySize: 3,
      checkedAt: "2026-10-21",
      sourceId: "shore-gyg-ashdod-jerusalem-bethlehem",
    },
  },
  {
    id: "shore-gyg-ashdod-galilee",
    portIds: ["ashdod"],
    operatorId: "rent-a-guide",
    partnerId: "getyourguide",
    destinationIds: ["nazareth", "galilee"],
    title: "Private Nazareth & Galilee from Ashdod",
    summary:
      "A long private guided journey to Nazareth, Cana and the Sea of Galilee. The detailed inclusions specify pickup and drop-off at Ashdod Port.",
    publicUrl:
      "https://www.getyourguide.com/nazareth-l211/private-shore-excursion-nazareth-galilee-from-ashdod-port-t1223962/",
    groupFormat: "private",
    durationLabel: "10 hours",
    includesLabel: "Guide & return transport",
    listedPrice: {
      kind: "published_snapshot",
      amount: 1294,
      currency: "USD",
      basis: "per_group",
      maxPartySize: 3,
      checkedAt: "2026-10-21",
      sourceId: "shore-gyg-ashdod-galilee",
    },
  },
  {
    id: "shore-gyg-ashdod-masada",
    portIds: ["ashdod"],
    operatorId: "bein-harim",
    partnerId: "getyourguide",
    destinationIds: ["masada", "dead-sea"],
    title: "Masada & Dead Sea guided day from Ashdod",
    summary:
      "Travel from Ashdod Port to Masada and a Dead Sea beach stop at Ein Bokek, with guiding and return transportation listed by the operator.",
    publicUrl:
      "https://www.getyourguide.com/ashdod-l2574/from-ashdod-port-masada-and-dead-sea-guided-day-trip-t427916/",
    groupFormat: "confirm",
    durationLabel: "9 hours",
    includesLabel: "Guide & return transport",
    listedPrice: {
      kind: "published_snapshot",
      amount: 130,
      currency: "USD",
      basis: "per_person",
      checkedAt: "2026-10-21",
      sourceId: "shore-gyg-ashdod-masada",
    },
  },
  {
    id: "shore-viator-haifa-galilee",
    portIds: ["haifa"],
    operatorId: "guided-tours-israel",
    partnerId: "viator",
    destinationIds: ["nazareth", "galilee"],
    title: "Nazareth & Galilee for cruise ship guests",
    summary:
      "A shared guided excursion to Nazareth and Galilee's Christian sites, with pickup and drop-off at Haifa Port. This product is for arriving cruise passengers.",
    publicUrl:
      "https://www.viator.com/tours/Tiberias/Haifa-Shore-Excursion-Nazareth-and-Galilee-Day-Trip/d24329-7414HBG",
    groupFormat: "shared",
    durationLabel: "9 hours",
    includesLabel: "Guide & return transport",
    checkedAt: "2026-11-15",
    rating: { value: 4.6, count: 109, checkedAt: "2026-11-15" },
    listedPrice: {
      kind: "published_snapshot",
      amount: 115,
      currency: "USD",
      basis: "per_person",
      checkedAt: "2026-11-15",
      sourceId: "shore-viator-haifa-galilee",
    },
  },
  {
    id: "shore-viator-ashdod-jerusalem-dead-sea",
    portIds: ["ashdod"],
    operatorId: "guided-tours-israel",
    partnerId: "viator",
    destinationIds: ["jerusalem", "dead-sea"],
    title: "Jerusalem & Dead Sea for cruise ship guests",
    summary:
      "A shared guided day combining Jerusalem's Old City with a Dead Sea visit, with pickup and return at Ashdod Port for cruise passengers.",
    publicUrl:
      "https://www.viator.com/tours/Ashdod/Ashdod-Shore-Excursion-Jerusalem-and-Dead-Sea-Day-Trip/d4470-7414AJD",
    groupFormat: "shared",
    durationLabel: "8–10 hours",
    includesLabel: "Guide & return transport",
    checkedAt: "2026-11-26",
    rating: { value: 4.3, count: 104, checkedAt: "2026-11-26" },
    listedPrice: {
      kind: "published_snapshot",
      amount: 125,
      currency: "USD",
      basis: "per_person",
      checkedAt: "2026-11-26",
      sourceId: "shore-viator-ashdod-jerusalem-dead-sea",
    },
  },
  {
    id: "shore-viator-haifa-jerusalem-bethlehem",
    portIds: ["haifa"],
    operatorId: "bein-harim",
    partnerId: "viator",
    destinationIds: ["jerusalem", "bethlehem"],
    title: "Private Jerusalem & Bethlehem from Haifa",
    summary:
      "Visit Jerusalem's Old City and Bethlehem with a private guide, including pickup and return at Haifa Port.",
    publicUrl:
      "https://www.viator.com/tours/Haifa/Haifa-Shore-Excursion-Private-Jerusalem-and-Bethlehem-Day-Trip/d4472-5209PRTJRSJERBETH",
    groupFormat: "private",
    durationLabel: "10 hours",
    includesLabel: "Private guide & return transport",
  },
  {
    id: "shore-viator-ashdod-jerusalem-bethlehem",
    portIds: ["ashdod"],
    operatorId: "bein-harim",
    partnerId: "viator",
    destinationIds: ["jerusalem", "bethlehem"],
    title: "Jerusalem & Bethlehem from Ashdod",
    summary:
      "Walk Jerusalem's Old City and visit Bethlehem's Church of the Nativity on a guided day with pickup and return at Ashdod Port.",
    publicUrl:
      "https://www.viator.com/tours/Ashdod/Ashdod-Port-Shore-Excursion-Jerusalem-and-Bethlehem-Day-Tour-from-Ashdod-Port/d4470-5209P131",
    groupFormat: "shared",
    durationLabel: "9 hours",
    includesLabel: "Guide & return transport",
    checkedAt: "2026-11-15",
    rating: { value: 3.6, count: 31, checkedAt: "2026-11-15" },
    listedPrice: {
      kind: "published_snapshot",
      amount: 120,
      currency: "USD",
      basis: "per_person",
      checkedAt: "2026-11-15",
      sourceId: "shore-viator-ashdod-jerusalem-bethlehem",
    },
  },
  {
    id: "shore-viator-ashdod-jerusalem-bethlehem-smallgroup",
    portIds: ["ashdod"],
    operatorId: "compass-travel",
    partnerId: "viator",
    destinationIds: ["jerusalem", "bethlehem"],
    title: "Jerusalem & Bethlehem from Ashdod — small group",
    summary:
      "Join a guided small-group day from Ashdod Port to Jerusalem's Old City and Bethlehem, with pickup and return planned around your ship. Check which holy sites can be visited.",
    publicUrl:
      "https://www.viator.com/tours/Ashdod/Jerusalem-and-Bethlehem-from-Ashdod-Port/d4470-7367P45",
    groupFormat: "shared",
    durationLabel: "8–10 hours",
    includesLabel: "Guided tour & return transport",
    checkedAt: "2026-11-15",
    rating: { value: 4.9, count: 29, checkedAt: "2026-11-15" },
    listedPrice: {
      kind: "published_snapshot",
      amount: 225,
      currency: "USD",
      basis: "per_person",
      checkedAt: "2026-11-15",
      sourceId: "shore-viator-ashdod-jerusalem-bethlehem-smallgroup",
    },
  },
  {
    id: "shore-viator-ashdod-jerusalem-private",
    portIds: ["ashdod"],
    operatorId: "bein-harim",
    partnerId: "viator",
    destinationIds: ["jerusalem"],
    title: "Private Jerusalem & Western Wall from Ashdod",
    summary:
      "Explore Jerusalem's Old City with a private guide after pickup at Ashdod Port. A focused option for the Western Wall, historic quarters and major Christian sites.",
    publicUrl:
      "https://www.viator.com/tours/Ashdod/Ashdod-Shore-Excursion-Private-Jerusalem-Tour-Including-Western-Wall/d4470-5209PRTJRSJERUA",
    groupFormat: "private",
    durationLabel: "10 hours",
    includesLabel: "Guided tour & return transport",
    checkedAt: "2026-11-26",
    rating: { value: 4.3, count: 7, checkedAt: "2026-11-26" },
    listedPrice: {
      kind: "published_snapshot",
      amount: 480,
      currency: "USD",
      basis: "per_person",
      checkedAt: "2026-11-26",
      sourceId: "shore-viator-ashdod-jerusalem-private",
    },
  },
  {
    id: "shore-viator-haifa-jerusalem-bethlehem-smallgroup",
    portIds: ["haifa"],
    operatorId: "compass-travel",
    partnerId: "viator",
    destinationIds: ["jerusalem", "bethlehem"],
    title: "Jerusalem & Bethlehem from Haifa — small group",
    summary:
      "An extended guided excursion from Haifa Port to Jerusalem and Bethlehem includes port pickup and return aligned to your ship's visit. Plan for a long road journey.",
    publicUrl:
      "https://www.viator.com/tours/Haifa/Jerusalem-and-Bethlehem-Tour-from-Haifa-Port/d4472-7367P43",
    groupFormat: "shared",
    durationLabel: "8–10 hours",
    includesLabel: "Guided tour & return transport",
    checkedAt: "2026-11-26",
    rating: { value: 4.5, count: 31, checkedAt: "2026-11-26" },
    listedPrice: {
      kind: "published_snapshot",
      amount: 255,
      currency: "USD",
      basis: "per_person",
      checkedAt: "2026-11-26",
      sourceId: "shore-viator-haifa-jerusalem-bethlehem-smallgroup",
    },
  },
  {
    id: "shore-viator-haifa-jerusalem-private",
    portIds: ["haifa"],
    operatorId: "bein-harim",
    partnerId: "viator",
    destinationIds: ["jerusalem"],
    title: "Private Jerusalem & Western Wall from Haifa",
    summary:
      "A privately guided Jerusalem excursion from Haifa Port, focusing on Old City quarters, the Western Wall and historic landmarks. Allow ample time for the return drive.",
    publicUrl:
      "https://www.viator.com/tours/Haifa/Haifa-Shore-Excursion-Private-Jerusalem-Tour-Including-Western-Wall/d4472-5209PRTJRSJERUH",
    groupFormat: "private",
    durationLabel: "10 hours",
    includesLabel: "Guided tour & return transport",
    checkedAt: "2026-11-15",
  },
  {
    id: "shore-viator-haifa-caesarea-private",
    portIds: ["haifa"],
    operatorId: "taxigo-online",
    partnerId: "viator",
    destinationIds: ["haifa", "caesarea"],
    title: "Haifa & Caesarea — private shore excursion",
    summary:
      "Explore Haifa viewpoints and Caesarea's Roman-era remains on a private day from Haifa Cruise Port. This particular operator's listing has non-refundable conditions.",
    publicUrl:
      "https://www.viator.com/tours/Haifa/Private-Shore-Tour-Haifa-and-Caesarea-Ancient-to-Modern-Israel/d4472-128285P3962",
    groupFormat: "private",
    durationLabel: "6 hours",
    includesLabel: "Guided tour & return transport",
    checkedAt: "2026-11-15",
  },
  {
    id: "shore-viator-haifa-galilee-private",
    portIds: ["haifa"],
    operatorId: "abano-terme-online",
    partnerId: "viator",
    destinationIds: ["nazareth", "galilee"],
    title: "Private Nazareth & Sea of Galilee from Haifa",
    summary:
      "Visit Nazareth, Capernaum and the Sea of Galilee with a private guide, returning to Haifa Cruise Port. This particular operator's listing has non-refundable conditions.",
    publicUrl:
      "https://www.viator.com/tours/Haifa/Private-Shore-Tour-Nazareth-and-Sea-of-Galilee-from-Haifa-Port/d4472-417844P124",
    groupFormat: "private",
    durationLabel: "8 hours",
    includesLabel: "Guided tour & return transport",
    checkedAt: "2026-11-15",
  },
  {
    id: "shore-viator-haifa-akko-private",
    portIds: ["haifa"],
    operatorId: "taxigo-dmc",
    partnerId: "viator",
    destinationIds: ["akko", "rosh-hanikra"],
    title: "Private Akko & Rosh Hanikra from Haifa",
    summary:
      "A private northern-coast excursion from Haifa Cruise Port, combining Akko's Crusader heritage with the Rosh Hanikra grottoes where accessible. This listing has non-refundable conditions.",
    publicUrl:
      "https://www.viator.com/tours/Haifa/Private-Shore-Tour-Acre-Crusader-and-Rosh-Hanikrah-from-Haifa-Port/d4472-320728P2898",
    groupFormat: "private",
    durationLabel: "7 hours",
    includesLabel: "Guided tour & return transport",
    checkedAt: "2026-11-15",
  },
  {
    id: "shore-viator-ashdod-masada-dead-sea",
    portIds: ["ashdod"],
    operatorId: "bein-harim",
    partnerId: "viator",
    destinationIds: ["masada", "dead-sea"],
    title: "Masada & the Dead Sea from Ashdod Port",
    summary:
      "A guided group excursion with pickup at Ashdod Port, a cable-car visit to Masada and a Dead Sea stop at Ein Bokek, returning to the cruise port.",
    publicUrl:
      "https://www.viator.com/tours/Ashdod/Ashdod-Port-Shore-Excursion-Masada-and-the-Dead-Sea-Day-Tour-from-Ashdod-Port/d4470-5209P132",
    groupFormat: "shared",
    durationLabel: "8–9 hours",
    includesLabel: "Guided day trip & return transport",
    checkedAt: "2026-11-26",
    rating: { value: 4.2, count: 29, checkedAt: "2026-11-26" },
    listedPrice: {
      kind: "published_snapshot",
      amount: 130,
      currency: "USD",
      basis: "per_person",
      checkedAt: "2026-11-26",
      sourceId: "shore-viator-ashdod-masada-dead-sea",
    },
  },
  {
    id: "shore-viator-haifa-jerusalem-holy-city",
    portIds: ["haifa"],
    operatorId: "israel-with-fun",
    partnerId: "viator",
    destinationIds: ["jerusalem", "bethlehem"],
    title: "Jerusalem & Bethlehem — private guided day from Haifa",
    summary:
      "A private guided visit to Jerusalem's Old City and Bethlehem, with pickup at Haifa Port on request. Confirm your ship's docking times and return location before booking.",
    publicUrl:
      "https://www.viator.com/tours/Haifa/Holy-Jerusalem-and-Bethlehem-Private-Tour/d4472-136477P11",
    groupFormat: "private",
    durationLabel: "9–11 hours",
    includesLabel: "Guided day trip & return transport",
    checkedAt: "2026-11-15",
    rating: { value: 5, count: 9, checkedAt: "2026-11-15" },
    listedPrice: {
      kind: "published_snapshot",
      amount: 1175,
      currency: "USD",
      basis: "per_group",
      maxPartySize: 2,
      checkedAt: "2026-11-15",
      sourceId: "shore-viator-haifa-jerusalem-holy-city",
    },
  },
];

export interface ShoreServiceRecord {
  id: string;
  productId: string;
  portId: ShorePortId;
  kind: ShoreServiceKind;
  destinationIds: ShoreDestinationId[];
  providerLinkId: string;
  /** Only a publisher's priced return itinerary can select the shore form. */
  itineraryId?: string;
  status: "draft" | "published";
}
const shoreItineraryDestinations: Record<string, ShoreDestinationId[]> = {
  "ashdod-tel-aviv": ["tel-aviv"],
  "ashdod-jerusalem": ["jerusalem"],
  "ashdod-masada": ["masada", "dead-sea"],
  "ashdod-masada-jerusalem": ["masada", "dead-sea", "jerusalem"],
  "haifa-akko": ["akko", "rosh-hanikra"],
  "haifa-tel-aviv": ["tel-aviv"],
  "haifa-galilee": ["nazareth", "galilee"],
  "haifa-jerusalem": ["jerusalem"],
};
export const shoreServices: ShoreServiceRecord[] = [
  ...shoreExcursionRates.map((rate): ShoreServiceRecord => ({
    id: rate.id,
    productId: rate.id,
    portId: rate.portId,
    kind: "private-driver",
    destinationIds: shoreItineraryDestinations[rate.id]!,
    providerLinkId: `${rate.portId}-shore-moshe`,
    itineraryId: rate.id,
    status: "published",
  })),
  ...shoreTourProducts
    .filter(
      (product) =>
        product.partnerId && shoreBookingPlatforms.some((id) => id === product.partnerId),
    )
    .flatMap((product) =>
      product.portIds.map((portId): ShoreServiceRecord => ({
        id: `${portId}-${product.id}`,
        productId: product.id,
        portId,
        kind: "guided-tour",
        destinationIds: product.destinationIds,
        providerLinkId: product.id,
        status: "published",
      })),
    ),
];

/** Only these four airport destinations have individual transfer guides. */
export const airportTransferRoutes = [
  {
    id: "jerusalem",
    path: "/airport-transfers/jerusalem/",
    sourceId: "owner-route-guide",
    driveTime: "45–60+ minutes",
  },
  {
    id: "tel-aviv",
    path: "/airport-transfers/tel-aviv/",
    sourceId: "owner-airport-tel-aviv",
    driveTime: "20–40+ minutes",
  },
  {
    id: "haifa",
    path: "/airport-transfers/haifa/",
    sourceId: "owner-airport-haifa",
    driveTime: "75–110+ minutes",
  },
  {
    id: "dead-sea",
    path: "/airport-transfers/ein-bokek/",
    sourceId: "owner-airport-ein-bokek",
    driveTime: "1 hr 45 min–2 hr 30 min+",
  },
] as const;
export type AirportTransferRouteId = (typeof airportTransferRoutes)[number]["id"];

const jerusalemHotelSources: SourceReference[] = [
  [
    "herbert-samuel",
    "Herbert Samuel Jerusalem",
    "https://herbertsamuel.com/en/herbert-samuel-jerusalem-hotel/",
  ],
  [
    "arthur",
    "Arthur Hotel — Atlas Hotels",
    "https://www.atlas.co.il/en/our-hotels/hotels-in-jerusalem/arthur-hotel-jerusalem/",
  ],
  ["mamilla", "Mamilla Hotel", "https://www.mamillahotel.com/the-hotel/"],
  [
    "king-david",
    "King David Jerusalem — Dan Hotels",
    "https://www.danhotels.com/jerusalemhotels/kingdavidjerusalemhotel",
  ],
  ["new-imperial", "New Imperial Hotel", "https://www.newimperial.com/"],
  ["sephardic-house", "The Sephardic House", "https://www.thesephardichouse.com/"],
  [
    "bezalel",
    "Bezalel Hotel — Atlas Hotels",
    "https://www.atlas.co.il/en/our-hotels/hotels-in-jerusalem/bezalel-hotel-jerusalem/",
  ],
  ["market-courtyard", "The Market Courtyard", "https://marketcourtyard.com/about/"],
  ["american-colony", "The American Colony Hotel", "https://www.americancolony.com/"],
  ["jerusalem-hotel", "Jerusalem Hotel", "https://jrshotel.com/about-us/"],
  [
    "orient",
    "Orient Jerusalem — Isrotel",
    "https://www.isrotel.com/isrotel-hotels/jerusalem/orient/",
  ],
  ["rafael-residence", "Rafael Residence", "https://rafael-residence.com/about/"],
].map(([id, name, url]): SourceReference => ({
  id: `hotel-${id}-official`,
  title: `${name} — property information`,
  publisher: name!,
  url: url!,
  checkedAt: JERUSALEM_STAY_REVIEW_DATE,
  note: "",
}));

const telAvivHotelSources: SourceReference[] = [
  ["carlton", "Carlton Tel Aviv", "https://www.carlton.co.il/en/"],
  ["embassy", "Embassy Hotel Tel Aviv", "https://www.embassyhoteltelaviv.com/"],
  [
    "backstage",
    "Backstage Hotel — Atlas Hotels",
    "https://www.atlas.co.il/en/our-hotels/hotels-in-tel-aviv/backstage-hotel-tel-aviv/",
  ],
  [
    "cinema",
    "Cinema Hotel — Atlas Hotels",
    "https://www.atlas.co.il/en/our-hotels/hotels-in-tel-aviv/cinema-hotel-tel-aviv/",
  ],
  [
    "port-tower",
    "Port Tower — Isrotel",
    "https://www.isrotel.com/isrotel-hotels/tel-aviv/port-tower/",
  ],
  [
    "melody",
    "Melody Hotel — Atlas Hotels",
    "https://www.atlas.co.il/en/our-hotels/hotels-in-tel-aviv/melody-hotel-tel-aviv/",
  ],
  ["elkonin", "Elkonin Tel Aviv — MGallery", "https://elkonintelaviv.com/about/"],
  ["ruby", "Ruby Tel Aviv", "https://rubytelaviv.com/en/about/"],
  [
    "the-jaffa",
    "The Jaffa — Fattal Limited Edition",
    "https://www.fattal.co.il/hotel/the-jaffa-hotel",
  ],
  [
    "market-house",
    "Market House Hotel — Atlas Hotels",
    "https://www.atlas.co.il/en/our-hotels/hotels-in-tel-aviv/market-house-tel-aviv/",
  ],
  ["albi-florentin", "Albi Florentin", "https://albihotels.com/hotels/albi-florentin-about/"],
  [
    "florentin-house",
    "Florentin House — HOMY",
    "https://homytlv.com/apartment-type/florentin-house/",
  ],
  [
    "poli-house",
    "Poli House — AFI Hotels",
    "https://www.afi-hotels.com/poli-house-hotel-tel-aviv-rooms",
  ],
  ["assemblage", "Assemblage Boutique", "https://assemblageboutiquehotel.com/"],
  ["the-norman", "The Norman Tel Aviv", "https://www.thenorman.com/"],
  [
    "65-rothschild",
    "65 Hotel — Atlas Hotels",
    "https://www.atlas.co.il/en/our-hotels/hotels-in-tel-aviv/65-hotel-tel-aviv/",
  ],
].map(([id, name, url]): SourceReference => ({
  id: `hotel-tlv-${id}-official`,
  title: `${name} — property information`,
  publisher: name!,
  url: url!,
  checkedAt: TELAVIV_STAY_REVIEW_DATE,
  note: "",
}));

const deadSeaHotelSources: SourceReference[] = [
  ["kayma", "Kayma — Isrotel", "https://www.isrotel.com/isrotel-hotels/dead-sea/kayma/"],
  [
    "herods",
    "Herods Dead Sea — Leonardo Hotels",
    "https://www.leonardo-hotels.com/dead-sea/herods-dead-sea-hotel/facilities",
  ],
  [
    "milos",
    "Herbert Samuel Milos Dead Sea",
    "https://herbertsamuel.com/en/herbert-samuel-milos-dead-sea-hotel/",
  ],
  ["nevo", "Nevo — Isrotel", "https://www.isrotel.com/isrotel-hotels/dead-sea/isrotel-dead-sea/"],
  [
    "oasis",
    "Oasis Spa Club — Prima Hotels",
    "https://www.prima-hotels-israel.com/oasis-spa-club-hotel-dead-sea",
  ],
  [
    "leonardo-club",
    "Leonardo Club Dead Sea — all-inclusive",
    "https://www.leonardo-hotels.com/dead-sea/leonardo-club-dead-sea/all-inclusive",
  ],
  ["vert", "VERT Dead Sea — AFI Hotels", "https://www.afi-hotels.com/vert-dead-sea-hotel"],
  ["noga", "Noga — Isrotel", "https://www.isrotel.com/isrotel-hotels/dead-sea/isrotel-ganim/"],
  [
    "leonardo-plaza",
    "Leonardo Plaza Dead Sea — hotel FAQ",
    "https://www.leonardo-hotels.com/dead-sea/leonardo-plaza-dead-sea/faq",
  ],
  ["ein-gedi", "Ein Gedi Hotel", "https://ngedi.co.il/en/"],
  [
    "hi-ein-gedi",
    "HI Ein Gedi Hostel — Israel Youth Hostels Association",
    "https://en.iyha.org.il/ein-gedi-hostel",
  ],
].map(([id, name, url]): SourceReference => ({
  id: `hotel-ds-${id}-official`,
  title: `${name} — property information`,
  publisher: name!,
  url: url!,
  checkedAt: DEAD_SEA_STAY_REVIEW_DATE,
  note: "",
}));

const tiberiasHotelSources: SourceReference[] = [
  [
    "u-boutique",
    "U Boutique Kinneret — operator facilities",
    "https://www.nyx-hotels.com/tiberias/u-boutique-kinneret/facilities",
  ],
  [
    "galei-kinneret",
    "Galei Kinneret — hotel information and guest ages",
    "https://www.galei-kinneret.com/info-page",
  ],
  ["scots", "The Scots Hotel", "https://www.scotshotels.com/"],
  [
    "gai-beach",
    "Gai Beach — water park and beach",
    "https://www.gaibeach.com/water-park-sea-of-galilee",
  ],
  [
    "leonardo-club",
    "Leonardo Club Tiberias — facilities and operating notices",
    "https://www.leonardo-hotels.com/tiberias/leonardo-club-tiberias",
  ],
  ["caesar", "Caesar Premier Tiberias", "https://www.caesarpremier.com/caesar-tiberias-hotel"],
  ["sofia", "Sofia Hotel Tiberias", "https://sofiahotel.co.il/"],
  ["emily", "Emily's Hotel", "https://english.emilys-aviv.co.il/emilys-tiberias-hotel"],
  ["tiberia", "Tiberia Hotel — official website", "https://www.greenbeach.co.il/en/"],
  ["hostel", "Tiberias Hostel", "https://www.hosteltiberias.com/"],
].map(([id, name, url]): SourceReference => ({
  id: `hotel-tib-${id}-official`,
  title: `${name} — property information`,
  publisher: name!,
  url: url!,
  checkedAt: TIBERIAS_STAY_REVIEW_DATE,
  note:
    id === "tiberia"
      ? "Address: 17 HaNoter Street, as listed on the hotel website. Confirm room facilities and arrival arrangements directly."
      : "",
}));

const haifaHotelSources: SourceReference[] = [
  [
    "botanica",
    "Hotel Botanica — Leonardo Hotels",
    "https://www.leonardo-hotels.com/haifa/hotel-botanica-haifa",
  ],
  [
    "dan-carmel",
    "Dan Carmel Haifa — Dan Hotels",
    "https://www.danhotels.com/HaifaHotels/DanCarmelHaifaHotel",
  ],
  ["schumacher", "The Schumacher Hotel", "https://www.theschumacher.co.il/"],
  ["colony", "The Colony Hotel Haifa", "https://colonyhaifa.com/"],
  [
    "crowne-plaza",
    "Crowne Plaza Haifa — IHG",
    "https://www.ihg.com/crowneplaza/hotels/gb/en/haifa/hfayn/hoteldetail",
  ],
  [
    "leonardo-plaza",
    "Leonardo Plaza Haifa — operator facilities",
    "https://www.leonardo-hotels.com/haifa/leonardo-plaza-haifa/facilities",
  ],
  [
    "golden-crown",
    "Golden Crown Haifa",
    "https://www.goldencrown-hotels.com/hotel/golden-crown-haifa",
  ],
  ["nof", "Nof Hotel Haifa — Nara Hotels", "https://www.nara-hotels.com/nof"],
  [
    "port-inn",
    "Port Inn Haifa — operator's public profile",
    "https://www.facebook.com/Port.Inn.Haifa/",
  ],
  ["loui-talpiot", "Loui Talpiot Hotel", "https://talpiotguesthouse.com/en/loui-talpiot-hotel/"],
].map(([id, name, url]): SourceReference => ({
  id: `hotel-haifa-${id}-official`,
  title: `${name} — property information`,
  publisher: name!,
  url: url!,
  checkedAt: HAIFA_STAY_REVIEW_DATE,
  note:
    id === "port-inn"
      ? "Port Inn's public profile lists the name and downtown address only. Contact Port Inn directly for room types, bathrooms, meals and arrival arrangements."
      : "",
}));

/** Ordinary tours use one product identity across all destination/topic pages.
 * Port pickup and return products remain in the dedicated shore catalog.
 */
export const TOUR_CATALOG_CHECK_DATE: ISODate = "2026-10-22";

/** Published owner rates are transport-only weekday starting prices, not date-specific quotes. */
function ownerDayTripRate(
  amount: number,
  sourceId: string,
): IndicativePrice & { basis: "per_vehicle" } {
  return {
    kind: "published_starting_rate",
    currency: "ILS",
    amount,
    basis: "per_vehicle",
    maxPartySize: 4,
    conditions:
      "Weekdays, up to four passengers, private transport only. Guiding, admissions, parking, tolls, meals and tips extra. Confirm the full price and any weekend, holiday or extra-hour charges before booking.",
    sourceId,
  };
}
const ownerDayTripSources: SourceReference[] = [
  {
    id: "owner-masada-tel-aviv",
    title: "Masada & Dead Sea private day from Tel Aviv",
    path: "dead-sea-masada-day-trip-from-tel-aviv",
  },
  {
    id: "owner-masada-jerusalem",
    title: "Masada & Dead Sea private day from Jerusalem",
    path: "dead-sea-masada-day-trip-from-jerusalem",
  },
  {
    id: "owner-north-coast-tel-aviv",
    title: "Caesarea, Haifa & Acre private day from Tel Aviv",
    path: "caesarea-haifa-akko-day-trip-from-tel-aviv",
  },
  {
    id: "owner-north-coast-jerusalem",
    title: "Caesarea, Haifa & Acre private day from Jerusalem",
    path: "caesarea-haifa-akko-day-trip-from-jerusalem",
  },
  {
    id: "owner-galilee-tel-aviv",
    title: "Nazareth & Sea of Galilee private day from Tel Aviv",
    path: "nazareth-sea-of-galilee-day-trip-from-tel-aviv",
  },
  {
    id: "owner-galilee-jerusalem",
    title: "Nazareth & Sea of Galilee private day from Jerusalem",
    path: "nazareth-sea-of-galilee-day-trip-from-jerusalem",
  },
].map(({ id, title }) => ({
  id,
  title,
  publisher: "Moshe Barak",
  url: "",
  checkedAt: TOUR_CATALOG_CHECK_DATE,
  note: "Original itinerary with weekday rates in shekels for up to four passengers, duration, pickup and return city. Transportation only; guiding, admission tickets, parking, tolls, meals and tips are excluded. Availability and the full price require confirmation.",
}));
export const tourProducts: TourProduct[] = [
  {
    id: "my-jerusalem-day",
    status: "published",
    operatorId: "moshe-barak",
    originIds: ["tel-aviv", "jerusalem"],
    destinationIds: ["jerusalem"],
    tagIds: ["heritage", "christian"],
    title: "Jerusalem at your own pace",
    summary:
      "Enjoy a flexible private drive through Jerusalem, with a customized route built around your interests, preferred stops and schedule.",
    duration: "Full day · Customized itinerary",
    length: "full-day",
    format: "private",
    formatLabel: "Private car & driver",
    pickup: "Hotel pickup and final drop-off agreed in advance",
    inclusions: "Private vehicle and driver for your customized route",
  },
  {
    id: "my-tel-aviv-day",
    status: "published",
    operatorId: "moshe-barak",
    originIds: ["tel-aviv"],
    destinationIds: ["tel-aviv"],
    tagIds: ["heritage", "art"],
    title: "Tel Aviv & Jaffa at your own pace",
    summary:
      "Explore Tel Aviv and Old Jaffa by private vehicle, with your choice of neighborhoods, scenic stops and markets. I arrange the driving and pickup around your plans. A licensed guide is separate.",
    duration: "Full day · Customized itinerary",
    length: "full-day",
    format: "private",
    formatLabel: "Private car & driver",
    pickup: "Pickup and return locations agreed in advance",
    inclusions: "Private vehicle and driver; professional guiding and admissions are separate",
  },
  {
    id: "my-masada-day",
    status: "published",
    operatorId: "moshe-barak",
    originIds: ["tel-aviv"],
    destinationIds: ["masada", "dead-sea"],
    tagIds: ["heritage", "nature"],
    title: "Masada & Dead Sea private day from Tel Aviv",
    summary:
      "Leave the coast for Masada's dramatic desert setting and a relaxing Dead Sea beach stop. I arrange your private drive around your preferred pace, with a return to Tel Aviv at the end of the day.",
    duration: "9 hours",
    durationMinutes: 540,
    length: "full-day",
    format: "private",
    formatLabel: "Private car & driver",
    pickup: "Accommodation pickup and return in Tel Aviv",
    inclusions: "Private vehicle and dedicated driver; guiding and admissions extra",
    price: ownerDayTripRate(2100, "owner-masada-tel-aviv"),
  },
  {
    id: "my-masada-jerusalem",
    status: "published",
    operatorId: "moshe-barak",
    originIds: ["jerusalem"],
    destinationIds: ["masada", "dead-sea"],
    tagIds: ["heritage", "nature"],
    title: "Masada & Dead Sea private day from Jerusalem",
    summary:
      "Head down from Jerusalem into the Judean Desert for Masada and time beside the Dead Sea. I help you balance the fortress visit and beach stop, then arrange the drive back to your accommodation.",
    duration: "8 hours",
    durationMinutes: 480,
    length: "full-day",
    format: "private",
    formatLabel: "Private car & driver",
    pickup: "Accommodation pickup and return in Jerusalem",
    inclusions: "Private vehicle and dedicated driver; guiding and admissions extra",
    price: ownerDayTripRate(2100, "owner-masada-jerusalem"),
  },
  {
    id: "my-north-coast-day",
    status: "published",
    operatorId: "moshe-barak",
    originIds: ["tel-aviv"],
    destinationIds: ["caesarea", "haifa", "akko"],
    tagIds: ["heritage", "nature"],
    title: "Caesarea, Haifa & Acre private day from Tel Aviv",
    summary:
      "Follow the Mediterranean north to Caesarea's Roman remains, Haifa's viewpoints and Acre's historic lanes. I plan the driving around your chosen stops, with pickup and return in Tel Aviv.",
    duration: "9 hours",
    durationMinutes: 540,
    length: "full-day",
    format: "private",
    formatLabel: "Private car & driver",
    pickup: "Accommodation pickup and return in Tel Aviv",
    inclusions: "Private vehicle and dedicated driver; guiding and admissions extra",
    price: ownerDayTripRate(2000, "owner-north-coast-tel-aviv"),
  },
  {
    id: "my-north-coast-jerusalem",
    status: "published",
    operatorId: "moshe-barak",
    originIds: ["jerusalem"],
    destinationIds: ["caesarea", "haifa", "akko"],
    tagIds: ["heritage", "nature"],
    title: "Caesarea, Haifa & Acre private day from Jerusalem",
    summary:
      "Trade Jerusalem's hills for a day of coastal ruins, sea views and Acre's Old City. I shape a realistic route through Caesarea and Haifa, allowing for the longer drive and your return to Jerusalem.",
    duration: "10 hours",
    durationMinutes: 600,
    length: "full-day",
    format: "private",
    formatLabel: "Private car & driver",
    pickup: "Accommodation pickup and return in Jerusalem",
    inclusions: "Private vehicle and dedicated driver; guiding and admissions extra",
    price: ownerDayTripRate(2700, "owner-north-coast-jerusalem"),
  },
  {
    id: "my-galilee-day",
    status: "published",
    operatorId: "moshe-barak",
    originIds: ["tel-aviv"],
    destinationIds: ["nazareth", "galilee"],
    tagIds: ["christian", "nature"],
    title: "Nazareth & Sea of Galilee private day from Tel Aviv",
    summary:
      "Explore Nazareth's Christian heritage and the peaceful landscapes around the Sea of Galilee. I help you choose the churches and lakeside stops that matter most, with private transport back to Tel Aviv.",
    duration: "10 hours",
    durationMinutes: 600,
    length: "full-day",
    format: "private",
    formatLabel: "Private car & driver",
    pickup: "Accommodation pickup and return in Tel Aviv",
    inclusions: "Private vehicle and dedicated driver; guiding and admissions extra",
    price: ownerDayTripRate(2300, "owner-galilee-tel-aviv"),
  },
  {
    id: "my-galilee-jerusalem",
    status: "published",
    operatorId: "moshe-barak",
    originIds: ["jerusalem"],
    destinationIds: ["nazareth", "galilee"],
    tagIds: ["christian", "nature"],
    title: "Nazareth & Sea of Galilee private day from Jerusalem",
    summary:
      "Journey north from Jerusalem to Nazareth and selected sites around the Sea of Galilee. I plan a focused day around your interests, from ancient Capernaum to lakeside churches, before returning you to Jerusalem.",
    duration: "10 hours",
    durationMinutes: 600,
    length: "full-day",
    format: "private",
    formatLabel: "Private car & driver",
    pickup: "Accommodation pickup and return in Jerusalem",
    inclusions: "Private vehicle and dedicated driver; guiding and admissions extra",
    price: ownerDayTripRate(2900, "owner-galilee-jerusalem"),
  },
  {
    id: "jerusalem-city-market",
    status: "published",
    operatorId: "tourist-israel",
    originIds: ["jerusalem"],
    destinationIds: ["jerusalem"],
    tagIds: ["heritage"],
    title: "Jerusalem Old City, Neighborhoods and Market",
    summary:
      "Walk from the Old City into modern Jerusalem via Jaffa Street and Davidka Square. The market stop changes on Shabbat and holidays.",
    duration: "10 hrs",
    durationMinutes: 600,
    length: "full-day",
    format: "shared",
    formatLabel: "Guided group tour",
    pickup: "Confirm the meeting point in Jerusalem",
    inclusions: "Guided sightseeing. Check the itinerary for your date.",
    rating: {
      ...jerusalemListings["jerusalem-city-market"].rating,
      checkedAt: jerusalemCheckDate,
      sourceUrl: jerusalemListings["jerusalem-city-market"].sourceUrl,
    },
  },
  {
    id: "jerusalem-silk-workshop",
    status: "published",
    operatorId: "avigael-creation",
    originIds: ["jerusalem"],
    destinationIds: ["jerusalem"],
    tagIds: ["art"],
    title: "Private Silk Painting Workshop in Jerusalem",
    summary:
      "Paint a silk wall hanging in a private studio session with a Jerusalem artist and take your finished piece home.",
    duration: "1.5 hrs",
    durationMinutes: 90,
    length: "short",
    format: "private",
    formatLabel: "Private art workshop",
    pickup: "Confirm the meeting point in Jerusalem",
    inclusions: "Silk painting instruction",
    rating: {
      ...jerusalemListings["jerusalem-silk-workshop"].rating,
      checkedAt: jerusalemCheckDate,
      sourceUrl: jerusalemListings["jerusalem-silk-workshop"].sourceUrl,
    },
  },
  {
    id: "jerusalem-full-local",
    status: "published",
    operatorId: "bein-harim",
    originIds: ["jerusalem"],
    destinationIds: ["jerusalem"],
    tagIds: ["heritage", "christian"],
    title: "Jerusalem Full-Day Tour from Jerusalem",
    summary:
      "Visit the Old City and Yad Vashem on a guided day from Jerusalem. Check the alternative itinerary on days the museum closes.",
    duration: "8 hrs",
    durationMinutes: 480,
    length: "full-day",
    format: "shared",
    formatLabel: "Group tour",
    pickup: "Confirm the Jerusalem meeting point with the operator",
    inclusions: "Guiding. Check admission fees and pickup for your chosen date.",
    rating: {
      ...jerusalemListings["jerusalem-full-local"].rating,
      checkedAt: jerusalemCheckDate,
      sourceUrl: jerusalemListings["jerusalem-full-local"].sourceUrl,
    },
  },
  {
    id: "jerusalem-guided-private",
    status: "published",
    operatorId: "israel-in-color",
    originIds: ["jerusalem"],
    destinationIds: ["jerusalem"],
    tagIds: ["heritage", "christian"],
    title: "Private Jerusalem Highlights with a Local Guide",
    summary:
      "Choose a short visit or a full day with a private guide, from the Mount of Olives viewpoint to the Western Wall.",
    duration: "3–9 hrs",
    durationMinutes: 540,
    length: "full-day",
    format: "private",
    formatLabel: "Private guided tour",
    pickup: "Confirm the Jerusalem meeting point with the operator",
    inclusions: "Guiding. Check admission fees and pickup for your chosen date.",
    rating: {
      ...jerusalemListings["jerusalem-guided-private"].rating,
      checkedAt: jerusalemCheckDate,
      sourceUrl: jerusalemListings["jerusalem-guided-private"].sourceUrl,
    },
  },
  {
    id: "jerusalem-christian-zion",
    status: "published",
    operatorId: "bein-harim",
    originIds: ["jerusalem"],
    destinationIds: ["jerusalem"],
    tagIds: ["heritage", "christian"],
    title: "Christian Heritage Walk and Mount Zion",
    summary:
      "Explore Christian landmarks on Mount Zion and follow the Via Dolorosa through the Old City to the Church of the Holy Sepulchre.",
    duration: "7–8 hrs",
    durationMinutes: 480,
    length: "full-day",
    format: "shared",
    formatLabel: "Group tour",
    pickup: "Confirm the Jerusalem meeting point with the operator",
    inclusions: "Guiding. Check admission fees and pickup for your chosen date.",
    rating: {
      ...jerusalemListings["jerusalem-christian-zion"].rating,
      checkedAt: jerusalemCheckDate,
      sourceUrl: jerusalemListings["jerusalem-christian-zion"].sourceUrl,
    },
  },
  {
    id: "jerusalem-olives-city",
    status: "published",
    operatorId: "bein-harim",
    originIds: ["jerusalem"],
    destinationIds: ["jerusalem"],
    tagIds: ["heritage", "christian"],
    title: "Mount of Olives and Old City Tour",
    summary:
      "Start with a panoramic view from the Mount of Olives and continue on foot to the Western Wall and the Church of the Holy Sepulchre. The provider calls this a half-day tour but lists approximately 7 hours. Confirm the schedule before booking.",
    duration: "7 hrs",
    durationMinutes: 420,
    length: "short",
    format: "shared",
    formatLabel: "Group tour",
    pickup: "Confirm the Jerusalem meeting point with the operator",
    inclusions: "Guiding. Check admission fees and pickup for your chosen date.",
    rating: {
      ...jerusalemListings["jerusalem-olives-city"].rating,
      checkedAt: jerusalemCheckDate,
      sourceUrl: jerusalemListings["jerusalem-olives-city"].sourceUrl,
    },
  },
  {
    id: "jerusalem-old-city-walk",
    status: "published",
    operatorId: "abraham-tlalim",
    originIds: ["jerusalem"],
    destinationIds: ["jerusalem"],
    tagIds: ["heritage", "christian"],
    title: "Old City of Jerusalem guided walking tour",
    summary:
      "Explore the Old City's religious landmarks, historic lanes and markets on a focused guided walk.",
    duration: "About 4 hours",
    durationMinutes: 240,
    length: "short",
    format: "shared",
    formatLabel: "Guided walking tour",
    pickup: "Jaffa Gate meeting point",
    inclusions: "Guiding; confirm access to individual religious sites",
    note: "Access to the Temple Mount changes on Fridays, Saturdays and religious holidays.",
    rating: {
      ...jerusalemListings["jerusalem-old-city-walk"].rating,
      checkedAt: jerusalemCheckDate,
      sourceUrl: jerusalemListings["jerusalem-old-city-walk"].sourceUrl,
    },
  },
  {
    id: "jerusalem-private-oldcity-walk",
    status: "published",
    operatorId: "genesis-boutique",
    originIds: ["jerusalem"],
    destinationIds: ["jerusalem"],
    tagIds: ["heritage", "christian"],
    title: "Private Jerusalem Old City walking tour",
    summary:
      "Walk through Old City quarters and landmark sites with a guide dedicated to your group.",
    duration: "3–4 hours",
    durationMinutes: 240,
    length: "short",
    format: "private",
    formatLabel: "Private guided walking tour",
    pickup: "Jerusalem meeting point selected when booking",
    inclusions: "Private guided walking; Western Wall Tunnels entry is extra",
    rating: {
      ...jerusalemListings["jerusalem-private-oldcity-walk"].rating,
      checkedAt: jerusalemCheckDate,
      sourceUrl: jerusalemListings["jerusalem-private-oldcity-walk"].sourceUrl,
    },
  },
  {
    id: "jerusalem-beyond-walls",
    status: "published",
    operatorId: "urban-adventures",
    originIds: ["jerusalem"],
    destinationIds: ["jerusalem"],
    tagIds: ["heritage", "food"],
    title: "Beyond the Walls: Jerusalem & Mahane Yehuda",
    summary:
      "Discover Jerusalem's nineteenth-century neighborhoods and finish with food tastings in the market.",
    duration: "About 3 hours",
    durationMinutes: 180,
    length: "short",
    format: "shared",
    formatLabel: "Small-group walking & tasting",
    pickup: "New Gate; finishes at Mahane Yehuda Market",
    inclusions: "Local English-speaking guide and listed food tastings",
    note: "The end point differs from the meeting point; confirm tour dates and dietary needs.",
    rating: {
      ...jerusalemListings["jerusalem-beyond-walls"].rating,
      checkedAt: jerusalemCheckDate,
      sourceUrl: jerusalemListings["jerusalem-beyond-walls"].sourceUrl,
    },
  },
  {
    id: "jerusalem-street-art-walk",
    status: "published",
    operatorId: "grafitiyul",
    originIds: ["jerusalem"],
    destinationIds: ["jerusalem"],
    tagIds: ["art"],
    title: "Jerusalem graffiti & street art walk",
    summary: "Explore murals and street art around central Jerusalem with a local artist guide.",
    duration: "About 1 hour",
    durationMinutes: 60,
    length: "short",
    format: "shared",
    formatLabel: "Guided street-art walk",
    pickup: "Davidka Square, central Jerusalem",
    inclusions: "Local artist guide; walking tour",
    rating: {
      ...jerusalemListings["jerusalem-street-art-walk"].rating,
      checkedAt: jerusalemCheckDate,
      sourceUrl: jerusalemListings["jerusalem-street-art-walk"].sourceUrl,
    },
  },
  {
    id: "jerusalem-day-tel-aviv",
    status: "published",
    operatorId: "bein-harim",
    originIds: ["tel-aviv"],
    destinationIds: ["jerusalem"],
    tagIds: ["heritage", "christian"],
    title: "Jerusalem full-day tour from Tel Aviv",
    summary:
      "Travel to Jerusalem for Old City landmarks and panoramic views, combining coach transport with guided walking.",
    duration: "About 10 hours",
    durationMinutes: 600,
    length: "full-day",
    format: "shared",
    formatLabel: "Shared guided day trip",
    pickup: "Selected central Tel Aviv hotels; confirm your meeting hotel",
    inclusions: "Guide and air-conditioned transportation",
    note: "The itinerary varies by operating day; check the exact stops and admissions.",
    rating: {
      ...jerusalemListings["jerusalem-day-tel-aviv"].rating,
      checkedAt: jerusalemCheckDate,
      sourceUrl: jerusalemListings["jerusalem-day-tel-aviv"].sourceUrl,
    },
  },
  {
    id: "jerusalem-bethlehem-private",
    status: "published",
    operatorId: "bein-harim",
    originIds: ["jerusalem"],
    destinationIds: ["jerusalem", "bethlehem"],
    tagIds: ["heritage", "christian"],
    title: "Private Jerusalem & Bethlehem tour",
    summary:
      "Explore the Old City and Bethlehem's Nativity Church with private guiding, including a local guide change in Bethlehem.",
    duration: "About 10 hours",
    durationMinutes: 600,
    length: "full-day",
    format: "private",
    formatLabel: "Private guided tour",
    pickup: "Jerusalem address pickup; confirm the address with the operator",
    inclusions: "Private guiding and arranged transportation",
    note: "Confirm documents, crossing arrangements and the current church itinerary.",
  },
  {
    id: "tel-aviv-carmel-group",
    status: "published",
    operatorId: "be-tel-aviv",
    originIds: ["tel-aviv"],
    destinationIds: ["tel-aviv"],
    tagIds: ["food"],
    title: "Carmel Market tasting walk",
    summary:
      "Taste local foods with a small group while exploring the stalls and stories of Carmel Market.",
    duration: "2 hrs",
    durationMinutes: 120,
    length: "short",
    format: "shared",
    formatLabel: "Small-group food walk",
    pickup: "Confirm the meeting point and pickup options",
    inclusions: "Guiding. Check the booking page for inclusions and conditions.",
    rating: {
      ...telAvivListings["tel-aviv-carmel-group"].rating,
      checkedAt: telAvivCheckDate,
      sourceUrl: telAvivListings["tel-aviv-carmel-group"].sourceUrl,
    },
  },
  {
    id: "tel-aviv-jaffa-private",
    status: "published",
    operatorId: "amazing-jerusalem",
    originIds: ["tel-aviv"],
    destinationIds: ["tel-aviv"],
    tagIds: ["heritage"],
    title: "Private Jaffa & Tel Aviv guided tour",
    summary: "Explore Jaffa and Tel Aviv on a private guided itinerary with a flexible pace.",
    duration: "6 hrs",
    durationMinutes: 360,
    length: "full-day",
    format: "private",
    formatLabel: "Private guided tour",
    pickup: "Confirm the meeting point and pickup options",
    inclusions: "Guiding. Check the booking page for inclusions and conditions.",
    rating: {
      ...telAvivListings["tel-aviv-jaffa-private"].rating,
      checkedAt: telAvivCheckDate,
      sourceUrl: telAvivListings["tel-aviv-jaffa-private"].sourceUrl,
    },
  },
  {
    id: "tel-aviv-jaffa-private-drive",
    status: "published",
    operatorId: "zelkind-bible-land",
    originIds: ["tel-aviv"],
    destinationIds: ["tel-aviv"],
    tagIds: ["heritage", "art"],
    title: "Private Tel Aviv & Jaffa tour with transport",
    summary: "Discover Old Jaffa and Tel Aviv with a private guide and vehicle for your group.",
    duration: "5 hrs",
    durationMinutes: 300,
    length: "full-day",
    format: "private",
    formatLabel: "Private guided tour",
    pickup: "Confirm the meeting point and pickup options",
    inclusions: "Guiding. Check the booking page for inclusions and conditions.",
    rating: {
      ...telAvivListings["tel-aviv-jaffa-private-drive"].rating,
      checkedAt: telAvivCheckDate,
      sourceUrl: telAvivListings["tel-aviv-jaffa-private-drive"].sourceUrl,
    },
  },
  {
    id: "jaffa-carmel-walk",
    status: "published",
    operatorId: "tourist-israel",
    originIds: ["tel-aviv"],
    destinationIds: ["tel-aviv"],
    tagIds: ["heritage", "food", "art"],
    title: "Jaffa, Tel Aviv & Carmel Market walking tour",
    summary:
      "Walk from Old Jaffa through city neighborhoods and finish with local flavours at Carmel Market.",
    duration: "About 6 hours",
    durationMinutes: 360,
    length: "full-day",
    format: "shared",
    formatLabel: "Guided walking & tasting tour",
    pickup: "Meet at The Setai in Jaffa; walking tour",
    inclusions: "Guide and Carmel Market tastings",
    rating: {
      ...telAvivListings["jaffa-carmel-walk"].rating,
      checkedAt: telAvivCheckDate,
      sourceUrl: telAvivListings["jaffa-carmel-walk"].sourceUrl,
    },
  },
  {
    id: "tel-aviv-street-art",
    status: "published",
    operatorId: "be-tel-aviv",
    originIds: ["tel-aviv"],
    destinationIds: ["tel-aviv"],
    tagIds: ["art"],
    title: "Tel Aviv street art & graffiti walk",
    summary:
      "Discover Florentin's murals and street art with a guide who explains the stories behind the walls.",
    duration: "About 2 hours",
    durationMinutes: 120,
    length: "short",
    format: "shared",
    formatLabel: "Guided walking tour",
    pickup: "Tel Aviv meeting point; confirm the exact location",
    inclusions: "Local guide; walking between neighborhood stops",
    rating: {
      ...telAvivListings["tel-aviv-street-art"].rating,
      checkedAt: telAvivCheckDate,
      sourceUrl: telAvivListings["tel-aviv-street-art"].sourceUrl,
    },
  },
  {
    id: "old-jaffa-walk",
    status: "published",
    operatorId: "attractions4us",
    originIds: ["tel-aviv"],
    destinationIds: ["tel-aviv"],
    tagIds: ["heritage"],
    title: "Old Jaffa, port & flea market walking tour",
    summary:
      "Discover Jaffa's historic hill, port and flea market with a local guide, exploring the city's oldest streets.",
    duration: "About 1½ hours",
    durationMinutes: 90,
    length: "short",
    format: "shared",
    formatLabel: "Guided walking tour",
    pickup: "Yefet Street in Jaffa; confirm the bakery meeting point",
    inclusions: "Walking guide; site entry depends on opening and prayer times",
    note: "The route has steps and slopes, and access to religious sites is not guaranteed.",
    rating: {
      ...telAvivListings["old-jaffa-walk"].rating,
      checkedAt: telAvivCheckDate,
      sourceUrl: telAvivListings["old-jaffa-walk"].sourceUrl,
    },
  },
  {
    id: "neve-tzedek-walk",
    status: "published",
    operatorId: "tel-aviv-walks",
    originIds: ["tel-aviv"],
    destinationIds: ["tel-aviv"],
    tagIds: ["heritage", "art"],
    title: "Neve Tzedek cultural walking tour",
    summary: "Explore restored streets, galleries and the Suzanne Dellal area with a local guide.",
    duration: "About 1½ hours",
    durationMinutes: 90,
    length: "short",
    format: "shared",
    formatLabel: "Guided neighborhood walk",
    pickup: "Shabazi Street; finishes near Shenkar Street",
    inclusions: "Live local English-speaking guide",
    note: "Check the final meeting point and mobility restrictions.",
    rating: {
      ...telAvivListings["neve-tzedek-walk"].rating,
      checkedAt: telAvivCheckDate,
      sourceUrl: telAvivListings["neve-tzedek-walk"].sourceUrl,
    },
  },
  {
    id: "carmel-market-food-tour",
    status: "published",
    operatorId: "localocal",
    originIds: ["tel-aviv"],
    destinationIds: ["tel-aviv"],
    tagIds: ["food", "heritage"],
    title: "Carmel Market food-tasting tour",
    summary:
      "Taste local dishes as a guide leads you through Carmel Market and the nearby Yemenite Quarter.",
    duration: "About 3 hours",
    durationMinutes: 180,
    length: "short",
    format: "shared",
    formatLabel: "Small-group food walk",
    pickup: "HaCarmel Street meeting point",
    inclusions: "Local guide and listed food tastings",
    note: "Notify the operator of dietary requirements; tasting selections can change.",
    rating: {
      ...telAvivListings["carmel-market-food-tour"].rating,
      checkedAt: telAvivCheckDate,
      sourceUrl: telAvivListings["carmel-market-food-tour"].sourceUrl,
    },
  },
  {
    id: "tel-aviv-cycling",
    status: "published",
    operatorId: "abraham-tlalim",
    originIds: ["tel-aviv"],
    destinationIds: ["tel-aviv"],
    tagIds: ["art", "heritage"],
    title: "Tel Aviv guided cycling tour",
    summary:
      "Cycle through waterfront paths and central neighborhoods with a guide, stopping to discover city highlights.",
    duration: "About 3 hours",
    durationMinutes: 180,
    length: "short",
    format: "shared",
    formatLabel: "Guided cycling tour",
    pickup: "Abraham Tel Aviv, HaRakevet Street",
    inclusions: "Bike, helmet and guide",
    note: "Check cycling skill, minimum age and the active tour route before booking.",
  },
  {
    id: "tel-aviv-jaffa-bike",
    status: "published",
    operatorId: "mikey-bikey",
    originIds: ["tel-aviv"],
    destinationIds: ["tel-aviv"],
    tagIds: ["art", "heritage"],
    title: "Tel Aviv & Jaffa guided bike tour",
    summary:
      "Cycle through waterfront paths and central neighborhoods with a guide, stopping to discover city highlights.",
    duration: "About 3 hours",
    durationMinutes: 180,
    length: "short",
    format: "shared",
    formatLabel: "Guided cycling tour",
    pickup: "Confirm the meeting point with the operator",
    inclusions: "Bike, helmet and guide",
    note: "Check cycling skill, minimum age and the active tour route before booking.",
    rating: {
      ...telAvivListings["tel-aviv-jaffa-bike"].rating,
      checkedAt: telAvivCheckDate,
      sourceUrl: telAvivListings["tel-aviv-jaffa-bike"].sourceUrl,
    },
  },
  {
    id: "white-city-audio",
    status: "published",
    operatorId: "voicemap",
    originIds: ["tel-aviv"],
    destinationIds: ["tel-aviv"],
    tagIds: ["art", "heritage"],
    title: "White City Bauhaus self-guided audio walk",
    summary:
      "Follow an audio route around Tel Aviv's modernist architecture and White City history at your own pace.",
    duration: "40–60 minutes",
    durationMinutes: 60,
    length: "short",
    format: "independent",
    formatLabel: "Self-guided audio tour",
    pickup: "Begin around Dizengoff Square with the VoiceMap app",
    inclusions: "English audio commentary and offline maps; smartphone not included",
    note: "The audio experience is not a live guided tour. Review the provider's non-refundable booking terms.",
    rating: {
      ...telAvivListings["white-city-audio"].rating,
      checkedAt: telAvivCheckDate,
      sourceUrl: telAvivListings["white-city-audio"].sourceUrl,
    },
  },
  {
    id: "tel-aviv-jaffa-small-group",
    status: "published",
    operatorId: "hallelujah-tours",
    originIds: ["tel-aviv"],
    destinationIds: ["tel-aviv"],
    tagIds: ["heritage", "art"],
    title: "Tel Aviv & Old Jaffa small-group highlights",
    summary:
      "See Neve Tzedek, the White City's architecture and Jaffa's historic streets on an intimate group walk.",
    duration: "3–4 hours",
    durationMinutes: 210,
    length: "short",
    format: "shared",
    formatLabel: "Small-group city walking tour",
    pickup: "Meet at Dan Panorama Tel Aviv; finishes near Jaffa Clock Tower",
    inclusions: "Licensed guide; food and drinks are separate",
    note: "The operator may require a minimum group size; check dates and meeting details.",
    rating: {
      ...telAvivListings["tel-aviv-jaffa-small-group"].rating,
      checkedAt: telAvivCheckDate,
      sourceUrl: telAvivListings["tel-aviv-jaffa-small-group"].sourceUrl,
    },
  },
  {
    id: "masada-dead-sea-tel-aviv",
    status: "published",
    operatorId: "bein-harim",
    originIds: ["tel-aviv"],
    destinationIds: ["masada", "dead-sea"],
    tagIds: ["heritage", "nature"],
    title: "Masada & Dead Sea day trip from Tel Aviv",
    summary:
      "Combine the ancient mountaintop fortress with a designated Dead Sea beach stop on a guided day out.",
    duration: "About 10 hours",
    durationMinutes: 600,
    length: "full-day",
    format: "shared",
    formatLabel: "Shared guided day trip",
    pickup: "Selected Tel Aviv pickup hotels; confirm your location",
    inclusions: "Guiding and transportation; check cable car and beach inclusions",
    rating: {
      ...desertToursListings["masada-dead-sea-tel-aviv"].rating,
      checkedAt: desertToursCheckDate,
      sourceUrl: desertToursListings["masada-dead-sea-tel-aviv"].sourceUrl,
    },
  },
  {
    id: "masada-ein-gedi-dead-sea",
    status: "published",
    operatorId: "abraham-tlalim",
    originIds: ["tel-aviv"],
    destinationIds: ["masada", "ein-gedi", "dead-sea"],
    tagIds: ["heritage", "nature"],
    title: "Masada, Ein Gedi & the Dead Sea",
    summary: "A longer desert day combining Masada, an Ein Gedi stop and time beside the Dead Sea.",
    duration: "About 12 hours",
    durationMinutes: 720,
    length: "full-day",
    format: "independent",
    formatLabel: "Shared transport & host",
    pickup: "Meet at Abraham Tel Aviv",
    inclusions: "Transport and English-speaking host; site visits at your own pace",
    note: "Admissions and cable car may cost extra. Confirm the open Ein Gedi route and guiding inclusions.",
    rating: {
      ...desertToursListings["masada-ein-gedi-dead-sea"].rating,
      checkedAt: desertToursCheckDate,
      sourceUrl: desertToursListings["masada-ein-gedi-dead-sea"].sourceUrl,
    },
  },
  {
    id: "masada-dead-sea-jerusalem",
    status: "published",
    operatorId: "bein-harim",
    originIds: ["jerusalem"],
    destinationIds: ["masada", "dead-sea"],
    tagIds: ["heritage", "nature"],
    title: "Masada & Dead Sea guided day from Jerusalem",
    summary:
      "Explore Masada's fortress with a guide before visiting a designated Dead Sea beach on a full-day coach trip.",
    duration: "About 9 hours",
    durationMinutes: 540,
    length: "full-day",
    format: "shared",
    formatLabel: "Guided group day tour",
    pickup: "Selected Jerusalem hotels; confirm the assigned pickup",
    inclusions: "Guide and round-trip coach transport; park entry and cable car may be extra",
    note: "Confirm the precise beach, admission fees and hotel pickup before booking.",
    rating: {
      ...desertToursListings["masada-dead-sea-jerusalem"].rating,
      checkedAt: desertToursCheckDate,
      sourceUrl: desertToursListings["masada-dead-sea-jerusalem"].sourceUrl,
    },
  },
  {
    id: "masada-ein-gedi-jerusalem",
    status: "published",
    operatorId: "tourist-israel",
    originIds: ["jerusalem"],
    destinationIds: ["masada", "ein-gedi", "dead-sea"],
    tagIds: ["heritage", "nature"],
    title: "Masada, Ein Gedi & Dead Sea from Jerusalem",
    summary:
      "Combine Masada's archaeological plateau, a possible Ein Gedi nature stop and time at a Dead Sea beach.",
    duration: "About 10 hours",
    durationMinutes: 600,
    length: "full-day",
    format: "shared",
    formatLabel: "Guided group day tour",
    pickup: "David Citadel Hotel, Jerusalem; verify before departure",
    inclusions: "Guide and group transport; national park, cable car, reserve and beach fees extra",
    note: "Flood-related access changes at Ein Gedi may alter this itinerary. Confirm the stop with the operator.",
    rating: {
      ...desertToursListings["masada-ein-gedi-jerusalem"].rating,
      checkedAt: desertToursCheckDate,
      sourceUrl: desertToursListings["masada-ein-gedi-jerusalem"].sourceUrl,
    },
  },
  {
    id: "masada-sunrise-tel-aviv",
    status: "published",
    operatorId: "tourist-israel",
    originIds: ["tel-aviv"],
    destinationIds: ["masada", "ein-gedi", "dead-sea"],
    tagIds: ["nature", "heritage"],
    title: "Masada sunrise hike, Ein Gedi & Dead Sea from Tel Aviv",
    summary:
      "Leave before dawn to climb Masada's Snake Path, then continue to an Ein Gedi stop and the Dead Sea.",
    duration: "About 12 hours",
    durationMinutes: 720,
    length: "full-day",
    format: "shared",
    formatLabel: "Guided sunrise hike & day trip",
    pickup: "Kaufmann Street 2, Tel Aviv; check 2 AM departure",
    inclusions:
      "Transport and tour escort; Masada, reserve and beach entry and descent cable car may cost extra",
    note: "The uphill Snake Path is strenuous and exposed. Ein Gedi access or routing may change after flooding.",
    rating: {
      ...desertToursListings["masada-sunrise-tel-aviv"].rating,
      checkedAt: desertToursCheckDate,
      sourceUrl: desertToursListings["masada-sunrise-tel-aviv"].sourceUrl,
    },
  },
  {
    id: "masada-sunrise-jerusalem",
    status: "published",
    operatorId: "tourist-israel",
    originIds: ["jerusalem"],
    destinationIds: ["masada", "ein-gedi", "dead-sea"],
    tagIds: ["nature", "heritage"],
    title: "Masada sunrise hike, Ein Gedi & Dead Sea from Jerusalem",
    summary:
      "Travel in the early hours for a Snake Path ascent to Masada, followed by a possible Ein Gedi visit and Dead Sea time.",
    duration: "About 10 hours",
    durationMinutes: 600,
    length: "full-day",
    format: "shared",
    formatLabel: "Guided sunrise hike & day trip",
    pickup: "David Citadel Hotel, Jerusalem; check 3 AM departure",
    inclusions:
      "Transportation and tour escort; site, reserve, beach and descent cable-car fees may be extra",
    note: "Physically demanding sunrise hike. Confirm the operator's Ein Gedi alternatives and current site entry requirements.",
    rating: {
      ...desertToursListings["masada-sunrise-jerusalem"].rating,
      checkedAt: desertToursCheckDate,
      sourceUrl: desertToursListings["masada-sunrise-jerusalem"].sourceUrl,
    },
  },
  {
    id: "dead-sea-relax-tel-aviv",
    status: "published",
    operatorId: "bein-harim",
    originIds: ["tel-aviv"],
    destinationIds: ["dead-sea"],
    tagIds: ["nature", "water"],
    title: "Dead Sea relaxation day from Tel Aviv",
    summary:
      "Spend a day relaxing at a designated Dead Sea bathing area with round-trip shared transport from Tel Aviv.",
    duration: "About 10 hours",
    durationMinutes: 600,
    length: "full-day",
    format: "shared",
    formatLabel: "Shared beach day trip",
    pickup: "Selected Tel Aviv hotels; confirm the pickup in writing",
    inclusions:
      "Transport and hotel pickup; verify beach entry, facilities and optional treatments",
    note: "This tour focuses on the Dead Sea and does not include visiting Masada.",
    rating: {
      ...desertToursListings["dead-sea-relax-tel-aviv"].rating,
      checkedAt: desertToursCheckDate,
      sourceUrl: desertToursListings["dead-sea-relax-tel-aviv"].sourceUrl,
    },
  },
  {
    id: "dead-sea-relax-jerusalem",
    status: "published",
    operatorId: "bein-harim",
    originIds: ["jerusalem"],
    destinationIds: ["dead-sea"],
    tagIds: ["nature", "water"],
    title: "Dead Sea relaxation day from Jerusalem",
    summary:
      "Travel from Jerusalem for extended beach time at the Dead Sea, with a guided group transfer and optional wellness activities.",
    duration: "About 10 hours",
    durationMinutes: 600,
    length: "full-day",
    format: "shared",
    formatLabel: "Shared beach day trip",
    pickup: "Selected Jerusalem hotels; confirm the pickup in writing",
    inclusions: "Coach transport and tour escort; optional spa treatments and meals extra",
    note: "This is a Dead Sea beach excursion, not a visit to Masada. Confirm beach facilities for your date.",
    rating: {
      ...desertToursListings["dead-sea-relax-jerusalem"].rating,
      checkedAt: desertToursCheckDate,
      sourceUrl: desertToursListings["dead-sea-relax-jerusalem"].sourceUrl,
    },
  },
  {
    id: "jerusalem-bethlehem-shared",
    status: "published",
    operatorId: "bein-harim",
    originIds: ["tel-aviv"],
    destinationIds: ["jerusalem", "bethlehem"],
    tagIds: ["heritage", "christian"],
    title: "Jerusalem & Bethlehem day trip from Tel Aviv",
    summary:
      "Discover major Old City landmarks and continue to Bethlehem's Christian heritage sites in one full day.",
    duration: "About 10 hours",
    durationMinutes: 600,
    length: "full-day",
    format: "shared",
    formatLabel: "Shared guided day trip",
    pickup: "Tel Aviv pickup; choose the offered meeting location",
    inclusions: "Guided visits and transportation; check the selected option",
    note: "Bring the documents required by the operator for your travel date.",
    rating: {
      ...jerusalemListings["jerusalem-bethlehem-shared"].rating,
      checkedAt: jerusalemCheckDate,
      sourceUrl: jerusalemListings["jerusalem-bethlehem-shared"].sourceUrl,
    },
  },
  {
    id: "bethlehem-jericho-jordan",
    status: "published",
    operatorId: "elijah-tours",
    originIds: ["jerusalem"],
    destinationIds: ["bethlehem", "jericho", "jordan-river"],
    tagIds: ["christian", "heritage"],
    title: "Bethlehem, Jericho & Qasr al-Yahud from Jerusalem",
    summary:
      "Visit Bethlehem's Church of the Nativity, Jericho's historic sites and the Qasr al-Yahud baptismal site on the lower Jordan River.",
    duration: "About 8–11 hours",
    durationMinutes: 660,
    length: "full-day",
    format: "shared",
    formatLabel: "Bethlehem-guided day trip",
    pickup: "David Citadel Hotel in Jerusalem; confirm before departure",
    inclusions:
      "Round-trip transportation, licensed local guiding in Bethlehem; Jericho sites visited independently",
    note: "Qasr al-Yahud appears explicitly in the supplier itinerary. Jericho cable car and Mount of Temptation are not included as stops; site admission, grotto access and checkpoints may vary.",
    rating: {
      ...desertToursListings["bethlehem-jericho-jordan"].rating,
      checkedAt: desertToursCheckDate,
      sourceUrl: desertToursListings["bethlehem-jericho-jordan"].sourceUrl,
    },
  },
  {
    id: "bethlehem-halfday-jerusalem",
    status: "published",
    operatorId: "elijah-tours",
    originIds: ["jerusalem"],
    destinationIds: ["bethlehem"],
    tagIds: ["christian", "heritage"],
    title: "Bethlehem half-day guided tour from Jerusalem",
    summary:
      "Visit Nativity Church, Manger Square, the Milk Grotto and Shepherds' Field with a local guide.",
    duration: "About 4 hours",
    durationMinutes: 240,
    length: "short",
    format: "shared",
    formatLabel: "Guided Bethlehem half-day",
    pickup: "David Citadel Hotel, Jerusalem; verify departure time",
    inclusions: "Return transport from Jerusalem and guided visits to the named Bethlehem sites",
    note: "Entry to the Birth Grotto is subject to religious services and queues; tour operators may have nationality and documentation restrictions.",
    rating: {
      ...desertToursListings["bethlehem-halfday-jerusalem"].rating,
      checkedAt: desertToursCheckDate,
      sourceUrl: desertToursListings["bethlehem-halfday-jerusalem"].sourceUrl,
    },
  },
  {
    id: "bethlehem-private-halfday",
    status: "published",
    operatorId: "elijah-tours",
    originIds: ["jerusalem", "tel-aviv"],
    destinationIds: ["bethlehem"],
    tagIds: ["christian", "heritage"],
    title: "Private Bethlehem half-day tour",
    summary:
      "Travel to Bethlehem with your own group to visit the Church of the Nativity, Shepherds' Field and other Christian landmarks.",
    duration: "3–5 hours",
    durationMinutes: 300,
    length: "short",
    format: "private",
    formatLabel: "Private guided Bethlehem tour",
    pickup: "Choose an eligible pickup in Jerusalem or Tel Aviv with the operator",
    inclusions: "Private transport and licensed local Bethlehem guide",
    note: "Select the correct departure option; access to the Nativity Grotto is not guaranteed.",
    rating: {
      ...desertToursListings["bethlehem-private-halfday"].rating,
      checkedAt: desertToursCheckDate,
      sourceUrl: desertToursListings["bethlehem-private-halfday"].sourceUrl,
    },
  },
  {
    id: "bethlehem-jericho-qasr-small-group",
    status: "published",
    operatorId: "jerutours",
    originIds: ["jerusalem"],
    destinationIds: ["bethlehem", "jericho", "jordan-river"],
    tagIds: ["christian", "heritage"],
    title: "Bethlehem, Jericho & Qasr al-Yahud small-group tour",
    summary:
      "Combine Bethlehem's churches, Jericho and an explicitly listed visit to the Qasr al-Yahud baptismal site.",
    duration: "7–9 hours",
    durationMinutes: 540,
    length: "full-day",
    format: "shared",
    formatLabel: "Small-group guided tour",
    pickup: "David Citadel Hotel, Jerusalem; confirm the meeting time",
    inclusions: "Group transport and English guiding in Bethlehem and Jericho",
    note: "Qasr al-Yahud may close due to security or weather. Mount of Temptation cable-car fees and baptismal arrangements are separate.",
    rating: {
      ...desertToursListings["bethlehem-jericho-qasr-small-group"].rating,
      checkedAt: desertToursCheckDate,
      sourceUrl: desertToursListings["bethlehem-jericho-qasr-small-group"].sourceUrl,
    },
  },
  {
    id: "bethlehem-jericho-qasr-tel-aviv",
    status: "published",
    operatorId: "bein-harim",
    originIds: ["tel-aviv"],
    destinationIds: ["bethlehem", "jericho", "jordan-river"],
    tagIds: ["christian", "heritage"],
    title: "Bethlehem, Jericho & Qasr al-Yahud from Tel Aviv",
    summary:
      "A full-day guided itinerary through Jericho, Bethlehem and the Qasr al-Yahud baptismal site from Tel Aviv.",
    duration: "About 11 hours",
    durationMinutes: 660,
    length: "full-day",
    format: "shared",
    formatLabel: "Guided coach day trip",
    pickup: "Tel Aviv hotel pickup; verify the selected location and return",
    inclusions: "Shared transport and tour guide; check precise site admissions",
    note: "Qasr al-Yahud is listed in this product's current title. Confirm checkpoint access, site operation and itinerary details before booking.",
    rating: {
      ...desertToursListings["bethlehem-jericho-qasr-tel-aviv"].rating,
      checkedAt: desertToursCheckDate,
      sourceUrl: desertToursListings["bethlehem-jericho-qasr-tel-aviv"].sourceUrl,
    },
  },
  {
    id: "bethlehem-qasr-dead-sea",
    status: "published",
    operatorId: "fun-time-tour",
    originIds: ["tel-aviv"],
    destinationIds: ["bethlehem", "jericho", "jordan-river", "dead-sea"],
    tagIds: ["christian", "heritage", "nature"],
    title: "Bethlehem, Jericho, Qasr al-Yahud & Dead Sea",
    summary:
      "Travel through Bethlehem and Jericho, visit the Qasr al-Yahud baptismal site and add a Dead Sea beach stop.",
    duration: "About 10 hours",
    durationMinutes: 600,
    length: "full-day",
    format: "shared",
    formatLabel: "Guided full-day combination",
    pickup: "Choose the offered meeting point and confirm the actual departure city",
    inclusions:
      "Group transport, visits to the advertised sites and designated Dead Sea beach entry",
    note: "The itinerary has several major stops; confirm actual time at Qasr al-Yahud, each site and the return location.",
    rating: {
      value: 4.9,
      count: 20,
      checkedAt: "2026-11-21",
      sourceUrl:
        "https://www.viator.com/tours/Jerusalem/Day-tour-to-Bethlehem-Jericho-Jordan-River-Qasr-al-Yahud-and-the-Dead-Sea/d921-152120P56",
    },
  },
  {
    id: "masada-private-jerusalem",
    status: "published",
    operatorId: "bein-harim",
    originIds: ["jerusalem"],
    destinationIds: ["masada", "dead-sea"],
    tagIds: ["heritage", "nature"],
    title: "Private Masada & Dead Sea day from Jerusalem",
    summary:
      "Travel with your own guide and vehicle to the fortress and the Dead Sea. Confirm optional stops and admission fees.",
    duration: "10 hours",
    durationMinutes: 600,
    length: "full-day",
    format: "private",
    formatLabel: "Private guided day tour",
    pickup: "Hotel pickup in Jerusalem",
    inclusions: "Private guiding and transport. Admission and meals extra.",
    rating: {
      ...desertToursListings["masada-private-jerusalem"].rating,
      checkedAt: desertToursCheckDate,
      sourceUrl: desertToursListings["masada-private-jerusalem"].sourceUrl,
    },
  },
  {
    id: "masada-bedouin-small-group",
    status: "published",
    operatorId: "hallelujah-tours",
    originIds: ["jerusalem"],
    destinationIds: ["masada", "dead-sea"],
    tagIds: ["heritage", "nature"],
    title: "Masada, Dead Sea & Bedouin hospitality small-group tour",
    summary:
      "Explore Masada and the Dead Sea with a local guide and a Bedouin hospitality stop. A minimum of four participants is required.",
    duration: "7–8 hours",
    durationMinutes: 480,
    length: "full-day",
    format: "shared",
    formatLabel: "Small-group guided day trip",
    pickup: "Pickup at an agreed Jerusalem address",
    inclusions: "Guide and transport. Park entry and food extra.",
    rating: {
      ...desertToursListings["masada-bedouin-small-group"].rating,
      checkedAt: desertToursCheckDate,
      sourceUrl: desertToursListings["masada-bedouin-small-group"].sourceUrl,
    },
  },
  {
    id: "jericho-jordan-dead-sea-tel-aviv",
    status: "published",
    operatorId: "bein-harim",
    originIds: ["tel-aviv"],
    destinationIds: ["jericho", "jordan-river", "dead-sea"],
    tagIds: ["heritage", "christian", "nature"],
    title: "Jericho, Qasr al-Yahud & Dead Sea from Tel Aviv",
    summary:
      "Combine Jericho and the Mount of Temptation area with the Jordan River baptismal site and a Dead Sea beach stop. This itinerary focuses on the Jordan Valley.",
    duration: "10–12 hours",
    durationMinutes: 720,
    length: "full-day",
    format: "shared",
    formatLabel: "Guided group day trip",
    pickup: "Check available Tel Aviv hotel pickup points",
    inclusions: "Guiding and transport. Confirm site and cable car fees.",
    rating: {
      ...desertToursListings["jericho-jordan-dead-sea-tel-aviv"].rating,
      checkedAt: desertToursCheckDate,
      sourceUrl: desertToursListings["jericho-jordan-dead-sea-tel-aviv"].sourceUrl,
    },
  },
  {
    id: "bethlehem-dead-sea-jerusalem",
    status: "published",
    operatorId: "elijah-tours",
    originIds: ["jerusalem"],
    destinationIds: ["bethlehem", "dead-sea"],
    tagIds: ["heritage", "christian", "nature"],
    title: "Bethlehem & Dead Sea day tour from Jerusalem",
    summary:
      "Visit Bethlehem’s Nativity Church with a local guide, then spend free time at the Dead Sea beach.",
    duration: "8–11 hours",
    durationMinutes: 660,
    length: "full-day",
    format: "shared",
    formatLabel: "Guided Bethlehem visit & beach day",
    pickup: "Confirm the Jerusalem meeting point",
    inclusions: "Round-trip transportation and local guiding. Verify beach fees.",
    rating: {
      ...desertToursListings["bethlehem-dead-sea-jerusalem"].rating,
      checkedAt: desertToursCheckDate,
      sourceUrl: desertToursListings["bethlehem-dead-sea-jerusalem"].sourceUrl,
    },
  },
  {
    id: "jerusalem-bethlehem-jerusalem",
    status: "published",
    operatorId: "bein-harim",
    originIds: ["jerusalem"],
    destinationIds: ["jerusalem", "bethlehem"],
    tagIds: ["heritage", "christian"],
    title: "Jerusalem & Bethlehem day trip from Jerusalem",
    summary:
      "Combine the Old City of Jerusalem with Bethlehem’s Church of the Nativity and other religious landmarks.",
    duration: "10 hours",
    durationMinutes: 600,
    length: "full-day",
    format: "shared",
    formatLabel: "Guided group day trip",
    pickup: "Confirm the Jerusalem meeting point",
    inclusions: "Guiding and transport as listed by the operator",
    rating: {
      ...desertToursListings["jerusalem-bethlehem-jerusalem"].rating,
      checkedAt: desertToursCheckDate,
      sourceUrl: desertToursListings["jerusalem-bethlehem-jerusalem"].sourceUrl,
    },
  },
  {
    id: "jerusalem-bethlehem-dead-sea-tel-aviv",
    status: "published",
    operatorId: "tourist-israel",
    originIds: ["tel-aviv"],
    destinationIds: ["jerusalem", "bethlehem", "dead-sea"],
    tagIds: ["heritage", "christian", "nature"],
    title: "Jerusalem, Bethlehem & Dead Sea from Tel Aviv",
    summary:
      "Combine the Old City, a Nativity Church visit and time at the Dead Sea on a busy day trip.",
    duration: "10 hours",
    durationMinutes: 600,
    length: "full-day",
    format: "shared",
    formatLabel: "Guided group day trip",
    pickup: "Confirm the Tel Aviv meeting point",
    inclusions: "Transportation and guiding. Confirm admission and beach charges.",
    rating: {
      ...desertToursListings["jerusalem-bethlehem-dead-sea-tel-aviv"].rating,
      checkedAt: desertToursCheckDate,
      sourceUrl: desertToursListings["jerusalem-bethlehem-dead-sea-tel-aviv"].sourceUrl,
    },
  },
  {
    id: "nazareth-galilee-tel-aviv",
    status: "published",
    operatorId: "bein-harim",
    originIds: ["tel-aviv"],
    destinationIds: ["nazareth", "galilee", "jordan-river"],
    tagIds: ["christian", "nature"],
    title: "Nazareth & Sea of Galilee guided day from Tel Aviv",
    summary:
      "A full-day guided tour of the Annunciation, lakeside Gospel sites and a stop at Yardenit on the Jordan River.",
    duration: "About 10 hours",
    durationMinutes: 600,
    length: "full-day",
    format: "shared",
    formatLabel: "Shared guided day trip",
    pickup: "Selected Tel Aviv hotels; choose the correct pickup point",
    inclusions: "Transport and professional guide; check admissions and selected-language options",
    note: "The listed Jordan River stop is Yardenit. Baptism with clergy is not included automatically.",
    rating: {
      ...regionalToursListings["nazareth-galilee-tel-aviv"].rating,
      checkedAt: regionalToursCheckDate,
      sourceUrl: regionalToursListings["nazareth-galilee-tel-aviv"].sourceUrl,
    },
  },
  {
    id: "galilee-nazareth-jordan",
    status: "published",
    operatorId: "tourist-israel",
    originIds: ["tel-aviv", "jerusalem"],
    destinationIds: ["nazareth", "galilee", "jordan-river"],
    tagIds: ["christian", "nature"],
    title: "Galilee, Nazareth & Jordan River",
    summary:
      "Visit Nazareth and Galilee highlights with departure options from Tel Aviv or Jerusalem.",
    duration: "About 12 hours",
    durationMinutes: 720,
    length: "full-day",
    format: "shared",
    formatLabel: "Shared guided day trip",
    pickup: "Choose the Tel Aviv or Jerusalem departure option",
    inclusions: "Guided itinerary and transportation; verify the selected departure",
    note: "The river stop may change. Any baptism ceremony needs separate arrangements.",
    rating: {
      ...regionalToursListings["galilee-nazareth-jordan"].rating,
      checkedAt: regionalToursCheckDate,
      sourceUrl: regionalToursListings["galilee-nazareth-jordan"].sourceUrl,
    },
  },
  {
    id: "nazareth-galilee-jerusalem",
    status: "published",
    operatorId: "bein-harim",
    originIds: ["jerusalem"],
    destinationIds: ["nazareth", "galilee", "jordan-river"],
    tagIds: ["christian", "nature"],
    title: "Nazareth & Sea of Galilee guided day from Jerusalem",
    summary:
      "Visit Nazareth's main churches, Capernaum and Tabgha before a Yardenit Jordan River stop and return to Jerusalem.",
    duration: "About 12 hours",
    durationMinutes: 720,
    length: "full-day",
    format: "shared",
    formatLabel: "Shared guided day trip",
    pickup: "Selected central Jerusalem hotels; confirm the final meeting point",
    inclusions: "Coach transport, guide and listed site admissions; check any extras",
    note: "Several scenic places, including Mount Tabor, are pass-by views rather than guided stops; baptism is not included.",
    rating: {
      ...regionalToursListings["nazareth-galilee-jerusalem"].rating,
      checkedAt: regionalToursCheckDate,
      sourceUrl: regionalToursListings["nazareth-galilee-jerusalem"].sourceUrl,
    },
  },
  {
    id: "galilee-christian-jerusalem",
    status: "published",
    operatorId: "cto-israel",
    originIds: ["jerusalem"],
    destinationIds: ["nazareth", "galilee"],
    tagIds: ["christian", "heritage"],
    title: "Christian heritage of Galilee from Jerusalem",
    summary:
      "A guided day focused on Nazareth, Capernaum, Tabgha and lakeside locations connected to the New Testament.",
    duration: "About 11 hours",
    durationMinutes: 660,
    length: "full-day",
    format: "shared",
    formatLabel: "Guided Christian heritage day",
    pickup: "Jerusalem hotel pickup; confirm your scheduled collection",
    inclusions: "Guided visits, transport and the admissions listed by the supplier",
    note: "The route can include viewpoints rather than a full visit at each landmark. Confirm access and the day's schedule.",
  },
  {
    id: "nazareth-tiberias-tel-aviv",
    status: "published",
    operatorId: "click-tours",
    originIds: ["tel-aviv"],
    destinationIds: ["nazareth", "galilee", "jordan-river"],
    tagIds: ["christian", "nature"],
    title: "Nazareth, Tiberias & Sea of Galilee from Tel Aviv",
    summary:
      "Visit the Annunciation and St Joseph's Church, Capernaum and Tabgha, with a Yardenit stop near the lake.",
    duration: "About 10 hours",
    durationMinutes: 600,
    length: "full-day",
    format: "shared",
    formatLabel: "Guided group day trip",
    pickup: "Selected Tel Aviv, Herzliya or Netanya hotel pickups",
    inclusions: "Guide, round-trip transport and the supplier's listed admission fees",
    note: "Cana, the Mount of Beatitudes and Tiberias may be drive-by views only, not separate guided visits.",
    rating: {
      value: 4.5,
      count: 6,
      checkedAt: "2026-11-21",
      sourceUrl:
        "https://www.viator.com/tours/Tel-Aviv/Nazareth-Tiberias-and-the-Sea-of-Galilee-Day-Trip-from-Tel-Aviv/d920-88630P11",
    },
  },
  {
    id: "galilee-private-tel-aviv",
    status: "published",
    operatorId: "bein-harim",
    originIds: ["tel-aviv"],
    destinationIds: ["nazareth", "galilee", "jordan-river"],
    tagIds: ["christian", "heritage"],
    title: "Private Nazareth & Sea of Galilee tour from Tel Aviv",
    summary:
      "A privately guided journey to Nazareth, Cana, Capernaum, Tiberias and an optional Yardenit stop.",
    duration: "About 10 hours",
    durationMinutes: 600,
    length: "full-day",
    format: "private",
    formatLabel: "Private licensed-guide day tour",
    pickup: "Tel Aviv accommodation; arrange with the booking operator",
    inclusions:
      "Private licensed guide and vehicle; check Capernaum entry, meals and optional activities",
    note: "Any lake boat ride or river baptism is optional and may cost extra. This is an external guided tour, not my driver-only service.",
    rating: {
      ...regionalToursListings["galilee-private-tel-aviv"].rating,
      checkedAt: regionalToursCheckDate,
      sourceUrl: regionalToursListings["galilee-private-tel-aviv"].sourceUrl,
    },
  },
  {
    id: "galilee-private-jerusalem",
    status: "published",
    operatorId: "bein-harim",
    originIds: ["jerusalem"],
    destinationIds: ["nazareth", "galilee", "jordan-river"],
    tagIds: ["christian", "heritage"],
    title: "Private Nazareth & Sea of Galilee tour from Jerusalem",
    summary:
      "Explore Nazareth, Capernaum, Tabgha and Tiberias with a private guide and a flexible route from Jerusalem.",
    duration: "About 10 hours",
    durationMinutes: 600,
    length: "full-day",
    format: "private",
    formatLabel: "Private guided day tour",
    pickup: "Jerusalem hotel or approved meeting point; confirm your booking",
    inclusions: "Private transport and licensed guide; admissions and optional baptisms are extra",
    note: "The route can be customized; the full stop list is not guaranteed without confirming it with the guide.",
    rating: {
      ...regionalToursListings["galilee-private-jerusalem"].rating,
      checkedAt: regionalToursCheckDate,
      sourceUrl: regionalToursListings["galilee-private-jerusalem"].sourceUrl,
    },
  },
  {
    id: "nazareth-magdala-private",
    status: "published",
    operatorId: "hands-on-israel",
    originIds: ["tel-aviv"],
    destinationIds: ["nazareth", "galilee", "jordan-river"],
    tagIds: ["christian", "heritage"],
    title: "Private Nazareth, Magdala & Galilee heritage tour",
    summary:
      "A private journey from Tel Aviv through Nazareth, Magdala, Capernaum and Tiberias, with a possible stop at Yardenit.",
    duration: "6–8 hours",
    durationMinutes: 480,
    length: "full-day",
    format: "private",
    formatLabel: "Private guided sightseeing",
    pickup: "Tel Aviv-area pickup; confirm with Hands on Israel",
    inclusions: "Private vehicle and guide; verify entry tickets and requested stops",
    note: "Attractions include Magdala and Hamat Tiberias; the advertised list is extensive for the stated duration, so confirm pacing.",
    rating: {
      ...regionalToursListings["nazareth-magdala-private"].rating,
      checkedAt: regionalToursCheckDate,
      sourceUrl: regionalToursListings["nazareth-magdala-private"].sourceUrl,
    },
  },
  {
    id: "caesarea-haifa-akko",
    status: "published",
    operatorId: "bein-harim",
    originIds: ["tel-aviv"],
    destinationIds: ["caesarea", "haifa", "akko"],
    tagIds: ["heritage", "nature"],
    title: "Caesarea, Haifa & Akko from Tel Aviv",
    summary:
      "Discover Roman coastal heritage, Haifa's garden views and the streets of historic Akko in a full day.",
    duration: "About 11 hours",
    durationMinutes: 660,
    length: "full-day",
    format: "shared",
    formatLabel: "Shared guided day trip",
    pickup: "Selected Tel Aviv pickup locations",
    inclusions: "Guide and transportation; check entrance inclusions",
    note: "Some versions mention Rosh Hanikra; confirm the actual operating route before booking.",
    rating: {
      ...regionalToursListings["caesarea-haifa-akko"].rating,
      checkedAt: regionalToursCheckDate,
      sourceUrl: regionalToursListings["caesarea-haifa-akko"].sourceUrl,
    },
  },
  {
    id: "north-coast-small-group",
    status: "published",
    operatorId: "hallelujah-tours",
    originIds: ["tel-aviv"],
    destinationIds: ["caesarea", "haifa", "akko"],
    tagIds: ["heritage", "nature"],
    title: "Caesarea, Haifa & Acre in a small group",
    summary:
      "A smaller guided group visits the northern coast's Roman remains, garden views and Old City landmarks.",
    duration: "About 8–10 hours",
    durationMinutes: 480,
    length: "full-day",
    format: "shared",
    formatLabel: "Small group · up to 10",
    pickup: "Tel Aviv hotel or address, subject to operator approval",
    inclusions: "Licensed guide and vehicle; entry fees and meals extra",
    note: "A minimum participation requirement applies; confirm the departure.",
    rating: {
      ...regionalToursListings["north-coast-small-group"].rating,
      checkedAt: regionalToursCheckDate,
      sourceUrl: regionalToursListings["north-coast-small-group"].sourceUrl,
    },
  },
  {
    id: "coast-coach-tel-aviv",
    status: "published",
    operatorId: "bein-harim",
    originIds: ["tel-aviv"],
    destinationIds: ["caesarea", "haifa", "akko"],
    tagIds: ["heritage", "nature"],
    title: "Caesarea, Haifa, Rosh Hanikra & Akko from Tel Aviv",
    summary:
      "A shared guided day visiting Caesarea’s Roman remains, Haifa’s Bahá’í Gardens viewpoint and Akko’s Old City, with an advertised Rosh Hanikra grotto stop.",
    duration: "About 10 hours",
    durationMinutes: 600,
    length: "full-day",
    format: "shared",
    formatLabel: "Guided coach day tour",
    pickup: "Selected Tel Aviv hotel pickup locations; confirm the assigned point",
    inclusions:
      "Coach transport and guide; the supplier lists selected national-park and grotto entries",
    note: "Rosh Hanikra is on the advertised itinerary but access may change. Confirm the grottos, garden viewpoint and any ticket charges.",
    rating: {
      ...regionalToursListings["coast-coach-tel-aviv"].rating,
      checkedAt: regionalToursCheckDate,
      sourceUrl: regionalToursListings["coast-coach-tel-aviv"].sourceUrl,
    },
  },
  {
    id: "coast-coach-jerusalem",
    status: "published",
    operatorId: "bein-harim",
    originIds: ["jerusalem"],
    destinationIds: ["caesarea", "haifa", "akko"],
    tagIds: ["heritage", "nature"],
    title: "Caesarea, Haifa, Rosh Hanikra & Akko from Jerusalem",
    summary:
      "Discover Roman Caesarea, panoramic Haifa and the Crusader sites of Akko on a shared day tour with an advertised Rosh Hanikra visit.",
    duration: "About 12 hours",
    durationMinutes: 720,
    length: "full-day",
    format: "shared",
    formatLabel: "Guided coach day tour",
    pickup: "Selected Jerusalem hotels; confirm the assigned pickup and departure time",
    inclusions: "Coach travel, guide and selected listed attraction admissions",
    note: "Rosh Hanikra and border-area access are subject to current restrictions. Confirm actual included tickets and return time.",
    rating: {
      ...regionalToursListings["coast-coach-jerusalem"].rating,
      checkedAt: regionalToursCheckDate,
      sourceUrl: regionalToursListings["coast-coach-jerusalem"].sourceUrl,
    },
  },
  {
    id: "coast-akko-jerusalem",
    status: "published",
    operatorId: "tourist-israel",
    originIds: ["jerusalem"],
    destinationIds: ["caesarea", "haifa", "akko"],
    tagIds: ["heritage", "nature"],
    title: "Caesarea, Haifa & Akko heritage day from Jerusalem",
    summary:
      "Visit Caesarea’s ancient coastal city, Akko’s Crusader-era monuments and Haifa’s viewpoints on a group tour from Jerusalem.",
    duration: "About 13 hours",
    durationMinutes: 780,
    length: "full-day",
    format: "shared",
    formatLabel: "Guided heritage day trip",
    pickup: "David Citadel Hotel, King David Street 7, Jerusalem; verify the meeting time",
    inclusions:
      "Guide and shared transport; Caesarea and Akko attractions have separately advertised admissions",
    note: "This product lists Caesarea, Akko and Haifa, not guaranteed grotto entry. Check the chosen-date itinerary and admission costs.",
    rating: {
      ...regionalToursListings["coast-akko-jerusalem"].rating,
      checkedAt: regionalToursCheckDate,
      sourceUrl: regionalToursListings["coast-akko-jerusalem"].sourceUrl,
    },
  },
  {
    id: "coast-private-jerusalem-tel-aviv",
    status: "published",
    operatorId: "click-tours",
    originIds: ["jerusalem", "tel-aviv"],
    destinationIds: ["caesarea", "haifa", "akko"],
    tagIds: ["heritage", "nature"],
    title: "Private Caesarea, Haifa & Acre tour from Jerusalem or Tel Aviv",
    summary:
      "A licensed private-guide day through Roman Caesarea, Haifa’s gardens viewpoint, Akko’s Old City and an advertised northern coastal viewpoint.",
    duration: "About 10 hours",
    durationMinutes: 600,
    length: "full-day",
    format: "private",
    formatLabel: "Private licensed-guide day",
    pickup: "Eligible hotel or private-address pickup in Jerusalem or Tel Aviv; confirm the option",
    inclusions:
      "Private air-conditioned vehicle, qualified guide and pickup; site admissions may be extra",
    note: "Rosh Hanikra and border-area viewpoints are subject to access restrictions; Caesarea and Akko tickets are not included in the displayed itinerary.",
  },
  {
    id: "coast-private-cross-israel",
    status: "published",
    operatorId: "cross-israel",
    originIds: ["jerusalem", "tel-aviv"],
    destinationIds: ["caesarea", "haifa", "akko"],
    tagIds: ["heritage", "nature"],
    title: "Private Caesarea, Haifa & Akko day with local guide",
    summary:
      "A small private-group itinerary linking Caesarea, Haifa’s Bahá’í Gardens viewpoint and Akko’s old market, with an advertised optional northern border stop.",
    duration: "8–10 hours",
    durationMinutes: 600,
    length: "full-day",
    format: "private",
    formatLabel: "Private guide & vehicle",
    pickup: "Hotel or address in Tel Aviv or Jerusalem; agree your pickup with the operator",
    inclusions:
      "Private air-conditioned vehicle, authorised guide and pickup; selected attraction fees extra",
    note: "The advertised Rosh Hanikra grotto visit depends on current site access. The tour provider lists up to seven guests.",
    rating: {
      ...regionalToursListings["coast-private-cross-israel"].rating,
      checkedAt: regionalToursCheckDate,
      sourceUrl: regionalToursListings["coast-private-cross-israel"].sourceUrl,
    },
  },
  {
    id: "coast-private-rosh-hanikra",
    status: "published",
    operatorId: "ilya-pevzner",
    originIds: ["tel-aviv"],
    destinationIds: ["caesarea", "haifa", "akko"],
    tagIds: ["heritage", "nature"],
    title: "Private northern coast & Rosh Hanikra from Tel Aviv",
    summary:
      "A privately guided trip covering Caesarea, Haifa’s garden viewpoints and Akko, with an advertised Rosh Hanikra grotto visit.",
    duration: "8–10 hours",
    durationMinutes: 600,
    length: "full-day",
    format: "private",
    formatLabel: "Private licensed-guide day",
    pickup: "Tel Aviv hotel pickup; final location arranged directly with the guide",
    inclusions: "Private transport and licensed guide; admissions, meals and gratuities extra",
    note: "Rosh Hanikra and access near the northern border must be confirmed for the booking date; longer visits may affect the schedule.",
    rating: {
      ...regionalToursListings["coast-private-rosh-hanikra"].rating,
      checkedAt: regionalToursCheckDate,
      sourceUrl: regionalToursListings["coast-private-rosh-hanikra"].sourceUrl,
    },
  },

  {
    id: "ramon-heart-negev",
    status: "published",
    operatorId: "eyal-korin",
    originIds: ["mitzpe-ramon"],
    destinationIds: ["ramon-crater"],
    tagIds: ["nature", "heritage"],
    title: "Heart of the Negev: Ramon Crater & Avdat",
    summary:
      "Explore the crater by 4x4, visit the Nabataean ruins of Avdat and walk among ancient rock engravings.",
    duration: "About 8 hours",
    durationMinutes: 480,
    length: "full-day",
    format: "private",
    formatLabel: "Private guided desert day",
    pickup: "Mitzpe Ramon hotels or agreed meeting point",
    inclusions: "Private transport and professional guide",
    note: "Food and admission fees are extra. Confirm walking requirements and permitted access.",
    rating: {
      ...regionalToursListings["ramon-heart-negev"].rating,
      checkedAt: regionalToursCheckDate,
      sourceUrl: regionalToursListings["ramon-heart-negev"].sourceUrl,
    },
  },
  {
    id: "ramon-day-tel-aviv",
    status: "published",
    operatorId: "gokedem",
    originIds: ["tel-aviv", "jerusalem"],
    destinationIds: ["ramon-crater"],
    tagIds: ["nature", "heritage"],
    title: "Private Negev & Ramon Crater day from Tel Aviv",
    summary:
      "Travel south for a 4x4 journey into Ramon Crater, Avdat and Mamshit, with desert heritage and a Bedouin meal.",
    duration: "About 10 hours",
    durationMinutes: 600,
    length: "full-day",
    format: "private",
    formatLabel: "Private guided 4x4 day",
    pickup: "Tel Aviv or Jerusalem pickup, confirm selected option",
    inclusions: "Private transport, guiding and advertised meals and site tickets",
    note: "Price varies by group size. Confirm actual itinerary, pickup and return time.",
    rating: {
      ...regionalToursListings["ramon-day-tel-aviv"].rating,
      checkedAt: regionalToursCheckDate,
      sourceUrl: regionalToursListings["ramon-day-tel-aviv"].sourceUrl,
    },
  },
  {
    id: "golan-small-group",
    status: "published",
    operatorId: "hallelujah-tours",
    originIds: ["tel-aviv"],
    destinationIds: ["golan"],
    tagIds: ["nature", "heritage"],
    title: "Galilee & southern Golan Heights small-group day",
    summary:
      "Visit Nazareth, the Sea of Galilee and Yardenit before ascending to the southern Golan Heights.",
    duration: "8–10 hours",
    durationMinutes: 540,
    length: "full-day",
    format: "shared",
    formatLabel: "Small guided group",
    pickup: "Selected Tel Aviv hotels",
    inclusions: "Licensed guide, vehicle and hotel pickup",
    note: "Meals are extra. Minimum participants may apply, and the route depends on access.",
    rating: {
      ...regionalToursListings["golan-small-group"].rating,
      checkedAt: regionalToursCheckDate,
      sourceUrl: regionalToursListings["golan-small-group"].sourceUrl,
    },
  },
  {
    id: "golan-safed-private",
    status: "published",
    operatorId: "hands-on-israel",
    originIds: ["tel-aviv"],
    destinationIds: ["golan"],
    tagIds: ["nature", "heritage"],
    title: "Private Golan Heights & Safed day tour",
    summary:
      "See Mount Bental and Katzrin before continuing to Safed's historic synagogues and Rosh Pina.",
    duration: "6–8 hours",
    durationMinutes: 420,
    length: "full-day",
    format: "private",
    formatLabel: "Private guided sightseeing",
    pickup: "Tel Aviv hotel pickup",
    inclusions: "Private guide and vehicle, verify admissions",
    note: "Confirm the sightseeing itinerary and current access.",
    rating: {
      ...regionalToursListings["golan-safed-private"].rating,
      checkedAt: regionalToursCheckDate,
      sourceUrl: regionalToursListings["golan-safed-private"].sourceUrl,
    },
  },
  {
    id: "golan-national-parks",
    status: "published",
    operatorId: "local-verified-via-viator",
    originIds: ["tel-aviv"],
    destinationIds: ["golan"],
    tagIds: ["nature", "heritage"],
    title: "Private Tel Dan, Banias & Nimrod Fortress tour",
    summary:
      "Explore northern nature reserves and historic sites, including Tel Dan, Banias and Nimrod Fortress.",
    duration: "About 8 hours",
    durationMinutes: 480,
    length: "full-day",
    format: "private",
    formatLabel: "Private guided nature and heritage day",
    pickup: "Tel Aviv hotel pickup",
    inclusions: "Private vehicle and guide, verify included admission fees",
    note: "Confirm which trails and national park sites are open before booking.",
    rating: {
      ...regionalToursListings["golan-national-parks"].rating,
      checkedAt: regionalToursCheckDate,
      sourceUrl: regionalToursListings["golan-national-parks"].sourceUrl,
    },
  },
  {
    id: "golan-two-day",
    status: "published",
    operatorId: "bein-harim",
    originIds: ["jerusalem"],
    destinationIds: ["golan"],
    tagIds: ["nature", "heritage"],
    title: "Two-day northern Israel tour from Jerusalem",
    summary:
      "Combine Mount Bental and Katzrin in the Golan with Nazareth and the Sea of Galilee on a two-day guided trip.",
    duration: "2 days",
    durationMinutes: 2880,
    length: "full-day",
    format: "shared",
    formatLabel: "Shared overnight guided tour",
    pickup: "Selected Jerusalem hotels",
    inclusions: "Guide, transport, overnight accommodation and breakfast",
    note: "Check meal and admission inclusions, room basis and cancellation terms.",
    rating: {
      ...regionalToursListings["golan-two-day"].rating,
      checkedAt: regionalToursCheckDate,
      sourceUrl: regionalToursListings["golan-two-day"].sourceUrl,
    },
  },
  {
    id: "eilat-intro-dive",
    status: "published",
    operatorId: "ahla-diving",
    originIds: ["eilat"],
    destinationIds: ["eilat"],
    tagIds: ["water", "nature"],
    title: "Introduction to scuba diving in Eilat",
    summary:
      "Try an introductory dive with a private instructor on the Red Sea reef, with briefing and equipment preparation.",
    duration: "About 2 hours",
    durationMinutes: 120,
    length: "short",
    format: "private",
    formatLabel: "Private introductory dive",
    pickup: "Ahla Diving Centre, confirm exact meeting point",
    inclusions: "Instructor, equipment and advertised dive session",
    note: "Check age, swimming and medical requirements and the actual underwater duration.",
    rating: {
      ...regionalToursListings["eilat-intro-dive"].rating,
      checkedAt: regionalToursCheckDate,
      sourceUrl: regionalToursListings["eilat-intro-dive"].sourceUrl,
    },
  },
  {
    id: "eilat-night-jeep",
    status: "published",
    operatorId: "sole-jeep",
    originIds: ["eilat"],
    destinationIds: ["eilat"],
    tagIds: ["nature"],
    title: "Summer night Jeep tour with mountain picnic",
    summary: "Explore Eilat's mountains after dark on a guided off-road trip with a picnic stop.",
    duration: "About 3 hours",
    durationMinutes: 180,
    length: "short",
    format: "shared",
    formatLabel: "Guided evening Jeep trip",
    pickup: "Local Eilat hotel pickup, verify selected option",
    inclusions: "Guided Jeep ride and advertised picnic",
    note: "Seasonal activity. Confirm dates, weather and pickup.",
    rating: {
      ...regionalToursListings["eilat-night-jeep"].rating,
      checkedAt: regionalToursCheckDate,
      sourceUrl: regionalToursListings["eilat-night-jeep"].sourceUrl,
    },
  },
  {
    id: "eilat-ebike",
    status: "published",
    operatorId: "desert-riders-eilat",
    originIds: ["eilat"],
    destinationIds: ["eilat"],
    tagIds: ["nature"],
    title: "Electric mountain bike desert ride",
    summary:
      "Explore trails in the Eilat mountains on an electric mountain bike with a guide and views over the gulf.",
    duration: "About 2 hours",
    durationMinutes: 120,
    length: "short",
    format: "shared",
    formatLabel: "Small-group guided e-bike ride",
    pickup: "Camel Ranch, Eilat",
    inclusions: "Electric mountain bike, protective gear and guide",
    note: "Check minimum age, fitness, bike experience and weather restrictions.",
    rating: {
      ...regionalToursListings["eilat-ebike"].rating,
      checkedAt: regionalToursCheckDate,
      sourceUrl: regionalToursListings["eilat-ebike"].sourceUrl,
    },
  },
  {
    id: "ramon-jeep-adventure",
    status: "published",
    operatorId: "desert-prime",
    originIds: ["mitzpe-ramon"],
    destinationIds: ["ramon-crater"],
    tagIds: ["nature"],
    title: "Ramon Crater Jeep Adventure — 2 hours",
    summary:
      "A guided private 4x4 excursion through crater viewpoints, dry riverbeds and desert rock formations.",
    duration: "About 2 hours",
    durationMinutes: 120,
    length: "short",
    format: "private",
    formatLabel: "Private guided 4x4 tour",
    pickup: "Mitzpe Ramon hotel or agreed local pickup",
    inclusions: "Private Jeep with driver-guide and local pickup",
    note: "Despite the Viator region label Sde Boker, pickup is around Mitzpe Ramon; no Tel Aviv or Jerusalem transfer.",
    rating: {
      ...regionalToursListings["ramon-jeep-adventure"].rating,
      checkedAt: regionalToursCheckDate,
      sourceUrl: regionalToursListings["ramon-jeep-adventure"].sourceUrl,
    },
  },
  {
    id: "ramon-guided-jeep",
    status: "published",
    operatorId: "eyal-korin",
    originIds: ["mitzpe-ramon"],
    destinationIds: ["ramon-crater"],
    tagIds: ["nature"],
    title: "Explore Ramon Crater: 2-hour guided Jeep tour",
    summary:
      "Discover the makhtesh landscape and geology with a certified guide on an off-road journey.",
    duration: "About 2 hours",
    durationMinutes: 120,
    length: "short",
    format: "private",
    formatLabel: "Private Jeep & certified guide",
    pickup: "Hotels and agreed points within Mitzpe Ramon",
    inclusions: "Local pickup and private guided 4x4 tour",
    note: "Tour start varies by season and date; confirm directly with the operator.",
    rating: {
      ...regionalToursListings["ramon-guided-jeep"].rating,
      checkedAt: regionalToursCheckDate,
      sourceUrl: regionalToursListings["ramon-guided-jeep"].sourceUrl,
    },
  },
  {
    id: "ramon-jeep-hiking",
    status: "published",
    operatorId: "eyal-korin",
    originIds: ["mitzpe-ramon"],
    destinationIds: ["ramon-crater"],
    tagIds: ["nature"],
    title: "Full-day Ramon Crater Jeep & hiking tour",
    summary:
      "Combine off-road exploration with a guided desert walk to geological highlights and hidden viewpoints.",
    duration: "About 8 hours",
    durationMinutes: 480,
    length: "full-day",
    format: "private",
    formatLabel: "Private guided Jeep & hike",
    pickup: "Mitzpe Ramon-area meeting point or arranged pickup",
    inclusions:
      "Private guided day combining 4x4 driving and walking; verify food and any site admissions",
    note: "Longer walking requires suitable footwear, fitness and hydration; flash floods can affect planned routes.",
  },
  {
    id: "ramon-twilight-stars",
    status: "published",
    operatorId: "eyal-korin",
    originIds: ["mitzpe-ramon"],
    destinationIds: ["ramon-crater"],
    tagIds: ["nature"],
    title: "Ramon Crater sunset Jeep ride & stargazing",
    summary: "Combine a late-day desert 4x4 outing, bonfire and sky watching around Mitzpe Ramon.",
    duration: "About 4½ hours",
    durationMinutes: 270,
    length: "short",
    format: "private",
    formatLabel: "Private twilight 4x4 tour",
    pickup: "Mitzpe Ramon; confirm seasonal start time",
    inclusions: "Guided jeep outing and advertised evening activities",
    note: "Stargazing visibility depends on weather, moonlight and conditions; check exact bonfire arrangements.",
    rating: {
      ...regionalToursListings["ramon-twilight-stars"].rating,
      checkedAt: regionalToursCheckDate,
      sourceUrl: regionalToursListings["ramon-twilight-stars"].sourceUrl,
    },
  },
  {
    id: "ramon-cliff-rappelling",
    status: "published",
    operatorId: "desert-prime",
    originIds: ["mitzpe-ramon"],
    destinationIds: ["ramon-crater"],
    tagIds: ["nature"],
    title: "Rappelling down the Ramon Crater cliff",
    summary:
      "Try supervised rappelling on the crater rim with instruction and technical equipment.",
    duration: "About 2 hours",
    durationMinutes: 120,
    length: "short",
    format: "shared",
    formatLabel: "Guided cliff adventure",
    pickup: "Mitzpe Ramon cliffside activity meeting location; verify with the provider",
    inclusions: "Rappelling instruction and safety equipment; check the chosen activity",
    note: "Activity has physical and safety requirements; not equivalent to a casual crater walk.",
    rating: {
      ...regionalToursListings["ramon-cliff-rappelling"].rating,
      checkedAt: regionalToursCheckDate,
      sourceUrl: regionalToursListings["ramon-cliff-rappelling"].sourceUrl,
    },
  },
  {
    id: "ramon-geology-private",
    status: "published",
    operatorId: "desert-prime",
    originIds: ["mitzpe-ramon"],
    destinationIds: ["ramon-crater"],
    tagIds: ["nature"],
    title: "Get to Know the Ramon Crater",
    summary: "A focused private tour of crater geology, dry riverbeds and panoramic viewpoints.",
    duration: "About 2 hours",
    durationMinutes: 120,
    length: "short",
    format: "private",
    formatLabel: "Private guided geology tour",
    pickup: "Mitzpe Ramon; confirm local pickup and meeting point",
    inclusions: "Private all-terrain guided sightseeing of the crater",
    note: "A two-hour introduction rather than a longer hiking day.",
    rating: {
      ...regionalToursListings["ramon-geology-private"].rating,
      checkedAt: regionalToursCheckDate,
      sourceUrl: regionalToursListings["ramon-geology-private"].sourceUrl,
    },
  },
  {
    id: "ramon-in-depth",
    status: "published",
    operatorId: "desert-prime",
    originIds: ["mitzpe-ramon"],
    destinationIds: ["ramon-crater"],
    tagIds: ["nature"],
    title: "In-depth introduction to Ramon Crater",
    summary:
      "Explore geological layers, wildlife habitats and Gvanim Mountain on a four-hour private off-road outing.",
    duration: "About 4 hours",
    durationMinutes: 240,
    length: "short",
    format: "private",
    formatLabel: "Private guided 4x4 geology tour",
    pickup: "Hotel or arranged point within Mitzpe Ramon",
    inclusions: "Private off-road guide, coffee, tea and snacks; verify meals",
    note: "Lunch is not reliably included across descriptions; confirm the exact booking inclusions.",
    rating: {
      ...regionalToursListings["ramon-in-depth"].rating,
      checkedAt: regionalToursCheckDate,
      sourceUrl: regionalToursListings["ramon-in-depth"].sourceUrl,
    },
  },
  {
    id: "ramon-jeep-rappelling",
    status: "published",
    operatorId: "desert-prime",
    originIds: ["mitzpe-ramon"],
    destinationIds: ["ramon-crater"],
    tagIds: ["nature"],
    title: "Ramon Crater Jeep & rappelling adventure",
    summary: "A combined guided 4x4 journey and instructed rappelling experience near the crater.",
    duration: "About 2–3 hours",
    durationMinutes: 180,
    length: "short",
    format: "private",
    formatLabel: "Private guided Jeep & rappelling",
    pickup: "Hotels or agreed addresses in Mitzpe Ramon",
    inclusions: "4x4 experience, rappelling session, local pickup and water",
    note: "Confirm age, medical and mobility requirements before booking.",
    rating: {
      ...regionalToursListings["ramon-jeep-rappelling"].rating,
      checkedAt: regionalToursCheckDate,
      sourceUrl: regionalToursListings["ramon-jeep-rappelling"].sourceUrl,
    },
  },
  {
    id: "golan-coach-tel-aviv",
    status: "published",
    operatorId: "bein-harim",
    originIds: ["tel-aviv"],
    destinationIds: ["golan"],
    tagIds: ["nature", "heritage"],
    title: "Golan Heights guided day trip from Tel Aviv",
    summary:
      "A coach day through the Golan plateau, including the Mount Bental area and Katzrin highlights.",
    duration: "About 12 hours",
    durationMinutes: 720,
    length: "full-day",
    format: "shared",
    formatLabel: "Guided coach tour",
    pickup: "Selected Tel Aviv hotels; confirm meeting details",
    inclusions: "Shared transport and professional guide; verify admissions",
    note: "A Jordan River stop may be included en route. No Safed visit. Regional access and the route may change.",
    rating: {
      ...regionalToursListings["golan-coach-tel-aviv"].rating,
      checkedAt: regionalToursCheckDate,
      sourceUrl: regionalToursListings["golan-coach-tel-aviv"].sourceUrl,
    },
  },
  {
    id: "golan-coach-jerusalem",
    status: "published",
    operatorId: "bein-harim",
    originIds: ["jerusalem"],
    destinationIds: ["golan"],
    tagIds: ["nature", "heritage"],
    title: "Golan Heights guided day trip from Jerusalem",
    summary: "Explore Mount Bental viewpoints and Katzrin on a long guided day from Jerusalem.",
    duration: "About 13 hours",
    durationMinutes: 780,
    length: "full-day",
    format: "shared",
    formatLabel: "Shared coach day tour",
    pickup: "Selected Jerusalem hotels; confirm the actual pickup",
    inclusions: "Coach transport and guide; check attraction fees",
    note: "Allow for long transfer time, and verify current security and trail restrictions.",
    rating: {
      ...regionalToursListings["golan-coach-jerusalem"].rating,
      checkedAt: regionalToursCheckDate,
      sourceUrl: regionalToursListings["golan-coach-jerusalem"].sourceUrl,
    },
  },
  {
    id: "golan-click-tel-aviv",
    status: "published",
    operatorId: "click-tours",
    originIds: ["tel-aviv"],
    destinationIds: ["golan"],
    tagIds: ["nature", "heritage"],
    title: "Golan Heights day trip from Tel Aviv & nearby cities",
    summary: "Discover Katzrin and the Mount Bental overlooks on a guided Golan excursion.",
    duration: "About 12 hours",
    durationMinutes: 720,
    length: "full-day",
    format: "shared",
    formatLabel: "Guided group day tour",
    pickup: "Tel Aviv, Netanya or Herzliya according to chosen option",
    inclusions: "Shared vehicle and guide; verify listed admissions",
    note: "Some pickup options vary by day. Confirm Golan destinations and all access conditions.",
  },
  {
    id: "golan-click-jerusalem",
    status: "published",
    operatorId: "click-tours",
    originIds: ["jerusalem", "tel-aviv"],
    destinationIds: ["golan"],
    tagIds: ["nature", "heritage"],
    title: "Golan Heights guided day from Jerusalem or Tel Aviv",
    summary: "Visit Golan historical viewpoints and the Katzrin area on a guided coach excursion.",
    duration: "About 12 hours",
    durationMinutes: 720,
    length: "full-day",
    format: "shared",
    formatLabel: "Full-day guided coach trip",
    pickup: "Confirm the selected Jerusalem or Tel Aviv departure with the operator",
    inclusions: "Guided shared tour; check any attraction tickets",
    note: "The product URL has a Tel Aviv location prefix; confirm the selected city's pickup option.",
  },
  {
    id: "golan-jeep-private",
    status: "published",
    operatorId: "off-road-golan",
    originIds: ["galilee"],
    destinationIds: ["golan"],
    tagIds: ["nature", "heritage"],
    title: "Private Golan Heights sightseeing Jeep tour",
    summary:
      "A flexible private day with archaeological and scenic stops such as Hippos, Katzrin and Ein Keshatot.",
    duration: "About 8 hours",
    durationMinutes: 480,
    length: "full-day",
    format: "private",
    formatLabel: "Private guided Golan Jeep tour",
    pickup: "Selected Galilee or Golan hotel; verify pickup area before purchasing",
    inclusions: "Private guide and 4x4 vehicle; admissions vary",
    note: "Some attractions may be closed or substituted; confirm intended stops and permitted tracks.",
    rating: {
      ...regionalToursListings["golan-jeep-private"].rating,
      checkedAt: regionalToursCheckDate,
      sourceUrl: regionalToursListings["golan-jeep-private"].sourceUrl,
    },
  },
  {
    id: "golan-private-tel-aviv",
    status: "published",
    operatorId: "local-verified-via-viator",
    originIds: ["tel-aviv"],
    destinationIds: ["golan"],
    tagIds: ["nature", "heritage"],
    title: "Private Golan Heights day tour from Tel Aviv",
    summary:
      "A private guided trip from Tel Aviv visiting Mount Bental, Katzrin and selected northern historic sites.",
    duration: "About 9 hours",
    durationMinutes: 540,
    length: "full-day",
    format: "private",
    formatLabel: "Private guided sightseeing",
    pickup: "Tel Aviv accommodation or agreed pickup; confirm with operator",
    inclusions: "Private transport and guide; attraction fees may cost extra",
    note: "Review the published stop list and permitted access for the chosen date.",
    rating: {
      ...regionalToursListings["golan-private-tel-aviv"].rating,
      checkedAt: regionalToursCheckDate,
      sourceUrl: regionalToursListings["golan-private-tel-aviv"].sourceUrl,
    },
  },
  {
    id: "golan-heritage-private",
    status: "published",
    operatorId: "local-verified-via-viator",
    originIds: ["tel-aviv", "jerusalem"],
    destinationIds: ["golan"],
    tagIds: ["nature", "heritage"],
    title: "Private Golan Heights heritage & nature day",
    summary:
      "Visit Tel Dan, Mount Bental, Saar Falls and Ein Keshatot on a privately guided northern day.",
    duration: "About 11–12 hours",
    durationMinutes: 720,
    length: "full-day",
    format: "private",
    formatLabel: "Private guiding (transport separately)",
    pickup:
      "Pickup location in Tel Aviv or Jerusalem subject to arrangement; transport is not included",
    inclusions: "Private guiding only; transportation, park entry and other expenses are separate",
    note: "The provider explicitly excludes private transportation. Confirm additional vehicle cost and current access restrictions before booking.",
  },
  {
    id: "golan-north-premium",
    status: "published",
    operatorId: "gokedem",
    originIds: ["tel-aviv"],
    destinationIds: ["golan"],
    tagIds: ["nature", "heritage"],
    title: "GoKEDEM Golan off-road adventure & wine tasting",
    summary:
      "Explore the Golan highlands in a private 4x4 trip, with stops advertised at Mount Bental and northern heritage sites.",
    duration: "About 12 hours",
    durationMinutes: 720,
    length: "full-day",
    format: "private",
    formatLabel: "Private guided off-road day",
    pickup: "Tel Aviv, Herzliya or Netanya pickup by arrangement",
    inclusions: "4x4 transport, guide and some meals; check included activity and winery visits",
    note: "Some listed reserve and fortress stops are ambitious for one day and may be restricted; verify actual route and separate age requirements.",
    rating: {
      ...regionalToursListings["golan-north-premium"].rating,
      checkedAt: regionalToursCheckDate,
      sourceUrl: regionalToursListings["golan-north-premium"].sourceUrl,
    },
  },
  {
    id: "mahane-yehuda-tasting",
    status: "published",
    operatorId: "abraham-tlalim",
    originIds: ["jerusalem"],
    destinationIds: ["jerusalem"],
    tagIds: ["food"],
    title: "Mahane Yehuda Market tasting tour",
    summary:
      "Discover Jerusalem's food market through a guided tasting walk and samples from a selection of market stalls.",
    duration: "About 3 hours",
    durationMinutes: 180,
    length: "short",
    format: "shared",
    formatLabel: "Guided walking & tasting tour",
    pickup: "Jerusalem meeting point — ask the operator for written confirmation",
    inclusions: "Guide and tastings from five market vendors",
    note: "The listing's map and meeting description differ. Confirm the Jerusalem address and dietary requirements.",
    rating: {
      ...jerusalemListings["mahane-yehuda-tasting"].rating,
      checkedAt: jerusalemCheckDate,
      sourceUrl: jerusalemListings["mahane-yehuda-tasting"].sourceUrl,
    },
  },
  {
    id: "eilat-glass-bottom-boat",
    status: "published",
    operatorId: "booking-tours",
    originIds: ["eilat"],
    destinationIds: ["eilat"],
    tagIds: ["water", "nature"],
    title: "Eilat glass-bottom boat cruise",
    summary:
      "Enjoy the Gulf of Eilat from a boat with underwater viewing, shaded seating and a sun deck.",
    duration: "About 2 hours",
    durationMinutes: 120,
    length: "short",
    format: "shared",
    formatLabel: "Shared boat cruise",
    pickup: "Hananya Beach; look for the Jules Verne boat",
    inclusions: "Two-hour cruise; food and drinks extra",
    rating: {
      ...regionalToursListings["eilat-glass-bottom-boat"].rating,
      checkedAt: regionalToursCheckDate,
      sourceUrl: regionalToursListings["eilat-glass-bottom-boat"].sourceUrl,
    },
  },
  {
    id: "eilat-snorkeling",
    status: "published",
    operatorId: "ahla-diving",
    originIds: ["eilat"],
    destinationIds: ["eilat"],
    tagIds: ["water", "nature"],
    title: "Eilat coral reef snorkeling with an instructor",
    summary:
      "Explore Eilat's underwater scenery on a guided snorkeling outing with a local dive centre.",
    duration: "About 1½ hours total",
    durationMinutes: 90,
    length: "short",
    format: "shared",
    formatLabel: "Small-group snorkeling",
    pickup: "Dive-centre meeting point in Eilat; confirm with the operator",
    inclusions: "Guided snorkeling; confirm equipment in the selected option",
    note: "The advertised underwater session is shorter than the total activity. Confirm swimming and participation requirements.",
    rating: {
      ...regionalToursListings["eilat-snorkeling"].rating,
      checkedAt: regionalToursCheckDate,
      sourceUrl: regionalToursListings["eilat-snorkeling"].sourceUrl,
    },
  },

  {
    id: "levinsky-market-tasting",
    status: "published",
    operatorId: "be-tel-aviv",
    originIds: ["tel-aviv"],
    destinationIds: ["tel-aviv"],
    tagIds: ["food", "heritage"],
    title: "Levinsky Market tasting tour in Tel Aviv",
    summary:
      "Explore Levinsky Market with a local guide, sampling savoury and sweet treats in one of Tel Aviv's best-known food districts.",
    duration: "About 2 hours",
    durationMinutes: 120,
    length: "short",
    format: "shared",
    formatLabel: "Guided market tasting",
    pickup: "Meet in the Levinsky Market area; verify the exact street and number",
    inclusions: "Local guide and advertised tasting stops",
    note: "Confirm current tastings, vegetarian or kosher needs and the market's Friday and holiday hours.",
    rating: {
      ...telAvivListings["levinsky-market-tasting"].rating,
      checkedAt: telAvivCheckDate,
      sourceUrl: telAvivListings["levinsky-market-tasting"].sourceUrl,
    },
  },
  {
    id: "jerusalem-private-market-food",
    status: "published",
    operatorId: "orna-simchi",
    originIds: ["jerusalem"],
    destinationIds: ["jerusalem"],
    tagIds: ["food", "heritage"],
    title: "Private Jerusalem culinary market walk",
    summary:
      "Discover Jerusalem's market flavours and culinary traditions with a guide for your own group.",
    duration: "2–2.5 hrs",
    durationMinutes: 150,
    length: "short",
    format: "private",
    formatLabel: "Private guided food walk",
    pickup: "Jerusalem market-area meeting point; confirm the Mulberry Garden address",
    inclusions: "Private culinary guiding and listed tastings; check the meal option",
    note: "Confirm dietary substitutions, meeting location and whether the selected option includes a meal.",
    rating: {
      ...jerusalemListings["jerusalem-private-market-food"].rating,
      checkedAt: jerusalemCheckDate,
      sourceUrl: jerusalemListings["jerusalem-private-market-food"].sourceUrl,
    },
  },
  {
    id: "jerusalem-market-food-walk",
    status: "published",
    operatorId: "orit-kropp-tours",
    originIds: ["jerusalem"],
    destinationIds: ["jerusalem"],
    tagIds: ["food"],
    title: "Mahane Yehuda flavours guided market walk",
    summary:
      "Discover Mahane Yehuda's food traditions on a guided tasting walk with up to eight samples.",
    duration: "About 2 hours",
    durationMinutes: 120,
    length: "short",
    format: "shared",
    formatLabel: "Guided market-tasting tour",
    pickup: "Mahane Yehuda Market entrance on Jaffa Street",
    inclusions: "Guided tastings and bottled water",
    note: "Confirm dietary arrangements and the tour's minimum group size.",
    noReviewsYet: {
      checkedAt: jerusalemListings["jerusalem-market-food-walk"].checkedAt,
      sourceUrl: jerusalemListings["jerusalem-market-food-walk"].sourceUrl,
    },
  },
  {
    id: "carmel-market-cooking",
    // Viator marked the exact activity unavailable on 2026-12-22.
    status: "draft",
    operatorId: "jons-cooking",
    originIds: ["tel-aviv"],
    destinationIds: ["tel-aviv"],
    tagIds: ["food"],
    title: "Carmel Market shopping & cooking workshop",
    summary:
      "Visit Carmel Market to pick up ingredients before preparing and sharing a local meal in a cooking workshop.",
    duration: "About 2–4 hours",
    durationMinutes: 240,
    length: "short",
    format: "shared",
    formatLabel: "Market walk & hands-on cooking",
    pickup: "Carmel Market entrance; ends in Kerem HaTeimanim",
    inclusions: "Market visit, cooking workshop and meal; check the booked menu",
    note: "Finishes away from the meeting point. Check dietary arrangements, participation age and current workshop dates.",
    rating: {
      ...regionalToursListings["carmel-market-cooking"].rating,
      checkedAt: regionalToursCheckDate,
      sourceUrl: regionalToursListings["carmel-market-cooking"].sourceUrl,
    },
  },
  {
    id: "tel-aviv-home-cooking",
    status: "published",
    operatorId: "eatwith",
    originIds: ["tel-aviv"],
    destinationIds: ["tel-aviv"],
    tagIds: ["food"],
    title: "Private Israeli home cooking workshop",
    summary:
      "Prepare local dishes such as challah, hummus and pita at a host's home in northern Tel Aviv, then enjoy dinner together.",
    duration: "About 3 hours",
    durationMinutes: 180,
    length: "short",
    format: "private",
    formatLabel: "Private hands-on cooking class",
    pickup: "Northern Tel Aviv. Exact meeting address supplied after booking.",
    inclusions: "Hands-on cooking class and dinner",
    note: "Confirm group size, dietary needs and the exact meeting address.",
    noReviewsYet: {
      checkedAt: regionalToursCheckDate,
      sourceUrl: regionalToursListings["tel-aviv-home-cooking"].sourceUrl,
    },
  },
  {
    id: "eilat-red-mountains-sea",
    status: "published",
    operatorId: "abraham-tlalim",
    originIds: ["eilat"],
    destinationIds: ["eilat"],
    tagIds: ["nature", "water"],
    title: "From Eilat's Red Mountains to the Red Sea",
    summary:
      "Combine desert scenery near Eilat with a coastal finish and snorkeling-related activities where offered.",
    duration: "About 2–3 hours",
    durationMinutes: 180,
    length: "short",
    format: "shared",
    formatLabel: "Guided desert & coast outing",
    pickup: "Eilat town meeting point; finishes at the Coral Beach area",
    inclusions: "Guided excursion; check the chosen snorkeling option and equipment",
    note: "The activity may end away from the start. Confirm any snorkeling requirements and arrange return transport if not included.",
  },
  {
    id: "eilat-timna-jeep",
    status: "published",
    operatorId: "sole-jeep",
    originIds: ["eilat"],
    destinationIds: ["eilat"],
    tagIds: ["nature", "heritage"],
    title: "Timna Park guided jeep adventure from Eilat",
    summary:
      "Ride through Timna Park to see striking sandstone formations, ancient copper-mining heritage and desert viewpoints.",
    duration: "About 3½–4 hours",
    durationMinutes: 240,
    length: "short",
    format: "shared",
    formatLabel: "Guided off-road park tour",
    pickup: "Selected Eilat hotels or Aria Hotel; confirm eligibility",
    inclusions: "Guided jeep transport; confirm Timna Park admission",
    note: "Park entry and the exact stops may vary by booking option and access conditions.",
    rating: {
      ...regionalToursListings["eilat-timna-jeep"].rating,
      checkedAt: regionalToursCheckDate,
      sourceUrl: regionalToursListings["eilat-timna-jeep"].sourceUrl,
    },
  },
  {
    id: "eilat-red-canyon-jeep",
    status: "published",
    operatorId: "sole-jeep",
    originIds: ["eilat"],
    destinationIds: ["eilat"],
    tagIds: ["nature"],
    title: "Red Canyon jeep & hiking tour from Eilat",
    summary:
      "Take a guided jeep ride into the Eilat Mountains and walk part of the narrow Red Canyon, with viewpoints along the route.",
    duration: "About 3¾–4 hours",
    durationMinutes: 240,
    length: "short",
    format: "shared",
    formatLabel: "Jeep excursion & guided hike",
    pickup: "Hotel pickup in Eilat where offered; confirm address",
    inclusions: "Guided vehicle excursion and canyon walk; check entry details",
    note: "The route can involve ladders and uneven footing; check fitness, age and weather restrictions.",
    rating: {
      ...regionalToursListings["eilat-red-canyon-jeep"].rating,
      checkedAt: regionalToursCheckDate,
      sourceUrl: regionalToursListings["eilat-red-canyon-jeep"].sourceUrl,
    },
  },
  {
    id: "eilat-mountains-jeep",
    status: "published",
    operatorId: "sole-jeep",
    originIds: ["eilat"],
    destinationIds: ["eilat"],
    tagIds: ["nature"],
    title: "Eilat Mountains sunset jeep adventure",
    summary:
      "Travel through rugged desert valleys toward Mount Yoash viewpoints, with a tea and bread stop on the tour.",
    duration: "About 2½–3 hours",
    durationMinutes: 180,
    length: "short",
    format: "shared",
    formatLabel: "Guided sunset jeep trip",
    pickup: "Eilat hotels or Aria Hotel meeting point; verify",
    inclusions: "Guide and jeep, local tea and bread break",
    note: "Sunset views and the route depend on conditions. Confirm the departure time and suitability for bumpy roads.",
    rating: {
      ...regionalToursListings["eilat-mountains-jeep"].rating,
      checkedAt: regionalToursCheckDate,
      sourceUrl: regionalToursListings["eilat-mountains-jeep"].sourceUrl,
    },
  },
  {
    id: "eilat-morning-jeep",
    status: "published",
    operatorId: "sole-jeep",
    originIds: ["eilat"],
    destinationIds: ["eilat"],
    tagIds: ["nature"],
    title: "Morning jeep tour in the Eilat Mountains",
    summary:
      "Explore the desert mountains and viewpoint roads outside Eilat on a guided morning off-road outing.",
    duration: "About 3 hours",
    durationMinutes: 180,
    length: "short",
    format: "shared",
    formatLabel: "Morning guided jeep tour",
    pickup: "Eilat hotel pickup or meeting point; verify with the supplier",
    inclusions: "Guided jeep transport; confirm refreshment inclusions",
    note: "A separate morning product from the sunset outing. Ask about route, pickup and current weather.",
    rating: {
      ...regionalToursListings["eilat-morning-jeep"].rating,
      checkedAt: regionalToursCheckDate,
      sourceUrl: regionalToursListings["eilat-morning-jeep"].sourceUrl,
    },
  },
  {
    id: "eilat-private-red-canyon",
    status: "published",
    operatorId: "eilat-desert-tours",
    originIds: ["eilat"],
    destinationIds: ["eilat"],
    tagIds: ["nature"],
    title: "Private Red Canyon jeep & hiking experience",
    summary:
      "Explore the Red Canyon and nearby Eilat mountain scenery at your group's pace with a private off-road guide.",
    duration: "About 4 hours",
    durationMinutes: 240,
    length: "short",
    format: "private",
    formatLabel: "Private jeep tour with canyon walk",
    pickup: "Pickup arranged within Eilat with the operator",
    inclusions: "Private guiding, desert jeep and advertised refreshment break",
    note: "Hiking involves rocky terrain and possible ladders. Check group size, physical requirements and included costs.",
  },
  {
    id: "galilee-entry-included-tel-aviv",
    status: "published",
    operatorId: "rent-a-guide",
    originIds: ["tel-aviv"],
    destinationIds: ["nazareth", "galilee", "jordan-river"],
    tagIds: ["christian", "nature"],
    title: "Nazareth & Sea of Galilee with entry fees",
    summary:
      "A guided day through Nazareth and selected lakeside pilgrimage sites, with a stop at the Jordan River.",
    duration: "About 10.5 hours",
    durationMinutes: 630,
    length: "full-day",
    format: "shared",
    formatLabel: "Shared guided day trip",
    pickup: "Selected Tel Aviv hotels",
    inclusions: "Guided transport and listed admission fees",
    note: "Meals and tips are extra. Confirm the pickup and itinerary.",
    rating: {
      ...regionalToursListings["galilee-entry-included-tel-aviv"].rating,
      checkedAt: regionalToursCheckDate,
      sourceUrl: regionalToursListings["galilee-entry-included-tel-aviv"].sourceUrl,
    },
  },
  {
    id: "galilee-custom-private",
    status: "published",
    operatorId: "guided-tours-israel",
    originIds: ["tel-aviv", "jerusalem", "haifa"],
    destinationIds: ["nazareth", "galilee"],
    tagIds: ["christian", "heritage"],
    title: "Private Nazareth & Galilee tour with flexible pickup",
    summary:
      "A customizable guided route through Nazareth and the Sea of Galilee, with a choice of departure cities.",
    duration: "About 10 hours",
    durationMinutes: 600,
    length: "full-day",
    format: "private",
    formatLabel: "Private guided day trip",
    pickup: "Tel Aviv, Jerusalem or Haifa, by arrangement",
    inclusions: "Private guide and vehicle, customized sightseeing",
    note: "Confirm the requested stops, admission charges and pickup before booking.",
    rating: {
      ...regionalToursListings["galilee-custom-private"].rating,
      checkedAt: regionalToursCheckDate,
      sourceUrl: regionalToursListings["galilee-custom-private"].sourceUrl,
    },
  },
  {
    id: "nazareth-local-private",
    status: "published",
    operatorId: "around-tour",
    originIds: ["nazareth"],
    destinationIds: ["nazareth"],
    tagIds: ["christian", "heritage"],
    title: "Private walking tour of historic Nazareth",
    summary:
      "Explore the Basilica of the Annunciation, St. Joseph’s Church, old market streets and Mary’s Well with a local guide.",
    duration: "About 3 hours",
    durationMinutes: 180,
    length: "short",
    format: "private",
    formatLabel: "Private guided walk",
    pickup: "Meeting point in Nazareth",
    inclusions: "Private guide through the historic city",
    note: "Arrange your own transportation to Nazareth and confirm church opening times.",
    rating: {
      ...regionalToursListings["nazareth-local-private"].rating,
      checkedAt: regionalToursCheckDate,
      sourceUrl: regionalToursListings["nazareth-local-private"].sourceUrl,
    },
  },
  {
    id: "haifa-local-private",
    status: "published",
    operatorId: "around-tour",
    originIds: ["haifa"],
    destinationIds: ["haifa"],
    tagIds: ["heritage", "nature"],
    title: "Haifa with a private local guide",
    summary:
      "Discover the German Colony, Louis Promenade and views of the Bahá’í Gardens during a city tour.",
    duration: "About 3 hours",
    durationMinutes: 180,
    length: "short",
    format: "private",
    formatLabel: "Private guided city tour",
    pickup: "Meeting point in Haifa",
    inclusions: "Private guide",
    note: "Confirm the route and whether access inside the gardens is included.",
    rating: {
      ...regionalToursListings["haifa-local-private"].rating,
      checkedAt: regionalToursCheckDate,
      sourceUrl: regionalToursListings["haifa-local-private"].sourceUrl,
    },
  },
  {
    id: "caesarea-ezraider",
    status: "published",
    operatorId: "segs-ezraider",
    originIds: ["caesarea"],
    destinationIds: ["caesarea"],
    tagIds: ["heritage", "nature"],
    title: "Caesarea guided EZ-Raider experience",
    summary:
      "Explore Caesarea’s coastal scenery and historic surroundings on a guided electric off-road vehicle.",
    duration: "About 2 hours",
    durationMinutes: 120,
    length: "short",
    format: "shared",
    formatLabel: "Guided electric off-road ride",
    pickup: "Meeting point in Caesarea",
    inclusions: "Guided ride and equipment",
    note: "Check rider eligibility, terrain and archaeological park admission.",
    rating: {
      ...regionalToursListings["caesarea-ezraider"].rating,
      checkedAt: regionalToursCheckDate,
      sourceUrl: regionalToursListings["caesarea-ezraider"].sourceUrl,
    },
  },
  {
    id: "jerusalem-culinary-private",
    status: "published",
    operatorId: "nissim-slama",
    originIds: ["jerusalem"],
    destinationIds: ["jerusalem"],
    tagIds: ["food"],
    title: "Private Jerusalem market culinary tour",
    summary:
      "Explore the flavors and traditions of Mahane Yehuda with a private culinary guide and tastings.",
    duration: "About 2 hours",
    durationMinutes: 120,
    length: "short",
    format: "private",
    formatLabel: "Private guided tasting",
    pickup: "Meet in the market area",
    inclusions: "Guided culinary walk and tastings",
    note: "Price varies by group size. Confirm dietary needs and inclusions.",
    rating: {
      ...regionalToursListings["jerusalem-culinary-private"].rating,
      checkedAt: regionalToursCheckDate,
      sourceUrl: regionalToursListings["jerusalem-culinary-private"].sourceUrl,
    },
  },
  {
    id: "jerusalem-shabbat-dinner",
    status: "published",
    operatorId: "eatwith",
    originIds: ["jerusalem"],
    destinationIds: ["jerusalem"],
    tagIds: ["food"],
    title: "Hosted Shabbat dinner in Jerusalem",
    summary:
      "Share a traditional kosher Shabbat dinner with a local host and learn about the Friday evening traditions.",
    duration: "About 2.5 hours",
    durationMinutes: 150,
    length: "short",
    format: "shared",
    formatLabel: "Hosted dining experience",
    pickup: "Host’s location provided with booking",
    inclusions: "Hosted Shabbat dinner",
    note: "Confirm available dates, dietary requirements and the meeting address.",
    rating: {
      ...regionalToursListings["jerusalem-shabbat-dinner"].rating,
      checkedAt: regionalToursCheckDate,
      sourceUrl: regionalToursListings["jerusalem-shabbat-dinner"].sourceUrl,
    },
  },
  {
    id: "tel-aviv-food-drink-private",
    status: "published",
    operatorId: "explore-tel-aviv-tours",
    originIds: ["tel-aviv"],
    destinationIds: ["tel-aviv"],
    tagIds: ["food"],
    title: "Tel Aviv’s hidden culinary gems",
    summary:
      "Discover local food stops and the Carmel Market neighborhood on a private food and drink experience.",
    duration: "About 2.5–3.5 hours",
    durationMinutes: 210,
    length: "short",
    format: "private",
    formatLabel: "Private culinary walk",
    pickup: "Meeting point in Tel Aviv",
    inclusions: "Guided food and drink experience",
    note: "Confirm the tastings, drinks and dietary options in your booked itinerary.",
    rating: {
      ...regionalToursListings["tel-aviv-food-drink-private"].rating,
      checkedAt: regionalToursCheckDate,
      sourceUrl: regionalToursListings["tel-aviv-food-drink-private"].sourceUrl,
    },
  },
];

/** Separate offer identities allow another booking channel without duplicating a tour. */
export const tourBookingOffers: TourBookingOffer[] = (
  [
    [
      "jerusalem-city-market",
      "viator",
      "https://www.viator.com/tours/Jerusalem/Best-of-Jerusalem-Tour-in-a-Day-From-Jerusalem/d921-26254P67",
    ],
    [
      "jerusalem-silk-workshop",
      "viator",
      "https://www.viator.com/tours/Jerusalem/Private-Silk-Painting-Workshop-in-Jerusalem-Wall-Hanging/d921-328751P2",
    ],
    [
      "jerusalem-full-local",
      "viator",
      "https://www.viator.com/tours/Jerusalem/Old-and-New-Jerusalem-Full-Day-Tour/d921-5209JER111",
    ],
    [
      "jerusalem-guided-private",
      "viator",
      "https://www.viator.com/tours/Jerusalem/Highlights-of-Jerusalem/d921-239141P1",
    ],
    [
      "jerusalem-christian-zion",
      "viator",
      "https://www.viator.com/tours/Jerusalem/Jerusalem-Old-City-and-Mount-Zion-from-Jerusalem/d921-5209P125",
    ],
    [
      "jerusalem-olives-city",
      "viator",
      "https://www.viator.com/tours/Jerusalem/Jerusalem-Half-Day-Tour-Dome-of-the-Rock-and-Western-Wall/d921-5209JERHALFJ",
    ],
    [
      "jerusalem-old-city-walk",
      "viator",
      "https://www.viator.com/tours/Jerusalem/Old-Jerusalem-Holy-City-Tour/d921-6540P86",
    ],
    [
      "jerusalem-private-oldcity-walk",
      "viator",
      "https://www.viator.com/tours/Jerusalem/Jerusalem-Walking-Tour/d921-254618P1",
    ],
    [
      "jerusalem-beyond-walls",
      "viator",
      "https://www.viator.com/tours/Jerusalem/Beyond-the-Walls/d921-41304P1",
    ],
    [
      "jerusalem-street-art-walk",
      "viator",
      "https://www.viator.com/tours/Jerusalem/Graffiti-and-Street-Art-tour-in-the-center-of-Jerusalem/d921-136771P4",
    ],
    [
      "jerusalem-day-tel-aviv",
      "viator",
      "https://www.viator.com/tours/Tel-Aviv/Old-and-New-Jerusalem-Day-Trip-from-Tel-Aviv/d920-5209TEL211",
    ],
    [
      "jerusalem-bethlehem-private",
      "getyourguide",
      "https://www.getyourguide.com/jerusalem-l97/jerusalem-and-bethlehem-private-tour-t411126/",
    ],
    [
      "tel-aviv-carmel-group",
      "viator",
      "https://www.viator.com/tours/Tel-Aviv/Carmel-Market-Tasting-Tour/d920-58980P6",
    ],
    [
      "tel-aviv-jaffa-private",
      "viator",
      "https://www.viator.com/tours/Tel-Aviv/Private-Tour-in-Jaffa-Tel-Aviv/d920-43354P6",
    ],
    [
      "tel-aviv-jaffa-private-drive",
      "viator",
      "https://www.viator.com/tours/Tel-Aviv/Tel-Aviv-and-Jaffa-Tour/d920-30489P12",
    ],
    [
      "jaffa-carmel-walk",
      "getyourguide",
      "https://www.getyourguide.com/tel-aviv-l487/tel-aviv-urban-tour-architecture-food-street-art-t203290/",
    ],
    [
      "tel-aviv-street-art",
      "viator",
      "https://www.viator.com/tours/Tel-Aviv/Tel-Aviv-Street-Art-and-Graffiti-Tour/d920-58980P2",
    ],
    [
      "old-jaffa-walk",
      "viator",
      "https://www.viator.com/tours/Tel-Aviv/Tel-Aviv-Yaffo-Flea-Market-Shuk-Hapishpishim-and-Tel-Aviv-Skyline/d920-15081P474",
    ],
    [
      "neve-tzedek-walk",
      "getyourguide",
      "https://www.getyourguide.com/tel-aviv-l487/tel-aviv-neve-tzedek-cultural-walking-tour-t503440/",
    ],
    [
      "carmel-market-food-tour",
      "viator",
      "https://www.viator.com/tours/Tel-Aviv/Market-tour-and-Israeli-cooking-workshop/d920-198140P1",
    ],
    [
      "tel-aviv-cycling",
      "viator",
      "https://www.viator.com/tours/Tel-Aviv/Tel-Aviv-Cycling-Tour/d920-6540P25",
    ],
    [
      "tel-aviv-jaffa-bike",
      "viator",
      "https://www.viator.com/tours/Tel-Aviv/Tel-Aviv-Jaffa-Guided-Bike-Tour/d920-177143P1",
    ],
    [
      "white-city-audio",
      "viator",
      "https://www.viator.com/tours/Tel-Aviv/The-White-City-Delve-into-the-history-of-the-Bauhaus-style-on-an-audio-walk/d920-110804P229",
    ],
    [
      "tel-aviv-jaffa-small-group",
      "viator",
      "https://www.viator.com/tours/Tel-Aviv/Tel-Aviv-and-Old-City-of-Jaffa-Tiny-group-from-Tel-Aviv/d920-58143P11",
    ],
    [
      "masada-dead-sea-tel-aviv",
      "getyourguide",
      "https://www.getyourguide.com/tel-aviv-l487/masada-the-dead-sea-full-day-tour-from-tel-aviv-t21580/",
    ],
    [
      "masada-ein-gedi-dead-sea",
      "getyourguide",
      "https://www.getyourguide.com/tel-aviv-l487/masada-ein-gedi-and-dead-sea-day-trip-from-tel-aviv-t195356/",
    ],
    [
      "masada-dead-sea-jerusalem",
      "viator",
      "https://www.viator.com/tours/Jerusalem/Masada-and-the-Dead-Sea-Day-Trip-from-Jerusalem/d921-5209MASDSJ",
    ],
    [
      "masada-ein-gedi-jerusalem",
      "viator",
      "https://www.viator.com/tours/Jerusalem/Masada-Ein-Gedi-Dead-Sea-and-Jericho-Tour-from-Tel-Aviv/d921-26254P7",
    ],
    [
      "masada-sunrise-tel-aviv",
      "viator",
      "https://www.viator.com/tours/Tel-Aviv/Masada-Sunrise-Ein-Gedi-Dead-Sea/d920-26254P4",
    ],
    [
      "masada-sunrise-jerusalem",
      "viator",
      "https://www.viator.com/tours/Jerusalem/Masada-Sunrise-Ein-Gedi-and-Dead-Sea-Tour-from-Jerusalem/d921-26254P6",
    ],
    [
      "dead-sea-relax-tel-aviv",
      "viator",
      "https://www.viator.com/tours/Tel-Aviv/Dead-Sea-Spa-and-Wellness-Trip-from-Tel-Aviv/d920-5209SEAHEALTH",
    ],
    [
      "dead-sea-relax-jerusalem",
      "viator",
      "https://www.viator.com/tours/Jerusalem/Dead-Sea-Spa-and-Wellness-Trip-from-Jerusalem/d921-5209SEAHEALTHJ",
    ],
    [
      "jerusalem-bethlehem-shared",
      "getyourguide",
      "https://www.getyourguide.com/tel-aviv-l487/jerusalem-and-bethlehem-full-day-trip-from-tel-aviv-t22202/",
    ],
    [
      "bethlehem-jericho-jordan",
      "viator",
      "https://www.viator.com/tours/Jerusalem/Bethlehem-and-Jericho-Full-Day-Tour-from-Jerusalem-and-Tel-Aviv/d921-115730P10",
    ],
    [
      "bethlehem-halfday-jerusalem",
      "getyourguide",
      "https://www.getyourguide.com/jerusalem-l97/from-jerusalem-half-day-bethlehem-guided-tour-t213663/",
    ],
    [
      "bethlehem-private-halfday",
      "viator",
      "https://www.viator.com/tours/Jerusalem/Bethlehem-Half-Day-Private-Tour-Free-Hotel-Pick-up-and-Drop-Off-from-Tel-Aviv/d921-115730P7",
    ],
    [
      "bethlehem-jericho-qasr-small-group",
      "viator",
      "https://www.viator.com/tours/Jerusalem/Bethlehem-Jericho-and-Jordan-River/d921-421804P3",
    ],
    [
      "bethlehem-jericho-qasr-tel-aviv",
      "viator",
      "https://www.viator.com/tours/Tel-Aviv/Bethlehem-and-Jericho-Day-Trip-from-Tel-Aviv/d920-5209TEL214",
    ],
    [
      "bethlehem-qasr-dead-sea",
      "viator",
      "https://www.viator.com/tours/Jerusalem/Day-tour-to-Bethlehem-Jericho-Jordan-River-Qasr-al-Yahud-and-the-Dead-Sea/d921-152120P56",
    ],
    [
      "masada-private-jerusalem",
      "viator",
      "https://www.viator.com/tours/Jerusalem/Private-Tour-Masada-and-Dead-Sea-Day-Trip-from-Jerusalem/d921-5209PRTMASDAJ",
    ],
    [
      "masada-bedouin-small-group",
      "viator",
      "https://www.viator.com/tours/Tel-Aviv/Masada-Dead-Sea-and-Bedouin-hospitality-Tiny-group-from-Jerusalem/d920-58143P19",
    ],
    [
      "jericho-jordan-dead-sea-tel-aviv",
      "viator",
      "https://www.viator.com/tours/Tel-Aviv/Jericho-the-Jordan-river-and-the-Dead-Sea-from-Tel-Aviv/d920-5209P98",
    ],
    [
      "bethlehem-dead-sea-jerusalem",
      "viator",
      "https://www.viator.com/tours/Jerusalem/Bethlehem-and-Dead-Sea-Full-Day-Tour/d921-115730P3",
    ],
    [
      "jerusalem-bethlehem-jerusalem",
      "getyourguide",
      "https://www.getyourguide.com/jerusalem-l97/full-day-tour-of-the-holy-land-from-jerusalem-t22125/",
    ],
    [
      "jerusalem-bethlehem-dead-sea-tel-aviv",
      "viator",
      "https://www.viator.com/tours/Tel-Aviv/Jerusalem-Dead-Sea-and-Bethlehem-from-Tel-Aviv/d920-26254P11",
    ],
    [
      "nazareth-galilee-tel-aviv",
      "getyourguide",
      "https://www.getyourguide.com/tel-aviv-l487/jerusalem-nazareth-tiberias-and-sea-of-galilee-tour-t21581/",
    ],
    [
      "galilee-nazareth-jordan",
      "viator",
      "https://www.viator.com/tours/Tel-Aviv/Highlights-Around-the-Sea-of-Galilee-Tour/d920-26254P72",
    ],
    [
      "nazareth-galilee-jerusalem",
      "viator",
      "https://www.viator.com/tours/Jerusalem/Nazareth-Tiberias-and-the-Sea-of-Galilee-Day-Trip-from-Jerusalem/d921-5209NAZAJ",
    ],
    [
      "galilee-christian-jerusalem",
      "viator",
      "https://www.viator.com/tours/Jerusalem/Nazareth-Mount-Tabor-Sea-of-Galilee/d921-6803P4",
    ],
    [
      "nazareth-tiberias-tel-aviv",
      "viator",
      "https://www.viator.com/tours/Tel-Aviv/Nazareth-Tiberias-and-the-Sea-of-Galilee-Day-Trip-from-Tel-Aviv/d920-88630P11",
    ],
    [
      "galilee-private-tel-aviv",
      "viator",
      "https://www.viator.com/tours/Tel-Aviv/Private-Tour-Nazareth-Tiberias-and-Sea-of-Galilee-Day-Trip-from-Tel-Aviv/d920-5209PRVNAZAT",
    ],
    [
      "galilee-private-jerusalem",
      "viator",
      "https://www.viator.com/tours/Jerusalem/Private-Tour-Nazareth-Tiberias-and-Sea-of-Galilee-Day-Trip-from-Jerusalem/d921-5209PRVNAZAJ",
    ],
    [
      "nazareth-magdala-private",
      "viator",
      "https://www.viator.com/tours/Tel-Aviv/Nazareth-Tiberias-and-the-Sea-of-Galilee/d920-29414P6",
    ],
    [
      "caesarea-haifa-akko",
      "getyourguide",
      "https://www.getyourguide.com/tel-aviv-l487/israel-s-mediterranean-coast-full-day-tour-from-tel-aviv-t22120/",
    ],
    [
      "north-coast-small-group",
      "viator",
      "https://www.viator.com/tours/Tel-Aviv/Caesarea-Haifa-and-Acre-Tiny-group-from-Tel-aviv/d920-58143P8",
    ],
    [
      "coast-coach-tel-aviv",
      "viator",
      "https://www.viator.com/tours/Tel-Aviv/Caeserea-Rosh-Hanikra-and-Acre-Day-Trip-from-Tel-Aviv/d920-5209CAESER",
    ],
    [
      "coast-coach-jerusalem",
      "viator",
      "https://www.viator.com/tours/Jerusalem/Caeserea-and-Rosh-Hanikra-Day-Trip-from-Jerusalem/d921-5209CAESERJ",
    ],
    [
      "coast-akko-jerusalem",
      "viator",
      "https://www.viator.com/tours/Jerusalem/Akko-Nazareth-and-Caesarea-Day-Tour/d921-26254P71",
    ],
    [
      "coast-private-jerusalem-tel-aviv",
      "viator",
      "https://www.viator.com/tours/Tel-Aviv/Caesarea-Haifa-and-Acre-Private-Tour-from-Jerusalem/d920-88630P123",
    ],
    [
      "coast-private-cross-israel",
      "viator",
      "https://www.viator.com/tours/Tel-Aviv/1-Day-Tel-Aviv-and-Caesarea/d920-101217P9",
    ],
    [
      "coast-private-rosh-hanikra",
      "viator",
      "https://www.viator.com/tours/Haifa/Caesarea-Haifa-Akko-and-Rosh-Hanikra-Private-Tour-from-Tel-Aviv/d4472-368992P3",
    ],
    [
      "ramon-heart-negev",
      "viator",
      "https://www.viator.com/tours/Sde-Boker/The-Heart-of-the-Negev-One-day-tour/d29363-13060P5",
    ],
    [
      "ramon-day-tel-aviv",
      "viator",
      "https://www.viator.com/tours/Tel-Aviv/KEDEM-Premium-Off-Road-Negev-Desert-Adventure/d920-35509P7",
    ],
    [
      "golan-small-group",
      "viator",
      "https://www.viator.com/tours/Tel-Aviv/Galilee-and-Golan-Hights-Tiny-group-from-Tel-Aviv/d920-58143P7",
    ],
    [
      "golan-safed-private",
      "viator",
      "https://www.viator.com/tours/Tel-Aviv/The-Golan-heights/d920-29414P7",
    ],
    [
      "golan-national-parks",
      "viator",
      "https://www.viator.com/tours/Tel-Aviv/Caesarea-Philippi-and-National-Parks-Dan-and-Nimrod-Tour-of-the-Northern-israel/d920-30489P47",
    ],
    [
      "golan-two-day",
      "viator",
      "https://www.viator.com/tours/Jerusalem/2-Day-Northern-Israel-Tour-from-Jerusalem-Golan-Heights-Nazareth-and-the-Sea-of-Galilee/d921-5209JERGALI2D",
    ],
    [
      "eilat-intro-dive",
      "getyourguide",
      "https://www.getyourguide.com/eilat-l2663/eilat-40-minute-introductory-scuba-dive-t226297/",
    ],
    [
      "eilat-night-jeep",
      "getyourguide",
      "https://www.getyourguide.com/eilat-l2663/eilat-summer-night-guided-tour-with-picnic-in-the-mountains-t388972/",
    ],
    [
      "eilat-ebike",
      "viator",
      "https://www.viator.com/tours/Eilat/Desert-Riders-Eilat/d23242-339224P1",
    ],
    [
      "ramon-jeep-adventure",
      "viator",
      "https://www.viator.com/tours/Sde-Boker/Two-hour-guided-jeep-tour-in-to-and-around-the-Ramon-crater/d29363-107499P1",
    ],
    [
      "ramon-guided-jeep",
      "viator",
      "https://www.viator.com/tours/Sde-Boker/Ramon-crater-jeep-tour/d29363-13060P1",
    ],
    [
      "ramon-jeep-hiking",
      "viator",
      "https://www.viator.com/tours/Sde-Boker/One-day-jeep-tour-combined-with-hiking-in-Ramon-crater-in-the-Negev-desert/d29363-13060P3",
    ],
    [
      "ramon-twilight-stars",
      "viator",
      "https://www.viator.com/tours/Sde-Boker/Twilight-time-Jeep-tour-and-stargazing-and-bonfire-in-Ramon-Crater/d29363-13060P4",
    ],
    [
      "ramon-cliff-rappelling",
      "viator",
      "https://www.viator.com/tours/Sde-Boker/Rappelling-Down-the-Ramon-Crater-Cliff/d29363-67385P1",
    ],
    [
      "ramon-geology-private",
      "viator",
      "https://www.viator.com/tours/Sde-Boker/Get-To-Know-the-Ramon-Crater-tour/d29363-67385P3",
    ],
    [
      "ramon-in-depth",
      "viator",
      "https://www.viator.com/tours/Sde-Boker/In-Depth-Introduction-of-the-Ramon-Crater/d29363-67385P6",
    ],
    [
      "ramon-jeep-rappelling",
      "viator",
      "https://www.viator.com/tours/Sde-Boker/The-Ramon-Crater-and-rappelling-package-tour-an-exciting-combo-tour/d29363-107499P2",
    ],
    [
      "golan-coach-tel-aviv",
      "viator",
      "https://www.viator.com/tours/Tel-Aviv/Golan-Heights-Day-Trip-from-Tel-Aviv/d920-5209TELGOLAN",
    ],
    [
      "golan-coach-jerusalem",
      "viator",
      "https://www.viator.com/tours/Jerusalem/Golan-Heights-Day-Trip-from-Jerusalem/d921-5209JERGOLAN",
    ],
    [
      "golan-click-tel-aviv",
      "viator",
      "https://www.viator.com/tours/Tel-Aviv/Golan-Heights-Day-Trip-from-Tel-Aviv-Netanya-Herzliya-and-More/d920-88630P25",
    ],
    [
      "golan-click-jerusalem",
      "viator",
      "https://www.viator.com/tours/Tel-Aviv/Golan-Heights-Day-Trip-from-Jerusalem/d920-88630P24",
    ],
    [
      "golan-jeep-private",
      "viator",
      "https://www.viator.com/tours/Galilee/Golan-Heights-private-site-seeing-Jeep-Tour/d24328-176202P1",
    ],
    [
      "golan-private-tel-aviv",
      "viator",
      "https://www.viator.com/tours/Tel-Aviv/Golan-Heights-Private-Tour-from-Tel-Aviv/d920-30489P63",
    ],
    [
      "golan-heritage-private",
      "viator",
      "https://www.viator.com/tours/Tel-Aviv/Private-tour-The-Golan-Heights/d920-239141P5",
    ],
    [
      "golan-north-premium",
      "viator",
      "https://www.viator.com/tours/Tel-Aviv/KEDEM-Premium-Off-Road-North-Golan-Adventure/d920-35509P6",
    ],
    [
      "mahane-yehuda-tasting",
      "viator",
      "https://www.viator.com/tours/Jerusalem/Mahane-Yehuda-Market-Tasting-Tour/d921-6540P10",
    ],
    [
      "eilat-glass-bottom-boat",
      "getyourguide",
      "https://www.getyourguide.com/eilat-l2663/eilat-2-hour-glass-bottom-boat-tour-t373525/",
    ],
    [
      "eilat-snorkeling",
      "viator",
      "https://www.viator.com/tours/Eilat/Snorkeling-on-Coral-Reef-in-Eilat/d23242-70978P8",
    ],

    [
      "levinsky-market-tasting",
      "viator",
      "https://www.viator.com/tours/Tel-Aviv/Levinsky-Market-Tasting-Tour/d920-58980P5",
    ],
    [
      "jerusalem-private-market-food",
      "viator",
      "https://www.viator.com/tours/Jerusalem/Private-Jerusalems-market-Culinary-Tour/d921-268670P2",
    ],
    [
      "jerusalem-market-food-walk",
      "viator",
      "https://www.viator.com/tours/Jerusalem/Mahane-Yehuda-Market-Food-Tour-Taste-Jerusalems-Flavors/d921-5677355P3",
    ],
    [
      "carmel-market-cooking",
      "viator",
      "https://www.viator.com/tours/Tel-Aviv/Jons-Carmel-Market-Cooking-Class-and-Food-Tour/d920-129348P1",
    ],
    [
      "tel-aviv-home-cooking",
      "viator",
      "https://www.viator.com/tours/Tel-Aviv/Israeli-Cuisine-Cooking-Class-and-Workshop/d920-75909P274",
    ],
    [
      "eilat-red-mountains-sea",
      "viator",
      "https://www.viator.com/tours/Eilat/Red-Mountains-To-Red-Sea/d23242-6540P49",
    ],
    [
      "eilat-timna-jeep",
      "viator",
      "https://www.viator.com/tours/Eilat/Timna-park-Jeep-tour-adventure/d23242-104982P2",
    ],
    [
      "eilat-red-canyon-jeep",
      "viator",
      "https://www.viator.com/tours/Eilat/Red-canyon-jeep-tour-in-Eilat/d23242-104982P4",
    ],
    [
      "eilat-mountains-jeep",
      "viator",
      "https://www.viator.com/tours/Eilat/Jeep-tour-adventure-Eilat-mountains/d23242-104982P1",
    ],
    [
      "eilat-morning-jeep",
      "viator",
      "https://www.viator.com/tours/Eilat/Morning-jeep-tour-in-Eilat-mountains/d23242-104982P3",
    ],
    [
      "eilat-private-red-canyon",
      "viator",
      "https://www.viator.com/tours/Eilat/Unforgettable-Jeep-and-Hiking-Red-Canyon-Tour/d23242-431991P1",
    ],
    [
      "galilee-entry-included-tel-aviv",
      "getyourguide",
      "https://www.getyourguide.com/tel-aviv-l487/from-tel-aviv-nazareth-and-sea-of-galilee-with-entry-fees-a-t20528/",
    ],
    [
      "galilee-custom-private",
      "getyourguide",
      "https://www.getyourguide.com/tel-aviv-l487/private-tour-to-nazareth-and-galilee-t27857/",
    ],
    [
      "nazareth-local-private",
      "getyourguide",
      "https://www.getyourguide.com/nazareth-l211/nazareth-private-tour-t482737/",
    ],
    [
      "haifa-local-private",
      "getyourguide",
      "https://www.getyourguide.com/haifa-l2051/haifa-tour-with-a-private-guide-t480182/",
    ],
    [
      "caesarea-ezraider",
      "getyourguide",
      "https://www.getyourguide.com/caesarea-l1515/caesarea-ez-raider-guided-tour-2025-t881738/",
    ],
    [
      "jerusalem-culinary-private",
      "viator",
      "https://www.viator.com/tours/Jerusalem/Private-Guided-Tour-to-the-Culinary-World-of-Jerusalem-Market/d921-149476P2",
    ],
    [
      "jerusalem-shabbat-dinner",
      "viator",
      "https://www.viator.com/tours/Jerusalem/Spiritual-Shabbat-Dinner-In-Jerusalem/d921-75909P603",
    ],
    [
      "tel-aviv-food-drink-private",
      "viator",
      "https://www.viator.com/tours/Tel-Aviv/Tel-Avivs-Hidden-Culinary-Gems/d920-436940P1",
    ],
  ] as const
).map(([productId, partnerId, publicUrl]): TourBookingOffer => {
  const id = `tour-${productId}-${partnerId}`;
  if (Object.hasOwn(regionalToursListings, productId)) {
    const listing = regionalToursListings[productId as keyof typeof regionalToursListings];
    if (listing.sourceUrl === publicUrl) {
      const checkedAt = regionalToursCheckDate;
      return {
        id,
        productId,
        partnerId,
        publicUrl,
        checkedAt,
        ...("price" in listing
          ? {
              listedPrice: {
                ...listing.price,
                kind: "published_snapshot" as const,
                checkedAt,
                sourceId: id,
              },
            }
          : {}),
      };
    }
  }
  if (Object.hasOwn(desertToursListings, productId)) {
    const listing = desertToursListings[productId as keyof typeof desertToursListings];
    if (listing.sourceUrl === publicUrl) {
      const checkedAt = desertToursCheckDate;
      return {
        id,
        productId,
        partnerId,
        publicUrl,
        checkedAt,
        listedPrice: {
          ...listing.price,
          kind: "published_snapshot" as const,
          checkedAt,
          sourceId: id,
        },
      };
    }
  }
  if (Object.hasOwn(telAvivListings, productId)) {
    const listing = telAvivListings[productId as keyof typeof telAvivListings];
    if (listing.sourceUrl === publicUrl) {
      const checkedAt = telAvivCheckDate;
      return {
        id,
        productId,
        partnerId,
        publicUrl,
        checkedAt,
        listedPrice: {
          ...listing.price,
          kind: "published_snapshot" as const,
          checkedAt,
          sourceId: id,
        },
      };
    }
  }
  if (Object.hasOwn(jerusalemListings, productId)) {
    const listing = jerusalemListings[productId as keyof typeof jerusalemListings];
    if (listing.sourceUrl === publicUrl) {
      const checkedAt = "checkedAt" in listing ? listing.checkedAt : jerusalemCheckDate;
      return {
        id,
        productId,
        partnerId,
        publicUrl,
        checkedAt,
        ...("price" in listing
          ? {
              listedPrice: {
                ...listing.price,
                kind: "published_snapshot" as const,
                checkedAt,
                sourceId: id,
              },
            }
          : {}),
      };
    }
  }
  // The new category products were reviewed on 2026-11-14; preserve earlier products\' original audit dates.
  const checkedAt: ISODate = [
    "jaffa-carmel-walk",
    "old-jaffa-walk",
    "tel-aviv-jaffa-small-group",
  ].includes(productId)
    ? "2026-11-23"
    : productId === "bethlehem-jericho-qasr-small-group"
      ? "2026-11-21"
      : /^(?:ramon-|golan-|levinsky-|jerusalem-private-market-food$|jerusalem-market-food-walk$|carmel-market-cooking$|eilat-(?:red-|timna-|mountains-|morning-|private-))/.test(
            productId,
          )
        ? "2026-11-14"
        : TOUR_CATALOG_CHECK_DATE;
  // Only prices explicitly observed in USD on the named product's listing are stored.
  const amount =
    productId === "old-jaffa-walk"
      ? 60
      : productId === "tel-aviv-jaffa-small-group"
        ? 169
        : productId === "north-coast-small-group"
          ? 279
          : productId === "eilat-glass-bottom-boat"
            ? 24
            : productId === "bethlehem-jericho-qasr-small-group"
              ? 471.43
              : undefined;
  return {
    id,
    productId,
    partnerId,
    publicUrl,
    checkedAt,
    ...(amount
      ? {
          listedPrice: {
            kind: "published_snapshot",
            amount,
            currency: "USD",
            basis: "per_person",
            checkedAt,
            sourceId: id,
          },
        }
      : {}),
  };
});

/** External source records and internal first-party research, stored without legacy URLs. */
const sourceCatalog: SourceReference[] = [
  ...Object.entries(eilatHotelFacts).map(([id, fact]): SourceReference => ({
    id: `hotel-${id}-official`,
    title: `${eilatHotelData.find((hotel) => hotel.id === id)?.name ?? id} — hotel information`,
    publisher: fact.publisher,
    url: fact.officialUrl,
    checkedAt: "2026-12-06",
    note: "Official hotel or operator information. Confirm the selected room and current conditions.",
  })),
  ...eilatHotelData.map((hotel): SourceReference => ({
    id: `hotel-${hotel.id}-listing`,
    title: `${hotel.name} — property information`,
    publisher: "Expedia",
    url: hotel.sourceUrl,
    checkedAt: "2026-12-05",
    note: "Confirm current facilities, guest policies and room terms for your travel dates.",
  })),
  {
    id: "eilat-hotels-listings",
    title: "Hotels in Eilat",
    publisher: "Expedia",
    url: eilatBrowse.sourceUrl,
    checkedAt: "2026-12-05",
    note: "Destination-wide accommodation search.",
  },
  ...neighborhoodHotelSources,
  ...ownerDayTripSources,
  ...tourBookingOffers.map((offer): SourceReference => ({
    id: offer.id,
    title: tourProducts.find((tour) => tour.id === offer.productId)!.title,
    publisher: offer.partnerId === "viator" ? "Viator" : "GetYourGuide",
    url: offer.publicUrl,
    checkedAt: offer.checkedAt,
    note: "",
  })),
  {
    id: "shore-distance-akko",
    title: "Haifa to Akko road distance",
    publisher: "Rome2Rio",
    url: "https://www.rome2rio.com/s/Haifa/Tel-Akko",
    checkedAt: "2026-11-26",
    note: "Approx. 25 km.",
  },
  {
    id: "shore-distance-rosh",
    title: "Haifa to Rosh Hanikra road distance",
    publisher: "Rome2Rio",
    url: "https://www.rome2rio.com/s/Haifa/Rosh-HaNikra-grottoes",
    checkedAt: "2026-11-26",
    note: "Approx. 44 km.",
  },
  {
    id: "shore-distance-nazareth",
    title: "Haifa to Nazareth road distance",
    publisher: "Rome2Rio",
    url: "https://www.rome2rio.com/s/Haifa/Nazareth",
    checkedAt: "2026-11-26",
    note: "Approx. 39 km.",
  },
  {
    id: "shore-distance-galilee",
    title: "Haifa Port to Sea of Galilee",
    publisher: "Rome2Rio",
    url: "https://www.rome2rio.com/s/Port-of-Haifa/Sea-of-Galilee",
    checkedAt: "2026-11-26",
    note: "Approx. 62 km direct to Tiberias.",
  },
  {
    id: "shore-distance-ashdod-tlv",
    title: "Ashdod Port Junction to Tel Aviv",
    publisher: "Rome2Rio",
    url: "https://www.rome2rio.com/s/Ashdod-Port-Junction/Tel-Aviv",
    checkedAt: "2026-11-26",
    note: "Approx. 36 km from port junction.",
  },
  {
    id: "shore-distance-ashdod-masada",
    title: "Ashdod Port Junction to Masada",
    publisher: "Rome2Rio",
    url: "https://www.rome2rio.com/s/Ashdod-Port-Junction/Masada-Station",
    checkedAt: "2026-11-26",
    note: "Approx. 153 km.",
  },
  {
    id: "shore-distance-ashdod-nazareth",
    title: "Ashdod Port Junction to Nazareth",
    publisher: "Rome2Rio",
    url: "https://www.rome2rio.com/s/Ashdod-Port-Junction/Nazareth",
    checkedAt: "2026-11-26",
    note: "Approx. 134 km.",
  },
  {
    id: "shore-distance-jerusalem",
    title: "Jerusalem cruise port guide",
    publisher: "Jerusalem Tourism",
    url: "https://www.jerusalemtourism.org/jerusalem-cruise-port/",
    checkedAt: "2026-11-26",
    note: "Approx. 70 km from Ashdod and 150 km from Haifa. Allow road traffic and port access time.",
  },
  {
    id: "shore-distance-haifa-tlv",
    title: "Haifa road distances",
    publisher: "DreamNorth",
    url: "https://dreamnorthisrael.com/towns/haifa/",
    checkedAt: "2026-11-26",
    note: "Approx. 90 km to Tel Aviv and 147 km to Jerusalem.",
  },
  {
    id: "shore-haifa-terminal",
    title: "Haifa Port cruise terminal",
    publisher: "Haifa Port",
    url: "https://www.haifaport.co.il/en/terminal/",
    checkedAt: null,
    note: "Official cruise terminal and passenger information, including access to downtown Haifa. Check pickup arrangements with your cruise line and tour operator.",
  },
  {
    id: "shore-ashdod-terminal",
    title: "Ashdod Port passenger cruises",
    publisher: "Ashdod Port Company",
    url: "https://www.ashdodport.co.il/english/aboutashdodport/pages/passengers-cruises.aspx",
    checkedAt: null,
    note: "Official passenger-terminal information. Confirm the terminal, meeting point and any shuttle arrangements for the actual port call. No current cruise schedule or general access permission is asserted.",
  },
  {
    id: "shore-viator-ashdod-jerusalem-bethlehem-usd",
    title: "Ashdod Jerusalem & Bethlehem — USD starting-price option",
    publisher: "Viator",
    url: "https://www.viator.com/es-CL/tours/Ashdod/Ashdod-Port-Shore-Excursion-Jerusalem-and-Bethlehem-Day-Tour-from-Ashdod-Port/d4470-5209P131",
    checkedAt: SHORE_EXCURSION_CHECK_DATE,
    note: "The official Spanish-language listing for the same 5209P131 product shows an English-tour option from US$120 per person. An indicative checked starting price only; dates, travelers, options and final checkout currency change the total.",
  },
  ...shoreTourProducts.map((product): SourceReference => ({
    id: product.id,
    title: product.title,
    publisher:
      product.partnerId === "getyourguide"
        ? "GetYourGuide product listing"
        : product.partnerId === "viator"
          ? "Viator product listing"
          : product.operatorId === "tourist-israel"
            ? "Tourist Israel"
            : "Compass Travel Israel",
    url: product.publicUrl,
    checkedAt: product.checkedAt || SHORE_EXCURSION_CHECK_DATE,
    note: `Pickup and return: ${product.portIds.map((id) => shorePorts[id].name).join(" / ")} Port. ${product.seasonNote ? "The operator advertises a 2027 cruise program. " : ""}${product.operatorId === "rent-a-guide" ? "The itinerary and inclusions specify pickup and return at Ashdod. " : ""}`,
  })),
  {
    id: "moshe-author-profile",
    title: "Moshe Barak biography",
    publisher: "Moshe Barak",
    url: "",
    checkedAt: "2026-10-18",
    note: "Publisher biography supports over 20 years in private transport, local route knowledge and tailored journeys for international visitors. Tripadvisor is linked to the owner-supplied profile only; no live score, count or review text is reproduced.",
  },
  referenceFxSource,
  ...travelGuideSources,
  ...migrationSources,
  ...carRentalSources,
  ...airportTransferRoutes
    .filter((route) => route.id !== "jerusalem")
    .map((route): SourceReference => ({
      id: route.sourceId,
      title: `Ben Gurion Airport to ${route.id === "dead-sea" ? "Ein Bokek" : route.id === "tel-aviv" ? "Tel Aviv" : "Haifa"} — original guide`,
      publisher: "Moshe Barak",
      url: "",
      checkedAt: AIRPORT_TRANSFER_CHECK_DATE,
      note: "Moshe Barak's original route guide gives an estimated driving time after airport pickup. Allow extra time for airport formalities, traffic and the journey to your final address.",
    })),
  ...jerusalemHotelSources,
  ...telAvivHotelSources,
  ...deadSeaHotelSources,
  ...tiberiasHotelSources,
  ...haifaHotelSources,
  {
    id: "owner-hotels-haifa",
    title: "Best hotels in Haifa (original guide)",
    publisher: "Moshe Barak",
    url: "",
    checkedAt: HAIFA_STAY_REVIEW_DATE,
    note: "Hotel recommendations in Haifa, including boutique and family options. Check individual hotel websites for current facilities and booking terms.",
  },
  {
    id: "haifa-botanica-facilities",
    title: "Botanica — rooftop plunge pool and facilities",
    publisher: "Leonardo Hotels",
    url: "https://www.leonardo-hotels.com/haifa/hotel-botanica-haifa/facilities",
    checkedAt: HAIFA_STAY_REVIEW_DATE,
    note: "The operator describes the rooftop facility as a small plunge pool. Confirm the seasonal calendar and spa inclusions separately from the room offer.",
  },
  {
    id: "haifa-dan-carmel-rooms",
    title: "Dan Carmel — room layouts and occupancy",
    publisher: "Dan Hotels",
    url: "https://www.danhotels.com/HaifaHotels/DanCarmelHaifaHotel/Rooms",
    checkedAt: HAIFA_STAY_REVIEW_DATE,
    note: "Room occupancy varies by category. Some rooms accept two adults and two children, while certain executive rooms and lounge access have different restrictions. Confirm the exact room, beds and ages in your offer.",
  },
  {
    id: "owner-hotels-deadsea",
    title: "Best Dead Sea Hotels (original guide)",
    publisher: "Moshe Barak",
    url: "",
    checkedAt: DEAD_SEA_STAY_REVIEW_DATE,
    note: "Hotel recommendations for the Dead Sea, including spa and family options. Check the individual hotels for current policies and rates.",
  },
  {
    id: "ds-nevo-spa",
    title: "Esprit Spa — Nevo",
    publisher: "Isrotel",
    url: "https://www.isrotel.com/eventsmain/hangouts/attraction/dead-sea/isrotel-dead-sea-attractions/esprit-dead-sea-spa/",
    checkedAt: DEAD_SEA_STAY_REVIEW_DATE,
    note: "Operator's spa description. Check which facilities your room rate includes and book treatments separately unless explicitly included.",
  },
  {
    id: "ds-noga-spa",
    title: "Esprit Spa — Noga: facilities and minimum age",
    publisher: "Isrotel",
    url: "https://www.isrotel.com/eventsmain/hangouts/attraction/dead-sea/isrotel-ganim-attractions/esprit-spa/",
    checkedAt: DEAD_SEA_STAY_REVIEW_DATE,
    note: "The operator states spa entry is for guests aged 16 and over, with treatments charged separately. The restriction applies specifically to the spa.",
  },
  {
    id: "ds-herods-spa",
    title: "Vitalis Spa — Herods Dead Sea",
    publisher: "Leonardo Hotels",
    url: "https://www.leonardo-hotels.com/dead-sea/herods-dead-sea-hotel/spa",
    checkedAt: DEAD_SEA_STAY_REVIEW_DATE,
    note: "Primary spa information. Reconfirm access, treatment charges and age restrictions for the facilities you intend to use.",
  },
  {
    id: "ds-ein-gedi-spa",
    title: "Synergy Spa — Ein Gedi Hotel",
    publisher: "Ein Gedi Hotel",
    url: "https://ngedi.co.il/en/synergy-spa/",
    checkedAt: DEAD_SEA_STAY_REVIEW_DATE,
    note: "The inland hotel's spa includes a Dead Sea water pool. A mineral-water pool is different from access to an operating beach on the shore.",
  },
  {
    id: "iaa-directions",
    title: "Ben Gurion Airport – directions and transport",
    publisher: "Israel Airports Authority",
    url: "https://www.iaa.gov.il/en/airports/ben-gurion/directions/directions-list/",
    checkedAt: INFO_CHECK_DATE,
    note: "Licensed taxi locations at Terminals 3 and 1, round-the-clock metered service, train link and free internal shuttle.",
  },
  {
    id: "gett-airport",
    title: "Gett airport taxi information",
    publisher: "Gett",
    url: "https://www.gett.com/il/airport-en/",
    checkedAt: INFO_CHECK_DATE,
    note: "Gett's description of its role in the authorized airport taxi system and current ordering instructions.",
  },
  {
    id: "moshe-airport-transfers",
    title: "Airport transfers – published rates",
    publisher: "Moshe Barak",
    url: "",
    checkedAt: AIRPORT_TRANSFER_CHECK_DATE,
    note: "Publisher's starting fares for eleven Ben Gurion airport destinations, for up to 4 passengers on weekdays. Extra charges may apply for night, weekend or holiday trips; advance contact recommended; final price and availability by quote. Not live inventory.",
  },
  {
    id: "intui-airport",
    title: "Tel Aviv Ben Gurion airport transfer",
    publisher: "Intui.travel",
    url: "https://en.intui.travel/tel-aviv-ben-gurion-international-airport-transfer/",
    checkedAt: INFO_CHECK_DATE,
    note: "Transfer search page listing Jerusalem as a destination. No date-specific price or inventory was checked.",
  },
  {
    id: "kiwitaxi-airport",
    title: "Ben Gurion Airport transfers",
    publisher: "Kiwitaxi",
    url: "https://kiwitaxi.com/en/israel/ben-gurion-airport",
    checkedAt: AIRPORT_TRANSFER_CHECK_DATE,
    note: "Official airport transfer page. Enter your destination and dates for prices and booking options.",
  },
  {
    id: "welcome-telaviv",
    title: "Tel Aviv airport pickups",
    publisher: "Welcome Pickups",
    url: "https://www.welcomepickups.com/tel-aviv/",
    checkedAt: AIRPORT_TRANSFER_CHECK_DATE,
    note: "Official destination and airport pickup page. Enter the exact destination, flight and guests on the booking site; availability not checked.",
  },
  {
    id: "gettransfer-telaviv",
    title: "Tel Aviv transfers",
    publisher: "GetTransfer.com",
    url: "https://gettransfer.com/en/directions/israel/tel-aviv",
    checkedAt: AIRPORT_TRANSFER_CHECK_DATE,
    note: "Official local transfer page. Travelers re-enter their route and trip details; no price or inventory is supplied here.",
  },
  {
    id: "gettransfer-home",
    title: "GetTransfer – book a transfer",
    publisher: "GetTransfer.com",
    url: "https://gettransfer.com/en",
    checkedAt: INFO_CHECK_DATE,
    note: "Main English site. Travelers enter their own route; no route quote was checked.",
  },
  {
    id: "israel-rail",
    title: "Israel Railways – timetables and fares",
    publisher: "Israel Railways",
    url: "https://www.rail.co.il/",
    checkedAt: null,
    note: "Official source for current train schedules and fares (linked from the IAA page).",
  },
  {
    id: "owner-route-guide",
    title: "Ben Gurion Airport to Jerusalem (existing guide)",
    publisher: "Moshe Barak",
    url: "",
    checkedAt: AIRPORT_TRANSFER_CHECK_DATE,
    note: "Moshe Barak's Jerusalem guide estimates the drive at 45–60 minutes or longer after pickup. Allow extra time for airport formalities, traffic and travel to your final address.",
  },
  {
    id: "guide-jerusalem-light-rail-operating",
    title: "Jerusalem light rail routes and services",
    publisher: "Cfir",
    url: "https://cfir.co.il/",
    checkedAt: "2026-12-17",
    note: "Current L1, L3 and L4 routes.",
  },
  {
    id: "guide-jerusalem-light-rail-stations",
    title: "Jerusalem light rail L3 stations and connections",
    publisher: "Jerusalem Transportation",
    url: "https://j-t.org.il/l3/stations",
    checkedAt: "2026-12-17",
    note: "Current stations and routes.",
  },
  {
    id: "guide-jerusalem-light-rail-payment",
    title: "Jerusalem light rail fares and validation",
    publisher: "Jerusalem Transportation",
    url: "https://j-t.org.il/l4/payment",
    checkedAt: "2026-12-17",
    note: "Local fare, transfers and validation by Rav-Kav and app.",
  },
  {
    id: "guide-jerusalem-weekend-buses",
    title: "Jerusalem transport and East Jerusalem buses",
    publisher: "Holy Jerusalem",
    url: "https://quapella.com/getting-around",
    checkedAt: "2026-12-17",
    note: "Selected East Jerusalem bus services on Saturdays.",
  },
  {
    id: "guide-jerusalem-public-transport-fares",
    title: "Public transport fares by distance and travel product",
    publisher: "National Public Transportation Authority",
    url: "https://www.gov.il/he/pages/prices_update_2025",
    checkedAt: "2026-12-17",
    note: "Standard single fares and daily passes by travel distance.",
  },
  {
    id: "guide-mobile-payment-daily-cap",
    title: "Payment apps and daily fare calculation",
    publisher: "Israel Ministry of Transport",
    url: "https://www.gov.il/he/pages/payment_in_app",
    checkedAt: "2026-12-17",
    note: "Approved app calculations include applicable daily fare caps.",
  },
  {
    id: "guide-jerusalem-light-rail-faq",
    title: "L3 operating hours, frequencies and interchange stations",
    publisher: "Jerusalem Transportation",
    url: "https://j-t.org.il/l3/faq",
    checkedAt: "2026-12-17",
    note: "Published service frequency and transfer arrangements at the Central Station.",
  },
  {
    id: "guide-jerusalem-western-wall-directions",
    title: "Directions to the Western Wall",
    publisher: "Western Wall Heritage Foundation",
    url: "https://thekotel.org/en/visitor_information/directions/",
    checkedAt: "2026-12-17",
    note: "Bus routes, taxi access and nearby parking.",
  },
  {
    id: "guide-jerusalem-science-museum-directions",
    title: "Directions to the Bloomfield Science Museum",
    publisher: "Bloomfield Science Museum",
    url: "https://mada.org.il/en/directions-and-parking",
    checkedAt: "2026-12-17",
    note: "Access via Leyada station on L3 and L4.",
  },
  {
    id: "guide-jerusalem-first-station-directions",
    title: "Public transport to the First Station",
    publisher: "The First Station Jerusalem",
    url: "https://www.firststation.co.il/en/contact-us/",
    checkedAt: "2026-12-17",
    note: "Nearby bus stops and access.",
  },
  {
    id: "guide-jerusalem-israel-museum-stop",
    title: "Israel Museum bus stop and route information",
    publisher: "Moovit",
    url: "https://moovitapp.com/index/en/public_transit-%D7%9E%D7%95%D7%96%D7%99%D7%90%D7%95%D7%9F_%D7%99%D7%A9%D7%A8%D7%90%D7%9C_%D7%95%D7%99%D7%96-Israel-stop_9468-1",
    checkedAt: "2026-12-17",
    note: "Bus 7 and other services stopping near the Israel Museum.",
  },
  {
    id: "guide-jerusalem-mount-of-olives-bus",
    title: "East Jerusalem route 255 schedule",
    publisher: "Moovit",
    url: "https://moovitapp.com/index/en/public_transit-time-255-Israel-1-853278-156362-2358172-0",
    checkedAt: "2026-12-17",
    note: "Saturday schedule and Church of the Ascension stop; check the current direction and time.",
  },
  {
    id: "guide-jerusalem-old-city-parking",
    title: "Directions and parking near Jaffa Gate",
    publisher: "Tower of David Jerusalem Museum",
    url: "https://www.tod.org.il/en/directions/",
    checkedAt: "2026-12-17",
    note: "Mamilla and Karta parking and walking access to Jaffa Gate.",
  },
  {
    id: "guide-jerusalem-mount-zion-parking",
    title: "Access from Mount Zion to the Jewish Quarter and City of David",
    publisher: "City of David",
    url: "https://cityofdavid.org.il/en/the-jewish-quarter-to-the-city-of-david-a-journey-of-longing/",
    checkedAt: "2026-12-17",
    note: "Mount Zion parking lot and southern Old City access.",
  },
  {
    id: "jerusalem-light-rail-updates",
    title: "Service and construction updates for the Jerusalem light rail",
    publisher: "Jerusalem Light Rail Network",
    url: "https://j-lrt.co.il/updates/",
    checkedAt: "2026-11-18",
    note: "Official announcements about rail services and construction. Check the latest status for your travel date.",
  },
  {
    id: "jerusalem-emek-refaim-works",
    title: "Blue Line construction and access updates in Emek Refaim",
    publisher: "Baka Community Administration",
    url: "https://baka.org.il/he/120/",
    checkedAt: "2026-11-18",
    note: "Local project and access updates, including June 2026 information on traffic and public transport changes around Emek Refaim.",
  },
  {
    id: "owner-stay-jerusalem",
    title: "Where to stay in Jerusalem (existing guide)",
    publisher: "Moshe Barak",
    url: "",
    checkedAt: JERUSALEM_STAY_REVIEW_DATE,
    note: "Publisher's original six-area Jerusalem guide, used for neighborhood descriptions, practical advice, selected accommodation and existing Expedia booking links. Property identity and style also checked against hotel sources, live rates and availability are not displayed.",
  },
  {
    id: "owner-stay-telaviv",
    title: "Where to stay in Tel Aviv (existing guide)",
    publisher: "Moshe Barak",
    url: "",
    checkedAt: TELAVIV_STAY_REVIEW_DATE,
    note: "An overview of eight Tel Aviv neighbourhoods and recommended places to stay, with hotel details checked against individual property websites.",
  },
  {
    id: "owner-hotels-tiberias",
    title: "Best hotels in Tiberias (existing guide)",
    publisher: "Moshe Barak",
    url: "",
    checkedAt: TIBERIAS_STAY_REVIEW_DATE,
    note: "Hotel recommendations for Tiberias, including family and luxury options. Check individual hotel websites for current meal plans and age restrictions.",
  },
  {
    id: "owner-bethlehem-guide",
    title: "Jerusalem to Bethlehem (existing guide)",
    publisher: "Moshe Barak",
    url: "",
    checkedAt: null,
    note: "Supporting background guide on the existing site.",
  },
  {
    id: "beinharim-jlm-bethlehem",
    title: "Jerusalem and Bethlehem tour",
    publisher: "Bein Harim Tours",
    url: "https://www.beinharimtours.com/jerusalem-and-bethlehem-tour/",
    checkedAt: INFO_CHECK_DATE,
    note: "Operator tour page. Itinerary combines Jerusalem and Bethlehem; pickup listed from several cities including Jerusalem. Price, dates and availability not checked.",
  },
  {
    id: "owner-ashdod-shore",
    title: "Ashdod shore excursions",
    publisher: "Moshe Barak",
    url: "",
    checkedAt: SHORE_EXCURSION_CHECK_DATE,
    note: "Four private return day-trip itineraries from Ashdod. Contact me for a personalized quote.",
  },
  {
    id: "owner-haifa-shore",
    title: "Haifa shore excursions",
    publisher: "Moshe Barak",
    url: "",
    checkedAt: SHORE_EXCURSION_CHECK_DATE,
    note: "Four private return day-trip itineraries from Haifa. Contact me for a personalized quote.",
  },
  {
    id: "beinharim-ashdod-jlm-bethlehem",
    title: "Jerusalem and Bethlehem day tour from Ashdod Port",
    publisher: "Bein Harim Tours",
    url: "https://www.beinharimtours.com/jerusalem-and-bethlehem-day-tour-from-ashdod-port/",
    checkedAt: SHORE_EXCURSION_CHECK_DATE,
    note: "Guided Jerusalem and Bethlehem tour with pickup and return at Ashdod Port. Check availability, price and return arrangements for your sailing.",
  },
  {
    id: "beinharim-haifa-jlm-bethlehem",
    title: "Ship-to-shore excursion: Haifa to Jerusalem and Bethlehem",
    publisher: "Bein Harim Tours",
    url: "https://www.beinharimtours.com/ship-to-shore-excursions-haifa-jerusalem-bethlehem/",
    checkedAt: SHORE_EXCURSION_CHECK_DATE,
    note: "Private guided Jerusalem and Bethlehem tour with pickup and return at Haifa Port. Check availability, price and return arrangements for your sailing.",
  },
  {
    id: "owner-private-day-trips",
    title: "Private day trips",
    publisher: "Moshe Barak",
    url: "",
    checkedAt: INFO_CHECK_DATE,
    note: "Publisher's local operator page for private day trips. Itinerary and price by inquiry.",
  },
  {
    id: "owner-private-driver",
    title: "Private driver in Israel",
    publisher: "Moshe Barak",
    url: "",
    checkedAt: PRIVATE_DRIVER_CHECK_DATE,
    note: "Publisher's private-driver service and contact form checked on 17 October 2026. The original page prices each itinerary by vehicle, distance, travel date/time and special requests. No fixed fare, vehicle inventory or availability has been independently confirmed.",
  },
  {
    id: "inpa-masada",
    title: "Masada National Park – reserve a visit",
    publisher: "Israel Nature and Parks Authority",
    url: "https://en.parks.org.il/reserve-park/masada-national-park/",
    checkedAt: INFO_CHECK_DATE,
    note: "Official visitor information and reservations for Masada National Park, including the cable car, hiking trails, museum and west-side night show. Extreme weather can affect access.",
  },
  {
    id: "inpa-caesarea",
    title: "Caesarea National Park – reserve a visit",
    publisher: "Israel Nature and Parks Authority",
    url: "https://en.parks.org.il/reserve-park/caesarea-national-park/",
    checkedAt: INFO_CHECK_DATE,
    note: "Official visitor information and reservations for Caesarea National Park, including opening hours and admission. Check which exhibitions are open.",
  },
  {
    id: "discovercars-israel",
    title: "Car rental in Israel",
    publisher: "DiscoverCars",
    url: "https://www.discovercars.com/israel",
    checkedAt: INFO_CHECK_DATE,
    note: "Rental search with pickup, return and date controls on the provider's site. No prices, vehicles or terms were checked.",
  },
];

export const operators: Operator[] = [
  { id: "amazing-jerusalem", name: "Amazing Jerusalem Tours", kind: "tour_operator" },
  { id: "zelkind-bible-land", name: "Zelkind Bible Land Tours", kind: "tour_operator" },
  { id: "mikey-bikey", name: "MikeyBikey", kind: "tour_operator" },
  { id: "avigael-creation", name: "Avigael Creation", kind: "tour_operator" },
  { id: "israel-in-color", name: "Israel in Color with Dr. David Gurevich", kind: "tour_operator" },
  { id: "grafitiyul", name: "Grafitiyul", kind: "tour_operator" },
  { id: "attractions4us", name: "Attractions4us", kind: "tour_operator" },
  { id: "tel-aviv-walks", name: "Tel Aviv Walks", kind: "tour_operator" },
  { id: "localocal", name: "LocaLocal - Taste of Tel Aviv", kind: "tour_operator" },
  { id: "voicemap", name: "VoiceMap Audio Tours", kind: "tour_operator" },
  { id: "genesis-boutique", name: "Genesis Boutique Travel", kind: "tour_operator" },
  { id: "cto-israel", name: "CTO Israel", kind: "tour_operator" },
  { id: "click-tours", name: "Click Tours", kind: "tour_operator" },
  { id: "cross-israel", name: "Cross Israel Tours", kind: "tour_operator" },
  { id: "hands-on-israel", name: "Hands on Israel", kind: "tour_operator" },
  { id: "jerutours", name: "JeruTours", kind: "tour_operator" },
  { id: "fun-time-tour", name: "Fun Time Tour & Travel", kind: "tour_operator" },
  { id: "urban-adventures", name: "Urban Adventures", kind: "tour_operator" },
  ...(
    [
      ["be-tel-aviv", "Be Tel Aviv tours"],
      ["abraham-tlalim", "Abraham Tlalim Tours LTD"],
      ["elijah-tours", "Elijah Tours & Travel"],
      ["hallelujah-tours", "Hallelujah Tours"],
      ["booking-tours", "booking-tours.com"],
      ["ahla-diving", "Ahla Diving Center"],
    ] as const
  ).map(([id, name]): Operator => ({ id, name, kind: "tour_operator" })),
  {
    id: "moshe-barak",
    name: "Moshe Barak",
    kind: "local_operator",
    disclosure: "Operated by the publisher's local transport business.",
  },
  { id: "bein-harim", name: "Bein Harim Tours", kind: "tour_operator" },
  { id: "tourist-israel", name: "Tourist Israel", kind: "tour_operator" },
  { id: "compass-travel", name: "Compass Travel Israel", kind: "tour_operator" },
  { id: "ilya-pevzner", name: "Ilya Pevzner Guide Israel", kind: "tour_operator" },
  { id: "around-tour", name: "AroundTour", kind: "tour_operator" },
  { id: "segs-ezraider", name: "Segs - EZRAIDER Tours Ltd", kind: "tour_operator" },
  { id: "nissim-slama", name: "Nissim Slama", kind: "tour_operator" },
  { id: "eatwith", name: "Eatwith", kind: "tour_operator" },
  { id: "explore-tel-aviv-tours", name: "Explore Tel Aviv Tours", kind: "tour_operator" },
  { id: "rent-a-guide", name: "Rent-a-Guide", kind: "tour_operator" },
  { id: "guided-tours-israel", name: "Guided Tours Israel", kind: "tour_operator" },
  { id: "taxigo-online", name: "taxiGo.online", kind: "tour_operator" },
  { id: "abano-terme-online", name: "Abano Terme Online", kind: "tour_operator" },
  { id: "taxigo-dmc", name: "taxiGo DMC", kind: "tour_operator" },
  { id: "israel-with-fun", name: "Israel With Fun — Daniel Sigalov", kind: "tour_operator" },
  { id: "inpa", name: "Israel Nature and Parks Authority", kind: "official_site" },
  { id: "eyal-korin", name: "Eyal Korin – Ramon Crater Tours", kind: "tour_operator" },
  { id: "desert-prime", name: "Desert-Prime", kind: "tour_operator" },
  { id: "gokedem", name: "GoKEDEM", kind: "tour_operator" },
  { id: "orna-simchi", name: "Orna Simchi", kind: "tour_operator" },
  { id: "orit-kropp-tours", name: "Orit Kropp Tours", kind: "tour_operator" },
  { id: "jons-cooking", name: "Jon’s Carmel Market cooking experience", kind: "tour_operator" },
  { id: "desert-riders-eilat", name: "Desert Riders Eilat", kind: "tour_operator" },
  { id: "sole-jeep", name: "Sole Tours Jeep Tour Eilat", kind: "tour_operator" },
  { id: "eilat-desert-tours", name: "Eilat Desert Tours", kind: "tour_operator" },
  { id: "off-road-golan", name: "Off Road Golan Tours", kind: "tour_operator" },
  {
    id: "local-verified-via-viator",
    name: "Local tour operator (see booking listing)",
    kind: "tour_operator",
  },
];

/** Existing publisher-owned tracking links copied exactly from the supplied destination guides. */
/** Official Travelpayouts Airalo deep-link template (marker 622032, project 406243). */
export const AIRALO_COMPATIBILITY_AFFILIATE_URL =
  "https://tp.media/r?marker=622032&trs=406243&p=8310&u=https%3A%2F%2Fwww.airalo.com%2Fhow-airalo-works%2Fdevice-compatibility&campaign_id=541";
/** Airalo 5GB / 30 days Middle East & North Africa product deep link, preserving the validated Travelpayouts publisher template. */
export const AIRALO_MENA_AFFILIATE_URL =
  "https://tp.media/r?marker=622032&trs=406243&p=8310&u=https%3A%2F%2Fwww.airalo.com%2Fmiddle-east-and-north-africa-esim%2Fmena-30days-5gb&campaign_id=541";

export const affiliateConfig: Record<string, { trackingUrl: string } | undefined> = {
  "tour-jerusalem-old-city-walk-viator@tours-hub": {
    trackingUrl:
      "https://tp.media/r?marker=622032.tourshub&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FJerusalem%2FOld-Jerusalem-Holy-City-Tour%2Fd921-6540P86&campaign_id=47",
  },
  "tour-masada-dead-sea-tel-aviv-getyourguide@tours-hub": {
    trackingUrl:
      "https://tp.media/r?marker=622032.tourshub&trs=406243&p=3965&u=https%3A%2F%2Fwww.getyourguide.com%2Ftel-aviv-l487%2Fmasada-the-dead-sea-full-day-tour-from-tel-aviv-t21580%2F&campaign_id=108",
  },
  "tour-nazareth-galilee-tel-aviv-getyourguide@tours-hub": {
    trackingUrl:
      "https://tp.media/r?marker=622032.tourshub&trs=406243&p=3965&u=https%3A%2F%2Fwww.getyourguide.com%2Ftel-aviv-l487%2Fjerusalem-nazareth-tiberias-and-sea-of-galilee-tour-t21581%2F&campaign_id=108",
  },
  "tour-coast-coach-tel-aviv-viator@tours-hub": {
    trackingUrl:
      "https://tp.media/r?marker=622032.tourshub&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FTel-Aviv%2FCaeserea-Rosh-Hanikra-and-Acre-Day-Trip-from-Tel-Aviv%2Fd920-5209CAESER&campaign_id=47",
  },
  "tour-tel-aviv-carmel-group-viator@tours-hub": {
    trackingUrl:
      "https://tp.media/r?marker=622032.tourshub&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FTel-Aviv%2FCarmel-Market-Tasting-Tour%2Fd920-58980P6&campaign_id=47",
  },
  "tour-ramon-jeep-adventure-viator@tours-hub": {
    trackingUrl:
      "https://tp.media/r?marker=622032.tourshub&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FSde-Boker%2FTwo-hour-guided-jeep-tour-in-to-and-around-the-Ramon-crater%2Fd29363-107499P1&campaign_id=47",
  },
  "tours-hub-search-viator": {
    trackingUrl:
      "https://tp.media/r?marker=622032.tourshub&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2FIsrael%2Fd919-ttd&campaign_id=47",
  },
  "tours-hub-search-gyg": {
    trackingUrl:
      "https://tp.media/r?marker=622032.tourshub&trs=406243&p=3965&u=https%3A%2F%2Fwww.getyourguide.com%2Fisrael-l169033%2F&campaign_id=108",
  },
  "daytrip-jslm-jaffa-small": {
    trackingUrl:
      "https://tp.media/r?marker=622032.daytripsjslm&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FJerusalem%2FTel-Aviv-and-Old-City-of-Jaffa-Tiny-group-from-Jerusalem%2Fd921-58143P23&campaign_id=47",
  },
  "daytrip-jslm-jaffa-highlights": {
    trackingUrl:
      "https://tp.media/r?marker=622032.daytripsjslm&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FHerzliya%2FTel-Aviv-Old-Jaffa-Full-Day-Tour-from-Herzliya%2Fd26384-7367P13&campaign_id=47",
  },
  "daytrip-jslm-jaffa-private": {
    trackingUrl:
      "https://tp.media/r?marker=622032.daytripsjslm&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FTel-Aviv%2FPrivate-Tour-Old-Port-of-Jaffa-Tel-Aviv-and-Nalagaat-Center-Day-Trip-from-Jerusalem%2Fd920-5209PRTAVIVJ&campaign_id=47",
  },
  "daytrip-jslm-tel-aviv-jaffa-search-viator": {
    trackingUrl:
      "https://tp.media/r?marker=622032.daytripsjslm&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2FsearchResults%2Fall%3Ftext%3DTel%2520Aviv%2520and%2520Jaffa%2520from%2520Jerusalem&campaign_id=47",
  },
  "daytrip-jslm-tel-aviv-jaffa-search-gyg": {
    trackingUrl:
      "https://tp.media/r?marker=622032.daytripsjslm&trs=406243&p=3965&u=https%3A%2F%2Fwww.getyourguide.com%2Fs%2F%3Fq%3DTel%2520Aviv%2520and%2520Jaffa%2520from%2520Jerusalem&campaign_id=108",
  },
  "daytrip-jslm-masada-classic": {
    trackingUrl:
      "https://tp.media/r?marker=622032.daytripsjslm&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FJerusalem%2FMasada-and-the-Dead-Sea-Day-Trip-from-Jerusalem%2Fd921-5209MASDSJ&campaign_id=47",
  },
  "daytrip-jslm-masada-ein-gedi": {
    trackingUrl:
      "https://tp.media/r?marker=622032.daytripsjslm&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FJerusalem%2FMasada-Ein-Gedi-and-Dead-Sea-Tour-from-Jerusalem%2Fd921-6540P7&campaign_id=47",
  },
  "daytrip-jslm-masada-gyg": {
    trackingUrl:
      "https://tp.media/r?marker=622032.daytripsjslm&trs=406243&p=3965&u=https%3A%2F%2Fwww.getyourguide.com%2Fjerusalem-l97%2Fmasada-the-dead-sea-full-day-tour-from-jerusalem-t21495%2F&campaign_id=108",
  },
  "daytrip-jslm-masada-dead-sea-search-viator": {
    trackingUrl:
      "https://tp.media/r?marker=622032.daytripsjslm&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2FsearchResults%2Fall%3Ftext%3DMasada%2520and%2520the%2520Dead%2520Sea%2520from%2520Jerusalem&campaign_id=47",
  },
  "daytrip-jslm-masada-dead-sea-search-gyg": {
    trackingUrl:
      "https://tp.media/r?marker=622032.daytripsjslm&trs=406243&p=3965&u=https%3A%2F%2Fwww.getyourguide.com%2Fs%2F%3Fq%3DMasada%2520and%2520the%2520Dead%2520Sea%2520from%2520Jerusalem&campaign_id=108",
  },
  "daytrip-jslm-coast-shared": {
    trackingUrl:
      "https://tp.media/r?marker=622032.daytripsjslm&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FJerusalem%2FAkko-Nazareth-and-Caesarea-Day-Tour%2Fd921-26254P71&campaign_id=47",
  },
  "daytrip-jslm-coast-small": {
    trackingUrl:
      "https://tp.media/r?marker=622032.daytripsjslm&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FTel-Aviv%2FCaesarea-Haifa-and-Acre-Tiny-group-from-Jerusalem%2Fd920-58143P22&campaign_id=47",
  },
  "daytrip-jslm-coast-private": {
    trackingUrl:
      "https://tp.media/r?marker=622032.daytripsjslm&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FTel-Aviv%2F1-Day-Tel-Aviv-and-Caesarea%2Fd920-101217P9&campaign_id=47",
  },
  "daytrip-jslm-caesarea-haifa-search-viator": {
    trackingUrl:
      "https://tp.media/r?marker=622032.daytripsjslm&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2FsearchResults%2Fall%3Ftext%3DCaesarea%2520and%2520Haifa%2520from%2520Jerusalem&campaign_id=47",
  },
  "daytrip-jslm-caesarea-haifa-search-gyg": {
    trackingUrl:
      "https://tp.media/r?marker=622032.daytripsjslm&trs=406243&p=3965&u=https%3A%2F%2Fwww.getyourguide.com%2Fs%2F%3Fq%3DCaesarea%2520and%2520Haifa%2520from%2520Jerusalem&campaign_id=108",
  },
  "daytrip-jslm-galilee-classic": {
    trackingUrl:
      "https://tp.media/r?marker=622032.daytripsjslm&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FJerusalem%2FNazareth-Tiberias-and-the-Sea-of-Galilee-Day-Trip-from-Jerusalem%2Fd921-5209NAZAJ&campaign_id=47",
  },
  "daytrip-jslm-galilee-jordan": {
    trackingUrl:
      "https://tp.media/r?marker=622032.daytripsjslm&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FTel-Aviv%2FHighlights-Around-the-Sea-of-Galilee-Tour%2Fd920-26254P72&campaign_id=47",
  },
  "daytrip-jslm-galilee-private": {
    trackingUrl:
      "https://tp.media/r?marker=622032.daytripsjslm&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FJerusalem%2FPrivate-Tour-Nazareth-Tiberias-and-Sea-of-Galilee-Day-Trip-from-Jerusalem%2Fd921-5209PRVNAZAJ&campaign_id=47",
  },
  "daytrip-jslm-nazareth-galilee-search-viator": {
    trackingUrl:
      "https://tp.media/r?marker=622032.daytripsjslm&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2FsearchResults%2Fall%3Ftext%3DNazareth%2520and%2520the%2520Sea%2520of%2520Galilee%2520from%2520Jerusalem&campaign_id=47",
  },
  "daytrip-jslm-nazareth-galilee-search-gyg": {
    trackingUrl:
      "https://tp.media/r?marker=622032.daytripsjslm&trs=406243&p=3965&u=https%3A%2F%2Fwww.getyourguide.com%2Fs%2F%3Fq%3DNazareth%2520and%2520the%2520Sea%2520of%2520Galilee%2520from%2520Jerusalem&campaign_id=108",
  },
  "daytrip-jslm-acre-coast": {
    trackingUrl:
      "https://tp.media/r?marker=622032.daytripsjslm&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FJerusalem%2FCaeserea-and-Rosh-Hanikra-Day-Trip-from-Jerusalem%2Fd921-5209CAESERJ&campaign_id=47",
  },
  "daytrip-jslm-acre-bahai-private": {
    trackingUrl:
      "https://tp.media/r?marker=622032.daytripsjslm&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Fen-CA%2Ftours%2FHaifa%2FCoastal-Plain-Caesarea-Haifa-Acre-Rosh-Hanikra%2Fd4472-101217P4&campaign_id=47",
  },
  "daytrip-jslm-acre-private": {
    trackingUrl:
      "https://tp.media/r?marker=622032.daytripsjslm&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FTel-Aviv%2FCaesarea-Haifa-and-Acre-Private-Tour-from-Jerusalem%2Fd920-88630P123&campaign_id=47",
  },
  "daytrip-jslm-akko-rosh-hanikra-search-viator": {
    trackingUrl:
      "https://tp.media/r?marker=622032.daytripsjslm&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2FsearchResults%2Fall%3Ftext%3DAkko%2520and%2520Rosh%2520Hanikra%2520from%2520Jerusalem&campaign_id=47",
  },
  "daytrip-jslm-akko-rosh-hanikra-search-gyg": {
    trackingUrl:
      "https://tp.media/r?marker=622032.daytripsjslm&trs=406243&p=3965&u=https%3A%2F%2Fwww.getyourguide.com%2Fs%2F%3Fq%3DAkko%2520and%2520Rosh%2520Hanikra%2520from%2520Jerusalem&campaign_id=108",
  },
  "daytrip-tlv-jerusalem-classic": {
    trackingUrl:
      "https://tp.media/r?marker=622032.daytripstlv&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FTel-Aviv%2FOld-and-New-Jerusalem-Day-Trip-from-Tel-Aviv%2Fd920-5209TEL211&campaign_id=47",
  },
  "daytrip-tlv-jerusalem-old-city": {
    trackingUrl:
      "https://tp.media/r?marker=622032.daytripstlv&trs=406243&p=3965&u=https%3A%2F%2Fwww.getyourguide.com%2Ftel-aviv-l487%2Fjerusalem-guided-day-tour-from-tel-aviv-t148005%2F&campaign_id=108",
  },
  "daytrip-tlv-jerusalem-zion": {
    trackingUrl:
      "https://tp.media/r?marker=622032.daytripstlv&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FTel-Aviv%2FJerusalem-Old-City-and-Mount-Zion-from-Tel-Aviv%2Fd920-5209P124&campaign_id=47",
  },
  "daytrip-tlv-masada-classic": {
    trackingUrl:
      "https://tp.media/r?marker=622032.daytripstlv&trs=406243&p=3965&u=https%3A%2F%2Fwww.getyourguide.com%2Ftel-aviv-l487%2Fmasada-the-dead-sea-full-day-tour-from-tel-aviv-t21580%2F&campaign_id=108",
  },
  "daytrip-tlv-masada-ein-gedi": {
    trackingUrl:
      "https://tp.media/r?marker=622032.daytripstlv&trs=406243&p=3965&u=https%3A%2F%2Fwww.getyourguide.com%2Ftel-aviv-l487%2Fmasada-ein-gedi-and-dead-sea-day-trip-from-tel-aviv-t195356%2F&campaign_id=108",
  },
  "daytrip-tlv-masada-sunrise": {
    trackingUrl:
      "https://tp.media/r?marker=622032.daytripstlv&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FTel-Aviv%2FMasada-Sunrise-Ein-Gedi-Dead-Sea%2Fd920-26254P4&campaign_id=47",
  },
  "daytrip-tlv-coast-highlights": {
    trackingUrl:
      "https://tp.media/r?marker=622032.daytripstlv&trs=406243&p=3965&u=https%3A%2F%2Fwww.getyourguide.com%2Ftel-aviv-l487%2Fisrael-s-mediterranean-coast-full-day-tour-from-tel-aviv-t22120%2F&campaign_id=108",
  },
  "daytrip-tlv-coast-small-group": {
    trackingUrl:
      "https://tp.media/r?marker=622032.daytripstlv&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FTel-Aviv%2FCaesarea-Haifa-and-Acre-Tiny-group-from-Tel-aviv%2Fd920-58143P8&campaign_id=47",
  },
  "daytrip-tlv-coast-private": {
    trackingUrl:
      "https://tp.media/r?marker=622032.daytripstlv&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FTel-Aviv%2FCoastline-tour-to-Caesarea-and-Zikhron-Yaakov%2Fd920-30489P17&campaign_id=47",
  },
  "daytrip-tlv-galilee-guided": {
    trackingUrl:
      "https://tp.media/r?marker=622032.daytripstlv&trs=406243&p=3965&u=https%3A%2F%2Fwww.getyourguide.com%2Ftel-aviv-l487%2Fjerusalem-nazareth-tiberias-and-sea-of-galilee-tour-t21581%2F&campaign_id=108",
  },
  "daytrip-tlv-galilee-lakeside": {
    trackingUrl:
      "https://tp.media/r?marker=622032.daytripstlv&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FTel-Aviv%2FHighlights-Around-the-Sea-of-Galilee-Tour%2Fd920-26254P72&campaign_id=47",
  },
  "daytrip-tlv-galilee-private": {
    trackingUrl:
      "https://tp.media/r?marker=622032.daytripstlv&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FTel-Aviv%2FPrivate-Tour-Nazareth-Tiberias-and-Sea-of-Galilee-Day-Trip-from-Tel-Aviv%2Fd920-5209PRVNAZAT&campaign_id=47",
  },
  "daytrip-tlv-acre-coast": {
    trackingUrl:
      "https://tp.media/r?marker=622032.daytripstlv&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FTel-Aviv%2FCaeserea-Rosh-Hanikra-and-Acre-Day-Trip-from-Tel-Aviv%2Fd920-5209CAESER&campaign_id=47",
  },
  "daytrip-tlv-acre-private": {
    trackingUrl:
      "https://tp.media/r?marker=622032.daytripstlv&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FTel-Aviv%2FTo-the-North-of-Israel-Haifa-Acre-and-Rosh-Ha-Nikra-Private-Tour%2Fd920-30489P16&campaign_id=47",
  },
  "daytrip-tlv-acre-private-full": {
    trackingUrl:
      "https://tp.media/r?marker=622032.daytripstlv&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FHaifa%2FCaesarea-Haifa-Akko-and-Rosh-Hanikra-Private-Tour-from-Tel-Aviv%2Fd4472-368992P3&campaign_id=47",
  },
  "daytrip-tlv-jerusalem-search-viator": {
    trackingUrl:
      "https://tp.media/r?marker=622032.daytripstlv&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2FsearchResults%2Fall%3Ftext%3DJerusalem%2520from%2520Tel%2520Aviv&campaign_id=47",
  },
  "daytrip-tlv-jerusalem-search-gyg": {
    trackingUrl:
      "https://tp.media/r?marker=622032.daytripstlv&trs=406243&p=3965&u=https%3A%2F%2Fwww.getyourguide.com%2Fs%2F%3Fq%3DJerusalem%2520from%2520Tel%2520Aviv&campaign_id=108",
  },
  "daytrip-tlv-masada-dead-sea-search-viator": {
    trackingUrl:
      "https://tp.media/r?marker=622032.daytripstlv&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2FsearchResults%2Fall%3Ftext%3DMasada%2520and%2520the%2520Dead%2520Sea%2520from%2520Tel%2520Aviv&campaign_id=47",
  },
  "daytrip-tlv-masada-dead-sea-search-gyg": {
    trackingUrl:
      "https://tp.media/r?marker=622032.daytripstlv&trs=406243&p=3965&u=https%3A%2F%2Fwww.getyourguide.com%2Fs%2F%3Fq%3DMasada%2520and%2520the%2520Dead%2520Sea%2520from%2520Tel%2520Aviv&campaign_id=108",
  },
  "daytrip-tlv-caesarea-haifa-search-viator": {
    trackingUrl:
      "https://tp.media/r?marker=622032.daytripstlv&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2FsearchResults%2Fall%3Ftext%3DCaesarea%2520and%2520Haifa%2520from%2520Tel%2520Aviv&campaign_id=47",
  },
  "daytrip-tlv-caesarea-haifa-search-gyg": {
    trackingUrl:
      "https://tp.media/r?marker=622032.daytripstlv&trs=406243&p=3965&u=https%3A%2F%2Fwww.getyourguide.com%2Fs%2F%3Fq%3DCaesarea%2520and%2520Haifa%2520from%2520Tel%2520Aviv&campaign_id=108",
  },
  "daytrip-tlv-nazareth-galilee-search-viator": {
    trackingUrl:
      "https://tp.media/r?marker=622032.daytripstlv&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2FsearchResults%2Fall%3Ftext%3DNazareth%2520and%2520the%2520Sea%2520of%2520Galilee%2520from%2520Tel%2520Aviv&campaign_id=47",
  },
  "daytrip-tlv-nazareth-galilee-search-gyg": {
    trackingUrl:
      "https://tp.media/r?marker=622032.daytripstlv&trs=406243&p=3965&u=https%3A%2F%2Fwww.getyourguide.com%2Fs%2F%3Fq%3DNazareth%2520and%2520the%2520Sea%2520of%2520Galilee%2520from%2520Tel%2520Aviv&campaign_id=108",
  },
  "daytrip-tlv-akko-rosh-hanikra-search-viator": {
    trackingUrl:
      "https://tp.media/r?marker=622032.daytripstlv&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2FsearchResults%2Fall%3Ftext%3DAkko%2520and%2520Rosh%2520Hanikra%2520from%2520Tel%2520Aviv&campaign_id=47",
  },
  "daytrip-tlv-akko-rosh-hanikra-search-gyg": {
    trackingUrl:
      "https://tp.media/r?marker=622032.daytripstlv&trs=406243&p=3965&u=https%3A%2F%2Fwww.getyourguide.com%2Fs%2F%3Fq%3DAkko%2520and%2520Rosh%2520Hanikra%2520from%2520Tel%2520Aviv&campaign_id=108",
  },
  "tour-nazareth-galilee-tel-aviv-getyourguide@tours-nazareth-galilee-v2": {
    trackingUrl:
      "https://tp.media/r?marker=622032.toursgalilee&trs=406243&p=3965&u=https%3A%2F%2Fwww.getyourguide.com%2Ftel-aviv-l487%2Fjerusalem-nazareth-tiberias-and-sea-of-galilee-tour-t21581%2F&campaign_id=108",
  },
  "tour-galilee-entry-included-tel-aviv-getyourguide@tours-nazareth-galilee-v2": {
    trackingUrl:
      "https://tp.media/r?marker=622032.toursgalilee&trs=406243&p=3965&u=https%3A%2F%2Fwww.getyourguide.com%2Ftel-aviv-l487%2Ffrom-tel-aviv-nazareth-and-sea-of-galilee-with-entry-fees-a-t20528%2F&campaign_id=108",
  },
  "tour-galilee-nazareth-jordan-viator@tours-nazareth-galilee-v2": {
    trackingUrl:
      "https://tp.media/r?marker=622032.toursgalilee&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FTel-Aviv%2FHighlights-Around-the-Sea-of-Galilee-Tour%2Fd920-26254P72&campaign_id=47",
  },
  "tour-nazareth-galilee-jerusalem-viator@tours-nazareth-galilee-v2": {
    trackingUrl:
      "https://tp.media/r?marker=622032.toursgalilee&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FJerusalem%2FNazareth-Tiberias-and-the-Sea-of-Galilee-Day-Trip-from-Jerusalem%2Fd921-5209NAZAJ&campaign_id=47",
  },
  "tour-nazareth-local-private-getyourguide@tours-nazareth-galilee-v2": {
    trackingUrl:
      "https://tp.media/r?marker=622032.toursgalilee&trs=406243&p=3965&u=https%3A%2F%2Fwww.getyourguide.com%2Fnazareth-l211%2Fnazareth-private-tour-t482737%2F&campaign_id=108",
  },
  "tour-galilee-custom-private-getyourguide@tours-nazareth-galilee-v2": {
    trackingUrl:
      "https://tp.media/r?marker=622032.toursgalilee&trs=406243&p=3965&u=https%3A%2F%2Fwww.getyourguide.com%2Ftel-aviv-l487%2Fprivate-tour-to-nazareth-and-galilee-t27857%2F&campaign_id=108",
  },
  "tour-galilee-private-tel-aviv-viator@tours-nazareth-galilee-v2": {
    trackingUrl:
      "https://tp.media/r?marker=622032.toursgalilee&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FTel-Aviv%2FPrivate-Tour-Nazareth-Tiberias-and-Sea-of-Galilee-Day-Trip-from-Tel-Aviv%2Fd920-5209PRVNAZAT&campaign_id=47",
  },
  "tour-galilee-private-jerusalem-viator@tours-nazareth-galilee-v2": {
    trackingUrl:
      "https://tp.media/r?marker=622032.toursgalilee&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FJerusalem%2FPrivate-Tour-Nazareth-Tiberias-and-Sea-of-Galilee-Day-Trip-from-Jerusalem%2Fd921-5209PRVNAZAJ&campaign_id=47",
  },
  "tour-nazareth-magdala-private-viator@tours-nazareth-galilee-v2": {
    trackingUrl:
      "https://tp.media/r?marker=622032.toursgalilee&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FTel-Aviv%2FNazareth-Tiberias-and-the-Sea-of-Galilee%2Fd920-29414P6&campaign_id=47",
  },
  "tours-nazareth-galilee-search-viator": {
    trackingUrl:
      "https://tp.media/r?marker=622032.toursgalilee&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2FNazareth%2Fd36686&campaign_id=47",
  },
  "tours-nazareth-galilee-search-gyg": {
    trackingUrl:
      "https://tp.media/r?marker=622032.toursgalilee&trs=406243&p=3965&u=https%3A%2F%2Fwww.getyourguide.com%2Fnazareth-l211%2F&campaign_id=108",
  },
  "tour-caesarea-haifa-akko-getyourguide@tours-northern-coast-v2": {
    trackingUrl:
      "https://tp.media/r?marker=622032.tourscoast&trs=406243&p=3965&u=https%3A%2F%2Fwww.getyourguide.com%2Ftel-aviv-l487%2Fisrael-s-mediterranean-coast-full-day-tour-from-tel-aviv-t22120%2F&campaign_id=108",
  },
  "tour-coast-coach-tel-aviv-viator@tours-northern-coast-v2": {
    trackingUrl:
      "https://tp.media/r?marker=622032.tourscoast&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FTel-Aviv%2FCaeserea-Rosh-Hanikra-and-Acre-Day-Trip-from-Tel-Aviv%2Fd920-5209CAESER&campaign_id=47",
  },
  "tour-coast-coach-jerusalem-viator@tours-northern-coast-v2": {
    trackingUrl:
      "https://tp.media/r?marker=622032.tourscoast&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FJerusalem%2FCaeserea-and-Rosh-Hanikra-Day-Trip-from-Jerusalem%2Fd921-5209CAESERJ&campaign_id=47",
  },
  "tour-coast-akko-jerusalem-viator@tours-northern-coast-v2": {
    trackingUrl:
      "https://tp.media/r?marker=622032.tourscoast&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FJerusalem%2FAkko-Nazareth-and-Caesarea-Day-Tour%2Fd921-26254P71&campaign_id=47",
  },
  "tour-north-coast-small-group-viator@tours-northern-coast-v2": {
    trackingUrl:
      "https://tp.media/r?marker=622032.tourscoast&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FTel-Aviv%2FCaesarea-Haifa-and-Acre-Tiny-group-from-Tel-aviv%2Fd920-58143P8&campaign_id=47",
  },
  "tour-haifa-local-private-getyourguide@tours-northern-coast-v2": {
    trackingUrl:
      "https://tp.media/r?marker=622032.tourscoast&trs=406243&p=3965&u=https%3A%2F%2Fwww.getyourguide.com%2Fhaifa-l2051%2Fhaifa-tour-with-a-private-guide-t480182%2F&campaign_id=108",
  },
  "tour-caesarea-ezraider-getyourguide@tours-northern-coast-v2": {
    trackingUrl:
      "https://tp.media/r?marker=622032.tourscoast&trs=406243&p=3965&u=https%3A%2F%2Fwww.getyourguide.com%2Fcaesarea-l1515%2Fcaesarea-ez-raider-guided-tour-2025-t881738%2F&campaign_id=108",
  },
  "tour-coast-private-cross-israel-viator@tours-northern-coast-v2": {
    trackingUrl:
      "https://tp.media/r?marker=622032.tourscoast&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FTel-Aviv%2F1-Day-Tel-Aviv-and-Caesarea%2Fd920-101217P9&campaign_id=47",
  },
  "tour-coast-private-rosh-hanikra-viator@tours-northern-coast-v2": {
    trackingUrl:
      "https://tp.media/r?marker=622032.tourscoast&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FHaifa%2FCaesarea-Haifa-Akko-and-Rosh-Hanikra-Private-Tour-from-Tel-Aviv%2Fd4472-368992P3&campaign_id=47",
  },
  "tours-northern-coast-search-viator": {
    trackingUrl:
      "https://tp.media/r?marker=622032.tourscoast&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2FTel-Aviv-attractions%2FCaesarea%2Fd920-a18549&campaign_id=47",
  },
  "tours-northern-coast-search-gyg": {
    trackingUrl:
      "https://tp.media/r?marker=622032.tourscoast&trs=406243&p=3965&u=https%3A%2F%2Fwww.getyourguide.com%2Fcaesarea-l1515%2F&campaign_id=108",
  },
  "tour-tel-aviv-carmel-group-viator@tours-food-markets-v2": {
    trackingUrl:
      "https://tp.media/r?marker=622032.toursfood&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FTel-Aviv%2FCarmel-Market-Tasting-Tour%2Fd920-58980P6&campaign_id=47",
  },
  "tour-levinsky-market-tasting-viator@tours-food-markets-v2": {
    trackingUrl:
      "https://tp.media/r?marker=622032.toursfood&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FTel-Aviv%2FLevinsky-Market-Tasting-Tour%2Fd920-58980P5&campaign_id=47",
  },
  "tour-carmel-market-food-tour-viator@tours-food-markets-v2": {
    trackingUrl:
      "https://tp.media/r?marker=622032.toursfood&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FTel-Aviv%2FMarket-tour-and-Israeli-cooking-workshop%2Fd920-198140P1&campaign_id=47",
  },
  "tour-jaffa-carmel-walk-getyourguide@tours-food-markets-v2": {
    trackingUrl:
      "https://tp.media/r?marker=622032.toursfood&trs=406243&p=3965&u=https%3A%2F%2Fwww.getyourguide.com%2Ftel-aviv-l487%2Ftel-aviv-urban-tour-architecture-food-street-art-t203290%2F&campaign_id=108",
  },
  "tour-tel-aviv-food-drink-private-viator@tours-food-markets-v2": {
    trackingUrl:
      "https://tp.media/r?marker=622032.toursfood&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FTel-Aviv%2FTel-Avivs-Hidden-Culinary-Gems%2Fd920-436940P1&campaign_id=47",
  },
  "tour-jerusalem-private-market-food-viator@tours-food-markets-v2": {
    trackingUrl:
      "https://tp.media/r?marker=622032.toursfood&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FJerusalem%2FPrivate-Jerusalems-market-Culinary-Tour%2Fd921-268670P2&campaign_id=47",
  },
  "tour-jerusalem-culinary-private-viator@tours-food-markets-v2": {
    trackingUrl:
      "https://tp.media/r?marker=622032.toursfood&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FJerusalem%2FPrivate-Guided-Tour-to-the-Culinary-World-of-Jerusalem-Market%2Fd921-149476P2&campaign_id=47",
  },
  "tour-jerusalem-shabbat-dinner-viator@tours-food-markets-v2": {
    trackingUrl:
      "https://tp.media/r?marker=622032.toursfood&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FJerusalem%2FSpiritual-Shabbat-Dinner-In-Jerusalem%2Fd921-75909P603&campaign_id=47",
  },
  "tour-jerusalem-market-food-walk-viator@tours-food-markets-v2": {
    trackingUrl:
      "https://tp.media/r?marker=622032.toursfood&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FJerusalem%2FMahane-Yehuda-Market-Food-Tour-Taste-Jerusalems-Flavors%2Fd921-5677355P3&campaign_id=47",
  },
  "tour-carmel-market-cooking-viator@tours-food-markets-v2": {
    trackingUrl:
      "https://tp.media/r?marker=622032.toursfood&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FTel-Aviv%2FJons-Carmel-Market-Cooking-Class-and-Food-Tour%2Fd920-129348P1&campaign_id=47",
  },
  "tour-tel-aviv-home-cooking-viator@tours-food-markets-v2": {
    trackingUrl:
      "https://tp.media/r?marker=622032.toursfood&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FTel-Aviv%2FIsraeli-Cuisine-Cooking-Class-and-Workshop%2Fd920-75909P274&campaign_id=47",
  },
  "tours-food-markets-search-viator": {
    trackingUrl:
      "https://tp.media/r?marker=622032.toursfood&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2FIsrael-tours%2FFood-Tours%2Fd919-g6-c80&campaign_id=47",
  },
  "tours-food-markets-search-gyg": {
    trackingUrl:
      "https://tp.media/r?marker=622032.toursfood&trs=406243&p=3965&u=https%3A%2F%2Fwww.getyourguide.com%2Fisrael-l169033%2Ffood-drinks-tc103%2F&campaign_id=108",
  },
  "tour-ramon-jeep-adventure-viator@tours-negev-ramon-v2": {
    trackingUrl:
      "https://tp.media/r?marker=622032.toursnegev&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FSde-Boker%2FTwo-hour-guided-jeep-tour-in-to-and-around-the-Ramon-crater%2Fd29363-107499P1&campaign_id=47",
  },
  "tour-ramon-guided-jeep-viator@tours-negev-ramon-v2": {
    trackingUrl:
      "https://tp.media/r?marker=622032.toursnegev&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FSde-Boker%2FRamon-crater-jeep-tour%2Fd29363-13060P1&campaign_id=47",
  },
  "tour-ramon-geology-private-viator@tours-negev-ramon-v2": {
    trackingUrl:
      "https://tp.media/r?marker=622032.toursnegev&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FSde-Boker%2FGet-To-Know-the-Ramon-Crater-tour%2Fd29363-67385P3&campaign_id=47",
  },
  "tour-ramon-in-depth-viator@tours-negev-ramon-v2": {
    trackingUrl:
      "https://tp.media/r?marker=622032.toursnegev&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FSde-Boker%2FIn-Depth-Introduction-of-the-Ramon-Crater%2Fd29363-67385P6&campaign_id=47",
  },
  "tour-ramon-twilight-stars-viator@tours-negev-ramon-v2": {
    trackingUrl:
      "https://tp.media/r?marker=622032.toursnegev&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FSde-Boker%2FTwilight-time-Jeep-tour-and-stargazing-and-bonfire-in-Ramon-Crater%2Fd29363-13060P4&campaign_id=47",
  },
  "tour-ramon-cliff-rappelling-viator@tours-negev-ramon-v2": {
    trackingUrl:
      "https://tp.media/r?marker=622032.toursnegev&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FSde-Boker%2FRappelling-Down-the-Ramon-Crater-Cliff%2Fd29363-67385P1&campaign_id=47",
  },
  "tour-ramon-jeep-rappelling-viator@tours-negev-ramon-v2": {
    trackingUrl:
      "https://tp.media/r?marker=622032.toursnegev&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FSde-Boker%2FThe-Ramon-Crater-and-rappelling-package-tour-an-exciting-combo-tour%2Fd29363-107499P2&campaign_id=47",
  },
  "tour-ramon-heart-negev-viator@tours-negev-ramon-v2": {
    trackingUrl:
      "https://tp.media/r?marker=622032.toursnegev&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FSde-Boker%2FThe-Heart-of-the-Negev-One-day-tour%2Fd29363-13060P5&campaign_id=47",
  },
  "tour-ramon-day-tel-aviv-viator@tours-negev-ramon-v2": {
    trackingUrl:
      "https://tp.media/r?marker=622032.toursnegev&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FTel-Aviv%2FKEDEM-Premium-Off-Road-Negev-Desert-Adventure%2Fd920-35509P7&campaign_id=47",
  },
  "tours-negev-ramon-search-viator": {
    trackingUrl:
      "https://tp.media/r?marker=622032.toursnegev&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2FSde-Boker%2Fd29363-ttd&campaign_id=47",
  },
  "tour-golan-coach-tel-aviv-viator@tours-golan-heights-v2": {
    trackingUrl:
      "https://tp.media/r?marker=622032.toursgolan&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FTel-Aviv%2FGolan-Heights-Day-Trip-from-Tel-Aviv%2Fd920-5209TELGOLAN&campaign_id=47",
  },
  "tour-golan-coach-jerusalem-viator@tours-golan-heights-v2": {
    trackingUrl:
      "https://tp.media/r?marker=622032.toursgolan&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FJerusalem%2FGolan-Heights-Day-Trip-from-Jerusalem%2Fd921-5209JERGOLAN&campaign_id=47",
  },
  "tour-golan-small-group-viator@tours-golan-heights-v2": {
    trackingUrl:
      "https://tp.media/r?marker=622032.toursgolan&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FTel-Aviv%2FGalilee-and-Golan-Hights-Tiny-group-from-Tel-Aviv%2Fd920-58143P7&campaign_id=47",
  },
  "tour-golan-jeep-private-viator@tours-golan-heights-v2": {
    trackingUrl:
      "https://tp.media/r?marker=622032.toursgolan&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FGalilee%2FGolan-Heights-private-site-seeing-Jeep-Tour%2Fd24328-176202P1&campaign_id=47",
  },
  "tour-golan-private-tel-aviv-viator@tours-golan-heights-v2": {
    trackingUrl:
      "https://tp.media/r?marker=622032.toursgolan&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FTel-Aviv%2FGolan-Heights-Private-Tour-from-Tel-Aviv%2Fd920-30489P63&campaign_id=47",
  },
  "tour-golan-national-parks-viator@tours-golan-heights-v2": {
    trackingUrl:
      "https://tp.media/r?marker=622032.toursgolan&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FTel-Aviv%2FCaesarea-Philippi-and-National-Parks-Dan-and-Nimrod-Tour-of-the-Northern-israel%2Fd920-30489P47&campaign_id=47",
  },
  "tour-golan-safed-private-viator@tours-golan-heights-v2": {
    trackingUrl:
      "https://tp.media/r?marker=622032.toursgolan&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FTel-Aviv%2FThe-Golan-heights%2Fd920-29414P7&campaign_id=47",
  },
  "tour-golan-north-premium-viator@tours-golan-heights-v2": {
    trackingUrl:
      "https://tp.media/r?marker=622032.toursgolan&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FTel-Aviv%2FKEDEM-Premium-Off-Road-North-Golan-Adventure%2Fd920-35509P6&campaign_id=47",
  },
  "tour-golan-two-day-viator@tours-golan-heights-v2": {
    trackingUrl:
      "https://tp.media/r?marker=622032.toursgolan&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FJerusalem%2F2-Day-Northern-Israel-Tour-from-Jerusalem-Golan-Heights-Nazareth-and-the-Sea-of-Galilee%2Fd921-5209JERGALI2D&campaign_id=47",
  },
  "tours-golan-heights-search-viator": {
    trackingUrl:
      "https://tp.media/r?marker=622032.toursgolan&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2FGalilee-attractions%2FGolan-Heights%2Fd24328-a12640&campaign_id=47",
  },
  "tours-golan-heights-search-gyg": {
    trackingUrl:
      "https://tp.media/r?marker=622032.toursgolan&trs=406243&p=3965&u=https%3A%2F%2Fwww.getyourguide.com%2Fs%2F%3Fq%3DGolan%2520Heights&campaign_id=108",
  },
  "tour-eilat-glass-bottom-boat-getyourguide@tours-eilat-red-sea-v2": {
    trackingUrl:
      "https://tp.media/r?marker=622032.tourseilat&trs=406243&p=3965&u=https%3A%2F%2Fwww.getyourguide.com%2Feilat-l2663%2Feilat-2-hour-glass-bottom-boat-tour-t373525%2F&campaign_id=108",
  },
  "tour-eilat-snorkeling-viator@tours-eilat-red-sea-v2": {
    trackingUrl:
      "https://tp.media/r?marker=622032.tourseilat&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FEilat%2FSnorkeling-on-Coral-Reef-in-Eilat%2Fd23242-70978P8&campaign_id=47",
  },
  "tour-eilat-intro-dive-getyourguide@tours-eilat-red-sea-v2": {
    trackingUrl:
      "https://tp.media/r?marker=622032.tourseilat&trs=406243&p=3965&u=https%3A%2F%2Fwww.getyourguide.com%2Feilat-l2663%2Feilat-40-minute-introductory-scuba-dive-t226297%2F&campaign_id=108",
  },
  "tour-eilat-timna-jeep-viator@tours-eilat-red-sea-v2": {
    trackingUrl:
      "https://tp.media/r?marker=622032.tourseilat&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FEilat%2FTimna-park-Jeep-tour-adventure%2Fd23242-104982P2&campaign_id=47",
  },
  "tour-eilat-red-canyon-jeep-viator@tours-eilat-red-sea-v2": {
    trackingUrl:
      "https://tp.media/r?marker=622032.tourseilat&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FEilat%2FRed-canyon-jeep-tour-in-Eilat%2Fd23242-104982P4&campaign_id=47",
  },
  "tour-eilat-mountains-jeep-viator@tours-eilat-red-sea-v2": {
    trackingUrl:
      "https://tp.media/r?marker=622032.tourseilat&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FEilat%2FJeep-tour-adventure-Eilat-mountains%2Fd23242-104982P1&campaign_id=47",
  },
  "tour-eilat-morning-jeep-viator@tours-eilat-red-sea-v2": {
    trackingUrl:
      "https://tp.media/r?marker=622032.tourseilat&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FEilat%2FMorning-jeep-tour-in-Eilat-mountains%2Fd23242-104982P3&campaign_id=47",
  },
  "tour-eilat-night-jeep-getyourguide@tours-eilat-red-sea-v2": {
    trackingUrl:
      "https://tp.media/r?marker=622032.tourseilat&trs=406243&p=3965&u=https%3A%2F%2Fwww.getyourguide.com%2Feilat-l2663%2Feilat-summer-night-guided-tour-with-picnic-in-the-mountains-t388972%2F&campaign_id=108",
  },
  "tour-eilat-ebike-viator@tours-eilat-red-sea-v2": {
    trackingUrl:
      "https://tp.media/r?marker=622032.tourseilat&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FEilat%2FDesert-Riders-Eilat%2Fd23242-339224P1&campaign_id=47",
  },
  "tours-eilat-red-sea-search-viator": {
    trackingUrl:
      "https://tp.media/r?marker=622032.tourseilat&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2FEilat%2Fd23242-ttd&campaign_id=47",
  },
  "tours-eilat-red-sea-search-gyg": {
    trackingUrl:
      "https://tp.media/r?marker=622032.tourseilat&trs=406243&p=3965&u=https%3A%2F%2Fwww.getyourguide.com%2Feilat-l2663%2F&campaign_id=108",
  },
  "shabbat-israel-day-trips-gyg": { trackingUrl: "https://getyourguide.tpk.lv/oJlTYNyo" },
  "shabbat-israel-day-trips-viator": { trackingUrl: "https://viator.tpk.lv/b3HynOy7" },
  "hotel-dan-eilat-expedia": { trackingUrl: "https://expedia.tpk.lv/vXEqswIx" },
  "hotel-royal-beach-eilat-expedia": { trackingUrl: "https://expedia.tpk.lv/KxTLNyyy" },
  "hotel-herods-palace-eilat-expedia": { trackingUrl: "https://expedia.tpk.lv/LAEP4Kkq" },
  "hotel-herods-vitalis-eilat-expedia": { trackingUrl: "https://expedia.tpk.lv/XOsW1NNy" },
  "hotel-queen-of-sheba-eilat-expedia": { trackingUrl: "https://expedia.tpk.lv/ATXxaF8W" },
  "hotel-king-solomon-eilat-expedia": { trackingUrl: "https://expedia.tpk.lv/RyuBG5Y2" },
  "hotel-royal-garden-eilat-expedia": { trackingUrl: "https://expedia.tpk.lv/JbHAEvux" },
  "hotel-leonardo-club-eilat-expedia": { trackingUrl: "https://expedia.tpk.lv/FK8nDWxR" },
  "hotel-lagoona-eilat-expedia": { trackingUrl: "https://expedia.tpk.lv/qvNj7ib5" },
  "hotel-u-coral-beach-club-eilat-expedia": { trackingUrl: "https://expedia.tpk.lv/PXYhUgVH" },
  "hotel-herbert-samuel-reef-eilat-expedia": { trackingUrl: "https://expedia.tpk.lv/ospHC2Mc" },
  "hotel-yam-suf-eilat-expedia": { trackingUrl: "https://expedia.tpk.lv/SF3kZHN3" },
  "hotel-orchid-eilat-expedia": { trackingUrl: "https://expedia.tpk.lv/QrdyYtsM" },
  "hotel-sahara-hotel-eilat-expedia": { trackingUrl: "https://expedia.tpk.lv/Z982b6j8" },
  "hotel-abraham-eilat-expedia": { trackingUrl: "https://expedia.tpk.lv/qYHei55Q" },
  "hotels-eilat-expedia": { trackingUrl: "https://expedia.tpk.lv/I8YxTwXi" },
  "category-eilat-family-expedia": { trackingUrl: "https://expedia.tpk.lv/31LkIQxw" },
  "category-eilat-luxury-expedia": { trackingUrl: "https://expedia.tpk.lv/iNDr49tN" },
  "category-eilat-all-inclusive-expedia": { trackingUrl: "https://expedia.tpk.lv/oy6uGbFW" },
  // Exact Booking.com city-search destinations, generated by the Travelpayouts API.
  // Each placement has its own SubID in the short-link record.
  "hotels-haifa-booking@stay-haifa-family-browse": {
    trackingUrl: "https://booking.tpk.lv/IMJh6Qxg",
  },
  "hotels-haifa-booking@stay-haifa-boutique-browse": {
    trackingUrl: "https://booking.tpk.lv/9d6zS3gn",
  },
  "hotels-tiberias-booking@stay-tiberias-browse": {
    trackingUrl: "https://booking.tpk.lv/tsl5okP9",
  },
  "hotels-telaviv-booking@stay-telaviv": { trackingUrl: "https://booking.tpk.lv/uFvoGvgK" },
  // Page-specific Travelpayouts tracking for the Jerusalem churches guide.
  "churches-jerusalem-old-city-walk-viator": {
    trackingUrl: "https://viator.tpm.li/NfTH03Dg?sub_id=churches_jerusalem_old_city",
  },
  "churches-jerusalem-private-oldcity-viator": {
    trackingUrl: "https://viator.tpm.li/WFfLsF8z?sub_id=churches_jerusalem_private",
  },
  "churches-jerusalem-bethlehem-halfday-gyg": {
    trackingUrl: "https://getyourguide.tpm.li/gTSCNyuN?sub_id=churches_jerusalem_bethlehem",
  },
  "cars-discovercars": { trackingUrl: DISCOVERCARS_ISRAEL_AFFILIATE_URL },
  // API-generated Travelpayouts links for the Jerusalem-to-Dead-Sea guide.
  // Travelpayouts supports replacing a short link's original SubID via ?sub_id=.
  // Keep the guide slug and provider in each SubID for readable Performance reports.
  "deadsea-jerusalem-viator": {
    trackingUrl: "https://viator.tpm.li/46DdjwVr?sub_id=jslm_dead_sea_viator",
  },
  "deadsea-jerusalem-getyourguide": {
    trackingUrl: "https://getyourguide.tpm.li/wEfa7dYc?sub_id=jslm_dead_sea_getyourguide",
  },
  // Product-specific Viator deeplinks generated through the Travelpayouts API.
  // Each URL was generated for its exact product page, using distinct page SubIDs.
  "jslm-deadsea-beach-viator": { trackingUrl: "https://viator.tpm.li/mFyULbRB" },
  "jslm-deadsea-masada-viator": { trackingUrl: "https://viator.tpm.li/ccE2RHo7" },
  "jslm-deadsea-masada-eingedi-viator": { trackingUrl: "https://viator.tpm.li/2OUbWPvV" },
  "jslm-deadsea-masada-gyg": { trackingUrl: "https://getyourguide.tpm.li/htf3XviP" },
  "jslm-deadsea-sunrise-gyg": { trackingUrl: "https://getyourguide.tpm.li/BcWk9QKl" },
  "jslm-deadsea-jericho-jordan-viator": { trackingUrl: "https://viator.tpm.li/OVUPYDvw" },
  // Six exact Bethlehem product links generated and verified through Travelpayouts API (project 406243).
  // Each carries a distinct source-page SubID set in scripts/travelpayouts/generate-bethlehem-tours.mjs.
  "jslm-bethlehem-halfday-viator": { trackingUrl: "https://viator.tpm.li/ax0gfVFu" },
  "jslm-bethlehem-halfday-gyg": { trackingUrl: "https://getyourguide.tpm.li/fPefqmsH" },
  "jslm-bethlehem-jericho-viator": { trackingUrl: "https://viator.tpm.li/PrrI1yDu" },
  "jslm-bethlehem-jerusalem-gyg": { trackingUrl: "https://getyourguide.tpm.li/w41ymA9k" },
  "jslm-bethlehem-private-gyg": { trackingUrl: "https://getyourguide.tpm.li/afbPwokh" },
  "jslm-bethlehem-private-viator": { trackingUrl: "https://viator.tpm.li/cDb7VoHk" },
  // Reuse exact approved products with page-specific Travelpayouts SubIDs.
  "tlv-jerusalem-day-viator": {
    trackingUrl: "https://viator.tpm.li/qw5niivo?sub_id=tlv_jerusalem_day_viator",
  },
  "tlv-jerusalem-local-walk-viator": {
    trackingUrl: "https://viator.tpm.li/NfTH03Dg?sub_id=tlv_jerusalem_local_walk_viator",
  },
  "tlv-jerusalem-bethlehem-gyg": {
    trackingUrl: "https://getyourguide.tpk.lv/1f2hfekN?sub_id=tlv_jerusalem_bethlehem_gyg",
  },
  // Exact Tel Aviv Jerusalem product and search links generated by the Travelpayouts API.
  // Each link uses a distinct guide-specific SubID in generate-tel-aviv-jerusalem-tours.mjs.
  "tlv-jerusalem-old-city-gyg": { trackingUrl: "https://getyourguide.tpk.lv/4uKTGObk" },
  "tlv-jerusalem-mount-zion-viator": { trackingUrl: "https://viator.tpk.lv/xMw1S8y1" },
  "tlv-jerusalem-private-viator": { trackingUrl: "https://viator.tpk.lv/nrJQ8Pce" },
  "tlv-jerusalem-search-viator": { trackingUrl: "https://viator.tpk.lv/DsPaAh4A" },
  "tlv-jerusalem-search-gyg": { trackingUrl: "https://getyourguide.tpk.lv/EYJHcuBM" },
  // Exact Tel Aviv Dead Sea guide product and search links generated by the Travelpayouts API.
  // Each link uses its own guide-specific SubID in generate-tel-aviv-dead-sea-tours.mjs.
  "tlv-deadsea-beach-viator": { trackingUrl: "https://viator.tpk.lv/D3E62F6N" },
  "tlv-deadsea-masada-gyg": { trackingUrl: "https://getyourguide.tpk.lv/hzXgnOZ3" },
  "tlv-deadsea-masada-eingedi-gyg": { trackingUrl: "https://getyourguide.tpk.lv/BrZjR9kM" },
  "tlv-deadsea-private-viator": { trackingUrl: "https://viator.tpk.lv/NYgIXnas" },
  "tlv-deadsea-search-viator": { trackingUrl: "https://viator.tpk.lv/CSKJiPAq" },
  "tlv-deadsea-search-gyg": { trackingUrl: "https://getyourguide.tpk.lv/150tXjba" },
  // Exact Tel Aviv Bethlehem products generated by the Travelpayouts API (project 406243).
  // Each link uses the unique SubID defined in generate-tel-aviv-bethlehem-tours.mjs.
  "tlv-bethlehem-day-viator": { trackingUrl: "https://viator.tpk.lv/rDksE1Yh" },
  "tlv-bethlehem-nativity-gyg": { trackingUrl: "https://getyourguide.tpk.lv/Me8eMQDH" },
  "tlv-bethlehem-private-viator": { trackingUrl: "https://viator.tpk.lv/yDLAKJyw" },
  "tlv-bethlehem-jerusalem-gyg": { trackingUrl: "https://getyourguide.tpk.lv/1f2hfekN" },
  "tlv-bethlehem-jericho-viator": { trackingUrl: "https://viator.tpk.lv/yOHC5kyS" },
  "tlv-bethlehem-deadsea-tourist-israel-viator": { trackingUrl: "https://viator.tpk.lv/XdDzcl9d" },
  "tlv-bethlehem-search-viator": { trackingUrl: "https://viator.tpk.lv/rBcP6obA" },
  "tlv-bethlehem-search-gyg": { trackingUrl: "https://getyourguide.tpk.lv/msvhiP9U" },
  // Page-specific Travelpayouts attribution for the Jerusalem city planning hub.
  "tour-jerusalem-old-city-walk-viator@jerusalem-hub": {
    trackingUrl: "https://viator.tpm.li/NfTH03Dg?sub_id=jerusalem_hub_oldcity",
  },
  "tour-jerusalem-beyond-walls-viator@jerusalem-hub": {
    trackingUrl: "https://viator.tpm.li/UWEBkSk3?sub_id=jerusalem_hub_neighborhoods",
  },
  "tour-jerusalem-market-food-walk-viator@jerusalem-hub": {
    trackingUrl: "https://viator.tpm.li/vqiR7EWO?sub_id=jerusalem_hub_food",
  },
  "tour-bethlehem-halfday-jerusalem-getyourguide@jerusalem-hub": {
    trackingUrl: "https://getyourguide.tpm.li/gTSCNyuN?sub_id=jerusalem_hub_bethlehem",
  },
  "tour-masada-dead-sea-jerusalem-viator@jerusalem-hub": {
    trackingUrl: "https://viator.tpm.li/irk1NJgp?sub_id=jerusalem_hub_masada",
  },
  "tour-bethlehem-jericho-jordan-viator@jerusalem-hub": {
    trackingUrl: "https://viator.tpm.li/PgiMvL41?sub_id=jerusalem_hub_jericho",
  },
  // Verified Travelpayouts project 406243 deep links generated for the Jerusalem tours page (2026-11-14).
  // Each source-page-specific link has its own SubID; do not reuse on other category pages.
  "tour-jerusalem-market-food-walk-viator@tours-jerusalem": {
    trackingUrl:
      "https://tp.media/r?marker=622032.toursjerusalem&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FJerusalem%2FMahane-Yehuda-Market-Food-Tour-Taste-Jerusalems-Flavors%2Fd921-5677355P3&campaign_id=47",
  },
  "tours-jerusalem-search-gyg": {
    trackingUrl:
      "https://tp.media/r?marker=622032.toursjerusalem&trs=406243&p=3965&u=https%3A%2F%2Fwww.getyourguide.com%2Fjerusalem-l97%2F&campaign_id=108",
  },
  "tours-jerusalem-tel-aviv-search-gyg": {
    trackingUrl: "https://getyourguide.tpk.lv/EYJHcuBM?sub_id=toursjerusalem",
  },
  "tours-jerusalem-search-viator": {
    trackingUrl:
      "https://tp.media/r?marker=622032.toursjerusalem&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2FJerusalem%2Fd921-ttd&campaign_id=47",
  },
  "tour-jerusalem-private-market-food-viator@tours-jerusalem": {
    trackingUrl:
      "https://tp.media/r?marker=622032.toursjerusalem&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FJerusalem%2FPrivate-Jerusalems-market-Culinary-Tour%2Fd921-268670P2&campaign_id=47",
  },
  "tour-jerusalem-city-market-viator@tours-jerusalem": {
    trackingUrl:
      "https://tp.media/r?marker=622032.toursjerusalem&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FJerusalem%2FBest-of-Jerusalem-Tour-in-a-Day-From-Jerusalem%2Fd921-26254P67&campaign_id=47",
  },
  "tour-jerusalem-silk-workshop-viator@tours-jerusalem": {
    trackingUrl:
      "https://tp.media/r?marker=622032.toursjerusalem&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FJerusalem%2FPrivate-Silk-Painting-Workshop-in-Jerusalem-Wall-Hanging%2Fd921-328751P2&campaign_id=47",
  },
  "tour-jerusalem-full-local-viator@tours-jerusalem": {
    trackingUrl:
      "https://tp.media/r?marker=622032.toursjerusalem&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FJerusalem%2FOld-and-New-Jerusalem-Full-Day-Tour%2Fd921-5209JER111&campaign_id=47",
  },
  "tour-jerusalem-guided-private-viator@tours-jerusalem": {
    trackingUrl:
      "https://tp.media/r?marker=622032.toursjerusalem&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FJerusalem%2FHighlights-of-Jerusalem%2Fd921-239141P1&campaign_id=47",
  },
  "tour-jerusalem-christian-zion-viator@tours-jerusalem": {
    trackingUrl:
      "https://tp.media/r?marker=622032.toursjerusalem&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FJerusalem%2FJerusalem-Old-City-and-Mount-Zion-from-Jerusalem%2Fd921-5209P125&campaign_id=47",
  },
  "tour-jerusalem-olives-city-viator@tours-jerusalem": {
    trackingUrl:
      "https://tp.media/r?marker=622032.toursjerusalem&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FJerusalem%2FJerusalem-Half-Day-Tour-Dome-of-the-Rock-and-Western-Wall%2Fd921-5209JERHALFJ&campaign_id=47",
  },
  "tour-jerusalem-street-art-walk-viator@tours-jerusalem": {
    trackingUrl: "https://viator.tpm.li/y3qMoNFK?sub_id=toursjerusalem",
  },
  "tour-jerusalem-old-city-walk-viator@tours-jerusalem": {
    trackingUrl: "https://viator.tpm.li/NfTH03Dg?sub_id=toursjerusalem",
  },
  "tour-jerusalem-private-oldcity-walk-viator@tours-jerusalem": {
    trackingUrl: "https://viator.tpm.li/WFfLsF8z?sub_id=toursjerusalem",
  },
  // The Old City guide uses the same already-approved affiliate destinations,
  // with a distinct pageId for outbound click attribution.
  "tour-jerusalem-old-city-walk-viator@attractions-old-city-jerusalem": {
    trackingUrl: "https://viator.tpm.li/NfTH03Dg",
  },
  "tour-jerusalem-private-oldcity-walk-viator@attractions-old-city-jerusalem": {
    trackingUrl: "https://viator.tpm.li/WFfLsF8z",
  },
  // Distinct approved provider links and SubIDs for the Via Dolorosa page.
  "tour-jerusalem-old-city-walk-viator@attractions-via-dolorosa": {
    trackingUrl: "https://viator.tpm.li/NfTH03Dg?sub_id=attractions_via_dolorosa_old_city",
  },
  "tour-jerusalem-private-oldcity-walk-viator@attractions-via-dolorosa": {
    trackingUrl: "https://viator.tpm.li/WFfLsF8z?sub_id=attractions_via_dolorosa_private_walk",
  },
  "tour-jerusalem-beyond-walls-viator@tours-jerusalem": {
    trackingUrl: "https://viator.tpm.li/UWEBkSk3?sub_id=toursjerusalem",
  },
  "tour-jerusalem-day-tel-aviv-viator@tours-jerusalem": {
    trackingUrl: "https://viator.tpm.li/qw5niivo?sub_id=toursjerusalem",
  },
  "tour-jerusalem-bethlehem-private-getyourguide@tours-jerusalem": {
    trackingUrl: "https://getyourguide.tpm.li/uIfr7roD?sub_id=toursjerusalem",
  },
  "tour-jerusalem-bethlehem-shared-getyourguide@tours-jerusalem": {
    trackingUrl: "https://getyourguide.tpm.li/1EkRnvUr?sub_id=toursjerusalem",
  },
  "tour-mahane-yehuda-tasting-viator@tours-jerusalem": {
    trackingUrl: "https://viator.tpm.li/uPW9NNSa?sub_id=toursjerusalem",
  },
  // Exact Travelpayouts project 406243 product links for Tel Aviv & Jaffa tours (2026-11-14).
  // Distinct page SubIDs; never substitute another city’s partner links.
  "tour-levinsky-market-tasting-viator@tours-tel-aviv-jaffa": {
    trackingUrl:
      "https://tp.media/r?marker=622032.tourstelaviv&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FTel-Aviv%2FLevinsky-Market-Tasting-Tour%2Fd920-58980P5&campaign_id=47",
  },
  "tour-tel-aviv-carmel-group-viator@tours-tel-aviv-jaffa": {
    trackingUrl:
      "https://tp.media/r?marker=622032.tourstelaviv&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FTel-Aviv%2FCarmel-Market-Tasting-Tour%2Fd920-58980P6&campaign_id=47",
  },
  "tour-tel-aviv-jaffa-private-viator@tours-tel-aviv-jaffa": {
    trackingUrl:
      "https://tp.media/r?marker=622032.tourstelaviv&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FTel-Aviv%2FPrivate-Tour-in-Jaffa-Tel-Aviv%2Fd920-43354P6&campaign_id=47",
  },
  "tour-tel-aviv-jaffa-private-drive-viator@tours-tel-aviv-jaffa": {
    trackingUrl:
      "https://tp.media/r?marker=622032.tourstelaviv&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FTel-Aviv%2FTel-Aviv-and-Jaffa-Tour%2Fd920-30489P12&campaign_id=47",
  },
  "tours-tel-aviv-search-viator": {
    trackingUrl:
      "https://tp.media/r?marker=622032.tourstelaviv&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2FTel-Aviv%2Fd920-ttd&campaign_id=47",
  },
  "tours-tel-aviv-search-gyg": {
    trackingUrl:
      "https://tp.media/r?marker=622032.tourstelaviv&trs=406243&p=3965&u=https%3A%2F%2Fwww.getyourguide.com%2Ftel-aviv-l487%2F&campaign_id=108",
  },
  "tour-tel-aviv-jaffa-bike-viator@tours-tel-aviv-jaffa": {
    trackingUrl:
      "https://tp.media/r?marker=622032.tourstelaviv&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FTel-Aviv%2FTel-Aviv-Jaffa-Guided-Bike-Tour%2Fd920-177143P1&campaign_id=47",
  },
  "tour-jaffa-carmel-walk-getyourguide@tours-tel-aviv-jaffa": {
    trackingUrl: "https://getyourguide.tpm.li/59K2jHBH?sub_id=tourstelaviv",
  },
  "tour-tel-aviv-street-art-viator@tours-tel-aviv-jaffa": {
    trackingUrl: "https://viator.tpm.li/yiY84EiW?sub_id=tourstelaviv",
  },
  "tour-old-jaffa-walk-viator@tours-tel-aviv-jaffa": {
    trackingUrl: "https://viator.tpm.li/vgvYfl3O?sub_id=tourstelaviv",
  },
  "tour-neve-tzedek-walk-getyourguide@tours-tel-aviv-jaffa": {
    trackingUrl: "https://getyourguide.tpm.li/CjGSmDLb?sub_id=tourstelaviv",
  },
  "tour-carmel-market-food-tour-viator@tours-tel-aviv-jaffa": {
    trackingUrl: "https://viator.tpm.li/osmlb2Q1?sub_id=tourstelaviv",
  },
  "tour-tel-aviv-cycling-viator@tours-tel-aviv-jaffa": {
    trackingUrl: "https://viator.tpm.li/Yltp1iqc",
  },
  "tour-white-city-audio-viator@tours-tel-aviv-jaffa": {
    trackingUrl: "https://viator.tpm.li/B8Xodhso?sub_id=tourstelaviv",
  },
  "tour-tel-aviv-jaffa-small-group-viator@tours-tel-aviv-jaffa": {
    trackingUrl: "https://viator.tpm.li/G9Lqmaft?sub_id=tourstelaviv",
  },
  // Page-specific Travelpayouts sub_ids for Jaffa attraction tour cards.
  "tour-old-jaffa-walk-viator@attractions-jaffa": {
    trackingUrl: "https://viator.tpm.li/vgvYfl3O?sub_id=attractions_jaffa_old_jaffa",
  },
  "tour-tel-aviv-jaffa-small-group-viator@attractions-jaffa": {
    trackingUrl: "https://viator.tpm.li/G9Lqmaft?sub_id=attractions_jaffa_small_group",
  },
  "tour-jaffa-carmel-walk-getyourguide@attractions-jaffa": {
    trackingUrl: "https://getyourguide.tpm.li/59K2jHBH?sub_id=attractions_jaffa_carmel_walk",
  },
  // Additional tour and browse deeplinks for the two upgraded destination catalogs.
  "tour-masada-private-jerusalem-viator@tours-masada-dead-sea": {
    trackingUrl:
      "https://tp.media/r?marker=622032.toursmasada&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FJerusalem%2FPrivate-Tour-Masada-and-Dead-Sea-Day-Trip-from-Jerusalem%2Fd921-5209PRTMASDAJ&campaign_id=47",
  },
  "tour-masada-bedouin-small-group-viator@tours-masada-dead-sea": {
    trackingUrl:
      "https://tp.media/r?marker=622032.toursmasada&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FTel-Aviv%2FMasada-Dead-Sea-and-Bedouin-hospitality-Tiny-group-from-Jerusalem%2Fd920-58143P19&campaign_id=47",
  },
  "tours-masada-dead-sea-search-viator": {
    trackingUrl:
      "https://tp.media/r?marker=622032.toursmasada&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2FJerusalem-attractions%2FMasada%2Fd921-a2929&campaign_id=47",
  },
  "tours-masada-dead-sea-search-gyg": {
    trackingUrl:
      "https://tp.media/r?marker=622032.toursmasada&trs=406243&p=3965&u=https%3A%2F%2Fwww.getyourguide.com%2Fmasada-l1765%2F&campaign_id=108",
  },
  "tour-jericho-jordan-dead-sea-tel-aviv-viator@tours-bethlehem-jericho": {
    trackingUrl:
      "https://tp.media/r?marker=622032.toursbethlehem&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FTel-Aviv%2FJericho-the-Jordan-river-and-the-Dead-Sea-from-Tel-Aviv%2Fd920-5209P98&campaign_id=47",
  },
  "tour-bethlehem-dead-sea-jerusalem-viator@tours-bethlehem-jericho": {
    trackingUrl:
      "https://tp.media/r?marker=622032.toursbethlehem&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FJerusalem%2FBethlehem-and-Dead-Sea-Full-Day-Tour%2Fd921-115730P3&campaign_id=47",
  },
  "tour-jerusalem-bethlehem-jerusalem-getyourguide@tours-bethlehem-jericho": {
    trackingUrl:
      "https://tp.media/r?marker=622032.toursbethlehem&trs=406243&p=3965&u=https%3A%2F%2Fwww.getyourguide.com%2Fjerusalem-l97%2Ffull-day-tour-of-the-holy-land-from-jerusalem-t22125%2F&campaign_id=108",
  },
  "tour-jerusalem-bethlehem-dead-sea-tel-aviv-viator@tours-bethlehem-jericho": {
    trackingUrl:
      "https://tp.media/r?marker=622032.toursbethlehem&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FTel-Aviv%2FJerusalem-Dead-Sea-and-Bethlehem-from-Tel-Aviv%2Fd920-26254P11&campaign_id=47",
  },
  "tours-bethlehem-jericho-search-viator": {
    trackingUrl:
      "https://tp.media/r?marker=622032.toursbethlehem&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2FJerusalem-attractions%2FBethlehem%2Fd921-a2927&campaign_id=47",
  },
  "tours-bethlehem-jericho-search-gyg": {
    trackingUrl:
      "https://tp.media/r?marker=622032.toursbethlehem&trs=406243&p=3965&u=https%3A%2F%2Fwww.getyourguide.com%2Fbethlehem-l13226%2F&campaign_id=108",
  },
  // Exact Travelpayouts deeplinks for Masada & Dead Sea tours (project 406243; page-specific marker).
  // Tour details still require the visitor to check current dates, access, inclusions and prices with the provider.
  "tour-masada-dead-sea-tel-aviv-getyourguide@tours-masada-dead-sea": {
    trackingUrl:
      "https://tp.media/r?marker=622032.toursmasada&trs=406243&p=3965&u=https%3A%2F%2Fwww.getyourguide.com%2Ftel-aviv-l487%2Fmasada-the-dead-sea-full-day-tour-from-tel-aviv-t21580%2F&campaign_id=108",
  },
  "tour-masada-ein-gedi-dead-sea-getyourguide@tours-masada-dead-sea": {
    trackingUrl:
      "https://tp.media/r?marker=622032.toursmasada&trs=406243&p=3965&u=https%3A%2F%2Fwww.getyourguide.com%2Ftel-aviv-l487%2Fmasada-ein-gedi-and-dead-sea-day-trip-from-tel-aviv-t195356%2F&campaign_id=108",
  },
  "tour-masada-dead-sea-jerusalem-viator@tours-masada-dead-sea": {
    trackingUrl:
      "https://tp.media/r?marker=622032.toursmasada&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FJerusalem%2FMasada-and-the-Dead-Sea-Day-Trip-from-Jerusalem%2Fd921-5209MASDSJ&campaign_id=47",
  },
  "tour-masada-ein-gedi-jerusalem-viator@tours-masada-dead-sea": {
    trackingUrl:
      "https://tp.media/r?marker=622032.toursmasada&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FJerusalem%2FMasada-Ein-Gedi-Dead-Sea-and-Jericho-Tour-from-Tel-Aviv%2Fd921-26254P7&campaign_id=47",
  },
  "tour-masada-sunrise-tel-aviv-viator@tours-masada-dead-sea": {
    trackingUrl:
      "https://tp.media/r?marker=622032.toursmasada&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FTel-Aviv%2FMasada-Sunrise-Ein-Gedi-Dead-Sea%2Fd920-26254P4&campaign_id=47",
  },
  "tour-masada-sunrise-jerusalem-viator@tours-masada-dead-sea": {
    trackingUrl:
      "https://tp.media/r?marker=622032.toursmasada&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FJerusalem%2FMasada-Sunrise-Ein-Gedi-and-Dead-Sea-Tour-from-Jerusalem%2Fd921-26254P6&campaign_id=47",
  },
  "tour-dead-sea-relax-tel-aviv-viator@tours-masada-dead-sea": {
    trackingUrl:
      "https://tp.media/r?marker=622032.toursmasada&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FTel-Aviv%2FDead-Sea-Spa-and-Wellness-Trip-from-Tel-Aviv%2Fd920-5209SEAHEALTH&campaign_id=47",
  },
  "tour-dead-sea-relax-jerusalem-viator@tours-masada-dead-sea": {
    trackingUrl:
      "https://tp.media/r?marker=622032.toursmasada&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FJerusalem%2FDead-Sea-Spa-and-Wellness-Trip-from-Jerusalem%2Fd921-5209SEAHEALTHJ&campaign_id=47",
  },
  // Existing Travelpayouts product links reused with this guide's specific SubIDs.
  "tour-nazareth-galilee-tel-aviv-getyourguide@travel-blog-baptism": {
    trackingUrl: "https://getyourguide.tpm.li/k2QS6VE5?sub_id=baptism_galilee_tlv",
  },
  "tour-nazareth-galilee-jerusalem-viator@travel-blog-baptism": {
    trackingUrl: "https://viator.tpm.li/njSCxiZa?sub_id=baptism_galilee_jerusalem",
  },
  "tour-nazareth-tiberias-tel-aviv-viator@travel-blog-baptism": {
    trackingUrl: "https://viator.tpm.li/thrOwaSl?sub_id=baptism_galilee_tiberias",
  },
  "tour-bethlehem-jericho-qasr-small-group-viator@travel-blog-baptism": {
    trackingUrl: "https://viator.tpm.li/SVmtGeCA?sub_id=baptism_qasr_smallgroup",
  },
  "tour-bethlehem-jericho-qasr-tel-aviv-viator@travel-blog-baptism": {
    trackingUrl: "https://viator.tpm.li/fgm6bDD8?sub_id=baptism_qasr_telaviv",
  },
  "tour-bethlehem-qasr-dead-sea-viator@travel-blog-baptism": {
    trackingUrl: "https://viator.tpm.li/p4ze5xww?sub_id=baptism_qasr_deadsea",
  },
  // Page-specific short links for the Christian tours editorial guide.
  "churches-jerusalem-old-city-walk-viator@travel-blog-christian-tours": {
    trackingUrl: "https://viator.tpm.li/NfTH03Dg?sub_id=christian_tours_jerusalem_oldcity",
  },
  "churches-jerusalem-bethlehem-halfday-gyg@travel-blog-christian-tours": {
    trackingUrl: "https://getyourguide.tpm.li/gTSCNyuN?sub_id=christian_tours_bethlehem_halfday",
  },
  "tour-bethlehem-jericho-qasr-small-group-viator@travel-blog-christian-tours": {
    trackingUrl: "https://viator.tpm.li/SVmtGeCA?sub_id=christian_tours_qasr_jericho",
  },
  "tour-nazareth-galilee-tel-aviv-getyourguide@travel-blog-christian-tours": {
    trackingUrl: "https://getyourguide.tpm.li/k2QS6VE5?sub_id=christian_tours_nazareth_galilee",
  },
  "tour-galilee-christian-jerusalem-viator@travel-blog-christian-tours": {
    trackingUrl: "https://viator.tpm.li/mfXDfsCG?sub_id=christian_tours_galilee_jerusalem",
  },
  "tour-nazareth-tiberias-tel-aviv-viator@travel-blog-christian-tours": {
    trackingUrl: "https://viator.tpm.li/thrOwaSl?sub_id=christian_tours_nazareth_yardenit",
  },
  // Exact deeplinks for the Bethlehem, Jericho & Qasr al-Yahud tour category (Travelpayouts project 406243).
  // Each offer is product-specific and uses its own source-page SubID; never reuse another page's links.
  "tour-jerusalem-bethlehem-private-getyourguide@tours-bethlehem-jericho": {
    trackingUrl:
      "https://tp.media/r?marker=622032.toursbethlehem&trs=406243&p=3965&u=https%3A%2F%2Fwww.getyourguide.com%2Fjerusalem-l97%2Fjerusalem-and-bethlehem-private-tour-t411126%2F&campaign_id=108",
  },
  "tour-jerusalem-bethlehem-shared-getyourguide@tours-bethlehem-jericho": {
    trackingUrl:
      "https://tp.media/r?marker=622032.toursbethlehem&trs=406243&p=3965&u=https%3A%2F%2Fwww.getyourguide.com%2Ftel-aviv-l487%2Fjerusalem-and-bethlehem-full-day-trip-from-tel-aviv-t22202%2F&campaign_id=108",
  },
  "tour-bethlehem-jericho-jordan-viator@tours-bethlehem-jericho": {
    trackingUrl:
      "https://tp.media/r?marker=622032.toursbethlehem&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FJerusalem%2FBethlehem-and-Jericho-Full-Day-Tour-from-Jerusalem-and-Tel-Aviv%2Fd921-115730P10&campaign_id=47",
  },
  "tour-bethlehem-halfday-jerusalem-getyourguide@tours-bethlehem-jericho": {
    trackingUrl:
      "https://tp.media/r?marker=622032.toursbethlehem&trs=406243&p=3965&u=https%3A%2F%2Fwww.getyourguide.com%2Fjerusalem-l97%2Ffrom-jerusalem-half-day-bethlehem-guided-tour-t213663%2F&campaign_id=108",
  },
  "tour-bethlehem-private-halfday-viator@tours-bethlehem-jericho": {
    trackingUrl:
      "https://tp.media/r?marker=622032.toursbethlehem&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FJerusalem%2FBethlehem-Half-Day-Private-Tour-Free-Hotel-Pick-up-and-Drop-Off-from-Tel-Aviv%2Fd921-115730P7&campaign_id=47",
  },
  "tour-bethlehem-jericho-qasr-small-group-viator@tours-bethlehem-jericho": {
    trackingUrl:
      "https://tp.media/r?marker=622032.toursbethlehem&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FJerusalem%2FBethlehem-Jericho-and-Jordan-River%2Fd921-421804P3&campaign_id=47",
  },
  "tour-bethlehem-jericho-qasr-tel-aviv-viator@tours-bethlehem-jericho": {
    trackingUrl:
      "https://tp.media/r?marker=622032.toursbethlehem&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FTel-Aviv%2FBethlehem-and-Jericho-Day-Trip-from-Tel-Aviv%2Fd920-5209TEL214&campaign_id=47",
  },
  "tour-bethlehem-qasr-dead-sea-viator@tours-bethlehem-jericho": {
    trackingUrl:
      "https://tp.media/r?marker=622032.toursbethlehem&trs=406243&p=1922&u=https%3A%2F%2Fwww.viator.com%2Ftours%2FJerusalem%2FDay-tour-to-Bethlehem-Jericho-Jordan-River-Qasr-al-Yahud-and-the-Dead-Sea%2Fd921-152120P56&campaign_id=47",
  },
  // Eight exact Travelpayouts Galilee tour product links for this destination category, each with a distinct SubID.
  "tour-nazareth-galilee-tel-aviv-getyourguide@tours-nazareth-galilee": {
    trackingUrl: "https://getyourguide.tpm.li/k2QS6VE5",
  },
  "tour-galilee-nazareth-jordan-viator@tours-nazareth-galilee": {
    trackingUrl: "https://viator.tpm.li/sYrXNCYu",
  },
  "tour-nazareth-galilee-jerusalem-viator@tours-nazareth-galilee": {
    trackingUrl: "https://viator.tpm.li/njSCxiZa",
  },
  "tour-galilee-christian-jerusalem-viator@tours-nazareth-galilee": {
    trackingUrl: "https://viator.tpm.li/mfXDfsCG",
  },
  "tour-nazareth-tiberias-tel-aviv-viator@tours-nazareth-galilee": {
    trackingUrl: "https://viator.tpm.li/thrOwaSl",
  },
  "tour-galilee-private-tel-aviv-viator@tours-nazareth-galilee": {
    trackingUrl: "https://viator.tpm.li/zVWQjSvg",
  },
  "tour-galilee-private-jerusalem-viator@tours-nazareth-galilee": {
    trackingUrl: "https://viator.tpm.li/KnyzZJ58",
  },
  "tour-nazareth-magdala-private-viator@tours-nazareth-galilee": {
    trackingUrl: "https://viator.tpm.li/thKprWBa",
  },
  // Travelpayouts project 406243 product-specific northern-coast links generated on 2026-11-14.
  // Unique page-specific SubIDs; never replace these with generic category/search landing URLs.
  "tour-caesarea-haifa-akko-getyourguide@tours-northern-coast": {
    trackingUrl: "https://getyourguide.tpm.li/RmsDFaIW",
  },
  // Old Akko attraction guide: verified Travelpayouts product links with Akko-specific SubIDs.
  "tour-caesarea-haifa-akko-getyourguide@attractions-akko-acre": {
    trackingUrl: "https://getyourguide.tpm.li/RmsDFaIW?sub_id=attractions_akko_coast_gyg",
  },
  "tour-north-coast-small-group-viator@attractions-akko-acre": {
    trackingUrl: "https://viator.tpm.li/UDuXoXyY?sub_id=attractions_akko_small_group",
  },
  "tour-coast-coach-tel-aviv-viator@attractions-akko-acre": {
    trackingUrl: "https://viator.tpm.li/wawHwScv?sub_id=attractions_akko_coast_coach",
  },
  "tour-north-coast-small-group-viator@tours-northern-coast": {
    trackingUrl: "https://viator.tpm.li/UDuXoXyY",
  },
  "tour-coast-coach-tel-aviv-viator@tours-northern-coast": {
    trackingUrl: "https://viator.tpm.li/wawHwScv",
  },
  "tour-coast-coach-jerusalem-viator@tours-northern-coast": {
    trackingUrl: "https://viator.tpm.li/4xTj4fRx",
  },
  "tour-coast-akko-jerusalem-viator@tours-northern-coast": {
    trackingUrl: "https://viator.tpm.li/jeBd1942",
  },
  "tour-coast-private-jerusalem-tel-aviv-viator@tours-northern-coast": {
    trackingUrl: "https://viator.tpm.li/GYzhPYEF",
  },
  "tour-coast-private-cross-israel-viator@tours-northern-coast": {
    trackingUrl: "https://viator.tpm.li/oCMi2HqB",
  },
  "tour-coast-private-rosh-hanikra-viator@tours-northern-coast": {
    trackingUrl: "https://viator.tpm.li/xqF1QNfY",
  },
  // 16 API-generated, page-specific Travelpayouts links. Product redirects not yet manually checked.
  "tour-ramon-jeep-adventure-viator@tours-negev-ramon": {
    trackingUrl: "https://viator.tpm.li/2P2LEk8H",
  },
  "tour-ramon-guided-jeep-viator@tours-negev-ramon": {
    trackingUrl: "https://viator.tpm.li/sMa2P9ue",
  },
  "tour-ramon-jeep-hiking-viator@tours-negev-ramon": {
    trackingUrl: "https://viator.tpm.li/dYgIlvhE",
  },
  "tour-ramon-twilight-stars-viator@tours-negev-ramon": {
    trackingUrl: "https://viator.tpm.li/jYjhFPut",
  },
  "tour-ramon-cliff-rappelling-viator@tours-negev-ramon": {
    trackingUrl: "https://viator.tpm.li/gLdw8zS7",
  },
  "tour-ramon-geology-private-viator@tours-negev-ramon": {
    trackingUrl: "https://viator.tpm.li/b5bHCgaw",
  },
  "tour-ramon-in-depth-viator@tours-negev-ramon": { trackingUrl: "https://viator.tpm.li/1GPardXl" },
  "tour-ramon-jeep-rappelling-viator@tours-negev-ramon": {
    trackingUrl: "https://viator.tpm.li/TRFAvxiX",
  },
  "tour-golan-coach-tel-aviv-viator@tours-golan-heights": {
    trackingUrl: "https://viator.tpm.li/J8cRNcND",
  },
  "tour-golan-coach-jerusalem-viator@tours-golan-heights": {
    trackingUrl: "https://viator.tpm.li/xjFcGRlj",
  },
  "tour-golan-click-tel-aviv-viator@tours-golan-heights": {
    trackingUrl: "https://viator.tpm.li/GixZpIlN",
  },
  "tour-golan-click-jerusalem-viator@tours-golan-heights": {
    trackingUrl: "https://viator.tpm.li/BbO3fZ4s",
  },
  "tour-golan-jeep-private-viator@tours-golan-heights": {
    trackingUrl: "https://viator.tpm.li/xJEFDnct",
  },
  "tour-golan-private-tel-aviv-viator@tours-golan-heights": {
    trackingUrl: "https://viator.tpm.li/RFCi6g7D",
  },
  "tour-golan-heritage-private-viator@tours-golan-heights": {
    trackingUrl: "https://viator.tpm.li/N5oFcTUS",
  },
  "tour-golan-north-premium-viator@tours-golan-heights": {
    trackingUrl: "https://viator.tpm.li/PhlcItNv",
  },
  // BEGIN verified Travelpayouts Food & Eilat page-specific deeplinks
  "tour-jerusalem-beyond-walls-viator@tours-food-markets": {
    trackingUrl: "https://viator.tpm.li/RNi5U76j",
  },
  "tour-jaffa-carmel-walk-getyourguide@tours-food-markets": {
    trackingUrl: "https://getyourguide.tpm.li/cqsZjggf",
  },
  "tour-carmel-market-food-tour-viator@tours-food-markets": {
    trackingUrl: "https://viator.tpm.li/GHQIEpFF",
  },
  "tour-mahane-yehuda-tasting-viator@tours-food-markets": {
    trackingUrl: "https://viator.tpm.li/aDupYDYo",
  },
  "tour-levinsky-market-tasting-viator@tours-food-markets": {
    trackingUrl: "https://viator.tpm.li/84FISBew",
  },
  "tour-jerusalem-private-market-food-viator@tours-food-markets": {
    trackingUrl: "https://viator.tpm.li/5sz5DLTp",
  },
  "tour-jerusalem-market-food-walk-viator@tours-food-markets": {
    trackingUrl: "https://viator.tpm.li/vqiR7EWO",
  },
  "tour-carmel-market-cooking-viator@tours-food-markets": {
    trackingUrl: "https://viator.tpm.li/ajoGGO42",
  },
  "tour-eilat-glass-bottom-boat-getyourguide@tours-eilat-red-sea": {
    trackingUrl: "https://getyourguide.tpm.li/coZvfKAR",
  },
  "tour-eilat-snorkeling-viator@tours-eilat-red-sea": {
    trackingUrl: "https://viator.tpm.li/T6eqtq36",
  },
  "tour-eilat-red-mountains-sea-viator@tours-eilat-red-sea": {
    trackingUrl: "https://viator.tpm.li/zZ7uXK90",
  },
  "tour-eilat-timna-jeep-viator@tours-eilat-red-sea": {
    trackingUrl: "https://viator.tpm.li/cL5oD3tu",
  },
  "tour-eilat-red-canyon-jeep-viator@tours-eilat-red-sea": {
    trackingUrl: "https://viator.tpm.li/SdZWt17J",
  },
  "tour-eilat-mountains-jeep-viator@tours-eilat-red-sea": {
    trackingUrl: "https://viator.tpm.li/FFQw3qpw",
  },
  "tour-eilat-morning-jeep-viator@tours-eilat-red-sea": {
    trackingUrl: "https://viator.tpm.li/f26mnmWr",
  },
  "tour-eilat-private-red-canyon-viator@tours-eilat-red-sea": {
    trackingUrl: "https://viator.tpm.li/qIQlVG4G",
  },
  // END verified Travelpayouts Food & Eilat page-specific deeplinks
  // Configure an approved product-specific affiliate URL once; all category appearances use it.
  ...Object.fromEntries(tourBookingOffers.map((offer) => [offer.id, undefined])),
  "shore-viator-haifa-jerusalem-bethlehem": { trackingUrl: "https://viator.tpm.li/iJZFKx2w" },
  "shore-viator-ashdod-jerusalem-bethlehem": { trackingUrl: "https://viator.tpm.li/uNQSJIOz" },
  // Shore products: replace each undefined value with { trackingUrl: "your approved product link" }.
  "shore-tourist-haifa-jerusalem": undefined,
  "shore-tourist-haifa-tel-aviv": undefined,
  "shore-tourist-haifa-jerusalem-bethlehem": undefined,
  "shore-tourist-ashdod-jerusalem": undefined,
  "shore-tourist-ashdod-tel-aviv": undefined,
  "shore-tourist-ashdod-jerusalem-bethlehem": undefined,
  "shore-tourist-haifa-galilee": undefined,
  "shore-tourist-haifa-jerusalem-dead-sea": undefined,
  "shore-tourist-ashdod-masada": undefined,
  "shore-compass-jerusalem-bethlehem": undefined,
  "shore-compass-tel-aviv-caesarea": undefined,
  "shore-compass-ashdod-masada": undefined,
  "shore-compass-haifa-galilee": undefined,
  "shore-compass-haifa-akko": undefined,
  "shore-gyg-haifa-akko": { trackingUrl: "https://getyourguide.tpm.li/qGy1COJF" },
  "shore-gyg-haifa-galilee": { trackingUrl: "https://getyourguide.tpm.li/NL32F22L" },
  "shore-gyg-ashdod-jerusalem-bethlehem": { trackingUrl: "https://getyourguide.tpm.li/CLMuT8Ml" },
  "shore-gyg-ashdod-galilee": { trackingUrl: "https://getyourguide.tpm.li/fUbMjGbM" },
  "shore-gyg-ashdod-masada": { trackingUrl: "https://getyourguide.tpm.li/dqU4jiqp" },
  "shore-viator-haifa-galilee": { trackingUrl: "https://viator.tpm.li/qXL1yc0E" },
  "shore-viator-ashdod-jerusalem-dead-sea": { trackingUrl: "https://viator.tpm.li/ikBox9CI" },
  // New exact Viator product targets: populated only by approved Travelpayouts API short links.
  "shore-viator-ashdod-jerusalem-bethlehem-smallgroup": {
    trackingUrl: "https://viator.tpm.li/XuplR4qB",
  },
  "shore-viator-ashdod-jerusalem-private": { trackingUrl: "https://viator.tpm.li/0WxFTriZ" },
  "shore-viator-haifa-jerusalem-bethlehem-smallgroup": {
    trackingUrl: "https://viator.tpm.li/HZ1EuXHO",
  },
  "shore-viator-haifa-jerusalem-private": { trackingUrl: "https://viator.tpm.li/kFwZqJnp" },
  "shore-viator-haifa-caesarea-private": { trackingUrl: "https://viator.tpm.li/gQj7uWQF" },
  "shore-viator-haifa-galilee-private": { trackingUrl: "https://viator.tpm.li/1WwXrhOW" },
  "shore-viator-haifa-akko-private": { trackingUrl: "https://viator.tpm.li/vgvVO4ap" },
  "shore-viator-ashdod-masada-dead-sea": { trackingUrl: "https://viator.tpm.li/qizXTydO" },
  "shore-viator-haifa-jerusalem-holy-city": { trackingUrl: "https://viator.tpm.li/DdqH0xr7" },

  "esim-airalo": { trackingUrl: "https://airalo.tpm.li/JmHFDV3v" },
  "esim-airalo-compatibility": { trackingUrl: AIRALO_COMPATIBILITY_AFFILIATE_URL },
  "esim-airalo-mena": { trackingUrl: AIRALO_MENA_AFFILIATE_URL },
  "esim-saily": { trackingUrl: "https://saily.tpm.li/nM5mNYzP" },
  "esim-yesim": { trackingUrl: "https://yesim.tpm.li/6WmqBIJV" },
  "esim-gigsky": { trackingUrl: "https://gigsky.tpm.li/1lvxdeMq" },
  "esim-drimsim": { trackingUrl: "https://drimsim.tpm.li/khIJTNaX" },
  // Replace only with the publisher's actual approved tracking links, including destination parameters.
  "airport-kiwitaxi": { trackingUrl: "https://kiwitaxi.tpm.li/KYAqijbk" },
  "airport-welcome": { trackingUrl: "https://tpm.li/pi1jh34Z" },
  "airport-intui": { trackingUrl: "https://intui.tpm.li/jHYMT0Ec" },
  "airport-gettransfer": { trackingUrl: "https://gettransfer.tpm.li/N5tSvz8e" },
  // BEGIN Travelpayouts airport route-specific links
  "airport-kiwitaxi@airport-route-jerusalem": { trackingUrl: "https://kiwitaxi.tpm.li/UICJnaoR" },
  "airport-intui@airport-route-jerusalem": { trackingUrl: "https://intui.tpm.li/3HqnOBoV" },
  "airport-gettransfer@airport-route-jerusalem": {
    trackingUrl: "https://gettransfer.tpm.li/caxLDcHD",
  },
  "airport-kiwitaxi@airport-route-tel-aviv": { trackingUrl: "https://kiwitaxi.tpm.li/NSux27ZA" },
  "airport-intui@airport-route-tel-aviv": { trackingUrl: "https://intui.tpm.li/G666z1Oe" },
  "airport-gettransfer@airport-route-tel-aviv": {
    trackingUrl: "https://gettransfer.tpm.li/W8u2dbRt",
  },
  "airport-kiwitaxi@airport-route-haifa": { trackingUrl: "https://kiwitaxi.tpm.li/SbRA6bUv" },
  "airport-intui@airport-route-haifa": { trackingUrl: "https://intui.tpm.li/6CZsrNn2" },
  "airport-gettransfer@airport-route-haifa": { trackingUrl: "https://gettransfer.tpm.li/uH00PK1b" },
  "airport-kiwitaxi@airport-route-dead-sea": { trackingUrl: "https://kiwitaxi.tpm.li/a6yHk62B" },
  "airport-intui@airport-route-dead-sea": { trackingUrl: "https://intui.tpm.li/pXHXtxvs" },
  "airport-gettransfer@airport-route-dead-sea": {
    trackingUrl: "https://gettransfer.tpm.li/exSGVCcq",
  },
  "airport-welcome@airport-route-jerusalem": { trackingUrl: "https://tpm.li/yZQLECwh" },
  "airport-welcome@airport-route-tel-aviv": { trackingUrl: "https://tpm.li/D86I1fyd" },
  "airport-welcome@airport-route-haifa": { trackingUrl: "https://tpm.li/3wokS13C" },
  "airport-welcome@airport-route-dead-sea": { trackingUrl: "https://tpm.li/sos7XtcW" },
  // END Travelpayouts airport route-specific links
  "ashdod-shore-beinharim": undefined,
  "haifa-shore-beinharim": undefined,
  "hotels-jerusalem-expedia": { trackingUrl: "https://expedia.tpm.li/yNeL4j4v" },
  "area-downtown-expedia": { trackingUrl: "https://expedia.tpm.li/2i5lfUjl" },
  "area-mamilla-expedia": { trackingUrl: "https://expedia.tpm.li/UWWQ1gK3" },
  "area-old-city-expedia": { trackingUrl: "https://expedia.tpm.li/mQved68D" },
  "area-mahane-yehuda-expedia": { trackingUrl: "https://expedia.tpm.li/7P1ejkhT" },
  "area-east-jerusalem-expedia": { trackingUrl: "https://expedia.tpm.li/7eDNY552" },
  "area-german-colony-expedia": { trackingUrl: "https://expedia.tpm.li/3mkMeHGv" },
  // Direct property links generated and verified by Travelpayouts (11 Nov 2026).
  // The page+hotel SubID is added by hotelAffiliateUrl() at render time.
  "hotel-jlm-ibis-expedia": { trackingUrl: "https://expedia.tpm.li/nKcakttc" },
  "hotel-jlm-ibis-styles-expedia": { trackingUrl: "https://expedia.tpm.li/cfGgqry4" },
  // Generated for the exact Paamonim Expedia property by the Travelpayouts links API (19 Nov 2026).
  "hotel-jlm-paamonim-expedia": { trackingUrl: "https://expedia.tpk.lv/wdsf1D6t" },
  // Direct links generated for five Jerusalem neighborhood hotels by Travelpayouts (19 Nov 2026).
  "hotel-jlm-eldan-expedia": { trackingUrl: "https://expedia.tpk.lv/yOVUvTzX" },
  "hotel-jlm-christ-church-expedia": { trackingUrl: "https://expedia.tpk.lv/Bg2hIg69" },
  "hotel-jlm-brown-machne-expedia": { trackingUrl: "https://expedia.tpk.lv/5LY5y9KA" },
  "hotel-jlm-national-hotel-expedia": { trackingUrl: "https://expedia.tpk.lv/QbywqunZ" },
  "hotel-jlm-dan-boutique-expedia": { trackingUrl: "https://expedia.tpk.lv/43hfwKBG" },
  "hotel-jlm-david-citadel-expedia": { trackingUrl: "https://expedia.tpm.li/BvIrC40X" },
  "hotel-jlm-waldorf-expedia": { trackingUrl: "https://expedia.tpm.li/sYbVC6QM" },
  "hotel-jlm-hashimi-expedia": { trackingUrl: "https://expedia.tpm.li/WU93VyPL" },
  // Remaining 23 property-specific Travelpayouts links generated on 11 Nov 2026.
  "hotel-jlm-saladin-expedia": { trackingUrl: "https://expedia.tpm.li/5wUg4ou0" },
  "hotel-jlm-agripas-expedia": { trackingUrl: "https://expedia.tpm.li/WLyJyp1E" },
  "hotel-jlm-villa-albi-expedia": { trackingUrl: "https://expedia.tpm.li/D0TFx6aD" },
  "hotel-jlm-holy-land-expedia": { trackingUrl: "https://expedia.tpm.li/rXBExFIq" },
  "hotel-jlm-st-george-expedia": { trackingUrl: "https://expedia.tpm.li/9k6Xw8T8" },
  "hotel-jlm-templer-inn-expedia": { trackingUrl: "https://expedia.tpm.li/ojlqwO9K" },
  "hotel-jlm-little-house-baka-expedia": { trackingUrl: "https://expedia.tpm.li/5yWUmZU1" },
  "hotel-tlv-dan-expedia": { trackingUrl: "https://expedia.tpm.li/YVPdStPv" },
  "hotel-tlv-royal-beach-expedia": { trackingUrl: "https://expedia.tpm.li/GlbKMyGT" },
  "hotel-tlv-center-chic-expedia": { trackingUrl: "https://expedia.tpm.li/oHiskATM" },
  "hotel-tlv-dizengoff-garden-expedia": { trackingUrl: "https://expedia.tpm.li/ISHVDiyG" },
  "hotel-tlv-shalom-expedia": { trackingUrl: "https://expedia.tpm.li/Gb3YXR92" },
  "hotel-tlv-tal-expedia": { trackingUrl: "https://expedia.tpm.li/JPadlCW7" },
  "hotel-tlv-trieste-expedia": { trackingUrl: "https://expedia.tpm.li/gaZNnRyw" },
  "hotel-tlv-vera-expedia": { trackingUrl: "https://expedia.tpm.li/D3rA2o3Y" },
  "hotel-tlv-setai-expedia": { trackingUrl: "https://expedia.tpm.li/OpR5v0Yc" },
  "hotel-tlv-margosa-expedia": { trackingUrl: "https://expedia.tpm.li/Z2UdlJZh" },
  "hotel-tlv-levinski-market-expedia": { trackingUrl: "https://expedia.tpm.li/RFooVqHh" },
  "hotel-tlv-mulan-expedia": { trackingUrl: "https://expedia.tpm.li/e5E9Kq3R" },
  "hotel-tlv-carmel-beach-house-expedia": { trackingUrl: "https://expedia.tpm.li/jbAg2JmC" },
  "hotel-tlv-fabric-expedia": { trackingUrl: "https://expedia.tpm.li/Y2HdXVaS" },
  "hotel-tlv-rothschild22-expedia": { trackingUrl: "https://expedia.tpm.li/QEOO14Nz" },
  "hotel-tlv-rothschild71-expedia": { trackingUrl: "https://expedia.tpm.li/nkDDpREK" },
  "hotel-herbert-samuel-expedia": { trackingUrl: "https://expedia.tpm.li/BYoR4PfJ" },
  "hotel-arthur-expedia": { trackingUrl: "https://expedia.tpm.li/j0N17qRs" },
  "hotel-mamilla-expedia": { trackingUrl: "https://expedia.tpm.li/3aaGDgYM" },
  "hotel-king-david-expedia": { trackingUrl: "https://expedia.tpm.li/Gzpd0s0j" },
  "hotel-new-imperial-expedia": { trackingUrl: "https://expedia.tpm.li/ks5sDJQZ" },
  "hotel-sephardic-house-expedia": { trackingUrl: "https://expedia.tpm.li/JQXzomLv" },
  "hotel-bezalel-expedia": { trackingUrl: "https://expedia.tpm.li/0SvFTesH" },
  "hotel-market-courtyard-expedia": { trackingUrl: "https://expedia.tpm.li/dD75XniW" },
  "hotel-american-colony-expedia": { trackingUrl: "https://expedia.tpm.li/I6gSEyzR" },
  "hotel-jerusalem-hotel-expedia": { trackingUrl: "https://expedia.tpm.li/6um6SpEN" },
  "hotel-orient-expedia": { trackingUrl: "https://expedia.tpm.li/LvbJzhBJ" },
  "hotel-rafael-residence-expedia": { trackingUrl: "https://expedia.tpm.li/yNS1BZnA" },
  "hotels-telaviv-expedia": { trackingUrl: "https://expedia.tpm.li/Dr38bDcc" },
  "area-telaviv-beachfront-expedia": { trackingUrl: "https://expedia.tpm.li/edZDHR1c" },
  "area-telaviv-dizengoff-expedia": { trackingUrl: "https://expedia.tpm.li/JwiNWfsY" },
  "area-telaviv-old-north-expedia": { trackingUrl: "https://expedia.tpm.li/emxupcKf" },
  "area-telaviv-neve-tzedek-expedia": { trackingUrl: "https://expedia.tpm.li/JfyoXEqJ" },
  "area-telaviv-jaffa-expedia": { trackingUrl: "https://expedia.tpm.li/5W9o2imV" },
  "area-telaviv-florentin-expedia": { trackingUrl: "https://expedia.tpm.li/1ALbXsq0" },
  "area-telaviv-kerem-expedia": { trackingUrl: "https://expedia.tpm.li/18erQFfV" },
  "area-telaviv-rothschild-expedia": { trackingUrl: "https://expedia.tpm.li/8BO8YTGc" },
  "hotel-tlv-carlton-expedia": { trackingUrl: "https://expedia.tpm.li/daLbFCRQ" },
  "hotel-tlv-embassy-expedia": { trackingUrl: "https://expedia.tpm.li/ROz7o60R" },
  "hotel-tlv-backstage-expedia": { trackingUrl: "https://expedia.tpm.li/IoAftG4v" },
  "hotel-tlv-cinema-expedia": { trackingUrl: "https://expedia.tpm.li/Bg9FgnkO" },
  "hotel-tlv-port-tower-expedia": { trackingUrl: "https://expedia.tpm.li/iMFiop3v" },
  "hotel-tlv-melody-expedia": { trackingUrl: "https://expedia.tpm.li/A2UCTV6o" },
  "hotel-tlv-elkonin-expedia": { trackingUrl: "https://expedia.tpm.li/foilXhPU" },
  "hotel-tlv-ruby-expedia": { trackingUrl: "https://expedia.tpm.li/tuDSNuXT" },
  "hotel-tlv-the-jaffa-expedia": { trackingUrl: "https://expedia.tpm.li/uGzualBF" },
  "hotel-tlv-market-house-expedia": { trackingUrl: "https://expedia.tpm.li/FSOsHluu" },
  "hotel-tlv-albi-florentin-expedia": { trackingUrl: "https://expedia.tpm.li/XwLalnjb" },
  "hotel-tlv-florentin-house-expedia": { trackingUrl: "https://expedia.tpm.li/mE7ZJLXn" },
  "hotel-tlv-poli-house-expedia": { trackingUrl: "https://expedia.tpm.li/mIzxDpFJ" },
  "hotel-tlv-assemblage-expedia": { trackingUrl: "https://expedia.tpm.li/K0vqkaFB" },
  "hotel-tlv-the-norman-expedia": { trackingUrl: "https://expedia.tpm.li/VLBMm8gI" },
  "hotel-tlv-65-rothschild-expedia": { trackingUrl: "https://expedia.tpm.li/hpcJ9Htm" },
  "hotels-deadsea-expedia": { trackingUrl: "https://expedia.tpm.li/UgChNxYh" },
  "category-deadsea-luxury-expedia": { trackingUrl: "https://expedia.tpm.li/kIQiA2gD" },
  "category-deadsea-spa-expedia": { trackingUrl: "https://expedia.tpm.li/hj7Ho47x" },
  "category-deadsea-family-expedia": { trackingUrl: "https://expedia.tpm.li/nJNahv0S" },
  "category-deadsea-value-expedia": { trackingUrl: "https://expedia.tpm.li/p3ucPL77" },
  "category-deadsea-ein-gedi-expedia": { trackingUrl: "https://expedia.tpm.li/XGDXTTv5" },
  "hotel-ds-kayma-expedia": { trackingUrl: "https://expedia.tpm.li/KcmNOZek" },
  "hotel-ds-herods-expedia": { trackingUrl: "https://expedia.tpm.li/bfBGkDIB" },
  "hotel-ds-milos-expedia": { trackingUrl: "https://expedia.tpm.li/4vmGNewy" },
  "hotel-ds-nevo-expedia": { trackingUrl: "https://expedia.tpm.li/vqyc5OUk" },
  "hotel-ds-oasis-expedia": { trackingUrl: "https://expedia.tpm.li/wSfoVPfF" },
  "hotel-ds-leonardo-club-expedia": { trackingUrl: "https://expedia.tpm.li/BWsDABMA" },
  "hotel-ds-vert-expedia": { trackingUrl: "https://expedia.tpm.li/Q55gt8Wx" },
  "hotel-ds-noga-expedia": { trackingUrl: "https://expedia.tpm.li/5JwQJQLV" },
  "hotel-ds-leonardo-plaza-expedia": { trackingUrl: "https://expedia.tpm.li/ExXg3tn5" },
  "hotel-ds-ein-gedi-expedia": { trackingUrl: "https://expedia.tpm.li/6BK7fDJ1" },
  "hotel-ds-hi-ein-gedi-expedia": { trackingUrl: "https://expedia.tpm.li/PscLWtIj" },
  // Haifa city/category browse links generated with Travelpayouts API (project 406243).
  // City and mid-range share the same correct Expedia landing; dynamic SubID separates click sources.
  "hotels-haifa-expedia": { trackingUrl: "https://expedia.tpk.lv/uhdUzXge" },
  "category-haifa-luxury-expedia": { trackingUrl: "https://expedia.tpk.lv/bRZ4UX9n" },
  "category-haifa-boutique-expedia": { trackingUrl: "https://expedia.tpk.lv/FEXhKww3" },
  "category-haifa-family-expedia": { trackingUrl: "https://expedia.tpk.lv/AILpAcXq" },
  "category-haifa-mid-range-expedia": { trackingUrl: "https://expedia.tpk.lv/uhdUzXge" },
  "category-haifa-budget-expedia": { trackingUrl: "https://expedia.tpk.lv/rCnYG55Q" },
  "hotels-tiberias-expedia": { trackingUrl: "https://expedia.tpm.li/DEbYK2CW" },
  "category-tiberias-luxury-expedia": { trackingUrl: "https://expedia.tpm.li/xdeJinwP" },
  "category-tiberias-family-expedia": { trackingUrl: "https://expedia.tpm.li/Jj517ypi" },
  "category-tiberias-central-expedia": { trackingUrl: "https://expedia.tpm.li/qWtAVTqG" },
  "category-tiberias-budget-expedia": { trackingUrl: "https://expedia.tpm.li/YLENwQmV" },
  "hotel-tib-u-boutique-expedia": { trackingUrl: "https://expedia.tpm.li/cji9mC7b" },
  "hotel-tib-galei-kinneret-expedia": { trackingUrl: "https://expedia.tpm.li/OjD96b2I" },
  "hotel-tib-scots-expedia": { trackingUrl: "https://expedia.tpm.li/DlqQLqw5" },
  "hotel-tib-gai-beach-expedia": { trackingUrl: "https://expedia.tpm.li/9WNQnms9" },
  "hotel-tib-leonardo-club-expedia": { trackingUrl: "https://expedia.tpm.li/gu6JTl94" },
  "hotel-tib-caesar-expedia": { trackingUrl: "https://expedia.tpm.li/t4Qn13Gp" },
  "hotel-tib-sofia-expedia": { trackingUrl: "https://expedia.tpm.li/PvwSGlLH" },
  "hotel-tib-emily-expedia": { trackingUrl: "https://expedia.tpm.li/e19VwpLE" },
  "hotel-tib-tiberia-expedia": { trackingUrl: "https://expedia.tpm.li/KFPHkIPk" },
  "hotel-tib-hostel-expedia": { trackingUrl: "https://expedia.tpm.li/oPqpXNAU" },
  "hotel-haifa-botanica-expedia": { trackingUrl: "https://expedia.tpm.li/2e89Wczt" },
  "hotel-haifa-dan-carmel-expedia": { trackingUrl: "https://expedia.tpm.li/ykXaomoy" },
  "hotel-haifa-schumacher-expedia": { trackingUrl: "https://expedia.tpm.li/B0kTGlZv" },
  "hotel-haifa-colony-expedia": { trackingUrl: "https://expedia.tpm.li/aNh9exqi" },
  "hotel-haifa-crowne-plaza-expedia": { trackingUrl: "https://expedia.tpm.li/3gDCII02" },
  "hotel-haifa-leonardo-plaza-expedia": { trackingUrl: "https://expedia.tpm.li/5EteFiQA" },
  "hotel-haifa-golden-crown-expedia": { trackingUrl: "https://expedia.tpm.li/vNAvMtwB" },
  "hotel-haifa-nof-expedia": { trackingUrl: "https://expedia.tpm.li/29IRgC8m" },
  "hotel-haifa-port-inn-expedia": { trackingUrl: "https://expedia.tpm.li/wYvcNQoB" },
  "hotel-haifa-loui-talpiot-expedia": { trackingUrl: "https://expedia.tpm.li/p7P9zxsX" },
};

export const partners: BookingPartner[] = [
  ...[
    { id: "getyourguide", name: "GetYourGuide", homepage: "https://www.getyourguide.com/" },
    { id: "viator", name: "Viator", homepage: "https://www.viator.com/" },
  ].map((partner): BookingPartner => ({
    ...partner,
    capability:
      shoreTourProducts.some(
        (product) => product.partnerId === partner.id && affiliateConfig[product.id]?.trackingUrl,
      ) ||
      tourBookingOffers.some(
        (offer) => offer.partnerId === partner.id && affiliateConfig[offer.id]?.trackingUrl,
      )
        ? "affiliate_link"
        : "editorial_only",
  })),
  ...(["airalo", "saily", "yesim", "gigsky", "drimsim"] as const).map((id): BookingPartner => ({
    id,
    name: {
      airalo: "Airalo",
      saily: "Saily",
      yesim: "Yesim",
      gigsky: "GigSky",
      drimsim: "Drimsim",
    }[id],
    capability: affiliateConfig[`esim-${id}`] ? "affiliate_link" : "editorial_only",
    homepage: travelGuideSources.find((source) => source.id === `guide-esim-${id}`)!.url,
  })),
  {
    id: "kiwitaxi",
    name: "Kiwitaxi",
    capability: affiliateConfig["airport-kiwitaxi"] ? "affiliate_link" : "editorial_only",
    homepage: "https://kiwitaxi.com/",
    logo: {
      src: kiwitaxiLogo,
      width: 45,
      height: 40,
      sourceUrl: "https://ftcdn.kiwitaxi.com/app2/assets/icons/logo-dark.svg",
      checkedAt: "2026-10-17",
    },
  },
  {
    id: "welcome",
    name: "Welcome Pickups",
    capability: affiliateConfig["airport-welcome"] ? "affiliate_link" : "editorial_only",
    homepage: "https://www.welcomepickups.com/",
    logo: {
      src: welcomePickupsLogo,
      width: 195,
      height: 28,
      sourceUrl: "https://www.welcomepickups.com/",
      checkedAt: "2026-10-17",
    },
  },
  {
    id: "intui",
    name: "Intui.travel",
    capability: affiliateConfig["airport-intui"] ? "affiliate_link" : "editorial_only",
    homepage: "https://en.intui.travel/",
    logo: {
      src: intuiLogo,
      width: 890,
      height: 365,
      sourceUrl: "https://en.intui.travel/press/logos-banners-intui/",
      checkedAt: "2026-10-17",
    },
  },
  {
    id: "gettransfer",
    name: "GetTransfer.com",
    capability: affiliateConfig["airport-gettransfer"] ? "affiliate_link" : "editorial_only",
    homepage: "https://gettransfer.com/en",
    logo: {
      src: gettransferLogo,
      width: 200,
      height: 21,
      sourceUrl: "https://gettransfer.com/common/logo.svg?v=2026.1",
      checkedAt: "2026-10-17",
    },
  },
  {
    id: "gett",
    name: "Gett",
    capability: "editorial_only",
    homepage: "https://www.gett.com/il/airport-en/",
  },
  {
    id: "booking",
    name: "Booking.com",
    capability: "editorial_only",
    homepage: "https://www.booking.com/",
  },
  {
    id: "expedia",
    name: "Expedia",
    capability: "affiliate_link",
    homepage: "https://www.expedia.com/",
  },
  {
    id: "discovercars",
    name: "DiscoverCars",
    capability: affiliateConfig["cars-discovercars"] ? "affiliate_link" : "editorial_only",
    homepage: "https://www.discovercars.com/",
  },
];

export interface ResortHotelFacts {
  location: string;
  beach: string;
  spa: string;
  agePolicy: string;
  children: string;
  meals: string;
}

export interface HotelRecommendation {
  id: string;
  cityId: "jerusalem" | "telaviv" | "tiberias" | "deadsea" | "haifa" | "eilat";
  areaId: string;
  name: string;
  style: string;
  summary: string;
  bestFor: string;
  watch: string;
  sourceId: string;
  resortFacts?: ResortHotelFacts;
  operatingNotice?: { message: string; expiresOn: ISODate };
}

export const deadSeaHotelRecommendations: (HotelRecommendation & {
  resortFacts: ResortHotelFacts;
})[] = [
  {
    id: "ds-kayma",
    cityId: "deadsea",
    areaId: "deadsea",
    name: "Kayma by Isrotel Exclusive",
    style: "Intimate luxury resort · guests aged 10+",
    summary:
      "A smaller luxury resort in the southern hotel district, with an infinity pool and direct access to the beach. Choose it for a more intimate hotel experience, keeping its minimum guest age in mind.",
    bestFor: "Couples and travelers seeking a quieter luxury stay. Guests must be at least ten.",
    watch: "Confirm the minimum age for every guest, your exact room category and meal inclusions.",
    sourceId: "hotel-ds-kayma-official",
    resortFacts: {
      location: "Southern hotel district",
      beach: "Direct beach access",
      spa: "Confirm the wellness facilities in your offer",
      agePolicy: "Hotel welcomes guests aged 10+",
      children: "Not suitable for children under ten",
      meals: "Confirm the selected room rate and meal plan",
    },
  },
  {
    id: "ds-herods",
    cityId: "deadsea",
    areaId: "deadsea",
    name: "Herods Dead Sea",
    style: "Luxury beachfront resort with Vitalis Spa",
    summary:
      "A resort near Neve Zohar with an adjoining beach and the Vitalis Spa. Its southern setting suits a stay centered on the hotel, with fewer outside dining and shopping options close by than central Ein Bokek.",
    bestFor: "Couples and travelers combining a substantial spa with a southern beachfront base.",
    watch:
      "Ask which spa facilities your rate includes, about treatment charges and age limits, and whether your room has the outlook you want.",
    sourceId: "hotel-ds-herods-official",
    resortFacts: {
      location: "Neve Zohar / southern hotel district",
      beach: "Adjoining serviced beach via a deck path",
      spa: "Vitalis Spa, mineral pools and treatment options",
      agePolicy: "Family hotel. Confirm spa age limits",
      children: "Children's facilities. Confirm the activity schedule",
      meals: "Meal plan depends on the rate selected",
    },
  },
  {
    id: "ds-milos",
    cityId: "deadsea",
    areaId: "deadsea",
    name: "Herbert Samuel Milos Dead Sea",
    style: "Design-focused beachfront resort",
    summary:
      "A low-rise, Greek-inspired hotel in Ein Bokek with beach access and a spa complex. It offers a different atmosphere from the larger resort towers, with room categories and outdoor spaces that need individual comparison.",
    bestFor: "Couples who value design, a beachfront setting and spa facilities.",
    watch:
      "Confirm spa access, any age restrictions and extra charges. A private pool or special terrace is included only when stated for the room you book.",
    sourceId: "hotel-ds-milos-official",
    resortFacts: {
      location: "Ein Bokek",
      beach: "Beachfront access",
      spa: "Dead Sea water pool, sulfur pool, hammam and treatments",
      agePolicy: "Check spa age restrictions separately",
      children: "Confirm room occupancy and children's facilities",
      meals: "Check which meals your room offer includes",
    },
  },
  {
    id: "ds-nevo",
    cityId: "deadsea",
    areaId: "deadsea",
    name: "Nevo by Isrotel Collection",
    style: "Full-service resort with Esprit Spa",
    summary:
      "A substantial Ein Bokek resort combining the Esprit Spa, pools and access to nearby beach services. It suits groups combining time by the water with hotel facilities.",
    bestFor: "First visits and mixed-interest groups looking for a broad resort experience.",
    watch:
      "Check beach access, which spa facilities your room rate includes and the cost of additional treatments.",
    sourceId: "hotel-ds-nevo-official",
    resortFacts: {
      location: "Ein Bokek",
      beach: "Beach beside the hotel. Confirm the access route",
      spa: "Esprit Spa, mineral-water pools and treatments",
      agePolicy: "Hotel accepts families. Confirm spa age limits",
      children: "Kids' club and pool facilities, schedules vary",
      meals: "Meals depend on the selected booking offer",
    },
  },
  {
    id: "ds-oasis",
    cityId: "deadsea",
    areaId: "deadsea",
    name: "Oasis Spa Club",
    style: "Age-restricted spa hotel · operator lists 16+",
    summary:
      "A spa-focused Prima property in Ein Bokek, a short walk from the beach. Its Moroccan-inspired spa and age-restricted format suit visitors prioritizing a quieter wellness setting over a family activity resort.",
    bestFor: "Adults and eligible older teenagers seeking a spa-focused stay.",
    watch:
      "The operator currently lists hotel and spa entry as 16+, with check-in from age 18 and younger eligible guests accompanied by an adult. Confirm the policy for your party directly.",
    sourceId: "hotel-ds-oasis-official",
    resortFacts: {
      location: "Ein Bokek",
      beach: "Short walk to the beach",
      spa: "Heated Dead Sea water pool, hammam, sauna and treatments",
      agePolicy: "Entry 16+. Check-in 18+. Confirm accompaniment",
      children: "No guests under 16 under the published policy",
      meals: "Confirm breakfast and dinner inclusions",
    },
  },
  {
    id: "ds-leonardo-club",
    cityId: "deadsea",
    areaId: "deadsea",
    name: "Leonardo Club Dead Sea",
    style: "All-inclusive family resort with a water park",
    summary:
      "A family-focused resort in the southern hotel district with a water park, children's pools and adjacent beach access. The operator markets an all-inclusive format, making the package contents an important part of comparing total holiday costs.",
    bestFor: "Families who want meals, hotel activities and water slides in one resort.",
    watch:
      "Confirm water-park opening, slide height or age rules, kids' club arrangements and exactly which meals, drinks and services your package includes.",
    sourceId: "hotel-ds-leonardo-club-official",
    resortFacts: {
      location: "Southern hotel district, near Neve Zohar",
      beach: "Adjacent beach with direct access",
      spa: "Spa facilities. Confirm age limits and extras",
      agePolicy: "Family resort, facility-specific restrictions apply",
      children: "Water park, children's pools and activity clubs",
      meals: "Marketed as all-inclusive. Confirm package details",
    },
  },
  {
    id: "ds-vert",
    cityId: "deadsea",
    areaId: "deadsea",
    name: "VERT Dead Sea",
    style: "Beachfront resort in central Ein Bokek",
    summary:
      "An AFI resort by the Ein Bokek promenade with beach access, pools, a spa and children's facilities. It suits families who want a hotel base near the central resort area and prefer choosing their meal plan.",
    bestFor: "Families combining beach time, hotel facilities and central Ein Bokek convenience.",
    watch:
      "Check the exact room layout, connecting-room confirmation, club schedule and meal plan. Check whether your booking includes breakfast, half board, full board or an all-inclusive package.",
    sourceId: "hotel-ds-vert-official",
    resortFacts: {
      location: "Ein Bokek promenade",
      beach: "Hotel access to the adjacent beach",
      spa: "Indoor mineral-water pool, spa and treatments",
      agePolicy: "Families welcome. Check spa age restrictions",
      children: "Children's club and pool facilities",
      meals: "Check which meals and drinks the rate includes",
    },
  },
  {
    id: "ds-noga",
    cityId: "deadsea",
    areaId: "deadsea",
    name: "Noga by Isrotel Collection",
    style: "Ein Bokek hotel with mineral-water pools",
    summary:
      "An Ein Bokek hotel near the beach, combining the Esprit Spa with a more straightforward resort format. Consider it if the facilities you plan to use matter more to you than a luxury room or a beachfront location.",
    bestFor: "Couples and families comparing wellness facilities with the total cost of a stay.",
    watch:
      "The spa is for guests aged 16+, and treatments cost extra. Confirm the beach walk, children's facilities and room occupancy for your dates.",
    sourceId: "hotel-ds-noga-official",
    resortFacts: {
      location: "Ein Bokek",
      beach: "Short walk to the beach",
      spa: "Two Dead Sea pools, treatments charged separately",
      agePolicy: "Spa entry 16+. The hotel itself accepts families",
      children: "Children's activities. Verify seasonal programming",
      meals: "Check your chosen room offer and meal plan",
    },
  },
  {
    id: "ds-leonardo-plaza",
    cityId: "deadsea",
    areaId: "deadsea",
    name: "Leonardo Plaza Dead Sea",
    style: "Southern resort with family-room options",
    summary:
      "A resort near Neve Zohar offering family rooms and hotel activities in a more self-contained setting. Consider this hotel for its family rooms and leisure facilities, and allow time to reach the beach.",
    bestFor: "Families and groups who prioritize room arrangements and a resort-based stay.",
    watch:
      "You can reach the beach on foot or by hotel shuttle. Confirm shuttle hours, connecting rooms, meals and children's activities.",
    sourceId: "hotel-ds-leonardo-plaza-official",
    resortFacts: {
      location: "Neve Zohar / southern hotel district",
      beach: "Pathway or hotel shuttle to the beach",
      spa: "Hotel spa. Check inclusions and minimum ages",
      agePolicy: "Family hotel, spa rules are separate",
      children: "Family and connecting rooms, children's activities",
      meals: "Confirm the meal plan for the selected rate",
    },
  },
  {
    id: "ds-ein-gedi",
    cityId: "deadsea",
    areaId: "deadsea",
    name: "Ein Gedi Hotel",
    style: "Inland nature stay with Synergy Spa",
    summary:
      "A hotel in the Ein Gedi kibbutz setting, with gardens and the Synergy Spa. It is an alternative to Ein Bokek for travelers seeking a nature-focused stay.",
    bestFor: "Visitors prioritizing gardens, the Ein Gedi area and an inland spa retreat.",
    watch:
      "For swimming in the Dead Sea, arrange transport to a designated beach. Plan a separate journey to an operating beach and check nature-reserve access for your dates.",
    sourceId: "hotel-ds-ein-gedi-official",
    resortFacts: {
      location: "Ein Gedi, north of the main hotel district",
      beach: "Separate journey to an operating beach",
      spa: "Synergy Spa with a Dead Sea water pool",
      agePolicy: "Confirm age rules for the hotel and spa separately",
      children: "Check room layout and the facilities your family needs",
      meals: "Check the offer and outside dining options",
    },
  },
  {
    id: "ds-hi-ein-gedi",
    cityId: "deadsea",
    areaId: "deadsea",
    name: "HI Ein Gedi Hostel",
    style: "Simple hostel stay near the nature reserve",
    summary:
      "An Israel Youth Hostels Association property near Ein Gedi, with private-room options for travelers and groups. A simple accommodation option for travellers planning to explore the Ein Gedi Nature Reserve and surrounding desert.",
    bestFor: "Hikers, independent visitors and groups comparing simpler accommodation.",
    watch:
      "Confirm the room format, reception arrangements, meals and transport to any beach or attraction you intend to visit.",
    sourceId: "hotel-ds-hi-ein-gedi-official",
    resortFacts: {
      location: "Ein Gedi nature-reserve area",
      beach: "Separate journey to an operating beach",
      spa: "No resort spa advertised",
      agePolicy: "Confirm room and group arrangements",
      children: "Private rooms for independent travellers and families",
      meals: "Confirm breakfast and any additional meals",
    },
  },
];

export const tiberiasHotelRecommendations: (HotelRecommendation & {
  resortFacts: ResortHotelFacts;
})[] = [
  {
    id: "tib-u-boutique",
    cityId: "tiberias",
    areaId: "tiberias",
    name: "U Boutique Kinneret",
    style: "Contemporary lakefront boutique hotel",
    summary:
      "A smaller lakefront hotel with a private beach area, seasonal outdoor pool and spa facilities. It combines a resort setting with a boutique format, and accepts families as well as couples.",
    bestFor:
      "Couples who want lake access and a contemporary hotel, or families comparing a smaller upscale stay.",
    watch:
      "Confirm beach and pool operation, your room's actual outlook, spa access and the meal plan. Choose your preferred room view and check which hotel facilities are included in the rate.",
    sourceId: "hotel-tib-u-boutique-official",
    resortFacts: {
      location: "Northern edge of the central waterfront",
      beach: "Private beach area. Confirm seasonal access",
      spa: "Spa facilities. Check access and treatment extras",
      agePolicy: "Families accepted. Check individual spa age limits",
      children: "Seasonal outdoor pool and shallow children's pool",
      meals: "Check the selected room's meal plan",
    },
  },
  {
    id: "tib-galei-kinneret",
    cityId: "tiberias",
    areaId: "tiberias",
    name: "Galei Kinneret",
    style: "Luxury lakeside hotel · guests aged 12+",
    summary:
      "A luxury hotel on the southern waterfront with a private beach, pool and spa. The hotel welcomes guests aged 12 and over.",
    bestFor:
      "Couples and eligible older families prioritizing a lakeside hotel and wellness break.",
    watch:
      "The operator states guests must be 12 or older. Confirm seasonal beach access, spa inclusions, treatments and the exact room category.",
    sourceId: "hotel-tib-galei-kinneret-official",
    resortFacts: {
      location: "Southern waterfront, near the town",
      beach: "Private beach, seasonal operation",
      spa: "Spa and pool. Confirm access inclusions",
      agePolicy: "Hotel guests 12+",
      children: "Minimum guest age: 12",
      meals: "Check meals and dining reservations in the offer",
    },
  },
  {
    id: "tib-scots",
    cityId: "tiberias",
    areaId: "tiberias",
    name: "The Scots Hotel",
    style: "Heritage hotel in restored hospital buildings",
    summary:
      "Historic basalt-stone buildings and gardens on the central waterfront create a distinctive heritage stay. Choose it for the architecture and atmosphere, lakeside gardens do not mean a swimming beach.",
    bestFor:
      "Couples interested in a historic setting, gardens and a central base for exploring Tiberias.",
    watch:
      "The usual guest policy is 16+, with exceptions during holidays and July–August. Contact reservations directly before planning a stay with children, and check seasonal pool operation.",
    sourceId: "hotel-tib-scots-official",
    resortFacts: {
      location: "Central waterfront and historic town",
      beach: "Lakefront gardens, no swimming beach assumed",
      spa: "Spa services and seasonal outdoor pool. Check inclusions",
      agePolicy: "Generally 16+, holiday and July–August exceptions need confirmation",
      children: "Children's stays require checking the date-specific policy",
      meals: "Compare the selected dining package",
    },
  },
  {
    id: "tib-gai-beach",
    cityId: "tiberias",
    areaId: "tiberias",
    name: "Gai Beach Hotel",
    style: "Lakeside family hotel with a water park",
    summary:
      "A southern-shore hotel combining a declared swimming beach with a water park. The operator advertises water-park entry for hotel guests, an appealing feature for families who enjoy slides and time by the water.",
    bestFor: "Families planning to spend substantial time at the hotel, beach and water park.",
    watch:
      "Confirm the current water-park calendar, separate-swimming sessions, slide restrictions and which facilities operate during your stay. Check the water park's seasonal opening dates before booking.",
    sourceId: "hotel-tib-gai-beach-official",
    resortFacts: {
      location: "Southern lakeshore, beyond the central promenade",
      beach: "Declared beach beside the water park. Check operation",
      spa: "Hotel spa. Confirm entry ages and charges",
      agePolicy: "Families accepted, water attractions have separate rules",
      children: "Water park with slides and children's areas, seasonal calendar",
      meals: "Compare the exact breakfast or other board package",
    },
  },
  {
    id: "tib-leonardo-club",
    cityId: "tiberias",
    areaId: "tiberias",
    name: "Leonardo Club Tiberias",
    style: "Central family hotel · check the current board basis",
    summary:
      "A central hotel with children's and teens' clubs, pools and seasonal water slides. Although marketed as all-inclusive, the operator currently posts a notice that it is running on full board instead. Confirm the exact package before booking.",
    bestFor:
      "Families who want on-site activities and meals while staying near the town and promenade.",
    watch:
      "Full-board inclusions for drinks and snacks vary. Confirm the meal basis in writing, pool and slide opening, club ages and your room's occupancy. This is not a private-beach hotel.",
    sourceId: "hotel-tib-leonardo-club-official",
    operatingNotice: {
      message:
        "Operator notice, checked 17 October 2026: the pool is scheduled to close on 25–27 October 2026 for enclosure maintenance. Confirm any change directly before booking those dates.",
      expiresOn: "2026-10-27",
    },
    resortFacts: {
      location: "Central Tiberias, a walk from the promenade",
      beach: "No private beach. Plan swimming separately",
      spa: "Check which wellness facilities are currently available",
      agePolicy: "Families accepted. Confirm slide and club ages",
      children: "Children's and teens' clubs, seasonal water slides",
      meals: "Marketed all-inclusive, but current operator notice says full board. Confirm",
    },
  },
  {
    id: "tib-caesar",
    cityId: "tiberias",
    areaId: "tiberias",
    name: "Caesar Premier Tiberias",
    style: "Full-service hotel by the promenade",
    summary:
      "A central promenade hotel with family facilities, an outdoor pool and a spa with a thermal mineral pool. It suits visitors combining hotel time with walks in town. The thermal pool is for guests aged 18 and over.",
    bestFor:
      "Families and couples seeking a central waterfront base with conventional hotel facilities.",
    watch:
      "The hotel welcomes families, while the thermal mineral pool is reserved for guests aged 18 and over. Check outdoor-pool operation, children's facilities, room layout, meals and parking availability.",
    sourceId: "hotel-tib-caesar-official",
    resortFacts: {
      location: "On the central promenade",
      beach: "Promenade location, no private beach assumed",
      spa: "Spa and thermal mineral pool, mineral pool 18+",
      agePolicy: "Family hotel, thermal mineral pool 18+",
      children: "Outdoor pool, children's playroom and family-room options",
      meals: "Check the selected room and board basis",
    },
  },
  {
    id: "tib-sofia",
    cityId: "tiberias",
    areaId: "tiberias",
    name: "Sofia Hotel Tiberias",
    style: "City hotel with history, spa and lake views",
    summary:
      "A hotel on Palmach Street above the lower waterfront, with a historic setting and spa. Compare it when you want a city base with a lake outlook, allowing for the uphill return from the promenade.",
    bestFor:
      "Couples and city-break visitors who value the hotel's setting and do not need an adjoining beach.",
    watch:
      "Ask which rooms actually face the lake, about the walking route and steps, and which spa facilities your rate includes. The hotel is uphill from the waterfront.",
    sourceId: "hotel-tib-sofia-official",
    resortFacts: {
      location: "Palmach Street, above the lower waterfront",
      beach: "Walk down to the shore, no adjoining swimming beach assumed",
      spa: "Hotel spa. Check access, age limits and treatments",
      agePolicy: "Confirm guest and facility policies for your party",
      children: "Check room occupancy and facilities for your children's ages",
      meals: "Compare the selected dining package",
    },
  },
  {
    id: "tib-emily",
    cityId: "tiberias",
    areaId: "tiberias",
    name: "Emily's Hotel",
    style: "Small hotel near central Tiberias",
    summary:
      "A smaller hotel within walking reach of downtown, useful as a base for time in town and trips around the Galilee. Its operator describes a bed-and-breakfast format, with other meals available by advance arrangement at extra cost.",
    bestFor: "Travellers seeking a small hotel near central Tiberias.",
    watch:
      "Confirm parking availability, the exact room, pool operation if important and the walk to your planned outings. Do not treat proximity to the lake as a private beach.",
    sourceId: "hotel-tib-emily-official",
    resortFacts: {
      location: "Near the southern side of downtown",
      beach: "Near the shore, no private beach assumed",
      spa: "No resort-spa package assumed. Confirm any required facilities",
      agePolicy: "Check room and guest policies for your party",
      children: "Confirm room capacity, no large resort activity program assumed",
      meals: "B&B format, lunch/dinner by advance arrangement at extra cost",
    },
  },
  {
    id: "tib-tiberia",
    cityId: "tiberias",
    areaId: "tiberias",
    name: "Tiberia Hotel",
    style: "Small central hotel in a restored building",
    summary:
      "A smaller central-hotel option in a restored historic building. Compare the total price of your stay with nearby hotels and hostels.",
    bestFor:
      "Independent visitors who need a simple town base and can confirm the room's essential facilities.",
    watch:
      "The primary source is the operator's public profile. Confirm reception and late arrival, bathroom, accessibility, parking and all required facilities directly. A pool or spa is not assumed.",
    sourceId: "hotel-tib-tiberia-official",
    resortFacts: {
      location: "Central Tiberias",
      beach: "Town base. Arrange swimming separately",
      spa: "No spa or pool assumed. Confirm required facilities",
      agePolicy: "Confirm with the property for the selected room",
      children: "Check occupancy and sleeping arrangements directly",
      meals: "Confirm whether any meals are included",
    },
  },
  {
    id: "tib-hostel",
    cityId: "tiberias",
    areaId: "tiberias",
    name: "Tiberias Hostel",
    style: "Independent hostel · private and shared-room options",
    summary:
      "A central hostel between the bus station and waterfront, with a shared kitchen, luggage storage and rooftop space. Choose between private rooms and dormitory beds, and check the bathroom facilities.",
    bestFor:
      "Independent travelers prioritizing a central base, shared facilities and flexible self-catering.",
    watch:
      "Check private versus shared room and bathroom, reception hours and late-arrival arrangements.",
    sourceId: "hotel-tib-hostel-official",
    resortFacts: {
      location: "Central town, between the bus station and lake",
      beach: "Walk to the waterfront, no private beach",
      spa: "Hostel facilities, not a spa resort",
      agePolicy: "Check dorm and private-room policies for your party",
      children: "Private-room capacity and suitability need confirmation",
      meals: "Shared kitchen, do not assume a meal package",
    },
  },
];

export const haifaHotelRecommendations: (HotelRecommendation & {
  resortFacts: ResortHotelFacts;
})[] = [
  {
    id: "haifa-botanica",
    cityId: "haifa",
    areaId: "haifa",
    name: "Hotel Botanica Haifa",
    style: "Design-led luxury hotel · operator lists 16+",
    summary:
      "A contemporary hotel beside the lower Bahá'í Gardens in the German Colony, with a botanical design theme, spa and seasonal rooftop plunge pool. A stylish city hotel for guests aged 16 and over.",
    bestFor: "Couples and eligible older guests seeking design, dining and a German Colony base.",
    watch:
      "Confirm the minimum guest age for your party, your room's outlook and spa inclusions. The rooftop plunge pool is ideal for cooling off and relaxing. Check its seasonal opening hours.",
    sourceId: "hotel-haifa-botanica-official",
    resortFacts: {
      location: "German Colony, beside the lower Bahá'í Gardens",
      beach: "City location, transport needed for a beach day",
      spa: "Spa and seasonal rooftop plunge pool. Confirm inclusions",
      agePolicy: "Operator describes guests aged 16+. Reconfirm eligibility",
      children: "Not a young-family hotel, age-restricted admission",
      meals: "Check breakfast and any other dining inclusions",
    },
  },
  {
    id: "haifa-dan-carmel",
    cityId: "haifa",
    areaId: "haifa",
    name: "Dan Carmel Haifa",
    style: "Classic luxury hotel on Mount Carmel",
    summary:
      "A substantial hilltop hotel by the Louis Promenade, with gardens, an outdoor pool and a separate children's pool. Choose it for its Mount Carmel location, panoramic views and hotel facilities. Allow travel time to Haifa's beaches.",
    bestFor:
      "Couples and families who want an upscale Carmel base and time at the hotel between outings.",
    watch:
      "Room occupancy differs by category. Confirm beds for every child, pool operation, your exact view, meals and paid parking. Some executive rooms and lounge access have additional age restrictions.",
    sourceId: "hotel-haifa-dan-carmel-official",
    resortFacts: {
      location: "Carmel Center, by the Louis Promenade",
      beach: "Hilltop location, separate journey to the shore",
      spa: "Outdoor pool, children's pool and wellness facilities. Check operation",
      agePolicy: "Family hotel, certain room floors and lounge access have separate rules",
      children: "Separate children's pool, selected rooms accommodate families",
      meals: "Compare the specific breakfast or other board offer",
    },
  },
  {
    id: "haifa-schumacher",
    cityId: "haifa",
    areaId: "haifa",
    name: "The Schumacher Hotel",
    style: "Adults-only heritage boutique hotel",
    summary:
      "A preserved Templer building and a newer wing in the German Colony, with design-focused rooms, a garden and rooftop sun terrace. The hotel's own site describes it as adults-only.",
    bestFor:
      "Couples and independent adults prioritizing historic character and a neighborhood hotel.",
    watch:
      "Confirm the precise minimum age, building, room layout and any steps. Check breakfast arrangements, spa treatments and parking availability before booking.",
    sourceId: "hotel-haifa-schumacher-official",
    resortFacts: {
      location: "German Colony, on Lohamei HaGeta'ot Street",
      beach: "German Colony location, with transport to the beach",
      spa: "Treatment room and rooftop sun terrace. Confirm services",
      agePolicy: "Operator's own site says adults-only. Confirm minimum age",
      children: "Adults-only hotel",
      meals: "Check breakfast inclusion and where it is served",
    },
  },
  {
    id: "haifa-colony",
    cityId: "haifa",
    areaId: "haifa",
    name: "The Colony Hotel Haifa",
    style: "Historic boutique hotel on Ben Gurion Boulevard",
    summary:
      "A preserved historic building in the German Colony, directly on Ben Gurion Boulevard below the Bahá'í Gardens. It suits a city stay built around the neighborhood's architecture, cafés and restaurants.",
    bestFor:
      "Couples and city-break visitors who want a heritage hotel on the main German Colony boulevard.",
    watch:
      "Compare room categories, outlook and possible boulevard noise. Confirm accessibility, spa-treatment arrangements, breakfast, room occupancy and parking for the selected offer.",
    sourceId: "hotel-haifa-colony-official",
    resortFacts: {
      location: "Ben Gurion Boulevard, German Colony",
      beach: "Boulevard setting, separate trip to a swimming beach",
      spa: "Rooftop terrace and spa services. Check access and extras",
      agePolicy: "Confirm guest and treatment policies for your party",
      children: "Check the selected room's capacity and beds directly",
      meals: "Check breakfast and any package inclusions",
    },
  },
  {
    id: "haifa-crowne-plaza",
    cityId: "haifa",
    areaId: "haifa",
    name: "Crowne Plaza Haifa",
    style: "Carmel hotel with a heated indoor pool",
    summary:
      "A hotel on Yefe Nof Street near Carmel Center, with a heated indoor pool and health-club facilities. It is a family comparison for visitors who want a hilltop city base and an indoor swimming option.",
    bestFor:
      "Families and couples prioritizing Carmel Center and indoor-pool facilities over immediate beach access.",
    watch:
      "Confirm children's pool-access rules and the exact room or extra-bed arrangement. Check children's meal offers and available activities for your travel dates.",
    sourceId: "hotel-haifa-crowne-plaza-official",
    resortFacts: {
      location: "Yefe Nof Street, near Carmel Center",
      beach: "Hilltop base. Arrange transport to the beach",
      spa: "Heated indoor pool and health club. Check facility ages",
      agePolicy: "Families accepted, minimum check-in age and facility ages differ",
      children: "Indoor pool. Confirm child access and room occupancy",
      meals: "Check the actual rate. Children's dining offers have conditions",
    },
  },
  {
    id: "haifa-leonardo-plaza",
    cityId: "haifa",
    areaId: "haifa",
    name: "Leonardo Plaza Haifa",
    style: "Beachfront hotel with family suites",
    summary:
      "A hotel on Haifa's southern beachfront, with access to the beach from the pool area. The operator lists a pool covered and heated in colder seasons, children's pools and a children's club with a date-dependent schedule.",
    bestFor:
      "Families who want the promenade, beach and swimming facilities to be a central part of the holiday.",
    watch:
      "Confirm the suite layout, balcony or sea view, pool operation and children's club dates. The children's club operates on weekends, holidays and during July and August, according to the hotel.",
    sourceId: "hotel-haifa-leonardo-plaza-official",
    resortFacts: {
      location: "Southern beachfront, by the beach promenade",
      beach: "Beach access from the pool area. Confirm current swimming arrangements",
      spa: "Main pool covered and heated in colder seasons. Confirm operation",
      agePolicy: "Family hotel, pool and club rules need age-specific confirmation",
      children: "Children's pools, club on weekends, holidays and July–August",
      meals: "Compare breakfast and any other board basis in the offer",
    },
  },
  {
    id: "haifa-golden-crown",
    cityId: "haifa",
    areaId: "haifa",
    name: "Golden Crown Haifa",
    style: "Modern lower-city hotel near the German Colony",
    summary:
      "A city hotel on Derech Yafo near the German Colony and lower town, useful for restaurants, business and time around the port district. A convenient base for exploring downtown Haifa and the German Colony.",
    bestFor:
      "Couples, independent visitors and business travelers prioritizing a lower-city location.",
    watch:
      "Confirm your room's outlook, occupancy, breakfast and parking availability. Check the route from the hotel to your railway station, cruise terminal or pickup point.",
    sourceId: "hotel-haifa-golden-crown-official",
    resortFacts: {
      location: "Derech Yafo, near the German Colony and lower city",
      beach: "Near the port and downtown Haifa",
      spa: "Gym advertised, no resort-spa or pool package assumed",
      agePolicy: "Confirm the selected room's guest policy",
      children: "Check room capacity, no children's resort program assumed",
      meals: "Breakfast offered. Verify inclusion in the selected rate",
    },
  },
  {
    id: "haifa-nof",
    cityId: "haifa",
    areaId: "haifa",
    name: "Nof Hotel (Haifa Bay View)",
    style: "Carmel hotel overlooking Haifa Bay",
    summary:
      "Also known as Haifa Bay View, this property is now presented by Nara Hotels as Nof Hotel. Its Mount Carmel location and panoramic bay views make it a convenient base for sightseeing in Haifa.",
    bestFor: "Visitors comparing a Carmel address and bay views with larger full-service hotels.",
    watch:
      "The booking site may retain the Bay View name. Confirm the property at 101 Hanassi Avenue, the room, meals and parking, and ask directly about any leisure facility essential to your stay.",
    sourceId: "hotel-haifa-nof-official",
    resortFacts: {
      location: "101 Hanassi Avenue, Carmel Center",
      beach: "Bay outlook from the hill, separate journey to the beach",
      spa: "Gym advertised. Confirm any other required leisure facilities",
      agePolicy: "Confirm room and facility policies for your party",
      children: "Check the exact room's occupancy and sleeping arrangements",
      meals: "Check breakfast or dining inclusions in the selected rate",
    },
  },
  {
    id: "haifa-port-inn",
    cityId: "haifa",
    areaId: "haifa",
    name: "Port Inn Haifa",
    style: "Downtown guesthouse",
    summary:
      "A smaller downtown accommodation option on Derech Yafo. Compare room prices and facilities with nearby hotels, and check the bathroom and check-in arrangements.",
    bestFor:
      "Independent visitors seeking a lower-city base and willing to verify the room's essential details.",
    watch:
      "Confirm bathroom facilities, room capacity, meals, accessibility and late check-in before booking.",
    sourceId: "hotel-haifa-port-inn-official",
    resortFacts: {
      location: "34 Derech Yafo, lower city",
      beach: "Downtown base. Arrange beach visits separately",
      spa: "No resort-spa or pool facilities assumed",
      agePolicy: "Confirm the chosen room's guest policy directly",
      children: "Confirm capacity and room suitability with the property",
      meals: "Confirm whether any meals or kitchen access are included",
    },
  },
  {
    id: "haifa-loui-talpiot",
    cityId: "haifa",
    areaId: "haifa",
    name: "Loui Talpiot Hotel",
    style: "Market-neighborhood stay with kitchenettes",
    summary:
      "An independent hotel by Talpiot Market in Hadar, with simple rooms, kitchenettes and shared courtyard and rooftop spaces. Its cultural events and market surroundings suit visitors who want the neighborhood to be part of the stay.",
    bestFor:
      "Market and food enthusiasts, independent travelers and guests who value simple self-catering.",
    watch:
      "Confirm the exact kitchenette equipment, beds, steps and arrival procedure. Ask about rooftop events and room noise for your dates, and check the route between Hadar, downtown and the Carmel.",
    sourceId: "hotel-haifa-loui-talpiot-official",
    resortFacts: {
      location: "HaHalutz Street, Talpiot Market / Hadar",
      beach: "Hillside urban neighborhood, separate trip to the shore",
      spa: "Courtyard and rooftop setting, no resort-spa package assumed",
      agePolicy: "Check room occupancy and policies for your party",
      children: "Operator lists family layouts. Confirm the actual beds",
      meals: "Room kitchenettes. Confirm equipment and any meal inclusions",
    },
  },
];

export const eilatHotelRecommendations: (HotelRecommendation & {
  resortFacts: ResortHotelFacts;
})[] = eilatHotelData.map((hotel) => ({
  id: hotel.id,
  cityId: "eilat",
  areaId: hotel.area,
  name: hotel.name,
  style: hotel.style,
  summary: hotel.summary,
  bestFor: hotel.bestFor,
  watch: eilatHotelFacts[hotel.id]!.watch,
  sourceId: `hotel-${hotel.id}-listing`,
  resortFacts: {
    location: hotel.location,
    beach: eilatHotelFacts[hotel.id]!.beach,
    spa: eilatHotelFacts[hotel.id]!.spa,
    agePolicy: eilatHotelFacts[hotel.id]!.agePolicy,
    children: eilatHotelFacts[hotel.id]!.children,
    meals: eilatHotelFacts[hotel.id]!.meals,
  },
}));

export const hotelRecommendations: HotelRecommendation[] = [
  {
    id: "herbert-samuel",
    cityId: "jerusalem",
    areaId: "downtown",
    name: "Herbert Samuel Jerusalem",
    style: "Upscale city hotel",
    summary:
      "An upscale base around Shamai Street and Zion Square, close to Ben Yehuda and Jaffa Road. A good choice for visitors seeking an upscale hotel in the heart of Jerusalem.",
    bestFor: "Couples and first-time visitors who want an upscale Downtown base.",
    watch:
      "Confirm the entrance for your taxi, room orientation and which leisure facilities are included in your selected rate.",
    sourceId: "hotel-herbert-samuel-official",
  },
  {
    id: "arthur",
    cityId: "jerusalem",
    areaId: "downtown",
    name: "Arthur Hotel",
    style: "Boutique hotel",
    summary:
      "An Atlas boutique hotel on Dorot Rishonim Street beside the Ben Yehuda pedestrian area. Its period-inspired design and central setting suit travelers who prefer an intimate property and a neighborhood to explore on foot.",
    bestFor: "Couples and independent visitors who value character and a central walking location.",
    watch:
      "You may need to walk a short distance from the taxi drop-off point to the hotel. Ask about noise, parking arrangements and the specific room category.",
    sourceId: "hotel-arthur-official",
  },
  {
    id: "mamilla",
    cityId: "jerusalem",
    areaId: "mamilla",
    name: "Mamilla Hotel",
    style: "Contemporary luxury",
    summary:
      "A contemporary luxury hotel beside Mamilla Avenue and the approach to Jaffa Gate. Ideal for exploring Jerusalem's Old City while enjoying modern hotel facilities near Jaffa Gate.",
    bestFor: "Couples and short luxury stays focused on Jaffa Gate and the Old City.",
    watch:
      "Book a view category explicitly if it matters. Confirm breakfast, wellness access and any extra charges for the room offer.",
    sourceId: "hotel-mamilla-official",
  },
  {
    id: "king-david",
    cityId: "jerusalem",
    areaId: "mamilla",
    name: "King David Jerusalem",
    style: "Historic landmark luxury",
    summary:
      "Dan Hotels' landmark on King David Street combines a historic grand-hotel atmosphere with an outlook toward the Old City. Choose it for its historic atmosphere, elegant surroundings and views toward the Old City.",
    bestFor:
      "Travelers who enjoy historic hotels, traditional public spaces and a landmark setting.",
    watch:
      "Room outlooks vary. Check the walk from the exact entrance and any seasonal restrictions on the facilities you plan to use.",
    sourceId: "hotel-king-david-official",
  },
  {
    id: "new-imperial",
    cityId: "jerusalem",
    areaId: "old-city",
    name: "New Imperial Hotel",
    style: "Historic hotel by Jaffa Gate",
    summary:
      "A historic property immediately inside Jaffa Gate, convenient for the Christian and Armenian quarters. It offers an Old City base while keeping the route out toward Mamilla more straightforward than a stay deeper in the market lanes.",
    bestFor: "First-time Old City visitors and pilgrims prioritizing Jaffa Gate access.",
    watch:
      "Ask about stairs, the floor of your room and help with luggage. A location near the gate does not guarantee step-free access.",
    sourceId: "hotel-new-imperial-official",
  },
  {
    id: "sephardic-house",
    cityId: "jerusalem",
    areaId: "old-city",
    name: "The Sephardic House",
    style: "Jewish Quarter heritage stay",
    summary:
      "A heritage hotel on Batei Mahase Street in the Jewish Quarter, close to the Hurva Synagogue and routes toward the Western Wall. Compare room categories and locations within the hotel before booking.",
    bestFor:
      "Jewish heritage trips, pilgrimages and visitors spending substantial time in the Jewish Quarter.",
    watch:
      "Confirm your wing, room category, arrival gate and the whole walking route with luggage. The surrounding streets may include steps.",
    sourceId: "hotel-sephardic-house-official",
  },
  {
    id: "bezalel",
    cityId: "jerusalem",
    areaId: "mahane-yehuda",
    name: "Bezalel Hotel",
    style: "Design-focused boutique hotel",
    summary:
      "An Atlas boutique hotel on Mesilat Yesharim Street in Nachlaot, with interiors focused on Israeli art and design. Its position lets you explore both the market and Downtown without choosing a room directly above the market's busiest lanes.",
    bestFor: "Couples and solo travelers who want boutique design and a central neighborhood base.",
    watch:
      "Check the walking route to the market, room orientation and parking arrangements. Being nearby is different from staying inside the market.",
    sourceId: "hotel-bezalel-official",
  },
  {
    id: "market-courtyard",
    cityId: "jerusalem",
    areaId: "mahane-yehuda",
    name: "The Market Courtyard",
    style: "Apartment-style accommodation",
    summary:
      "Furnished apartments and suites around a Jerusalem-stone courtyard on HaCarmel Street, beside the market and Nachlaot. It is an alternative to a conventional hotel for travelers who want an independent base and space to settle in.",
    bestFor: "Longer stays and travelers who prefer an apartment-style setting near the market.",
    watch:
      "Check your apartment's kitchen equipment, accessibility, check-in instructions and cleaning fees. Apartments facing the market may be noisier.",
    sourceId: "hotel-market-courtyard-official",
  },
  {
    id: "american-colony",
    cityId: "jerusalem",
    areaId: "east-jerusalem",
    name: "The American Colony Hotel",
    style: "Historic luxury hotel",
    summary:
      "A historic hotel north of the Old City, known for its distinctive buildings, courtyards and Ottoman-inspired rooms. It offers a more enclosed hotel retreat than the busy commercial streets closer to Damascus Gate.",
    bestFor:
      "Couples and luxury travelers who enjoy heritage buildings and a distinctive hotel atmosphere.",
    watch:
      "Rooms differ between buildings and categories. Check the walk to your intended gate and any seasonal limitations on outdoor facilities.",
    sourceId: "hotel-american-colony-official",
  },
  {
    id: "jerusalem-hotel",
    cityId: "jerusalem",
    areaId: "east-jerusalem",
    name: "Jerusalem Hotel",
    style: "Family-run Palestinian heritage hotel",
    summary:
      "A family-run heritage property on Antar Ben Shaddad Street near Nablus Road and Damascus Gate. Arabesque interiors, antiques and a restaurant rooted in local Palestinian heritage make it a distinctive small-hotel option.",
    bestFor:
      "Independent visitors and pilgrims who value local character and northern Old City access.",
    watch:
      "Compare individual room layouts and accessibility, and ask about restaurant activity if you are sensitive to evening noise.",
    sourceId: "hotel-jerusalem-hotel-official",
  },
  {
    id: "orient",
    cityId: "jerusalem",
    areaId: "german-colony",
    name: "Orient Jerusalem by Isrotel",
    style: "Full-service luxury hotel",
    summary:
      "Isrotel's luxury hotel at the northern end of the German Colony combines a contemporary building with restored heritage buildings. Its location near Emek Refaim and the First Station area suits a hotel-focused stay with neighborhood walks.",
    bestFor: "Couples and families looking for substantial hotel facilities in the German Colony.",
    watch:
      "Confirm the room's building, pool opening dates and children's access. Ask for a current update on surrounding street works and the vehicle entrance.",
    sourceId: "hotel-orient-official",
  },
  {
    id: "rafael-residence",
    cityId: "jerusalem",
    areaId: "german-colony",
    name: "Rafael Residence",
    style: "Suite-style aparthotel in Baka",
    summary:
      "Suites on Bethlehem Road in Baka with separate living space and kitchen facilities described by the property. A convenient option for longer stays in a residential Jerusalem neighborhood.",
    bestFor: "Families and longer visits where living space and preparing some meals matter.",
    watch:
      "Confirm the exact suite layout, kitchen equipment, parking and late check-in arrangements. Plan buses or taxis for some trips to central attractions.",
    sourceId: "hotel-rafael-residence-official",
  },
  {
    id: "tlv-carlton",
    cityId: "telaviv",
    areaId: "telaviv-beachfront",
    name: "Carlton Tel Aviv",
    style: "Luxury hotel by the northern central beaches",
    summary:
      "A substantial seafront hotel near Gordon Beach and the marina, suited to visitors who want the coast to be central to their stay. Choose a sea-facing room if you'd like to enjoy Mediterranean views from your hotel.",
    bestFor: "Couples and visitors seeking a full-service beachfront hotel.",
    watch:
      "Compare full, side and other room outlooks. Confirm breakfast, parking and leisure access for the exact offer.",
    sourceId: "hotel-tlv-carlton-official",
  },
  {
    id: "tlv-embassy",
    cityId: "telaviv",
    areaId: "telaviv-beachfront",
    name: "Embassy Hotel Tel Aviv",
    style: "Retro-inspired boutique hotel near the beach",
    summary:
      "A smaller hotel on Shalom Aleichem Street at HaYarkon, close to the central promenade. Its retro-inspired interiors and location near the sea offer an alternative to a large beachfront resort.",
    bestFor: "Independent travelers who want central beach access and a smaller hotel atmosphere.",
    watch:
      "Check the room's outlook and size. Check available room views and hotel facilities before booking.",
    sourceId: "hotel-tlv-embassy-official",
  },
  {
    id: "tlv-backstage",
    cityId: "telaviv",
    areaId: "telaviv-dizengoff",
    name: "Backstage Hotel",
    style: "Theater-inspired boutique hotel",
    summary:
      "An Atlas boutique hotel in the former Ohel Theater on Beilinson Street near Dizengoff Square. Theater-inspired interiors give the property a distinctive identity, with central cafés and walking routes close by.",
    bestFor:
      "Couples and city-break visitors who enjoy design, historic buildings and exploring on foot.",
    watch:
      "Ask about room orientation and any rooftop or restaurant activity. Check breakfast and access to shared spaces against your chosen rate.",
    sourceId: "hotel-tlv-backstage-official",
  },
  {
    id: "tlv-cinema",
    cityId: "telaviv",
    areaId: "telaviv-dizengoff",
    name: "Cinema Hotel",
    style: "Historic cinema building on Dizengoff Square",
    summary:
      "An Atlas hotel in the former Esther cinema beside Dizengoff Square. Film memorabilia and the building's historic architecture create a distinctive hotel experience in the heart of Tel Aviv.",
    bestFor:
      "Architecture and film enthusiasts, and first-time visitors seeking a recognizable central location.",
    watch:
      "Check the room's size, outlook and noise exposure. Confirm where a taxi can stop and any rooftop opening arrangements.",
    sourceId: "hotel-tlv-cinema-official",
  },
  {
    id: "tlv-port-tower",
    cityId: "telaviv",
    areaId: "telaviv-old-north",
    name: "Port Tower by Isrotel Design",
    style: "Contemporary tower hotel near Tel Aviv Port",
    summary:
      "Isrotel's modern hotel at the northern end of HaYarkon Street offers easy access to the port and northern waterfront.",
    bestFor: "Visitors focused on the port, northern coast and a contemporary hotel setting.",
    watch:
      "Check your room's view and the walking distance to your preferred beach. Confirm any pool, meal and parking conditions for your dates.",
    sourceId: "hotel-tlv-port-tower-official",
  },
  {
    id: "tlv-melody",
    cityId: "telaviv",
    areaId: "telaviv-old-north",
    name: "Melody Hotel",
    style: "Boutique hotel near Independence Park",
    summary:
      "An Atlas boutique property on HaYarkon Street beside the Independence Park area. It suits a stay that combines the northern beaches with neighborhood streets, south of the port itself and closer to central Tel Aviv than a port-side address.",
    bestFor:
      "Couples and independent visitors who prefer a smaller property near the park and coast.",
    watch:
      "Map the route to your preferred beach, and confirm the room outlook, breakfast and parking arrangements.",
    sourceId: "hotel-tlv-melody-official",
  },
  {
    id: "tlv-elkonin",
    cityId: "telaviv",
    areaId: "telaviv-neve-tzedek",
    name: "Elkonin Tel Aviv – MGallery",
    style: "Restored heritage hotel near Neve Tzedek",
    summary:
      "A restored historic hotel on Lilienblum Street, on the eastern approach to Neve Tzedek and near the southern end of Rothschild. It combines a heritage building with a contemporary hotel setting near Shabazi's residential lanes.",
    bestFor:
      "Couples seeking an upscale heritage stay with access to both Neve Tzedek and the southern center.",
    watch:
      "Confirm your room's building and outlook, and check any spa, pool, breakfast or restaurant arrangements for the dates you book.",
    sourceId: "hotel-tlv-elkonin-official",
  },
  {
    id: "tlv-ruby",
    cityId: "telaviv",
    areaId: "telaviv-neve-tzedek",
    name: "Ruby",
    style: "Small independent stay near Neve Tzedek",
    summary:
      "A small, intimate property in the Yehuda HaLevi area near Neve Tzedek, suited to independent travellers. Its position connects the historic neighborhood with the streets around lower Rothschild.",
    bestFor:
      "Independent travelers who enjoy a smaller property and exploring nearby cafés and neighborhoods.",
    watch:
      "Check the current arrival process, staff availability, shared facilities and your room layout. Confirm the exact entrance before a late arrival.",
    sourceId: "hotel-tlv-ruby-official",
  },
  {
    id: "tlv-the-jaffa",
    cityId: "telaviv",
    areaId: "telaviv-jaffa",
    name: "The Jaffa (Fattal Limited Edition)",
    style: "Luxury heritage hotel in Old Jaffa",
    summary:
      "A landmark hotel on Louis Pasteur Street in Old Jaffa, combining a restored historic building with a contemporary addition. The current Fattal Limited Edition property suits a trip where the hotel and Jaffa's historic setting are central to the experience.",
    bestFor: "Luxury travelers and couples who want a distinctive Old Jaffa base.",
    watch:
      "Confirm the current property name, building, room category and included services. Ask about the accessible route and any seasonal leisure arrangements.",
    sourceId: "hotel-tlv-the-jaffa-official",
  },
  {
    id: "tlv-market-house",
    cityId: "telaviv",
    areaId: "telaviv-jaffa",
    name: "Market House Hotel",
    style: "Boutique hotel by Jaffa's flea market",
    summary:
      "An Atlas boutique hotel on Beit Eshel Street near the Clock Tower and flea market. Its market-inspired design and street setting suit visitors who want Jaffa's cafés, shops and evening restaurants close to their accommodation.",
    bestFor: "Couples and independent visitors who value a lively market-side location.",
    watch:
      "Ask about evening noise and your room's outlook. A balcony or sea view should be explicitly included in the category you choose.",
    sourceId: "hotel-tlv-market-house-official",
  },
  {
    id: "tlv-albi-florentin",
    cityId: "telaviv",
    areaId: "telaviv-florentin",
    name: "Albi Florentin",
    style: "Small hotel with digital self check-in",
    summary:
      "A small hotel in Florentin offering digital self check-in. Consider it for a more independent neighbourhood stay. Check the staffing and services you need.",
    bestFor: "Independent travellers who prefer a small hotel with self check-in.",
    watch:
      "Obtain check-in instructions before arrival and confirm support availability, luggage storage and the room's noise exposure.",
    sourceId: "hotel-tlv-albi-florentin-official",
  },
  {
    id: "tlv-florentin-house",
    cityId: "telaviv",
    areaId: "telaviv-florentin",
    name: "Florentin House by HOMY",
    style: "Neighborhood stay on Florentin Street",
    summary:
      "A small-property option on Florentin Street listed by HOMY, placing you within the neighborhood's everyday café and nightlife setting. Check the current room descriptions and accommodation format.",
    bestFor: "Independent visitors who want Florentin itself as their base for the southern city.",
    watch:
      "Confirm the exact room or unit, private facilities, check-in process and sound insulation. Check the property's current room descriptions before booking.",
    sourceId: "hotel-tlv-florentin-house-official",
  },
  {
    id: "tlv-poli-house",
    cityId: "telaviv",
    areaId: "telaviv-kerem",
    name: "Poli House by AFI Hotels",
    style: "Design hotel by the Carmel Market district",
    summary:
      "An AFI design hotel by the Allenby and Nachalat Binyamin market-side streets. It offers access to Carmel Market and the Yemenite Quarter, while its busier edge location differs from a room within the quarter's small residential lanes.",
    bestFor:
      "Couples and city-break visitors who want design and nearby market food and nightlife.",
    watch:
      "Some room categories are compact. Check room size, balcony availability, noise levels and access to rooftop facilities.",
    sourceId: "hotel-tlv-poli-house-official",
  },
  {
    id: "tlv-assemblage",
    cityId: "telaviv",
    areaId: "telaviv-kerem",
    name: "Assemblage Boutique",
    style: "Historic boutique stay on the quarter's northern edge",
    summary:
      "A small property in a preserved building at 48 Allenby Street, near the northern edge of Kerem HaTeimanim. Its rooms, studios and suites offer different layouts, with access toward both the beach and Carmel Market from a busy central street.",
    bestFor:
      "Couples and independent visitors who enjoy historic buildings and a central market-and-beach base.",
    watch:
      "The operator states that the building has no lift. Check the stairs, self check-in arrangements, room layout and whether your room faces the street or courtyard.",
    sourceId: "hotel-tlv-assemblage-official",
  },
  {
    id: "tlv-the-norman",
    cityId: "telaviv",
    areaId: "telaviv-rothschild",
    name: "The Norman Tel Aviv",
    style: "Luxury heritage hotel off Rothschild",
    summary:
      "A luxury hotel in restored historic buildings on Nachmani Street, a short walk from Rothschild Boulevard. The historic setting suits visitors who want a distinctive hotel alongside access to the central city's restaurants and architecture.",
    bestFor: "Couples and luxury city stays where the property itself is part of the trip.",
    watch:
      "Check your room's location, breakfast, access to leisure facilities and any additional charges.",
    sourceId: "hotel-tlv-the-norman-official",
  },
  {
    id: "tlv-65-rothschild",
    cityId: "telaviv",
    areaId: "telaviv-rothschild",
    name: "65 Hotel Rothschild",
    style: "Boutique hotel directly on Rothschild Boulevard",
    summary:
      "An Atlas boutique hotel at 65 Rothschild Boulevard, with the tree-lined promenade immediately outside. It is a direct-on-the-boulevard alternative to nearby heritage hotels on side streets, with the cafés and architecture of the central district close by.",
    bestFor:
      "Visitors who want Rothschild as their daily walking route and a boutique city-hotel format.",
    watch:
      "Ask about your room's outlook, traffic or venue noise, breakfast inclusion and parking availability for your dates.",
    sourceId: "hotel-tlv-65-rothschild-official",
  },
  ...deadSeaHotelRecommendations,
  ...tiberiasHotelRecommendations,
  ...haifaHotelRecommendations,
  ...eilatHotelRecommendations,
];

export const hotelsForArea = (areaId: string, cityId?: HotelRecommendation["cityId"]) =>
  [...hotelRecommendations, ...neighborhoodHotelAdditions].filter(
    (hotel) => hotel.areaId === areaId && (!cityId || hotel.cityId === cityId),
  );

export const tlvToJerusalem: RouteRecord = {
  id: "tlv-jerusalem",
  path: "/airport-transfers/jerusalem/",
  origin: { code: "TLV", name: "Ben Gurion Airport" },
  destination: { name: "Jerusalem" },
  status: "published",
};

const commonConfirm = [
  "Final total price and payment",
  "Vehicle size for your passengers and luggage",
  "Meeting point and included waiting time",
  "Child seats",
  "Cancellation and flight-delay policy",
];

const jerusalemStartingFare = airportFares.jerusalem;

export const offers: Offer[] = [
  {
    id: "offer-moshe-tlv-jlm",
    productId: "moshe-private-transfer-tlv-jlm",
    routeId: "tlv-jerusalem",
    mode: "provider_inquiry",
    category: "prebooked",
    operatorId: "moshe-barak",
    label: "Moshe Barak",
    typeLabel: "Local operator",
    summary:
      "Private pre-booked transfer from a local driver business. Quote-based, with a published weekday starting rate.",
    priceLabel: `From ILS ${jerusalemStartingFare}`,
    price: {
      kind: "published_starting_rate",
      currency: "ILS",
      amount: jerusalemStartingFare,
      basis: "per_vehicle",
      maxPartySize: 4,
      conditions:
        "Published weekday starting fare for up to 4 passengers. Extra charges may apply for night, weekend or holiday trips. Contact me in advance for a personalized quote.",
      sourceId: "moshe-airport-transfers",
    },
    maxPassengersKnown: 4,
    ctaLabel: "Request a quote",
    url: "/airport-transfers/jerusalem/#request-quote",
    isAffiliate: false,
    isInformational: false,
    confirmOnOffer: commonConfirm,
    sourceIds: ["moshe-airport-transfers"],
  },
  {
    id: "offer-intui-tlv-jlm",
    productId: "intui-transfer-search-tlv",
    routeId: "tlv-jerusalem",
    mode: "provider_redirect",
    category: "prebooked",
    partnerId: "intui",
    label: "Intui.travel",
    typeLabel: "Transfer booking platform",
    summary:
      "Online platform listing airport transfers from Ben Gurion, with Jerusalem as a destination. Prices shown on the platform for your date.",
    priceLabel: "Check current price",
    maxPassengersKnown: null,
    ctaLabel: "Check current price",
    url: "https://en.intui.travel/tel-aviv-ben-gurion-international-airport-transfer/",
    isAffiliate: false,
    isInformational: false,
    confirmOnOffer: commonConfirm,
    sourceIds: ["intui-airport"],
  },
  {
    id: "offer-gettransfer-tlv-jlm",
    productId: "gettransfer-search",
    routeId: "tlv-jerusalem",
    mode: "provider_redirect",
    category: "prebooked",
    partnerId: "gettransfer",
    label: "GetTransfer.com",
    typeLabel: "Transfer booking platform",
    summary:
      "Transfer marketplace. Enter Ben Gurion Airport and your Jerusalem address on their site to see whether offers are available.",
    priceLabel: "Check availability",
    maxPassengersKnown: null,
    ctaLabel: "Check availability",
    url: "https://gettransfer.com/en",
    isAffiliate: false,
    isInformational: false,
    confirmOnOffer: commonConfirm,
    sourceIds: ["gettransfer-home"],
  },
  {
    id: "info-gett-airport",
    productId: "authorized-airport-taxi",
    routeId: "tlv-jerusalem",
    mode: "official_info",
    category: "on_arrival",
    partnerId: "gett",
    label: "Authorized airport taxi (Gett)",
    typeLabel: "On-arrival taxi · information",
    summary:
      "Licensed taxis wait at the official airport ranks around the clock. No pre-booking; fare is metered. Gett explains how to order on arrival.",
    priceLabel: "Metered fare",
    maxPassengersKnown: null,
    ctaLabel: "View official taxi instructions",
    url: "https://www.gett.com/il/airport-en/",
    isAffiliate: false,
    isInformational: true,
    confirmOnOffer: ["Vehicle size for larger groups", "Payment method", "Luggage space"],
    sourceIds: ["gett-airport", "iaa-directions"],
  },
];

/** Public source links must lead to independent external websites.
 * The owner's own fare and editorial observations have no outbound source URL.
 */
export const sources: SourceReference[] = sourceCatalog.filter(
  (source) => Boolean(source.url) && !isPublisherUrl(source.url),
);

// Internal first-party notes remain available for verification of dated fares,
// but never become public citations.
export const getSource = (id: string) => sourceCatalog.find((s) => s.id === id)!;
export const publicSources = (ids: string[]) =>
  [...new Set(ids)]
    .map(getSource)
    .filter(
      (source): source is SourceReference => Boolean(source?.url) && !isPublisherUrl(source.url),
    );

export const routeFaqs: { q: string; a: string }[] = [
  {
    q: "Should I pre-book or take a taxi on arrival?",
    a: "Pre-booking suits late-night arrivals, families with child seats, larger groups and anyone who wants a named meeting point and agreed price before landing. The licensed airport taxi rank operates around the clock with metered fares, so it is a reasonable choice for small parties with flexible plans.",
  },
  {
    q: `Is ILS ${jerusalemStartingFare} the price I will pay?`,
    a: `No. ILS ${jerusalemStartingFare} is my published weekday starting rate for up to four passengers. Extra charges may apply for night, weekend or holiday trips. I'll confirm the final amount in a personal quote. Other providers set their own prices on their sites.`,
  },
  {
    q: "What happens if my flight is delayed?",
    a: "Policies differ by provider. Before paying, check whether the offer tracks your flight, how much free waiting is included and what happens if you land much later. Keep your confirmation and the provider's contact number handy.",
  },
  {
    q: "Where do I meet a pre-booked driver?",
    a: "Follow the meeting point in your own booking confirmation. It may differ from the public taxi rank, which the Israel Airports Authority lists at Terminal 3, ground floor, Exit 03.",
  },
  {
    q: "We are more than four people with lots of luggage. What should I book?",
    a: "Send me your passenger count, number of suitcases and details of any large items such as strollers or golf bags. I'll confirm a suitable vehicle for your group and luggage.",
  },
  {
    q: "Can I travel on Shabbat or holidays?",
    a: "Check Israel Railways' timetable for your travel date. For a transfer or taxi, confirm the provider's availability and any night, weekend or holiday charges for your arrival time.",
  },
  {
    q: "Is there a train instead?",
    a: "Yes, Israel Railways serves the airport and Jerusalem. Check train times and fares on the Israel Railways website, and plan the journey from the station to your hotel.",
  },
];

/* ------------------------------------------------------------------ */
/* Generic provider referrals for hotels, tours, attractions, tickets,  */
/* car rental and additional transfer routes.                           */
/* ------------------------------------------------------------------ */

export type Relationship =
  "publisher_operator" | "independent_operator" | "booking_platform" | "official";

export interface ProviderLink {
  id: string;
  pageIds: string[];
  providerName: string;
  relationship: Relationship;
  operatorId?: string;
  partnerId?: string;
  mode: Exclude<BookingMode, "live_quote">; // live quotes require a configured API (none yet)
  title: string;
  summary: string;
  ctaLabel: string;
  url: string;
  isAffiliate: boolean;
  /** Shown when the traveler must re-enter details on the provider's site. */
  reentryNote?: string;
  confirm: string[];
  sourceId?: string;
}

const moshe = {
  providerName: "Moshe Barak",
  relationship: "publisher_operator" as const,
  operatorId: "moshe-barak",
};

export const providerLinks: ProviderLink[] = [
  {
    id: "shabbat-israel-day-trips-gyg",
    pageIds: ["guide-shabbat-israel"],
    providerName: "GetYourGuide",
    partnerId: "getyourguide",
    relationship: "booking_platform",
    mode: "provider_redirect",
    title: "Day Trips in Israel",
    summary: "Compare departure cities, dates and tours with transportation.",
    ctaLabel: "Search Day Trips on GetYourGuide",
    url:
      affiliateConfig["shabbat-israel-day-trips-gyg"]?.trackingUrl ??
      "https://www.getyourguide.com/israel-l169033/day-trips-tc172/",
    isAffiliate: Boolean(affiliateConfig["shabbat-israel-day-trips-gyg"]?.trackingUrl),
    confirm: ["Travel date and pickup location", "Included transport and operating hours"],
  },
  {
    id: "shabbat-israel-day-trips-viator",
    pageIds: ["guide-shabbat-israel"],
    providerName: "Viator",
    partnerId: "viator",
    relationship: "booking_platform",
    mode: "provider_redirect",
    title: "Day Trips in Israel",
    summary: "Compare departure cities, dates and tours with transportation.",
    ctaLabel: "Search Day Trips on Viator",
    url:
      affiliateConfig["shabbat-israel-day-trips-viator"]?.trackingUrl ??
      "https://www.viator.com/Israel-tours/Day-Trips-and-Excursions/d919-g5",
    isAffiliate: Boolean(affiliateConfig["shabbat-israel-day-trips-viator"]?.trackingUrl),
    confirm: ["Travel date and pickup location", "Included transport and operating hours"],
  },
  ...tourBookingOffers.map((offer): ProviderLink => {
    const product = tourProducts.find((tour) => tour.id === offer.productId)!;
    const partner = partners.find((partner) => partner.id === offer.partnerId)!;
    const trackingUrl = affiliateConfig[offer.id]?.trackingUrl;
    return {
      id: offer.id,
      pageIds: ["tour-catalog"],
      providerName: partner.name,
      relationship: "booking_platform",
      operatorId: product.operatorId,
      partnerId: partner.id,
      mode: "provider_redirect",
      title: product.title,
      summary: product.summary,
      ctaLabel: `View on ${partner.name}`,
      url: trackingUrl || offer.publicUrl,
      isAffiliate: Boolean(trackingUrl),
      sourceId: offer.id,
      confirm: [
        "Travel date and departure option",
        "Meeting point and return location",
        "Guiding, language and inclusions",
        "Total price and cancellation terms",
      ],
    };
  }),
  ...shoreTourProducts.map((product): ProviderLink => {
    const operator = operators.find((item) => item.id === product.operatorId)!;
    const partner = partners.find((item) => item.id === product.partnerId);
    const trackingUrl = affiliateConfig[product.id]?.trackingUrl;
    return {
      id: product.id,
      pageIds: product.portIds.map((id) => shorePorts[id].pageId),
      providerName: partner?.name || operator.name,
      relationship: partner ? "booking_platform" : "independent_operator",
      operatorId: operator.id,
      ...(partner ? { partnerId: partner.id } : {}),
      mode: "provider_redirect",
      title: product.title,
      summary: product.summary,
      ctaLabel: `View on ${partner?.name || operator.name}`,
      url: trackingUrl || product.publicUrl,
      isAffiliate: Boolean(trackingUrl),
      sourceId: product.id,
      reentryNote:
        "Enter your cruise date and number of passengers on the booking site. Confirm the port and return arrangements before booking.",
      confirm: [
        "Cruise date and hours in port",
        "Exact port meeting point",
        "Guide, group format and inclusions",
        "Site access and admission fees",
        "Return arrangements and cancellation terms",
      ],
    };
  }),
  ...(
    [
      ["airalo", "Airalo", "Compare data allowances, validity periods and included services."],
      [
        "saily",
        "Saily",
        "Compare data plans, optional calls and SMS, and the country of any included phone number.",
      ],
      [
        "yesim",
        "Yesim",
        "Compare fixed data with unlimited packages and read the fair-use speed conditions.",
      ],
      [
        "gigsky",
        "GigSky",
        "Choose Israel in the app or site; check country coverage if considering a regional or wider-travel package.",
      ],
      [
        "drimsim",
        "Drimsim",
        "Compare pay-as-you-use data costs and setup terms with a fixed-data travel package.",
      ],
    ] as const
  ).map(([partnerId, providerName, summary]): ProviderLink => {
    const id = `esim-${partnerId}`;
    const trackingUrl = affiliateConfig[id]?.trackingUrl;
    return {
      id,
      pageIds: ["guide-esim"],
      providerName,
      relationship: "booking_platform",
      partnerId,
      mode: "provider_redirect",
      title: `${providerName} for Israel`,
      summary,
      ctaLabel: `Check plans on ${providerName}`,
      url:
        trackingUrl ||
        travelGuideSources.find((source) => source.id === `guide-esim-${partnerId}`)!.url,
      isAffiliate: Boolean(trackingUrl),
      sourceId: `guide-esim-${partnerId}`,
      confirm: [
        "Exact device compatibility",
        "Country coverage and activation",
        "Data and validity",
        "Hotspot and fair-use rules",
        "Final price and refund terms",
      ],
      reentryNote:
        "Choose your preferred plan and check the latest prices and terms on the provider's website.",
    };
  }),
  ...(
    [
      [
        "kiwitaxi",
        "Kiwitaxi",
        "kiwitaxi-airport",
        "Choose your destination and vehicle on Kiwitaxi's Ben Gurion Airport page.",
      ],
      [
        "welcome",
        "Welcome Pickups",
        "welcome-telaviv",
        "Start from Welcome's Tel Aviv page and enter your airport pickup and exact drop-off.",
      ],
      [
        "intui",
        "Intui.travel",
        "intui-airport",
        "Search from Ben Gurion Airport to your destination, with dates and party details.",
      ],
      [
        "gettransfer",
        "GetTransfer.com",
        "gettransfer-telaviv",
        "Open the Tel Aviv transfer page, then enter Ben Gurion Airport and your destination.",
      ],
    ] as const
  ).map(([partnerId, providerName, sourceId, summary]): ProviderLink => {
    const id = `airport-${partnerId}`;
    const trackingUrl = affiliateConfig[id]?.trackingUrl;
    return {
      id,
      pageIds: [
        "airport-private-transfers",
        ...airportTransferRoutes.map((route) => `airport-route-${route.id}`),
      ],
      providerName,
      relationship: "booking_platform",
      partnerId,
      mode: "provider_redirect",
      title: `${providerName} airport transfers`,
      summary,
      ctaLabel: `Check transfers on ${providerName}`,
      url: trackingUrl || sources.find((source) => source.id === sourceId)!.url,
      isAffiliate: Boolean(trackingUrl),
      reentryNote:
        "Enter your airport pickup, destination, travel date, passenger count and luggage details.",
      confirm: [
        "Route and pickup time",
        "Vehicle and luggage allowance",
        "Total price and waiting policy",
        "Cancellation terms",
      ],
      sourceId,
    };
  }),
  ...[...hotelRecommendations, ...neighborhoodHotelAdditions].map((hotel): ProviderLink => {
    const id = `hotel-${hotel.id}-expedia`;
    const trackingUrl = affiliateConfig[id]?.trackingUrl;
    const officialUrl = sources.find((source) => source.id === hotel.sourceId)!.url;
    const isUntrackedExpedia = neighborhoodHotelAdditions.some(
      (addition) => addition.id === hotel.id,
    );
    return {
      id,
      pageIds: [
        hotel.cityId === "deadsea" ||
        hotel.cityId === "tiberias" ||
        hotel.cityId === "haifa" ||
        hotel.cityId === "eilat"
          ? `stay-${hotel.cityId}`
          : `stay-area-${hotel.areaId}`,
      ],
      providerName: trackingUrl || isUntrackedExpedia ? "Expedia" : hotel.name,
      relationship: trackingUrl || isUntrackedExpedia ? "booking_platform" : "official",
      ...(trackingUrl || isUntrackedExpedia ? { partnerId: "expedia" } : {}),
      mode: "provider_redirect",
      title: hotel.name,
      summary: hotel.summary,
      ctaLabel: HOTEL_BOOKING_LABEL,
      url: trackingUrl || officialUrl,
      isAffiliate: Boolean(trackingUrl),
      sourceId: hotel.sourceId,
      confirm: [
        "Property name and location",
        "Dates and room category",
        "Total including taxes and fees",
        "Cancellation deadline",
      ],
    };
  }),
  ...(
    [
      [
        "hotels-deadsea-expedia",
        "stay-deadsea-browse",
        "Dead Sea hotels in Israel",
        "owner-hotels-deadsea",
      ],
      [
        "category-deadsea-luxury-expedia",
        "stay-deadsea-luxury-browse",
        "luxury hotels on Israel's Dead Sea shore",
        "owner-hotels-deadsea",
      ],
      [
        "category-deadsea-spa-expedia",
        "stay-deadsea-spa-browse",
        "Dead Sea spa hotels in Israel",
        "owner-hotels-deadsea",
      ],
      [
        "category-deadsea-family-expedia",
        "stay-deadsea-family-browse",
        "Dead Sea family hotels in Israel",
        "owner-hotels-deadsea",
      ],
      [
        "category-deadsea-value-expedia",
        "stay-deadsea-value-browse",
        "value stays in the Dead Sea region",
        "owner-hotels-deadsea",
      ],
      [
        "category-deadsea-ein-gedi-expedia",
        "stay-deadsea-ein-gedi-browse",
        "places to stay near Ein Gedi",
        "owner-hotels-deadsea",
      ],
      ["hotels-eilat-expedia", "stay-eilat-browse", "Eilat hotels", "eilat-hotels-listings"],
      [
        "category-eilat-family-expedia",
        "stay-eilat-family-browse",
        "family-friendly hotels in Eilat",
        "eilat-hotels-listings",
      ],
      [
        "category-eilat-luxury-expedia",
        "stay-eilat-luxury-browse",
        "luxury hotels in Eilat",
        "eilat-hotels-listings",
      ],
      [
        "category-eilat-all-inclusive-expedia",
        "stay-eilat-all-inclusive-browse",
        "all-inclusive hotels in Eilat",
        "eilat-hotels-listings",
      ],
      ["hotels-haifa-expedia", "stay-haifa-browse", "Haifa hotels", "owner-hotels-haifa"],
      [
        "category-haifa-luxury-expedia",
        "stay-haifa-luxury-browse",
        "luxury hotels in Haifa",
        "owner-hotels-haifa",
      ],
      [
        "category-haifa-boutique-expedia",
        "stay-haifa-boutique-browse",
        "boutique hotels in Haifa",
        "owner-hotels-haifa",
      ],
      [
        "category-haifa-family-expedia",
        "stay-haifa-family-browse",
        "family-friendly hotels in Haifa",
        "owner-hotels-haifa",
      ],
      [
        "category-haifa-mid-range-expedia",
        "stay-haifa-mid-range-browse",
        "city hotels in Haifa",
        "owner-hotels-haifa",
      ],
      [
        "category-haifa-budget-expedia",
        "stay-haifa-budget-browse",
        "affordable places to stay in Haifa",
        "owner-hotels-haifa",
      ],
      [
        "hotels-tiberias-expedia",
        "stay-tiberias-browse",
        "Tiberias hotels",
        "owner-hotels-tiberias",
      ],
      [
        "category-tiberias-luxury-expedia",
        "stay-tiberias-luxury-browse",
        "Tiberias luxury hotels",
        "owner-hotels-tiberias",
      ],
      [
        "category-tiberias-family-expedia",
        "stay-tiberias-family-browse",
        "Tiberias family hotels",
        "owner-hotels-tiberias",
      ],
      [
        "category-tiberias-central-expedia",
        "stay-tiberias-central-browse",
        "central Tiberias hotels",
        "owner-hotels-tiberias",
      ],
      [
        "category-tiberias-budget-expedia",
        "stay-tiberias-budget-browse",
        "budget stays in Tiberias",
        "owner-hotels-tiberias",
      ],
    ] as const
  ).map(([id, pageId, name, sourceId]): ProviderLink => ({
    id,
    pageIds: [pageId],
    providerName: "Expedia",
    relationship: "booking_platform",
    partnerId: "expedia",
    mode: "provider_redirect",
    title: `Browse more ${name}`,
    summary:
      "Explore other properties for your dates. Check the map, country and exact accommodation type before choosing a room.",
    ctaLabel: "Browse more stays",
    url: affiliateConfig[id]?.trackingUrl || "https://www.expedia.com/",
    isAffiliate: Boolean(affiliateConfig[id]?.trackingUrl),
    sourceId,
    reentryNote:
      "Enter dates, adults and the ages of all children on Expedia. No trip details are passed from this page.",
    confirm: [
      "Israeli location and exact property",
      "Room occupancy and guest ages",
      "Meal and spa inclusions",
      "Total price and cancellation terms",
    ],
  })),
  ...(
    [
      ["jerusalem", "Jerusalem", "jerusalem"],
      ["downtown", "Downtown Jerusalem", "jerusalem"],
      ["mamilla", "Mamilla & King David Street", "jerusalem"],
      ["old-city", "Jerusalem's Old City", "jerusalem"],
      ["mahane-yehuda", "Mahane Yehuda & Nachlaot", "jerusalem"],
      ["east-jerusalem", "East Jerusalem", "jerusalem"],
      ["german-colony", "German Colony & Baka", "jerusalem"],
      ["telaviv", "Tel Aviv", "telaviv"],
      ["telaviv-beachfront", "Tel Aviv Beachfront", "telaviv"],
      ["telaviv-dizengoff", "Dizengoff & City Center", "telaviv"],
      ["telaviv-old-north", "Old North & Tel Aviv Port", "telaviv"],
      ["telaviv-neve-tzedek", "Neve Tzedek & Surroundings", "telaviv"],
      ["telaviv-jaffa", "Jaffa", "telaviv"],
      ["telaviv-florentin", "Florentin", "telaviv"],
      ["telaviv-kerem", "Kerem HaTeimanim & Carmel Market", "telaviv"],
      ["telaviv-rothschild", "Rothschild Boulevard", "telaviv"],
    ] as const
  ).map(([areaId, name, cityId]): ProviderLink => {
    const cityWide = areaId === cityId;
    const id = cityWide ? `hotels-${cityId}-expedia` : `area-${areaId}-expedia`;
    const trackingUrl = affiliateConfig[id]?.trackingUrl;
    return {
      id,
      pageIds: [cityWide ? `stay-${cityId}` : `stay-area-${areaId}-browse`],
      providerName: "Expedia",
      relationship: "booking_platform",
      partnerId: "expedia",
      mode: "provider_redirect",
      title: `Browse more places to stay in ${name}`,
      summary:
        "Compare other accommodation options for your dates. Check the map on Expedia to confirm the property is in your preferred area.",
      ctaLabel: "Browse more hotels",
      url: trackingUrl || "https://www.expedia.com/",
      isAffiliate: Boolean(trackingUrl),
      sourceId: `owner-stay-${cityId}`,
      reentryNote:
        "Enter your dates and guests on Expedia, then confirm the property and room before booking.",
      confirm: [
        "Exact neighborhood and map location",
        "Total including taxes and fees",
        "Room type",
        "Cancellation conditions",
      ],
    };
  }),
  // The Tel Aviv route keeps its inquiry flow; starting rates are listed on the airport hub.
  {
    id: "tlv-ta-moshe",
    pageIds: ["tlv-telaviv"],
    ...moshe,
    mode: "provider_inquiry",
    title: "Private pre-booked transfer",
    summary:
      "Local driver business. Ask for a quote for your Tel Aviv or Jaffa address, party size and arrival time.",
    ctaLabel: "Request a quote",
    url: "/airport-transfers/tel-aviv/#request-quote",
    isAffiliate: false,
    reentryNote:
      "Your details are not passed on. Include flight time, passengers, luggage and address in your request.",
    confirm: [
      "Final price and any extra charges",
      "Vehicle size",
      "Meeting point and waiting time",
      "Child seats",
    ],
    sourceId: "moshe-airport-transfers",
  },
  {
    id: "tlv-ta-intui",
    pageIds: ["tlv-telaviv"],
    providerName: "Intui.travel",
    relationship: "booking_platform",
    partnerId: "intui",
    mode: "provider_redirect",
    title: "Transfer booking platform",
    summary:
      "Ben Gurion airport transfer page. Choose Tel Aviv as your destination on their site to see current options.",
    ctaLabel: "Check prices on Intui.travel",
    url: "https://en.intui.travel/tel-aviv-ben-gurion-international-airport-transfer/",
    isAffiliate: false,
    reentryNote: "Enter your date, address and party on Intui.travel.",
    confirm: ["Final total", "Vehicle class", "Cancellation and delay policy"],
    sourceId: "intui-airport",
  },
  {
    id: "tlv-ta-gettransfer",
    pageIds: ["tlv-telaviv"],
    providerName: "GetTransfer.com",
    relationship: "booking_platform",
    partnerId: "gettransfer",
    mode: "provider_redirect",
    title: "Transfer marketplace",
    summary:
      "Enter Ben Gurion Airport and your Tel Aviv address to see whether drivers offer the trip.",
    ctaLabel: "Check availability on GetTransfer",
    url: "https://gettransfer.com/en",
    isAffiliate: false,
    reentryNote: "Enter your route and date on GetTransfer.",
    confirm: ["Final total", "Driver and vehicle details", "Cancellation policy"],
    sourceId: "gettransfer-home",
  },
  {
    id: "tlv-ta-gett",
    pageIds: ["tlv-telaviv"],
    providerName: "Gett",
    relationship: "official",
    partnerId: "gett",
    mode: "official_info",
    title: "Authorized airport taxi (on arrival)",
    summary:
      "Licensed metered taxis at the official ranks around the clock. No pre-booking needed.",
    ctaLabel: "View official taxi instructions",
    url: "https://www.gett.com/il/airport-en/",
    isAffiliate: false,
    confirm: ["Payment method", "Space for luggage"],
    sourceId: "gett-airport",
  },
  // Private transport (non-airport)
  {
    id: "private-driver-moshe",
    pageIds: ["private-driver", "tours-hub"],
    ...moshe,
    mode: "provider_inquiry",
    title: "Private driver by the day",
    summary:
      "Hire a local driver for multi-stop days or intercity transfers. Contact me for a personalized itinerary and quote.",
    ctaLabel: "Request a quote",
    url: "/private-driver-in-israel/#request-quote",
    isAffiliate: false,
    reentryNote:
      "Include your date, route and party details. I'll confirm the arrangements with you in writing.",
    confirm: ["Hours included", "Entrance fees not included unless stated", "Guide vs driver only"],
    sourceId: "owner-private-driver",
  },
  // Tours
  {
    id: "bethlehem-beinharim",
    pageIds: ["bethlehem", "tours-hub"],
    providerName: "Bein Harim Tours",
    relationship: "independent_operator",
    operatorId: "bein-harim",
    mode: "provider_redirect",
    title: "Jerusalem and Bethlehem tour (combined itinerary)",
    summary:
      "A full-day tour visiting attractions in both Jerusalem and Bethlehem. The operator lists pickup from several cities, including Jerusalem.",
    ctaLabel: "See dates and prices on Bein Harim",
    url: "https://www.beinharimtours.com/jerusalem-and-bethlehem-tour/",
    isAffiliate: false,
    reentryNote: "Choose your date and pickup on the operator's site.",
    confirm: [
      "Departure date and pickup point",
      "Tour language",
      "Shared or private format",
      "Passport and current travel requirements",
      "Cancellation terms",
    ],
    sourceId: "beinharim-jlm-bethlehem",
  },
  {
    id: "private-daytrips-moshe",
    pageIds: ["tours-hub", "masada"],
    ...moshe,
    mode: "provider_inquiry",
    title: "Private day trips",
    summary: "Private day trips with a local driver, planned around your own itinerary.",
    ctaLabel: "Request a quote",
    url: "/private-driver-in-israel/#request-quote",
    isAffiliate: false,
    reentryNote:
      "Include your date, route and party details. I'll confirm the arrangements with you in writing.",
    confirm: [
      "Exact itinerary and stops",
      "Whether a licensed guide is included",
      "Entrance fees",
      "Travel requirements for crossings",
    ],
    sourceId: "owner-private-day-trips",
  },
  // Shore excursions (port-specific pages only)
  {
    id: "ashdod-shore-moshe",
    pageIds: ["shore-ashdod", "shore-hub"],
    ...moshe,
    mode: "provider_inquiry",
    title: "Private car-and-driver shore excursion from Ashdod",
    summary:
      "Private day trips from Ashdod Port to Tel Aviv and Jaffa, Jerusalem, or Masada and the Dead Sea. Itinerary, price and timing agreed by inquiry.",
    ctaLabel: "Request a quote",
    url: "/shore-excursions/ashdod/#request-quote",
    isAffiliate: false,
    reentryNote:
      "Include ship name, date, disembarkation and all-aboard times and party size in your request.",
    confirm: [
      "Price and what it covers",
      "Pickup point at the port",
      "Driver only or licensed guide",
      "Return timing for your all-aboard time",
      "Cancellation terms",
    ],
    sourceId: "owner-ashdod-shore",
  },
  {
    id: "ashdod-shore-beinharim",
    pageIds: ["shore-ashdod"],
    providerName: "Bein Harim Tours",
    relationship: "independent_operator",
    operatorId: "bein-harim",
    mode: "provider_redirect",
    title: "Jerusalem and Bethlehem day tour from Ashdod Port",
    summary: "A full-day excursion from Ashdod Port to Jerusalem and Bethlehem.",
    ctaLabel: "See dates and prices on Bein Harim",
    url:
      affiliateConfig["ashdod-shore-beinharim"]?.trackingUrl ||
      "https://www.beinharimtours.com/jerusalem-and-bethlehem-day-tour-from-ashdod-port/",
    isAffiliate: Boolean(affiliateConfig["ashdod-shore-beinharim"]?.trackingUrl),
    reentryNote: "Choose your date on the operator's site.",
    confirm: [
      "Your ship's date and port-call times",
      "Meeting point at the port",
      "Shared or private format and inclusions",
      "Passport and travel requirements for Bethlehem",
      "Return arrangements and cancellation terms",
    ],
    sourceId: "beinharim-ashdod-jlm-bethlehem",
  },
  {
    id: "haifa-shore-moshe",
    pageIds: ["shore-haifa", "shore-hub"],
    ...moshe,
    mode: "provider_inquiry",
    title: "Private car-and-driver shore excursion from Haifa",
    summary:
      "Private day trips from Haifa Port to Akko and Rosh Hanikra, Tel Aviv and Jaffa, Nazareth and the Sea of Galilee, or Jerusalem. Itinerary and price by inquiry.",
    ctaLabel: "Request a quote",
    url: "/shore-excursions/haifa/#request-quote",
    isAffiliate: false,
    reentryNote:
      "Include ship name, date, disembarkation and all-aboard times and party size in your request.",
    confirm: [
      "Whether the itinerary fits your port-call time",
      "Pickup point at the port",
      "Driver only or licensed guide",
      "Entrance fees",
      "Cancellation terms",
    ],
    sourceId: "owner-haifa-shore",
  },
  {
    id: "haifa-shore-beinharim",
    pageIds: ["shore-haifa"],
    providerName: "Bein Harim Tours",
    relationship: "independent_operator",
    operatorId: "bein-harim",
    mode: "provider_redirect",
    title: "Ship-to-shore: Haifa to Jerusalem and Bethlehem",
    summary: "A full-day shore excursion from Haifa Port visiting Jerusalem and Bethlehem.",
    ctaLabel: "See dates and prices on Bein Harim",
    url:
      affiliateConfig["haifa-shore-beinharim"]?.trackingUrl ||
      "https://www.beinharimtours.com/ship-to-shore-excursions-haifa-jerusalem-bethlehem/",
    isAffiliate: Boolean(affiliateConfig["haifa-shore-beinharim"]?.trackingUrl),
    reentryNote: "Choose your date on the operator's site.",
    confirm: [
      "Your ship's date and port-call times",
      "Meeting point at the port",
      "Shared or private format and inclusions",
      "Passport and travel requirements for Bethlehem",
      "Return arrangements and cancellation terms",
    ],
    sourceId: "beinharim-haifa-jlm-bethlehem",
  },
  ...(["haifa", "ashdod"] as const).flatMap((portId): ProviderLink[] =>
    (["airport", "city"] as const).map((destination) => ({
      id: `${portId}-port-${destination}-transfer`,
      pageIds: [shorePorts[portId].pageId],
      ...moshe,
      mode: "provider_inquiry",
      title:
        destination === "airport"
          ? `${shorePorts[portId].name} Port to Ben Gurion Airport`
          : `${shorePorts[portId].name} Port to your hotel or another city`,
      summary:
        destination === "airport"
          ? "Request a one-way private transfer after your cruise. Send me your cruise and flight details, passenger count and luggage requirements for a personal quote."
          : "Request a one-way transfer from the port to your hotel or another address in Israel. I'll confirm your pickup point, route, vehicle and total price.",
      ctaLabel: "Request a transfer quote",
      url: `/private-driver-in-israel/?port=${portId}&transfer=${destination}#request-quote`,
      isAffiliate: false,
      reentryNote:
        "Request a one-way transfer from the port to your destination. I'll confirm availability and pickup arrangements. All bookings require confirmation.",
      confirm: [
        "Exact port meeting point",
        "Destination and luggage",
        "Pickup date and time",
        "Vehicle and total price",
        "Cancellation terms",
      ],
      sourceId: "owner-private-driver",
    })),
  ),
  // Attractions & tickets (official)
  {
    id: "masada-inpa",
    pageIds: ["masada", "tickets-hub", "attractions-hub"],
    providerName: "Israel Nature and Parks Authority",
    relationship: "official",
    operatorId: "inpa",
    mode: "official_info",
    title: "Masada National Park — official visit reservations",
    summary:
      "Reserve site entry and see current cable car, museum and night-show options on the official site.",
    ctaLabel: "See visit options on the official site",
    url: "https://en.parks.org.il/reserve-park/masada-national-park/",
    isAffiliate: false,
    reentryNote: "Select your date and visit type on the official site.",
    confirm: [
      "Today's opening hours and weather closures",
      "Cable car vs hiking access",
      "Museum and night-show booking",
      "Which side (east or west) you are arriving at",
    ],
    sourceId: "inpa-masada",
  },
  {
    id: "caesarea-inpa",
    pageIds: ["caesarea", "tickets-hub", "attractions-hub"],
    providerName: "Israel Nature and Parks Authority",
    relationship: "official",
    operatorId: "inpa",
    mode: "official_info",
    title: "Caesarea National Park — official visit information",
    summary:
      "Current opening hours, admission options and visit reservation for the coastal archaeological park.",
    ctaLabel: "See visit options on the official site",
    url: "https://en.parks.org.il/reserve-park/caesarea-national-park/",
    isAffiliate: false,
    reentryNote: "Select your date on the official site.",
    confirm: ["Opening hours for your date", "Which exhibits are currently open", "Admission type"],
    sourceId: "inpa-caesarea",
  },
  // Hotels (regular city-browsing links; not fact sources, not verified inventory)
  ...(
    [
      ["jerusalem", "Jerusalem", "https://www.booking.com/city/il/jerusalem.html"],
      ["telaviv", "Tel Aviv", "https://www.booking.com/city/il/tel-aviv.html"],
      ["tiberias", "Tiberias", "https://www.booking.com/city/il/tiberias.html"],
      ["haifa", "Haifa", "https://www.booking.com/city/il/haifa.html"],
    ] as const
  ).map(([id, city, url]): ProviderLink => ({
    id: `hotels-${id}-booking`,
    pageIds:
      id === "haifa"
        ? [
            "stay-haifa",
            "stay-haifa-browse",
            "stay-haifa-family-browse",
            "stay-haifa-boutique-browse",
          ]
        : id === "tiberias"
          ? ["stay-tiberias", "stay-tiberias-browse"]
          : [`stay-${id}`],
    providerName: "Booking.com",
    relationship: "booking_platform",
    partnerId: "booking",
    mode: "provider_redirect",
    title: `Browse places to stay in ${city}`,
    summary: `Booking.com's ${city} city page. Enter your dates and guests there to see current properties and prices.`,
    ctaLabel: "Check prices on Booking.com",
    url,
    isAffiliate: false,
    reentryNote: "Dates and preferences chosen here are not passed on. Enter them on Booking.com.",
    confirm: [
      "Total price incl. taxes and fees",
      "Cancellation deadline",
      "Exact location on the map",
      "Shabbat check-in arrangements if relevant",
      "Parking",
    ],
  })),
  // Car rental
  {
    id: "cars-discovercars",
    pageIds: ["car-rental"],
    providerName: "DiscoverCars",
    relationship: "booking_platform",
    partnerId: "discovercars",
    mode: "provider_redirect",
    title: "Compare rental cars in Israel",
    summary:
      "Compare vehicles, rental suppliers and booking conditions for your pickup location and dates.",
    ctaLabel: "Check prices on DiscoverCars",
    url: affiliateConfig["cars-discovercars"]?.trackingUrl || "https://www.discovercars.com/israel",
    isAffiliate: Boolean(affiliateConfig["cars-discovercars"]?.trackingUrl),
    reentryNote:
      "Review the supplier’s Rental Conditions with your selected offer on DiscoverCars.",
    confirm: [
      "Insurance and excess for your specific offer",
      "Deposit and credit-card requirements",
      "Driver age and licence rules",
      "Areas the rental terms allow you to drive",
      "Cancellation terms",
    ],
    sourceId: "discovercars-israel",
  },
];

/** Apply a destination-specific tracking link only when the approved API generated it.
 * Otherwise retain the hub affiliate link or the provider's original public URL.
 */
export const linksForPage = (pageId: string) =>
  providerLinks
    .filter((l) => l.pageIds.includes(pageId))
    .map((link) => {
      const pageTrackingUrl =
        link.id.startsWith("airport-") || link.partnerId === "booking"
          ? affiliateConfig[`${link.id}@${pageId}`]?.trackingUrl
          : undefined;
      return pageTrackingUrl ? { ...link, url: pageTrackingUrl, isAffiliate: true } : link;
    });
