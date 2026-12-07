import { getContentDates } from "@/lib/content-dates";
import defaultSharePhoto from "@/assets/home/jerusalem-old-city.webp";
import seoOverrides from "@/data/seo-overrides.json";
import { mosheBarakAuthor } from "@/data/site-identity";
import { tourismEntities } from "@/lib/tourism-schema";

/** Only the permanent www domain may be indexed, even if a preview is misconfigured. */
export const PRODUCTION_CANONICAL_ORIGIN = "https://www.israel-taxi.com";

/** Pure launch configuration: no publishing or indexing changes occur here. */
export function siteConfig(env: { VITE_CANONICAL_ORIGIN?: string; VITE_INDEXABLE?: string }) {
  const configuredOrigin = (env.VITE_CANONICAL_ORIGIN || "").trim().replace(/\/+$/, "");
  const origin = configuredOrigin || PRODUCTION_CANONICAL_ORIGIN;
  // A default canonical address is not permission to index a local/preview build.
  return {
    origin,
    indexable: env.VITE_INDEXABLE === "true" && configuredOrigin === PRODUCTION_CANONICAL_ORIGIN,
  };
}

export const SITE_CONFIG = siteConfig({
  VITE_CANONICAL_ORIGIN: import.meta.env["VITE_CANONICAL_ORIGIN"] || "",
  VITE_INDEXABLE: import.meta.env["VITE_INDEXABLE"] || "",
});
export const CANONICAL_ORIGIN = SITE_CONFIG.origin;
export const INDEXABLE = SITE_CONFIG.indexable;

export const SITE_NAME = "Israel Taxi & Travel";
export const ORGANIZATION_LOGO_PATH = "/images/organization-logo.webp";

export function organizationPublisherLd(origin = CANONICAL_ORIGIN) {
  return {
    "@type": "Organization",
    "@id": `${origin}/#organization`,
    name: SITE_NAME,
    url: `${origin}/`,
  };
}

export function authorEntityId(origin = CANONICAL_ORIGIN) {
  return `${origin}/about-me/#moshe-barak`;
}

export function organizationLd(origin = CANONICAL_ORIGIN) {
  return {
    ...organizationPublisherLd(origin),
    description: "Private airport transfers, travel planning and practical Israel travel guides.",
    sameAs: [mosheBarakAuthor.reviewsUrl],
    founder: { "@id": authorEntityId(origin) },
    areaServed: { "@type": "Country", name: "Israel" },
    logo: `${origin}${ORGANIZATION_LOGO_PATH}`,
  };
}

export function websiteReference(origin = CANONICAL_ORIGIN) {
  return { "@id": origin + "/#website" };
}

/** Normalize canonical editorial identity, topic entities and verified page-level dates. */
function editorialLd(item: Record<string, unknown>) {
  const type = item["@type"];
  const article = type === "Article";
  const collection = type === "CollectionPage";
  const pageTypes = ["WebPage", "AboutPage", "ProfilePage"];
  const types = Array.isArray(type) ? type : [type];
  const page = types.some((value) => typeof value === "string" && pageTypes.includes(value));
  if (!article && !collection && !(page && (item["@id"] || item["@context"]))) return item;
  const url = article ? item["mainEntityOfPage"] : item["url"];
  if (typeof url !== "string" || !url.startsWith(CANONICAL_ORIGIN + "/")) return item;
  const dates = getContentDates(url.slice(CANONICAL_ORIGIN.length));
  const dated = dates
    ? { ...item, datePublished: dates.publishedAt, dateModified: dates.updatedAt }
    : item;
  if (!article && !collection) return dated;
  const editorial = {
    ...(typeof item["description"] === "string" ? { description: item["description"] } : {}),
    ...(typeof item["image"] === "string" ? { image: item["image"] } : {}),
  };
  const places = tourismEntities(url, CANONICAL_ORIGIN, editorial);
  const topics = item["about"] === undefined ? [] : [item["about"]].flat();
  const placeNames = new Set(places.map((place) => place.name));
  const otherTopics = topics.filter((topic) => typeof topic !== "string" || !placeNames.has(topic));
  const about = [
    ...otherTopics.map((topic) =>
      typeof topic === "string" ? { "@type": "Thing", name: topic } : topic,
    ),
    ...places,
  ];
  const primaryPlace = places.length === 1 ? places[0] : undefined;
  return {
    ...dated,
    "@id": url + (article ? "#article" : "#webpage"),
    inLanguage: "en",
    publisher: organizationPublisherLd(),
    isPartOf: websiteReference(),
    ...(about.length ? { about } : {}),
    ...(article && primaryPlace?.url === url ? { mainEntity: { "@id": primaryPlace["@id"] } } : {}),
  };
}

export type Crumb = { name: string; path: string };

/** Escape HTML-sensitive characters even when structured text contains markup. */
export function jsonLd(value: unknown) {
  return {
    type: "application/ld+json",
    // Give every existing site-publisher declaration the same canonical entity ID.
    // External publishers and reference-only nodes are deliberately left untouched.
    children: JSON.stringify(value, (key, item) => {
      if (key === "publisher" && item?.["@type"] === "Organization" && item.name === SITE_NAME) {
        return { ...item, ...organizationPublisherLd() };
      }
      return item && typeof item === "object" ? editorialLd(item) : item;
    })
      .replaceAll("<", "\\u003c")
      .replaceAll(">", "\\u003e")
      .replaceAll("&", "\\u0026"),
  };
}

export function breadcrumbLd(crumbs: Crumb[], origin = CANONICAL_ORIGIN) {
  return jsonLd({
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: crumbs.map((c, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: c.name,
      item: origin + c.path,
    })),
  });
}

type SeoOverride = {
  title?: string;
  description?: string;
  og_title?: string;
  og_description?: string;
  og_image?: string;
};

export function pageMeta(
  opts: {
    title: string;
    description: string;
    path: string;
    type?: string;
    crumbs?: Crumb[];
    image?: string;
    imageAlt?: string;
  },
  config = SITE_CONFIG,
) {
  const url = config.origin + opts.path;
  const dates = getContentDates(opts.path);
  const override = (seoOverrides as Record<string, SeoOverride>)[opts.path];
  const title = override?.title ?? opts.title;
  const description = override?.description ?? opts.description;
  const shareImage = new URL(override?.og_image || opts.image || defaultSharePhoto, config.origin)
    .href;
  return {
    meta: [
      { title },
      { name: "description", content: description },
      { name: "robots", content: config.indexable ? "index,follow" : "noindex,nofollow" },
      { property: "og:title", content: override?.og_title ?? title },
      { property: "og:description", content: override?.og_description ?? description },
      { property: "og:type", content: opts.type ?? "website" },
      { property: "og:url", content: url },
      ...(shareImage
        ? [
            { property: "og:image", content: shareImage },
            ...(opts.imageAlt && !override?.og_image
              ? [{ property: "og:image:alt", content: opts.imageAlt }]
              : []),
            { name: "twitter:image", content: shareImage },
          ]
        : []),
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: url }],
    scripts: [
      ...(opts.crumbs ? [breadcrumbLd(opts.crumbs, config.origin)] : []),
      ...(dates &&
      [
        "/",
        "/privacy-policy/",
        "/terms-of-use/",
        "/airport-transfers/",
        "/private-driver-in-israel/",
      ].includes(opts.path)
        ? [
            jsonLd({
              "@context": "https://schema.org",
              "@type": "WebPage",
              "@id": url + "#webpage",
              url,
              name: title,
              datePublished: dates.publishedAt,
              dateModified: dates.updatedAt,
            }),
          ]
        : []),
    ],
  };
}
