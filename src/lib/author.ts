import { mosheBarakAuthor } from "@/data/site-identity";
import portrait from "@/assets/airport-transfers/moshe.webp";
import { authorEntityId, CANONICAL_ORIGIN, organizationPublisherLd } from "@/lib/site";

export function authorLd() {
  return {
    "@type": "Person",
    "@id": authorEntityId(),
    name: mosheBarakAuthor.name,
    url: authorEntityId(),
    description: [mosheBarakAuthor.experience, mosheBarakAuthor.bio].filter(Boolean).join(" "),
    sameAs: [mosheBarakAuthor.reviewsUrl],
    image: new URL(portrait, CANONICAL_ORIGIN).href,
    jobTitle: mosheBarakAuthor.role,
    worksFor: organizationPublisherLd(),
    workLocation: { "@type": "Country", name: "Israel" },
    knowsAbout: ["Israel travel", "Airport transfers", "Private transportation", "Trip planning"],
  };
}
