import { attractionGuides } from "@/data/attractionGuides";
import { attractionPath, isRegionalOverview, type AttractionId } from "@/data/attractionGuideTypes";
import { CANONICAL_ORIGIN, SITE_NAME, jsonLd, pageMeta } from "@/lib/site";
import { authorLd } from "@/lib/author";

export function attractionMeta(id: AttractionId) {
  const a = attractionGuides[id];
  const path = attractionPath(id);
  const parent = isRegionalOverview(id)
    ? { name: "Travel guides", path: "/travel-blog/" }
    : { name: "Attractions", path: "/attractions/" };
  const base = pageMeta({
    title: a.title,
    description: a.description,
    path,
    type: "article",
    crumbs: [{ name: "Home", path: "/" }, parent, { name: a.title, path }],
    ...(a.image ? { image: a.image.src, imageAlt: a.image.alt } : {}),
  });
  const url = CANONICAL_ORIGIN + path;
  return {
    ...base,
    scripts: [
      ...base.scripts,
      jsonLd({
        "@context": "https://schema.org",
        "@type": "Article",
        "@id": url + "#article",
        mainEntityOfPage: url,
        headline: a.title,
        description: a.description,
        inLanguage: "en",
        author: authorLd(),
        publisher: { "@type": "Organization", name: SITE_NAME, url: CANONICAL_ORIGIN },
        ...(a.image ? { image: new URL(a.image.src, CANONICAL_ORIGIN).href } : {}),
        citation: a.official.map((o) => o.url),
      }),
    ],
  };
}
