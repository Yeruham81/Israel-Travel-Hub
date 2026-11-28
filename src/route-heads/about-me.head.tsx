import { CANONICAL_ORIGIN, jsonLd, pageMeta } from "@/lib/site";
import { authorLd } from "@/lib/author";

export const routeHead = () => {
  const meta = pageMeta({
    title: "About Moshe Barak | Private Driver & Airport Transfers in Israel",
    description:
      "Meet Moshe Barak, a private driver with over 20 years of experience helping travelers explore Israel. Learn about his services and read client reviews.",
    path: "/about-me/",
    crumbs: [
      { name: "Home", path: "/" },
      { name: "About me", path: "/about-me/" },
    ],
  });
  const person = authorLd();
  return {
    ...meta,
    scripts: [
      ...meta.scripts,
      jsonLd({
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": ["AboutPage", "ProfilePage"],
            "@id": CANONICAL_ORIGIN + "/about-me/#webpage",
            url: CANONICAL_ORIGIN + "/about-me/",
            name: "About Moshe Barak",
            inLanguage: "en",
            isPartOf: { "@id": CANONICAL_ORIGIN + "/#website" },
            mainEntity: { "@id": person["@id"] },
          },
          person,
        ],
      }),
    ],
  };
};
