import { RelatedPhotoCard } from "@/components/RelatedPhotoCard";
import { IconTripPlanningCard } from "@/components/IconTripPlanningLinks";
import { GuideResponsiveImage } from "@/components/GuideResponsiveImage";
import { guideHeroPhotoForPath } from "@/lib/guide-hero-photos";
import type { LinkProps } from "@tanstack/react-router";
import {
  BookOpen,
  CalendarDays,
  CarFront,
  Church,
  Clock,
  Plane,
  type LucideIcon,
} from "lucide-react";
import { christianToursHero } from "@/data/christianToursGuide";
import jerusalemCity from "@/assets/home/jerusalem-old-city.webp";
import oldCity from "@/assets/guides/2026-11/jerusalem-old-city-market-lanes.webp";
import churches from "@/assets/guides/holy-sepulchre.jpg";
import deadSeaRoute from "@/assets/guides/2026-10/jerusalem-to-the-dead-sea.webp";

/** Six illustrated, contextually relevant links, followed by secondary planning. */
const related: {
  title: string;
  description: string;
  to: LinkProps["to"];
  image: string;
  alt: string;
}[] = [
  {
    title: "Jerusalem Travel Guide",
    description: "Plan the city sites and neighbourhoods around a Bethlehem visit.",
    to: "/travel-blog/jerusalem-travel-guide/",
    image: jerusalemCity,
    alt: "Jerusalem Old City skyline",
  },
  {
    title: "Jerusalem's Old City",
    description: "Find Damascus Gate, the historic quarters and walking routes.",
    to: "/attractions/old-city-jerusalem/",
    image: oldCity,
    alt: "Historic market lanes in Jerusalem’s Old City",
  },
  {
    title: "Churches in Jerusalem",
    description: "Explore Christian heritage sites before or after Bethlehem.",
    to: "/travel-blog/churches-in-jerusalem/",
    image: churches,
    alt: "Church of the Holy Sepulchre in Jerusalem",
  },
  {
    title: "Jerusalem to the Dead Sea",
    description: "Compare another popular road excursion, buses and tours.",
    to: "/travel-blog/jerusalem-to-the-dead-sea/",
    image: deadSeaRoute,
    alt: "Road through the desert toward the Dead Sea",
  },
  {
    title: "Christian Tours in Israel",
    description: "Explore biblical sites, pilgrimage routes and guided visits around Israel.",
    to: "/travel-blog/christian-tours-in-israel/",
    image: christianToursHero.src,
    alt: christianToursHero.alt,
  },
  {
    title: "Where to Stay in Jerusalem",
    description: "Choose a hotel neighbourhood suited to an early departure.",
    to: "/travel-blog/where-to-stay-in-jerusalem/",
    image: "/images/city-stays/jerusalem-downtown.webp",
    alt: "Jerusalem downtown district",
  },
];
const next: { title: string; description: string; to: LinkProps["to"]; icon: LucideIcon }[] = [
  {
    title: "Getting Around Israel",
    description: "Compare trains, buses, taxis and private travel.",
    to: "/travel-blog/getting-around-israel/",
    icon: BookOpen,
  },
  {
    title: "Israel's Calendar of Events",
    description: "Check holidays and religious dates.",
    to: "/travel-blog/calendar-of-events/",
    icon: CalendarDays,
  },
  {
    title: "Jerusalem Tours",
    description: "Compare guided visits and day trips.",
    to: "/tours/jerusalem/",
    icon: Church,
  },
  {
    title: "Best Time to Visit Israel",
    description: "Plan for seasons and busy dates.",
    to: "/travel-blog/best-time-to-visit-israel/",
    icon: Clock,
  },
  {
    title: "Airport to Jerusalem",
    description: "Choose your arrival transport from Ben Gurion.",
    to: "/travel-blog/ben-gurion-airport-to-jerusalem/",
    icon: Plane,
  },
  {
    title: "Private Driver in Israel",
    description: "Discuss a tailored journey to or from Jerusalem.",
    to: "/private-driver-in-israel/",
    icon: CarFront,
  },
];

export function BethlehemGuideFollowUps() {
  return (
    <>
      <section
        aria-labelledby="bethlehem-related-h"
        className="mt-12"
        data-testid="bethlehem-related-guides"
      >
        <h2 id="bethlehem-related-h" className="text-2xl font-bold leading-tight sm:text-3xl">
          Related practical guides
        </h2>
        <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {related.map((item) => (
            <li key={String(item.to)} className="min-w-0">
              <RelatedPhotoCard
                to={item.to}
                title={item.title}
                description={item.description}
                appearance="followUp"
              >
                <GuideResponsiveImage
                  src={guideHeroPhotoForPath(String(item.to))?.src ?? item.image}
                  alt={guideHeroPhotoForPath(String(item.to))?.alt ?? item.alt}
                  width={600}
                  height={400}
                  loading="lazy"
                  decoding="async"
                  className="aspect-[3/2] w-full object-cover"
                />
              </RelatedPhotoCard>
            </li>
          ))}
        </ul>
      </section>
      <section
        aria-labelledby="bethlehem-next-h"
        className="mt-12"
        data-testid="bethlehem-next-steps"
      >
        <h2 id="bethlehem-next-h" className="text-2xl font-bold leading-tight sm:text-3xl">
          Plan the next part of your trip
        </h2>
        <ul className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-3">
          {next.map(({ title, description, to, icon: Icon }) => (
            <li key={String(to)} className="min-w-0">
              <IconTripPlanningCard
                item={{ title, description, to, icon: Icon }}
                appearance="vertical"
              />
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
