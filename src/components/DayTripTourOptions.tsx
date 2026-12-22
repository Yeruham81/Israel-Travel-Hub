import { ExternalProviderTourCard } from "@/components/ExternalProviderTourCard";
import { telAvivDayTripTours } from "@/data/dayTripTours";
import { affiliateConfig } from "@/data/registry";
import { relFor } from "@/lib/outbound";
import { recordAffiliateTourClick } from "@/lib/tour-analytics";
import { stage5PhotoSrcSet } from "@/lib/stage5-photo-variants";

const pageId = "day_trips_tlv";

export function DayTripTourOptions({
  sectionId,
  onQuote,
}: {
  sectionId: string;
  onQuote: (subject: string) => void;
}) {
  const group = telAvivDayTripTours[sectionId];
  if (!group) return null;
  return (
    <div className="mt-6 space-y-4">
      <h3 className="text-xl font-semibold">Recommended Organized Tours from Tel Aviv</h3>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {group.tours.map((tour) => {
          const href = affiliateConfig[tour.id]?.trackingUrl;
          if (!href) return null;
          return (
            <ExternalProviderTourCard
              key={tour.id}
              testId="tel-aviv-day-trip-tour-card"
              title={tour.title}
              description={tour.description}
              platform={tour.platform}
              duration={tour.duration}
              image={tour.image}
              imageSrcSet={stage5PhotoSrcSet(tour.image)}
              alt={tour.alt}
              href={href}
              rating={tour.rating}
              price={tour.price}
              onClick={() =>
                recordAffiliateTourClick({
                  pageId,
                  productId: tour.id,
                  offerId: tour.id,
                  provider: tour.platform,
                  linkUrl: href,
                })
              }
            />
          );
        })}
      </div>
      <p className="text-sm leading-relaxed">
        Browse more {group.name} tours from Tel Aviv on{" "}
        {group.searchLinks.map((link, index) => {
          const href = affiliateConfig[link.id]?.trackingUrl;
          if (!href) return null;
          return (
            <span key={link.id}>
              {index > 0 && " and "}
              <a
                href={href}
                target="_blank"
                rel={relFor(true)}
                className="text-primary underline underline-offset-4"
                onClick={() =>
                  recordAffiliateTourClick({
                    pageId,
                    productId: link.id,
                    offerId: link.id,
                    provider: link.provider,
                    linkUrl: href,
                  })
                }
              >
                {link.provider}
              </a>
            </span>
          );
        })}
        .
      </p>
      <div className="rounded-xl border bg-muted/30 p-4">
        <p className="font-semibold">Prefer a private day trip to {group.name}?</p>
        <p className="mt-1 text-sm leading-relaxed">
          I can arrange a flexible round trip with a private driver from your Tel Aviv hotel.
        </p>
        <a
          href="#contact"
          className="mt-3 inline-block font-semibold text-primary underline underline-offset-4"
          onClick={() => onQuote("Private day trip from Tel Aviv to " + group.name)}
        >
          Request a personalized quote from Moshe Barak
        </a>
      </div>
    </div>
  );
}
