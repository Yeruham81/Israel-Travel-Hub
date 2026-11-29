import { HeavyResponsiveImage } from "@/components/HeavyResponsiveImage";
import { sharedCardSrcSet } from "@/lib/shared-card-srcset";
import { Link, type LinkProps } from "@tanstack/react-router";
import tourPhoto from "@/assets/home/guided-tour-card.webp";

type Related = { title: string; summary: string; to: LinkProps["to"]; photo: string; alt: string };
const related: Related[] = [
  {
    title: "Jerusalem's Old City",
    summary:
      "Walk through the gates and quarters, and connect Mount Zion with the Jewish and Armenian Quarters.",
    to: "/attractions/old-city-jerusalem/",
    photo: "/images/attractions/jerusalem.webp",
    alt: "Jerusalem Old City walls and skyline",
  },
  {
    title: "Churches in Jerusalem",
    summary: "Find other important Christian landmarks and organise a wider Jerusalem pilgrimage.",
    to: "/travel-blog/churches-in-jerusalem/",
    photo: "/images/jerusalem/church-of-all-nations.webp",
    alt: "Church of All Nations at Gethsemane",
  },
  {
    title: "Mount of Olives",
    summary: "The famous lookout, Palm Sunday road, Dominus Flevit and the Garden of Gethsemane.",
    to: "/attractions/mount-of-olives/",
    photo: "/images/attractions/mount-of-olives.webp",
    alt: "Mount of Olives hillside with Church of All Nations",
  },
  {
    title: "Jerusalem travel guide",
    summary:
      "Markets, historic neighbourhoods, local transport and ideas for spending more time in the city.",
    to: "/travel-blog/jerusalem-travel-guide/",
    photo: "/images/attractions/hero-jerusalem.webp",
    alt: "View across Jerusalem",
  },
  {
    title: "Jerusalem tours & day trips",
    summary:
      "Discover sightseeing itineraries and guided experiences covering the city and its holy places.",
    to: "/tours/jerusalem/",
    photo: tourPhoto,
    alt: "Sightseeing scene",
  },
  {
    title: "Where to stay in Jerusalem",
    summary: "Compare Mamilla, the Old City surroundings, downtown and other accommodation areas.",
    to: "/travel-blog/where-to-stay-in-jerusalem/",
    photo: "/images/city-stays/jerusalem-mamilla.webp",
    alt: "Mamilla area in central Jerusalem",
  },
];

export function MountZionRelatedGuides() {
  return (
    <section
      aria-labelledby="zion-related-heading"
      className="mt-12 border-t pt-8"
      data-testid="mount-zion-related-guides"
    >
      <h2 id="zion-related-heading" className="text-2xl font-semibold sm:text-3xl">
        Explore more around Jerusalem
      </h2>
      <p className="mt-2 max-w-3xl text-sm leading-relaxed text-muted-foreground">
        Keep exploring after Mount Zion, or plan the rest of your time in Jerusalem.
      </p>
      <ul className="mt-5 grid grid-cols-2 gap-4 lg:grid-cols-3">
        {related.map((item) => (
          <li key={String(item.to)}>
            <Link
              to={item.to}
              className="editorial-card-link group flex h-full min-w-0 flex-col overflow-hidden rounded-xl border bg-card transition-colors hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <HeavyResponsiveImage
                loading="lazy"
                decoding="async"
                width={112}
                height={104}
                src={item.photo}
                srcSet={sharedCardSrcSet(item.photo)}
                sizes="auto, (min-width: 1024px) 340px, calc(50vw - 24px)"
                alt={item.alt}
                className="aspect-[16/9] h-auto w-full object-cover"
              />
              <span className="flex min-w-0 flex-1 flex-col self-stretch p-3 sm:p-4">
                <span className="font-semibold leading-snug group-hover:text-primary">
                  {item.title}
                </span>
                <span className="mt-1 line-clamp-3 text-xs leading-relaxed text-muted-foreground">
                  {item.summary}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
