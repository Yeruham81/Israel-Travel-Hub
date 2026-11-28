import { guideDirectory } from "@/data/generated/guide-directory";
import { CANONICAL_ORIGIN, jsonLd, pageMeta } from "@/lib/site";

const path = "/travel-blog/";
const title = "Israel travel guides: transport, destinations and trip planning";
const description =
  "Browse guides to Israel's airport arrivals, taxis, public transport, hotel areas, Jerusalem, the Dead Sea, attractions and day trips.";

export const routeHead = () => {
  const head = pageMeta({
    title,
    description,
    path,
    crumbs: [
      { name: "Home", path: "/" },
      { name: "Travel guides", path },
    ],
  });
  return {
    ...head,
    scripts: [
      ...head.scripts,
      jsonLd({
        "@context": "https://schema.org",
        "@type": "CollectionPage",
        name: title,
        description,
        url: CANONICAL_ORIGIN + path,
        mainEntity: {
          "@type": "ItemList",
          itemListElement: guideDirectory.map((guide, index) => ({
            "@type": "ListItem",
            position: index + 1,
            name: guide.title,
            url: CANONICAL_ORIGIN + guide.to,
          })),
        },
      }),
    ],
  };
};
