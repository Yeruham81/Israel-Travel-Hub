import { ExternalProviderTourCard } from "@/components/ExternalProviderTourCard";
import { photoCreditEntries } from "@/components/PhotoCreditsDisclosure";
import { affiliateConfig } from "@/data/registry";
import {
  telAvivBethlehemSearchLinks,
  telAvivBethlehemTourCards,
} from "@/data/telAvivBethlehemTourOffers";
import { relFor } from "@/lib/outbound";
import { recordAffiliateTourClick } from "@/lib/tour-analytics";
import shepherdsField from "@/assets/guides/bethlehem/shepherds-field-chapel.webp";
import nativity from "@/assets/guides/dead-sea-excursions/bethlehem-nativity.webp";
import milkGrotto from "@/assets/guides/bethlehem/milk-grotto.jpg";
import jerusalem from "@/assets/jerusalem/east-jerusalem.webp";
import jordan from "@/assets/guides/dead-sea-excursions/jordan-river-qasr-al-yahud.webp";
import deadSea from "@/assets/guides/dead-sea-ein-bokek-shore.webp";

const photos = {
  "shepherds-field": {
    src: shepherdsField,
    alt: "Nativity mural inside Shepherds' Field Chapel in Beit Sahour near Bethlehem",
    credit: "Armineaghayan / Wikimedia Commons · CC BY-SA 4.0 (resized)",
    sourceUrl:
      "https://commons.wikimedia.org/wiki/File:Shepherds_Field_Chapel,_Roman_Catholic_(Beit_Sahour)-interior_(2).jpg",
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
  const searchLinks = telAvivBethlehemSearchLinks.flatMap((link) => {
    const href = affiliateConfig[link.id]?.trackingUrl;
    return href ? [{ ...link, href }] : [];
  });
  if (!tours.length) return null;
  return (
    <section
      id="tel-aviv-bethlehem-tour-options"
      aria-labelledby="tel-aviv-bethlehem-tours-h"
      className="mt-6 scroll-mt-24"
      data-testid="tel-aviv-bethlehem-tour-options"
    >
      <h3 id="tel-aviv-bethlehem-tours-h" className="text-2xl font-semibold">
        Compare Tours Starting in Tel Aviv
      </h3>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
        Compare Bethlehem-only tours, private excursions and combined day trips.
        {searchLinks.length > 0 && (
          <>
            {" Browse more Bethlehem tours from Tel Aviv on "}
            {searchLinks.map((link, index) => (
              <span key={link.id}>
                {index > 0 && " and "}
                <a
                  href={link.href}
                  target="_blank"
                  rel={relFor(true)}
                  className="text-primary underline underline-offset-4"
                  onClick={() =>
                    recordAffiliateTourClick({
                      pageId: "tlv_bethlehem",
                      productId: link.id,
                      offerId: link.id,
                      provider: link.provider,
                      linkUrl: link.href,
                    })
                  }
                >
                  {link.provider}
                </a>
              </span>
            ))}
            {"."}
          </>
        )}{" "}
        Check Tel Aviv pickup and return before booking.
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
                recordAffiliateTourClick({
                  pageId: "tlv_bethlehem",
                  productId: tour.id,
                  offerId: tour.id,
                  provider: tour.provider,
                  linkUrl: href,
                })
              }
            />
          );
        })}
      </div>
      <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
        These tours are operated by independent providers and booked through their own platforms.
        Tour details, availability, prices and booking conditions are set by the operators and may
        change. Before booking, check the departure date and location, itinerary, guiding, walking
        requirements, admissions, meeting and return arrangements, and cancellation policy directly
        with the booking provider.
      </p>
    </section>
  );
}
