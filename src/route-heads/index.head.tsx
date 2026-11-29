import lcpHeroMobile from "@/assets/home/hero-refresh-tel-aviv-coastline-v3-mobile.webp";
import lcpHeroMedium from "@/assets/home/hero-refresh-tel-aviv-coastline-v2-medium.webp";
import lcpHeroLarge from "@/assets/home/hero-refresh-tel-aviv-coastline-v2-large.webp";
import { CANONICAL_ORIGIN, SITE_NAME, jsonLd, organizationLd, pageMeta } from "@/lib/site";
import { authorLd } from "@/lib/author";

export const routeHead = () => {
  const meta = pageMeta({
    title: "Israel Travel Guides: Airport Transfers, Tours, Hotels & Attractions",
    description:
      "Plan Israel airport transfers, tours, shore excursions, accommodation and attractions with practical local travel guides and clear booking options.",
    path: "/",
  });
  // HTML head discovery rather than waiting for the <picture> far below the
  // global navigation. The media constraints match HeroCarousel's sources:
  // the browser fetches ONE asset at the viewport's appropriate size.
  return {
    ...meta,
    scripts: [
      ...meta.scripts,
      jsonLd({
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "WebSite",
            "@id": CANONICAL_ORIGIN + "/#website",
            url: CANONICAL_ORIGIN + "/",
            name: SITE_NAME,
            inLanguage: "en",
            publisher: { "@id": CANONICAL_ORIGIN + "/#organization" },
          },
          organizationLd(),
          authorLd(),
        ],
      }),
    ],
    links: [
      ...meta.links,
      {
        rel: "preload",
        as: "image",
        type: "image/webp",
        href: lcpHeroMobile,
        media: "(max-width: 767px)",
        fetchPriority: "high",
      },
      {
        rel: "preload",
        as: "image",
        type: "image/webp",
        href: lcpHeroMedium,
        media: "(min-width: 768px) and (max-width: 1800px)",
        fetchPriority: "high",
      },
      {
        rel: "preload",
        as: "image",
        type: "image/webp",
        href: lcpHeroLarge,
        media: "(min-width: 1801px)",
        fetchPriority: "high",
      },
    ],
  };
};
