import { HeavyResponsiveImage } from "@/components/HeavyResponsiveImage";
import { sharedCardSrcSet } from "@/lib/shared-card-srcset";
import { Link, type LinkProps } from "@tanstack/react-router";
import mountZion from "@/assets/guides/mount-zion.jpg";
import tourPhoto from "@/assets/home/guided-tour-card.webp";

const related: {
  title: string;
  summary: string;
  to: LinkProps["to"];
  photo: string;
  alt: string;
}[] = [
  {
    title: "Walking through Jerusalem's Old City",
    summary: "Choose your gate, explore the quarters and plan a route from Lion's Gate.",
    to: "/attractions/old-city-jerusalem/",
    photo: "/images/attractions/jerusalem.webp",
    alt: "View across Jerusalem Old City",
  },
  {
    title: "Churches in Jerusalem",
    summary: "A practical guide to Christian sites around the Old City, Mount Zion and Ein Karem.",
    to: "/travel-blog/churches-in-jerusalem/",
    photo: "/images/jerusalem/church-of-all-nations.webp",
    alt: "Church of All Nations in Jerusalem",
  },
  {
    title: "Mount Zion",
    summary: "See the traditional Last Supper Room, Dormition Abbey and St Peter in Gallicantu.",
    to: "/attractions/mount-zion/",
    photo: mountZion,
    alt: "Dormition Abbey on Mount Zion",
  },
  {
    title: "Jerusalem travel guide",
    summary:
      "Plan the rest of your stay, including markets, museums, transport and neighbourhoods.",
    to: "/travel-blog/jerusalem-travel-guide/",
    photo: "/images/attractions/hero-jerusalem.webp",
    alt: "Panorama of Jerusalem's historic centre",
  },
  {
    title: "Jerusalem tours & day trips",
    summary: "Browse sightseeing routes and guided experiences offered by independent operators.",
    to: "/tours/jerusalem/",
    photo: tourPhoto,
    alt: "Jerusalem sightseeing tour scene",
  },
  {
    title: "Where to stay in Jerusalem",
    summary: "Compare hotel areas near the Old City, Mamilla, downtown and other neighbourhoods.",
    to: "/travel-blog/where-to-stay-in-jerusalem/",
    photo: "/images/city-stays/jerusalem-mamilla.webp",
    alt: "Jerusalem Mamilla and Old City district",
  },
];

export function MountOlivesRelatedGuides() {
  return (
    <section
      aria-labelledby="olives-related-heading"
      className="mt-12 border-t pt-8"
      data-testid="mount-olives-related-guides"
    >
      <h2 id="olives-related-heading" className="text-2xl font-semibold sm:text-3xl">
        Explore more around Jerusalem
      </h2>
      <p className="mt-2 max-w-3xl text-sm leading-relaxed text-muted-foreground">
        Continue into the Old City, choose another sacred site or plan the rest of your stay.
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
