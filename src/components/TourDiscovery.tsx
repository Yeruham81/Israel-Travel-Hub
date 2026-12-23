import { HeavyResponsiveImage } from "@/components/HeavyResponsiveImage";
import { Link } from "@tanstack/react-router";
import { Anchor } from "lucide-react";
import { tourCategories, tourCruisePorts, toursHubHero } from "@/data/tours";
import { tourCategoryPaths, type TourCategoryId } from "@/data/tour-category-paths";
import { sharedCardSrcSet } from "@/lib/shared-card-srcset";

/** Keep all ten destination gateways prominent above the hub recommendations. */
const hubCategoryCopy: Record<TourCategoryId, { title: string; description: string }> = {
  jerusalem: {
    title: "Jerusalem tours",
    description: "Old City walks, sacred landmarks and guided day trips.",
  },
  "tel-aviv-jaffa": {
    title: "Tel Aviv & Jaffa",
    description: "Historic Jaffa, street art, lively markets and local culture.",
  },
  "masada-dead-sea": {
    title: "Masada & the Dead Sea",
    description: "Ancient ruins, desert views, sunrise hikes and Dead Sea experiences.",
  },
  "bethlehem-jericho": {
    title: "Bethlehem, Jericho & Qasr al-Yahud",
    description: "Christian heritage, historic sites and Jordan River excursions.",
  },
  "nazareth-galilee": {
    title: "Nazareth & Sea of Galilee",
    description: "Biblical landmarks, lakeside villages and northern day trips.",
  },
  "northern-coast": {
    title: "Caesarea, Haifa & Acre",
    description: "Roman ruins, coastal scenery and historic port cities.",
  },
  "negev-ramon": {
    title: "Negev Desert & Ramon Crater",
    description: "Desert jeep safaris, hiking, geology and stargazing.",
  },
  "golan-heights": {
    title: "Golan Heights",
    description: "Scenic viewpoints, nature, ancient sites and guided adventures.",
  },
  "food-markets": {
    title: "Food & Market Tours",
    description: "Local tastings, bustling markets and hands-on cooking experiences.",
  },
  "eilat-red-sea": {
    title: "Eilat & the Red Sea",
    description: "Snorkeling, boat cruises and adventures in the surrounding desert.",
  },
};

export function TourCategoryExplorer() {
  return (
    <section
      id="tour-categories"
      aria-labelledby="tour-categories-h"
      className="mt-8 scroll-mt-24 sm:mt-10"
    >
      <h2 id="tour-categories-h" className="text-2xl font-semibold">
        Explore tours by destination & interest
      </h2>
      <ul className="mt-4 grid gap-3 md:grid-cols-2">
        {tourCategories.map((category) => {
          const copy = hubCategoryCopy[category.id];
          return (
            <li
              key={category.id}
              id={`category-${category.id}`}
              data-category-id={category.id}
              className="min-w-0 scroll-mt-24"
            >
              <Link
                to={tourCategoryPaths[category.id]}
                className="editorial-card-link group flex h-full min-w-0 items-center gap-3 overflow-hidden rounded-2xl border bg-card p-3 transition-colors hover:border-primary/50 hover:bg-secondary/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:gap-4"
              >
                <div className="h-28 w-24 shrink-0 overflow-hidden rounded-xl sm:h-32 sm:w-28">
                  <HeavyResponsiveImage
                    src={category.photo.src}
                    srcSet={sharedCardSrcSet(category.photo.src)}
                    sizes="(min-width: 640px) 240px, 220px"
                    alt={category.photo.alt}
                    width={160}
                    height={192}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover transition-transform group-hover:scale-105"
                  />
                </div>
                <div className="flex min-w-0 flex-1 flex-col items-start">
                  <h3 className="text-base font-semibold leading-snug text-foreground sm:text-lg">
                    {copy.title}
                  </h3>
                  <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-muted-foreground">
                    {copy.description}
                  </p>
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function MoreTourCategories({ currentId }: { currentId: TourCategoryId }) {
  const items = tourCategories
    .filter((category) => category.id !== currentId)
    .map((category) => ({
      id: category.id,
      title: category.shortTitle,
      description: category.intro,
      photo: category.photo,
      to: tourCategoryPaths[category.id],
    }));
  const cards = [
    ...items,
    {
      id: "all",
      title: "All tours & day trips",
      description:
        "Find more ways to spend your days in Israel. Discover every destination and interest, from historic cities to the desert and the sea.",
      photo: toursHubHero,
      to: "/tours/" as const,
    },
  ];
  return (
    <section aria-labelledby="more-tour-categories-h" className="mt-14">
      <h2 id="more-tour-categories-h" className="text-3xl font-semibold">
        Explore more tour categories
      </h2>
      <ul className="mt-5 grid gap-4 sm:grid-cols-2">
        {cards.map((card) => (
          <li key={card.id} className="min-w-0">
            <article className="flex h-full gap-4 rounded-2xl border bg-card p-4 transition-shadow hover:border-primary/40 hover:shadow-md">
              <div className="flex min-w-0 flex-1 flex-col items-start">
                <h3 className="text-xl font-semibold leading-tight">{card.title}</h3>
                <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-muted-foreground">
                  {card.description}
                </p>
                <Link
                  to={card.to}
                  className="mt-auto pt-3 text-sm font-semibold text-primary underline-offset-4 hover:underline"
                  aria-label={`Explore ${card.title}`}
                >
                  Explore tours
                </Link>
              </div>
              <HeavyResponsiveImage
                src={card.photo.src}
                srcSet={sharedCardSrcSet(card.photo.src)}
                sizes="240px"
                alt={card.photo.alt}
                width={160}
                height={200}
                loading="lazy"
                decoding="async"
                className="h-32 w-20 shrink-0 rounded-xl object-cover sm:w-24"
              />
            </article>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function TourCruiseCallout({ hub = false }: { hub?: boolean } = {}) {
  return (
    <section
      id="shore-excursions"
      aria-labelledby="cruise-h"
      className="mt-9 scroll-mt-24 rounded-2xl border bg-card px-4 py-4 sm:px-5"
    >
      <div className="flex items-start gap-3">
        <Anchor aria-hidden className="mt-0.5 size-5 shrink-0 text-primary" />
        <div className="min-w-0 flex-1">
          <h2 id="cruise-h" className="text-lg font-semibold sm:text-xl">
            {hub
              ? "Traveling to Israel on a Cruise Ship?"
              : "Shore Excursions from Haifa and Ashdod"}
          </h2>
          <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-muted-foreground">
            {hub
              ? "Discover a variety of shore excursions to Israel's landmarks, historic cities and natural attractions from the ports of Haifa and Ashdod."
              : "Explore dedicated shore excursions from Haifa and Ashdod. Confirm port pickup and return arrangements for your ship's schedule before booking."}
          </p>
          <nav
            aria-label="Shore excursions by port"
            className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2"
          >
            {tourCruisePorts.map((port) => (
              <Link
                key={port.id}
                to={port.to}
                className="text-sm font-semibold text-primary underline-offset-4 hover:underline focus-visible:rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                {port.id === "haifa" ? "Haifa shore excursions" : "Ashdod shore excursions"}
              </Link>
            ))}
          </nav>
        </div>
      </div>
    </section>
  );
}
