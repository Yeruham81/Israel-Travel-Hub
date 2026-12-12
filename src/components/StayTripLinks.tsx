import { GuideResponsiveImage } from "@/components/GuideResponsiveImage";
import { sharedCardSrcSet } from "@/lib/shared-card-srcset";
import telAvivTourHero from "@/assets/home/hero-tel-aviv-large.webp";
import { guideHeroPhotoForPath } from "@/lib/guide-hero-photos";
import { Link, type LinkProps } from "@tanstack/react-router";
import { CardTitleLink } from "@/components/CardTitleLink";
import type { ReactNode } from "react";
import museumJerusalem from "@/assets/guides/museums-in-jerusalem.jpg";
import telAvivAttractions from "@/assets/attractions-hub/related-tel-aviv-360.webp";
import telAvivFoodMarketTours from "@/assets/tours-hub/food-markets.webp";
import oldCityLanes from "@/assets/guides/2026-11/jerusalem-old-city-market-lanes.webp";
import jerusalemLightRail from "@/assets/guides/2026-11/jerusalem-light-rail.webp";
import jerusalemOverview from "@/assets/home/hero-jerusalem.webp";
import mountOfOlivesCard from "@/assets/attractions-hub/card-mount-of-olives-420.webp";
import airportHall from "@/assets/home/ben-gurion-t3.webp";
import bethlehemTravel from "@/assets/guides/2026-10/jerusalem-to-bethlehem.webp";
import deadSeaTravel from "@/assets/guides/2026-10/jerusalem-to-the-dead-sea.webp";
import roadTrip from "@/assets/home/road-trip.webp";
import masadaCable from "@/assets/home/masada-cable-car.webp";
import museumTelAviv from "@/assets/guides/2026-10/museums-in-tel-aviv.webp";
import beachesTelAviv from "@/assets/guides/2026-10/beaches-in-tel-aviv.webp";
import telAvivPromenade from "@/assets/tel-aviv/beachfront.webp";
import airportTransfers from "@/assets/airport-transfers/airport.webp";
import foodPhoto from "@/assets/guides/2026-10/what-to-eat-in-israel.webp";
import haifaOverview from "@/assets/home/hero-haifa.webp";
import haifaMuseums from "@/assets/guides/2026-10/museums-in-haifa.webp";
import haifaPort from "@/assets/home/haifa-port.webp";
import akkoPort from "@/assets/shore-excursions/akko-port.jpg";
import megiddoPhoto from "@/assets/guides/2026-10/tel-megiddo.webp";
import caesareaPhoto from "@/assets/home/caesarea-dusk.webp";
import caesareaAqueductPhoto from "@/assets/home/caesarea-aqueduct.webp";
import sevenDayPhoto from "@/assets/home/hero-galilee.webp";
import tiberiasLake from "@/assets/home/tiberias-lake.webp";
import magdalaPhoto from "@/assets/guides/2026-10/magdala.webp";
import capernaumPhoto from "@/assets/guides/capernaum.jpg";
import tabghaPhoto from "@/assets/guides/tabgha.jpg";
import yardenitPhoto from "@/assets/guides/yardenit.jpg";
import beatitudesPhoto from "@/assets/guides/mount-of-beatitudes.jpg";
import mountTaborPhoto from "@/assets/guides/mount-tabor.jpg";
import galileeTourPhoto from "@/assets/attractions-hub/region-nazareth-lower-galilee-480.webp";
import nazarethPhoto from "@/assets/guides/2026-10/basilica-of-the-annunciation.webp";
import deadSeaPhoto from "@/assets/dead-sea/beach.webp";
import einGediPhoto from "@/assets/guides/dead-sea-excursions/ein-gedi-waterfall.webp";
import masadaPhoto from "@/assets/home/masada-dead-sea.webp";
import masadaTourPhoto from "@/assets/guides/dead-sea-excursions/private-masada-dead-sea.webp";
import deadSeaMudBathing from "@/assets/guides/dead-sea-excursions/dead-sea-mud-bathing.webp";
import qasrPhoto from "@/assets/guides/qasr-el-yahud.jpg";
import seasonPhoto from "@/assets/guides/2026-10/best-time-to-visit-israel.webp";
import israelCalendar from "@/assets/guides/2026-10/calendar-of-events.webp";

type Region = "jerusalem" | "telaviv" | "haifa" | "tiberias" | "deadsea" | "eilat";
type GuideCard = { title: string; to: string; note: string; photo: string; alt: string };
type GuideGroups = { name: string; local: GuideCard[]; onward: GuideCard[] };
const card = (title: string, to: string, note: string, photo: string, alt: string): GuideCard => {
  const primary = guideHeroPhotoForPath(to);
  return { title, to, note, photo: primary?.src ?? photo, alt: primary?.alt ?? alt };
};

/**
 * A fixed editorial sequence, not an auto-sorted link cloud.
 *
 * Local: six Jerusalem, Tel Aviv or Dead Sea guides; other destinations can have a shorter editorial selection.
 * Onward: exactly six transport, excursions and wider-trip planning guides.
 * Both sections use genuine article routes and distinct local photographs.
 * A single property card can appear across pages; these guide cards must never
 * repeat a link or a picture *within* the same page.
 */
export const stayGuideGroups: Record<Region, GuideGroups> = {
  jerusalem: {
    name: "Jerusalem",
    local: [
      card(
        "Museums in Jerusalem",
        "/travel-blog/museums-in-jerusalem/",
        "Choose cultural highlights from the city’s museums.",
        museumJerusalem,
        "Jerusalem museum interior",
      ),
      card(
        "Shopping in Jerusalem",
        "/travel-blog/shopping-in-jerusalem/",
        "Explore markets, craft stalls and local shopping streets.",
        "/images/attractions/old-jerusalem-via-dolorosa.webp",
        "Souk stalls along a stone-paved lane in Jerusalem's Old City",
      ),
      card(
        "Jerusalem Old City",
        "/attractions/old-city-jerusalem/",
        "Understand the quarters, historic gates and walking routes.",
        oldCityLanes,
        "Narrow stone streets and historic architecture in Jerusalem's Old City",
      ),
      card(
        "Jerusalem travel guide",
        "/travel-blog/jerusalem-travel-guide/",
        "Discover the city’s principal sights and plan your days.",
        jerusalemOverview,
        "Jerusalem skyline and old city",
      ),
      card(
        "Mount of Olives",
        "/attractions/mount-of-olives/",
        "Explore the historic hillside, viewpoints and religious landmarks.",
        mountOfOlivesCard,
        "Mount of Olives churches and Jerusalem panorama",
      ),
      card(
        "Churches in Jerusalem",
        "/travel-blog/churches-in-jerusalem/",
        "Plan visits to important churches across Jerusalem.",
        "/images/jerusalem/church-of-all-nations.webp",
        "Church of All Nations near the Mount of Olives",
      ),
    ],
    onward: [
      card(
        "Ben Gurion Airport to Jerusalem",
        "/travel-blog/ben-gurion-airport-to-jerusalem/",
        "Compare train, bus, taxi and transfer arrangements.",
        airportHall,
        "Ben Gurion Airport terminal",
      ),
      card(
        "Jerusalem to Bethlehem",
        "/travel-blog/jerusalem-to-bethlehem/",
        "Plan a practical journey to Bethlehem from the city.",
        bethlehemTravel,
        "Road and buildings on the way to Bethlehem",
      ),
      card(
        "Jerusalem to the Dead Sea",
        "/travel-blog/jerusalem-to-the-dead-sea/",
        "Compare routes for a desert and Dead Sea excursion.",
        deadSeaTravel,
        "Road through the Judean Desert",
      ),
      card(
        "Getting around Israel",
        "/travel-blog/getting-around-israel/",
        "Compare trains, buses, light rail and taxis for journeys beyond Jerusalem.",
        jerusalemLightRail,
        "Jerusalem light-rail train",
      ),
      card(
        "Airport travel on Shabbat",
        "/travel-blog/from-ben-gurion-airport-on-shabbat/",
        "Understand arrivals when regular public transport is limited.",
        airportTransfers,
        "Ben Gurion Airport terminal and aircraft",
      ),
      card(
        "Visiting Masada",
        "/attractions/masada/",
        "Plan the fortress and cable car for an early desert visit.",
        masadaCable,
        "Cable car travelling toward Masada",
      ),
    ],
  },
  telaviv: {
    name: "Tel Aviv",
    local: [
      card(
        "Attractions in Tel Aviv",
        "/travel-blog/attractions-in-tel-aviv/",
        "Find city sights beyond the hotel neighbourhood.",
        telAvivAttractions,
        "Central Tel Aviv city and neighborhood views",
      ),
      card(
        "Museums in Tel Aviv",
        "/travel-blog/museums-in-tel-aviv/",
        "Explore art, heritage and the city’s museums.",
        museumTelAviv,
        "Museum architecture in Tel Aviv",
      ),
      card(
        "Beaches in Tel Aviv",
        "/travel-blog/beaches-in-tel-aviv/",
        "Choose the right part of the waterfront for your visit.",
        beachesTelAviv,
        "Tel Aviv Mediterranean beach",
      ),
      card(
        "Exploring Jaffa",
        "/attractions/jaffa/",
        "Explore Old Jaffa’s harbour, lanes and local character.",
        "/images/city-stays/tel-aviv-jaffa.webp",
        "Old Jaffa market and streets",
      ),
      card(
        "Tel Aviv & Jaffa tours",
        "/tours/tel-aviv-jaffa/",
        "Find walking tours, neighborhood routes and historic Jaffa experiences.",
        telAvivTourHero,
        "Tel Aviv skyline and the Mediterranean coast",
      ),
      card(
        "Food & market tours",
        "/tours/food-market-tours/",
        "Discover tasting routes and market walks in Tel Aviv.",
        telAvivFoodMarketTours,
        "Market food stalls and tasting experiences",
      ),
    ],
    onward: [
      card(
        "Ben Gurion Airport to Tel Aviv",
        "/travel-blog/ben-gurion-airport-to-tel-aviv/",
        "Select the right arrival connection for your hotel.",
        airportTransfers,
        "Airport arrival and transfer facilities",
      ),
      card(
        "Getting around Tel Aviv",
        "/travel-blog/getting-around-tel-aviv/",
        "Plan walking, local trains, buses and taxis.",
        telAvivPromenade,
        "Tel Aviv promenade and city streets",
      ),
      card(
        "Best time to visit Israel",
        "/travel-blog/best-time-to-visit-israel/",
        "Understand seasons, weather and regional travel conditions.",
        seasonPhoto,
        "Seasonal Mediterranean landscape",
      ),
      card(
        "Airport arrivals on Shabbat",
        "/travel-blog/from-ben-gurion-airport-on-shabbat/",
        "Check weekend arrivals and transport changes.",
        airportHall,
        "Ben Gurion Airport arrival terminal",
      ),
      card(
        "What to eat in Israel",
        "/travel-blog/what-to-eat-in-israel/",
        "Add markets and regional food to your itinerary.",
        foodPhoto,
        "Israeli food and local dishes",
      ),
      card(
        "Israel travel tips",
        "/travel-blog/israel-travel-tips/",
        "Practical preparation before you explore beyond the city.",
        seasonPhoto,
        "Seasonal landscape in Israel",
      ),
    ],
  },
  haifa: {
    name: "Haifa",
    local: [
      card(
        "Haifa travel guide",
        "/attractions/haifa/",
        "Explore the city's landmarks and neighbourhoods.",
        haifaOverview,
        "Haifa city and hillside",
      ),
      card(
        "Museums in Haifa",
        "/travel-blog/museums-in-haifa/",
        "Find museums and cultural stops on Mount Carmel.",
        haifaMuseums,
        "Haifa museum and exhibits",
      ),
      card(
        "Acre (Akko)",
        "/attractions/akko-acre/",
        "Discover the historic walled port city close to Haifa.",
        akkoPort,
        "Historic coastal stone buildings in Acre",
      ),
      card(
        "Haifa shore excursions",
        "/shore-excursions/haifa/",
        "Explore the port region and excursions from Haifa.",
        haifaPort,
        "Port and coastline at Haifa",
      ),
      card(
        "Rosh Hanikra",
        "/attractions/rosh-hanikra/",
        "Discover the dramatic grottoes and cliffs on the northern coast.",
        "/images/attractions/rosh-hanikra-cliffs.webp",
        "White cliffs and Mediterranean water at Rosh Hanikra",
      ),
      card(
        "Caesarea, Haifa & Acre tours",
        "/tours/caesarea-haifa-acre/",
        "Explore guided tours of the northern Mediterranean coast.",
        caesareaAqueductPhoto,
        "Ancient Roman aqueduct by the beach at Caesarea",
      ),
    ],
    onward: [
      card(
        "Ben Gurion Airport to Haifa",
        "/travel-blog/ben-gurion-airport-to-haifa/",
        "Compare the train, taxi and transfer options.",
        airportHall,
        "Ben Gurion Airport arrivals hall",
      ),
      card(
        "Visiting Tel Megiddo",
        "/attractions/tel-megiddo/",
        "Plan an archaeological stop in northern Israel.",
        megiddoPhoto,
        "Ancient ruins at Tel Megiddo",
      ),
      card(
        "Caesarea",
        "/attractions/caesarea/",
        "Visit the Roman harbour on the coast south of Haifa.",
        caesareaPhoto,
        "Ancient Caesarea amphitheatre and coast",
      ),
      card(
        "Getting around Israel",
        "/travel-blog/getting-around-israel/",
        "Connect Haifa with other cities and regional destinations.",
        roadTrip,
        "A road through Israeli countryside",
      ),
      card(
        "Israel itinerary: seven days",
        "/travel-blog/israel-itinerary-7-days/",
        "Fit the coast and north into a one-week trip.",
        sevenDayPhoto,
        "Landscape of the Galilee",
      ),
      card(
        "Best time to visit Israel",
        "/travel-blog/best-time-to-visit-israel/",
        "Plan around seasonal conditions and regional activities.",
        seasonPhoto,
        "Seasonal Israel landscape",
      ),
    ],
  },
  tiberias: {
    name: "Tiberias",
    local: [
      card(
        "Sea of Galilee guide",
        "/attractions/sea-of-galilee/",
        "Explore the lake and surrounding attractions.",
        tiberiasLake,
        "Sea of Galilee near Tiberias",
      ),
      card(
        "Magdala",
        "/attractions/magdala/",
        "Discover an archaeological site on the lakeshore.",
        magdalaPhoto,
        "Historic archaeological site at Magdala",
      ),
      card(
        "Capernaum",
        "/attractions/capernaum/",
        "Plan a visit to the northern lakeside heritage site.",
        capernaumPhoto,
        "Ruins and stonework at Capernaum",
      ),
      card(
        "Tabgha",
        "/attractions/tabgha/",
        "Explore churches and historic sites beside the lake.",
        tabghaPhoto,
        "Historic church setting at Tabgha",
      ),
      card(
        "Yardenit",
        "/attractions/yardenit/",
        "Plan a visit to the Jordan River baptism site.",
        yardenitPhoto,
        "Yardenit and the Jordan River",
      ),
      card(
        "Mount of Beatitudes",
        "/attractions/mount-of-beatitudes/",
        "Visit the hillside overlooking the Sea of Galilee.",
        beatitudesPhoto,
        "Mount of Beatitudes landscape",
      ),
    ],
    onward: [
      card(
        "Mount Tabor",
        "/attractions/mount-tabor/",
        "Visit the hilltop basilica and enjoy views across Lower Galilee.",
        mountTaborPhoto,
        "Basilica and landscape on Mount Tabor",
      ),
      card(
        "Nazareth & Galilee tours",
        "/tours/nazareth-sea-of-galilee/",
        "Explore organized trips to the region’s key places.",
        galileeTourPhoto,
        "Visitors viewing mosaics inside the Basilica of the Annunciation in Nazareth",
      ),
      card(
        "Nazareth",
        "/attractions/basilica-of-the-annunciation/",
        "Add a trip to Nazareth and its major historic church.",
        nazarethPhoto,
        "Basilica of the Annunciation in Nazareth",
      ),
      card(
        "Getting around Israel",
        "/travel-blog/getting-around-israel/",
        "See how the north fits with the rest of your journey.",
        roadTrip,
        "Road travel through the countryside",
      ),
      card(
        "Israel itinerary: seven days",
        "/travel-blog/israel-itinerary-7-days/",
        "Build a northern stop into a week-long itinerary.",
        sevenDayPhoto,
        "Galilee hills and countryside",
      ),
      card(
        "Israel itinerary: ten days",
        "/travel-blog/israel-itinerary-10-days/",
        "Allow more time around the lake and further afield.",
        caesareaPhoto,
        "Coastal sights and wider itinerary across Israel",
      ),
    ],
  },
  deadsea: {
    name: "the Dead Sea",
    local: [
      card(
        "The Dead Sea visitor guide",
        "/attractions/dead-sea/",
        "Learn about swimming, salt and practical conditions.",
        deadSeaPhoto,
        "Dead Sea beachfront and salt water",
      ),
      card(
        "Dead Sea attractions",
        "/travel-blog/dead-sea-attractions/",
        "Compare natural sites and stops around the region.",
        deadSeaMudBathing,
        "Visitor enjoying a Dead Sea mineral mud treatment by the shoreline",
      ),
      card(
        "Ein Gedi",
        "/attractions/ein-gedi/",
        "Plan a visit to the springs and nature reserve.",
        einGediPhoto,
        "Waterfall and green cliffs in Ein Gedi Nature Reserve",
      ),
      card(
        "Masada",
        "/attractions/masada/",
        "Visit the historic desert fortress near the shore.",
        masadaPhoto,
        "Masada and Dead Sea landscape",
      ),
      card(
        "Qasr el Yahud",
        "/attractions/qasr-el-yahud/",
        "Visit the historic baptism site beside the Jordan River.",
        qasrPhoto,
        "Jordan River baptism site at Qasr el Yahud",
      ),
      card(
        "Masada & Dead Sea tours",
        "/tours/masada-dead-sea/",
        "Explore tour options combining the fortress and the shore.",
        masadaTourPhoto,
        "Desert excursion to Masada and the Dead Sea",
      ),
    ],
    onward: [
      card(
        "Ben Gurion Airport to Ein Bokek",
        "/travel-blog/ben-gurion-airport-to-ein-bokek/",
        "Compare routes to the Dead Sea hotel strip.",
        airportHall,
        "Ben Gurion Airport arrival terminal",
      ),
      card(
        "Jerusalem to the Dead Sea",
        "/travel-blog/jerusalem-to-the-dead-sea/",
        "Plan a day trip or transfer from Jerusalem.",
        deadSeaTravel,
        "Road from Jerusalem to the Dead Sea",
      ),
      card(
        "Israel itinerary: three days",
        "/travel-blog/israel-itinerary-3-days/",
        "Consider the Dead Sea on a short holiday.",
        roadTrip,
        "Scenic road in Israel",
      ),
      card(
        "Israel itinerary: five days",
        "/travel-blog/israel-itinerary-5-days/",
        "Combine a Dead Sea stay with other regions.",
        seasonPhoto,
        "Israeli desert and seasonal landscape",
      ),
      card(
        "Israel calendar of events",
        "/travel-blog/calendar-of-events/",
        "Check holiday dates when planning hotel and transport arrangements.",
        israelCalendar,
        "Israel travel calendar and special dates",
      ),
      card(
        "Baptism in the Jordan River",
        "/travel-blog/baptism-in-the-jordan-river/",
        "Compare the main baptism locations and access.",
        "/images/attractions/jordan-river-baptism.webp",
        "Jordan River waterside",
      ),
    ],
  },
  eilat: {
    name: "Eilat & southern Israel",
    local: [
      card(
        "Eilat attractions",
        "/attractions/eilat/",
        "Explore Red Sea beaches, marine attractions and desert trips.",
        "/images/attractions/eilat.webp",
        "Eilat beach and Red Sea coastline",
      ),
      card(
        "Ramon Crater",
        "/attractions/mitzpe-ramon-crater/",
        "Plan a separate stop on a longer journey through the Negev.",
        "/images/attractions/ramon-crater.webp",
        "Desert mountains at Ramon Crater",
      ),
      card(
        "Masada",
        "/attractions/masada/",
        "Visit the desert fortress on a separate southern Israel journey.",
        masadaPhoto,
        "Masada and surrounding desert",
      ),
      card(
        "Dead Sea",
        "/attractions/dead-sea/",
        "Consider a separate stay beside the Dead Sea.",
        deadSeaPhoto,
        "Dead Sea shoreline",
      ),
      card(
        "Ein Gedi",
        "/attractions/ein-gedi/",
        "Explore the oasis and trails on a separate Dead Sea trip.",
        einGediPhoto,
        "Waterfall at Ein Gedi nature reserve",
      ),
      card(
        "Dead Sea attractions",
        "/travel-blog/dead-sea-attractions/",
        "Find additional stops for a longer southern Israel itinerary.",
        deadSeaMudBathing,
        "Visitors at the Dead Sea shore",
      ),
    ],
    onward: [
      card(
        "Car rental in Israel",
        "/car-rental/",
        "Compare car rental and practical driving arrangements.",
        roadTrip,
        "Scenic road in Israel",
      ),
      card(
        "Getting around Israel",
        "/travel-blog/getting-around-israel/",
        "Plan intercity buses, taxis and onward connections.",
        jerusalemLightRail,
        "Public transport in Israel",
      ),
      card(
        "Israel itinerary: ten days",
        "/travel-blog/israel-itinerary-10-days/",
        "See how Eilat can fit into a longer itinerary.",
        sevenDayPhoto,
        "Landscape in Israel",
      ),
      card(
        "Best time to visit Israel",
        "/travel-blog/best-time-to-visit-israel/",
        "Choose travel dates around the weather and activities.",
        seasonPhoto,
        "Seasonal landscape in Israel",
      ),
      card(
        "Ben Gurion Airport arrival tips",
        "/travel-blog/ben-gurion-airport-arrival-tips/",
        "Prepare for your arrival if flying through Tel Aviv.",
        airportHall,
        "Ben Gurion Airport terminal",
      ),
      card(
        "Israel calendar of events",
        "/travel-blog/calendar-of-events/",
        "Check holidays and plan transport and hotel dates.",
        israelCalendar,
        "Israel travel calendar and special dates",
      ),
    ],
  },
};

export function StayTripLinks({
  region,
  currentPath,
  presentation = "stay",
}: {
  region: string;
  currentPath?: string;
  presentation?: "stay" | "guide";
}) {
  const set = stayGuideGroups[region as Region];
  if (!set) return null;
  const isEditorial = presentation === "guide";
  const normalized = (url: string) => url.replace(/\/+$/, "");
  const visited = new Set<string>();
  const keep = (item: GuideCard) => {
    if (normalized(item.to) === normalized(currentPath ?? "") || visited.has(normalized(item.to)))
      return false;
    visited.add(normalized(item.to));
    return true;
  };
  const local = set.local.filter(keep);
  const onward = set.onward.filter(keep);
  const renderCards = (items: GuideCard[], grid: string, testId: string): ReactNode => (
    <ul className={`mt-5 grid gap-4 ${grid}`} data-testid={testId}>
      {items.map((item) => (
        <li key={item.to} className="min-w-0">
          <div
            className={`stretched-card editorial-card-link group flex h-full min-w-0 flex-col overflow-hidden ${isEditorial ? "rounded-xl" : "rounded-2xl"} border bg-card transition-colors hover:border-primary`}
            data-stretched-card=""
          >
            <GuideResponsiveImage
              src={item.photo}
              srcSet={sharedCardSrcSet(item.photo)}
              sizes="auto, (min-width: 1024px) 340px, calc(50vw - 24px)"
              alt={item.alt}
              loading="lazy"
              decoding="async"
              width={600}
              height={375}
              className="aspect-[16/10] w-full object-cover"
            />
            <span className={`flex flex-1 flex-col ${isEditorial ? "p-4" : "p-3 sm:p-4"}`}>
              <CardTitleLink
                to={item.to as LinkProps["to"]}
                className={
                  isEditorial
                    ? "text-base font-bold leading-snug text-foreground group-hover:text-primary"
                    : "text-sm font-semibold leading-snug text-foreground group-hover:text-primary sm:text-lg"
                }
              >
                {item.title}
              </CardTitleLink>
              <span
                className={
                  isEditorial
                    ? "mt-2 line-clamp-3 flex-1 text-sm leading-relaxed text-muted-foreground"
                    : "mt-2 flex-1 text-xs leading-relaxed text-muted-foreground sm:text-sm"
                }
              >
                {item.note}
              </span>
            </span>
          </div>
        </li>
      ))}
    </ul>
  );
  return (
    <div data-testid="stay-trip-planning" className="space-y-12">
      {local.length > 0 && (
        <section id="explore" aria-labelledby="stay-explore-h" className="mt-14 scroll-mt-32">
          <h2 id="stay-explore-h" className="text-2xl font-bold sm:text-3xl">
            Explore more around {set.name}
          </h2>
          {region === "eilat" && (
            <p className="mt-3 text-sm">
              <Link to="/tours/eilat-red-sea/" className="font-semibold text-primary underline">
                Compare Eilat &amp; Red Sea tours
              </Link>
            </p>
          )}
          {renderCards(
            local,
            region === "jerusalem" ||
              region === "telaviv" ||
              region === "deadsea" ||
              region === "tiberias" ||
              region === "haifa" ||
              region === "eilat"
              ? "grid-cols-2 lg:grid-cols-3"
              : "sm:grid-cols-2",
            "stay-local-photo-grid",
          )}
        </section>
      )}
      {onward.length > 0 && (
        <section id="trip-planning" aria-labelledby="stay-planning-h" className="scroll-mt-32">
          <h2 id="stay-planning-h" className="text-2xl font-bold sm:text-3xl">
            Plan the rest of your trip
          </h2>
          {renderCards(
            onward,
            region === "jerusalem" ||
              region === "telaviv" ||
              region === "deadsea" ||
              region === "tiberias" ||
              region === "haifa" ||
              region === "eilat"
              ? "grid-cols-2 lg:grid-cols-3"
              : "sm:grid-cols-2 lg:grid-cols-3",
            "stay-trip-photo-grid",
          )}
        </section>
      )}
    </div>
  );
}
