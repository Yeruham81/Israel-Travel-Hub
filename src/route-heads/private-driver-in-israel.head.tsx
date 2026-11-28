import { privateDriverHero } from "@/data/privateDriver";
import { authorLd } from "@/lib/author";
import { CANONICAL_ORIGIN, jsonLd, pageMeta } from "@/lib/site";

const path = "/private-driver-in-israel/";
const title = "Private driver in Israel: intercity transfers and day hire";
const description =
  "Hire a private driver in Israel for hotel-to-hotel journeys, full-day itineraries and multiple stops. Share your route and request a written quote.";

export const routeHead = () => {
  const head = pageMeta({
    title,
    description,
    path,
    image: privateDriverHero.src,
    imageAlt: privateDriverHero.alt,
    crumbs: [
      { name: "Home", path: "/" },
      { name: "Private driver", path },
    ],
  });
  const url = CANONICAL_ORIGIN + path;
  return {
    ...head,
    scripts: [
      ...head.scripts,
      jsonLd({
        "@context": "https://schema.org",
        "@type": ["Service", "TaxiService"],
        "@id": url + "#service",
        url,
        name: "Private driver in Israel",
        description,
        serviceType: "Private driver and intercity transfers",
        provider: authorLd(),
        areaServed: { "@type": "Country", name: "Israel" },
      }),
    ],
  };
};
