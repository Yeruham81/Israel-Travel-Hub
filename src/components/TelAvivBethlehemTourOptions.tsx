import { ExternalProviderTourCard } from "@/components/ExternalProviderTourCard";
import { photoCreditEntries } from "@/components/PhotoCreditsDisclosure";
import { affiliateConfig } from "@/data/registry";
import { telAvivBethlehemTourCards } from "@/data/telAvivBethlehemTourOffers";
import { recordOutboundClick } from "@/lib/outbound";
import bethlehem from "@/assets/home/bethlehem-nativity.webp";
import nativity from "@/assets/guides/dead-sea-excursions/bethlehem-nativity.webp";
import milkGrotto from "@/assets/guides/bethlehem/milk-grotto.jpg";
import jerusalem from "@/assets/jerusalem/east-jerusalem.webp";
import jordan from "@/assets/guides/dead-sea-excursions/jordan-river-qasr-al-yahud.webp";
import deadSea from "@/assets/guides/dead-sea-ein-bokek-shore.webp";

const photos = {
  bethlehem: {
    src: bethlehem,
    alt: "Church of the Nativity and surrounding Bethlehem buildings",
    credit: "Britchi Mirela / Wikimedia Commons · CC BY-SA 4.0 (resized)",
    sourceUrl:
      "https://commons.wikimedia.org/wiki/File:Palestine,_Bethlehem,_Church_of_the_Nativity_or_Birthplace_of_Jesus_(Square).jpg",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
  },
  nativity: { src: nativity, alt: "Interior of the Church of the Nativity" },
  "milk-grotto": { src: milkGrotto, alt: "Devotional interior at Bethlehem's Milk Grotto" },
  jerusalem: { src: jerusalem, alt: "Damascus Gate in Jerusalem" },
  jordan: { src: jordan, alt: "Baptismal site beside the Jordan River" },
  "dead-sea": { src: deadSea, alt: "Dead Sea shoreline at Ein Bokek" },
} as const;

export function telAvivBethlehemTourPhotoCredits() {
  return photoCreditEntries(
    telAvivBethlehemTourCards
      .filter((tour) => Boolean(affiliateConfig[tour.id]?.trackingUrl))
      .map((tour) => photos[tour.photoId]),
  );
}

export function TelAvivBethlehemTourOptions() {
  const tours = telAvivBethlehemTourCards.filter((tour) =>
    Boolean(affiliateConfig[tour.id]?.trackingUrl),
  );
  if (!tours.length) return null;
  return (
    <section
      aria-labelledby="tel-aviv-bethlehem-tours-h"
      className="mt-6"
      data-testid="tel-aviv-bethlehem-tour-options"
    >
      <h3 id="tel-aviv-bethlehem-tours-h" className="text-2xl font-semibold">
        Compare Tours Starting in Tel Aviv
      </h3>
      <p className="mt-2 max-w-3xl text-sm leading-relaxed text-muted-foreground">
        Compare Bethlehem-only tours, private excursions and combined day trips. Check Tel Aviv
        pickup and return before booking. I may earn a commission through these affiliate links.
      </p>
      <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {tours.map((tour) => {
          const photo = photos[tour.photoId];
          const href = affiliateConfig[tour.id]?.trackingUrl;
          if (!href) return null;
          return (
            <ExternalProviderTourCard
              key={tour.id}
              testId="tel-aviv-bethlehem-tour-card"
              title={tour.title}
              description={tour.subtitle}
              platform={tour.provider}
              duration={tour.duration}
              image={photo.src}
              alt={photo.alt}
              rating={tour.rating}
              price={tour.price}
              href={href}
              onClick={() =>
                recordOutboundClick({
                  pageId: "tlv_bethlehem",
                  productId: tour.id,
                  offerId: tour.id,
                })
              }
            />
          );
        })}
      </div>
      <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
        Prices and review totals are indicative snapshots checked on 19 December 2026, not live
        inventory. Independent operators set availability, inclusions, prices and cancellation
        terms. Select the Tel Aviv departure option, confirm the end point, guiding, admissions,
        walking requirements and current access before booking.
      </p>
    </section>
  );
}
