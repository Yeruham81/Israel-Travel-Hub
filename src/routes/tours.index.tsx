import { createFileRoute, Link } from "@tanstack/react-router";
import { BookOpen, CalendarDays, Compass, Lightbulb, MapPin, Sun, TrainFront } from "lucide-react";
import { IconTripPlanningLinks } from "@/components/IconTripPlanningLinks";
import { FaqList, HubHeader, OnThisPage } from "@/components/Guide";
import { GuideHeroMedia } from "@/components/GuideHeroMedia";
import { HomeContactForm } from "@/components/HomeContactForm";
import { TourCategoryExplorer, TourCruiseCallout } from "@/components/TourDiscovery";
import { TourPhotoCredits } from "@/components/TourCategoryPage";
import { ExternalTourCard } from "@/components/TourCatalog";
import { affiliateConfig, tourProducts } from "@/data/registry";
import {
  tourCategories,
  tourPhotos,
  toursHubFaqs,
  toursHubHero,
  toursHubRecommendedIds,
  toursHubTitle,
} from "@/data/tours";
import { tourCategoryPaths, type TourCategoryId } from "@/data/tour-category-paths";
import { type TourPlaceId } from "@/data/tourTypes";
import { travelGuidePaths } from "@/data/travel-guide-paths";
import { filterTours, isOwnerTour, offersForTour } from "@/lib/tours";
import { recordAffiliateTourClick } from "@/lib/tour-analytics";
import { relFor } from "@/lib/outbound";

const pageId = "tours-hub";
const sections = [
  ["tour-categories", "Destinations"],
  ["recommended-tours", "Recommended Tours"],
  ["departure-cities", "Departure Cities"],
  ["tour-interests", "Tour Interests"],
  ["tour-types", "Tour Types"],
  ["my-private-days", "Private Day Trips"],
  ["shore-excursions", "Shore Excursions"],
  ["booking-tips", "Booking Tips"],
  ["faq", "FAQ"],
  ["contact", "Contact Me"],
] as const;

const planningLinks = [
  {
    title: "Getting Around Israel",
    description: "Transport options between destinations.",
    to: travelGuidePaths.israel,
    icon: TrainFront,
  },
  {
    title: "Best Time to Visit Israel",
    description: "Weather, seasons and trip planning.",
    to: travelGuidePaths.bestTime,
    icon: Sun,
  },
  {
    title: "Shabbat in Israel",
    description: "Plan sightseeing and transportation on weekends.",
    to: travelGuidePaths.shabbatIsrael,
    icon: CalendarDays,
  },
  {
    title: "Top 10 Israel Experiences",
    description: "Find memorable things to see and do.",
    to: travelGuidePaths.topTen,
    icon: Compass,
  },
  {
    title: "Christian Tours in Israel",
    description: "Plan visits to biblical and pilgrimage sites.",
    to: travelGuidePaths.christianTours,
    icon: BookOpen,
  },
  {
    title: "Israel in 7 Days",
    description: "Fit day trips into a week-long itinerary.",
    to: "/travel-blog/israel-itinerary-7-days/" as const,
    icon: MapPin,
  },
] as const;

const departureCities: readonly {
  id: TourPlaceId;
  name: string;
  categories: readonly TourCategoryId[];
}[] = [
  {
    id: "tel-aviv",
    name: "Tel Aviv",
    categories: [
      "jerusalem",
      "masada-dead-sea",
      "nazareth-galilee",
      "northern-coast",
      "tel-aviv-jaffa",
      "food-markets",
    ],
  },
  {
    id: "jerusalem",
    name: "Jerusalem",
    categories: [
      "jerusalem",
      "masada-dead-sea",
      "bethlehem-jericho",
      "nazareth-galilee",
      "golan-heights",
    ],
  },
  {
    id: "haifa",
    name: "Haifa",
    categories: ["northern-coast", "nazareth-galilee", "golan-heights"],
  },
  { id: "nazareth", name: "Nazareth", categories: ["nazareth-galilee"] },
  { id: "mitzpe-ramon", name: "Mitzpe Ramon", categories: ["negev-ramon"] },
  { id: "eilat", name: "Eilat", categories: ["eilat-red-sea"] },
];

const interests = [
  {
    title: "History & Archaeology",
    text: "Explore ancient cities, fortresses and historic harbours.",
    categories: ["jerusalem", "masada-dead-sea", "northern-coast"],
  },
  {
    title: "Christian Heritage",
    text: "Follow biblical stories from Jerusalem and Bethlehem to Nazareth and the Sea of Galilee.",
    categories: ["bethlehem-jericho", "nazareth-galilee", "jerusalem"],
  },
  {
    title: "Culture & Local Food",
    text: "Discover market tastings, culinary traditions, street art and urban neighbourhoods.",
    categories: ["food-markets", "tel-aviv-jaffa"],
  },
  {
    title: "Nature & Outdoor Adventures",
    text: "Choose crater safaris, scenic viewpoints and guided walks in the open air.",
    categories: ["negev-ramon", "golan-heights"],
  },
  {
    title: "Beaches & Relaxation",
    text: "Float in the Dead Sea or enjoy the Red Sea's coastline, cruises and coral reefs.",
    categories: ["masada-dead-sea", "eilat-red-sea"],
  },
  {
    title: "Family Experiences",
    text: "Consider a shorter city walk, a boat outing or a flexible private route. Check age, accessibility and activity requirements.",
    categories: ["tel-aviv-jaffa", "eilat-red-sea"],
  },
] satisfies { title: string; text: string; categories: TourCategoryId[] }[];

const formats = [
  [
    "Group Tours",
    "Solo travellers and couples",
    "Shared guide, fixed itinerary and usually a per-person price",
  ],
  [
    "Small-Group Tours",
    "Travellers who prefer fewer participants",
    "More opportunity to ask questions",
  ],
  [
    "Private Guided Tours",
    "Families and private groups",
    "Dedicated guide and a pace agreed with the operator",
  ],
  [
    "Private Driver",
    "Custom multi-stop journeys",
    "Flexible private transport, with licensed guiding arranged separately if needed",
  ],
  ["Walking Tours", "Visitors staying in a city", "Explore landmarks and neighbourhoods on foot"],
] as const;

const recommendedTours = toursHubRecommendedIds.flatMap((id) =>
  tourProducts.filter(
    (tour) =>
      tour.id === id &&
      tour.status === "published" &&
      !isOwnerTour(tour) &&
      offersForTour(id, pageId).some((offer) => offer.provider.isAffiliate),
  ),
);

export const Route = createFileRoute("/tours/")({
  head: async (ctx) => {
    const { routeHead } = await import("../route-heads/tours.index.head");
    return Reflect.apply(routeHead, undefined, [ctx]);
  },
  component: Tours,
});

function CategoryLink({ id, origin }: { id: TourCategoryId; origin?: TourPlaceId }) {
  const category = tourCategories.find((item) => item.id === id)!;
  return (
    <Link
      to={tourCategoryPaths[id]}
      search={origin ? { origin } : {}}
      className="text-primary underline underline-offset-4 hover:text-primary/80"
    >
      {category.shortTitle}
    </Link>
  );
}

function Tours() {
  return (
    <main className="pb-12">
      <HubHeader
        crumbs={[
          { name: "Home", to: "/" },
          { name: "Tours & day trips", to: "/tours/" },
        ]}
        title={toursHubTitle}
        intro="Discover Israel through guided city walks, full-day excursions, private journeys, food tastings and outdoor adventures. Explore historic Jerusalem, the Dead Sea, the Mediterranean coast, the Galilee and the southern deserts. Compare tours by departure city, duration, price and traveler reviews to find the right experience for your trip."
        imageLayout="guide"
        image={<GuideHeroMedia src={toursHubHero.src} alt={toursHubHero.alt} compact />}
      />
      <div className="mx-auto max-w-5xl px-4">
        <OnThisPage sections={sections} fullLabels />
        <TourCategoryExplorer />

        <section
          id="recommended-tours"
          aria-labelledby="recommended-tours-h"
          className="mt-10 scroll-mt-24"
        >
          <h2 id="recommended-tours-h" className="text-2xl font-semibold">
            Recommended Tours in Israel
          </h2>
          <p className="mt-3 max-w-3xl text-sm leading-relaxed text-muted-foreground">
            Start with these well-reviewed experiences, from a short guided walk to a full-day
            excursion and a private desert adventure.
          </p>
          <ul
            aria-label="Recommended tours"
            className="mt-5 grid auto-rows-fr gap-4 sm:grid-cols-2 lg:grid-cols-3"
          >
            {recommendedTours.map((tour) => (
              <ExternalTourCard key={tour.id} tour={tour} pageId={pageId} />
            ))}
          </ul>
          <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
            Starting prices in USD (as of December 2026). Check available dates, current prices,
            inclusions and reviews on the booking website.
          </p>
        </section>

        <section
          id="departure-cities"
          aria-labelledby="departure-cities-h"
          className="mt-10 scroll-mt-24"
        >
          <h2 id="departure-cities-h" className="text-2xl font-semibold">
            Day Trips by Departure City
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            Choose the city where you plan to stay to see experiences starting there. Check the
            exact pickup location before booking.
          </p>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {departureCities.map((city) => {
              const categories = city.categories.filter((id) =>
                filterTours(id, { origin: city.id }).some(
                  (tour) =>
                    !isOwnerTour(tour) &&
                    offersForTour(tour.id, `tours-${id}`).some(
                      (offer) => offer.provider.isAffiliate,
                    ),
                ),
              );
              if (!categories.length) return null;
              return (
                <li key={city.id} className="rounded-xl border bg-card p-4">
                  <h3 className="flex items-center gap-2 text-base font-semibold">
                    <MapPin size={18} className="shrink-0 text-primary" aria-hidden />
                    From {city.name}
                  </h3>
                  <ul className="mt-3 space-y-1.5 text-sm">
                    {categories.map((category) => (
                      <li key={category}>
                        <CategoryLink id={category} origin={city.id} />
                      </li>
                    ))}
                  </ul>
                </li>
              );
            })}
          </ul>
        </section>

        <section
          id="tour-interests"
          aria-labelledby="tour-interests-h"
          className="mt-10 scroll-mt-24"
        >
          <h2 id="tour-interests-h" className="text-2xl font-semibold">
            Find the Right Tour for You
          </h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {interests.map((interest) => (
              <article key={interest.title} className="rounded-xl border bg-card p-4">
                <h3 className="text-base font-semibold">{interest.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {interest.text}
                </p>
                <ul className="mt-3 space-y-1.5 text-sm">
                  {interest.categories.map((id) => (
                    <li key={id}>
                      <CategoryLink id={id} />
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
          <p className="mt-4 text-sm leading-relaxed">
            For more focused itineraries, explore my{" "}
            <Link
              to={travelGuidePaths.christianTours}
              className="text-primary underline underline-offset-4"
            >
              Christian tours guide
            </Link>{" "}
            or{" "}
            <Link
              to={travelGuidePaths.seniorTours}
              className="text-primary underline underline-offset-4"
            >
              Israel tours for seniors
            </Link>
            .
          </p>
        </section>

        <section id="tour-types" aria-labelledby="tour-types-h" className="mt-10 scroll-mt-24">
          <h2 id="tour-types-h" className="text-2xl font-semibold">
            Compare Tour Types
          </h2>
          <div className="mt-4 overflow-x-auto rounded-xl border bg-card">
            <table className="w-full min-w-[460px] border-collapse text-left text-sm">
              <thead className="bg-secondary/50">
                <tr>
                  {["Tour Type", "Best For", "Main Benefit"].map((label) => (
                    <th key={label} scope="col" className="px-3 py-3 font-semibold sm:px-4">
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y">
                {formats.map(([type, bestFor, benefit]) => (
                  <tr key={type}>
                    <th scope="row" className="px-3 py-3 align-top font-semibold sm:px-4">
                      {type}
                    </th>
                    <td className="px-3 py-3 align-top sm:px-4">{bestFor}</td>
                    <td className="px-3 py-3 align-top sm:px-4">{benefit}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section
          id="my-private-days"
          aria-labelledby="my-private-days-h"
          data-section="moshe-private-tours"
          className="mt-10 scroll-mt-24 rounded-2xl border bg-card p-5 sm:p-6"
        >
          <h2 id="my-private-days-h" className="text-2xl font-semibold">
            My Private Day Trips in Israel
          </h2>
          <p className="mt-3 max-w-3xl leading-relaxed">
            I arrange private car and driver services around your travel plans, from Jerusalem and
            the Dead Sea to the Galilee and Mediterranean coast. Choose your pickup location,
            preferred stops and pace. I can also arrange licensed guiding separately upon request.
          </p>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            Send me your travel date, departure point, destinations and number of passengers for a
            personalized itinerary and quote.
          </p>
          <a href="#contact" className="btn btn-primary mt-4 inline-flex">
            Request a Quote
          </a>
        </section>

        <TourCruiseCallout />

        <section
          id="browse-tours"
          aria-labelledby="browse-tours-h"
          className="mt-9 rounded-xl border bg-card p-4 sm:p-5"
        >
          <h2 id="browse-tours-h" className="text-xl font-semibold">
            Explore More Tours Across Israel
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            Search either booking platform for additional experiences, dates and departure
            locations.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            {[
              ["tours-hub-search-viator", "Viator"],
              ["tours-hub-search-gyg", "GetYourGuide"],
            ].map(([key, provider]) => {
              const href = affiliateConfig[key!]?.trackingUrl;
              if (!href) return null;
              return (
                <a
                  key={key}
                  href={href}
                  target="_blank"
                  rel={relFor(true)}
                  className="inline-flex min-h-11 items-center rounded-lg border border-primary px-4 py-2 text-sm font-semibold text-primary hover:bg-secondary"
                  onClick={() =>
                    recordAffiliateTourClick({
                      pageId,
                      productId: "israel-tour-search",
                      offerId: key!,
                      provider: provider!,
                      linkUrl: href,
                    })
                  }
                >
                  Browse Israel Tours on {provider}
                </a>
              );
            })}
          </div>
        </section>

        <section id="booking-tips" aria-labelledby="booking-tips-h" className="mt-10 scroll-mt-24">
          <h2 id="booking-tips-h" className="text-2xl font-semibold">
            Tips for Booking Tours in Israel
          </h2>
          <ul className="mt-4 space-y-3 rounded-2xl border bg-card p-4 sm:p-5">
            {[
              <>
                <strong>Choose a convenient base.</strong> Compare departure cities and travel time
                with my{" "}
                <Link
                  to={travelGuidePaths.israel}
                  className="text-primary underline underline-offset-4"
                >
                  transport guide
                </Link>
                .
              </>,
              <>
                <strong>Compare the total price.</strong> Check tickets, meals, transfers and
                whether the rate is per person or per group.
              </>,
              <>
                <strong>Plan for the season.</strong> Review the{" "}
                <Link
                  to={travelGuidePaths.bestTime}
                  className="text-primary underline underline-offset-4"
                >
                  best time to visit Israel
                </Link>{" "}
                and allow for heat, daylight and the length of your route.
              </>,
              <>
                <strong>Plan around weekends and holidays.</strong> Read my{" "}
                <Link
                  to={travelGuidePaths.shabbatIsrael}
                  className="text-primary underline underline-offset-4"
                >
                  Shabbat guide
                </Link>{" "}
                and{" "}
                <Link
                  to={travelGuidePaths.calendar}
                  className="text-primary underline underline-offset-4"
                >
                  holiday calendar
                </Link>{" "}
                for transport and sightseeing arrangements.
              </>,
              <>
                <strong>Match the pace to your group.</strong> Ask about walking distances, stairs,
                child seats and mobility requirements.
              </>,
              <>
                <strong>Check language and cancellation conditions.</strong> Confirm your preferred
                language, meeting time, return location and cancellation policy.
              </>,
              <>
                <strong>Leave room in your itinerary.</strong> Mix full-day excursions with local
                experiences and flexible time. See my{" "}
                <Link
                  to="/travel-blog/israel-itinerary-3-days/"
                  className="text-primary underline underline-offset-4"
                >
                  3-day
                </Link>
                ,{" "}
                <Link
                  to="/travel-blog/israel-itinerary-5-days/"
                  className="text-primary underline underline-offset-4"
                >
                  5-day
                </Link>{" "}
                and{" "}
                <Link
                  to="/travel-blog/israel-itinerary-10-days/"
                  className="text-primary underline underline-offset-4"
                >
                  10-day Israel itineraries
                </Link>
                .
              </>,
            ].map((tip, index) => (
              <li key={index} className="flex items-start gap-3 text-sm leading-relaxed">
                <Lightbulb aria-hidden className="mt-0.5 size-5 shrink-0 text-primary" />
                <span>{tip}</span>
              </li>
            ))}
          </ul>
        </section>
        <FaqList faqs={toursHubFaqs} compact />
        <IconTripPlanningLinks
          title="Plan Your Trip to Israel"
          items={planningLinks}
          id="tour-planning"
        />
        <HomeContactForm
          showTripadvisorBesidePortraitMobile
          guide={{
            heading: "Need a Private Day Trip in Israel?",
            introduction:
              "I'm Moshe Barak. Tell me your preferred destinations, date, pickup location and number of travelers. I'll reply personally with a tailored private transport itinerary and quote.",
            subject: "",
            placeholder:
              "Travel date, departure city, preferred stops, number of travelers and any special requests…",
          }}
        />
        <TourPhotoCredits
          photos={[
            toursHubHero,
            ...tourCategories.map((category) => category.photo),
            ...recommendedTours.map((tour) => tourPhotos[tour.id]!),
          ]}
        />
      </div>
    </main>
  );
}
