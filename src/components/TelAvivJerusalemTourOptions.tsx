import { ExternalProviderTourCard } from "@/components/ExternalProviderTourCard";
import { affiliateConfig } from "@/data/registry";
import { recordAffiliateTourClick } from "@/lib/tour-analytics";

export const telAvivJerusalemTours = [
  {
    id: "tlv-jerusalem-day-viator",
    title: "Jerusalem Full-Day Tour from Tel Aviv",
    description:
      "Old and New Jerusalem, guided sightseeing and round-trip hotel transport. Itinerary varies by day.",
    platform: "Viator",
    duration: "10 hrs",
    image: "/images/attractions/old-jerusalem-western-wall.webp",
    alt: "The Western Wall in Jerusalem",
    sourceUrl:
      "https://www.viator.com/tours/Tel-Aviv/Old-and-New-Jerusalem-Day-Trip-from-Tel-Aviv/d920-5209TEL211",
  },
  {
    id: "tlv-jerusalem-local-walk-viator",
    title: "Old City Guided Walking Tour",
    description:
      "Meet the guide at Jaffa Gate in Jerusalem. Arrange the train or bus from Tel Aviv and back yourself.",
    platform: "Viator",
    duration: "4 hrs",
    image: "/images/attractions/old-jerusalem-holy-sepulchre.webp",
    alt: "Church of the Holy Sepulchre in Jerusalem",
    sourceUrl: "https://www.viator.com/tours/Jerusalem/Old-Jerusalem-Holy-City-Tour/d921-6540P86",
  },
  {
    id: "tlv-jerusalem-bethlehem-gyg",
    title: "Jerusalem & Bethlehem Guided Day Trip",
    description:
      "Combined Old City and Nativity Church tour from Tel Aviv. Confirm return and entry eligibility.",
    platform: "GetYourGuide",
    duration: "10 hrs",
    image: "/images/attractions/old-jerusalem-temple-mount.webp",
    alt: "Dome of the Rock in Jerusalem",
    sourceUrl:
      "https://www.getyourguide.com/tel-aviv-l487/jerusalem-and-bethlehem-full-day-trip-from-tel-aviv-t22202/",
  },
] as const;

export function TelAvivJerusalemTourOptions() {
  const available = telAvivJerusalemTours.filter((tour) => affiliateConfig[tour.id]?.trackingUrl);
  if (!available.length) return null;
  return (
    <div className="mt-6">
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {available.map((tour) => {
          const href = affiliateConfig[tour.id]?.trackingUrl;
          if (!href) return null;
          return (
            <ExternalProviderTourCard
              key={tour.id}
              testId="tel-aviv-jerusalem-tour-card"
              title={tour.title}
              description={tour.description}
              platform={tour.platform}
              duration={tour.duration}
              image={tour.image}
              alt={tour.alt}
              href={href}
              omitMissingDetails
              onClick={() =>
                recordAffiliateTourClick({
                  pageId: "tlv_jerusalem",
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
      <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
        These independent tours are booked through their respective platforms. Check current prices,
        pickup and return arrangements, admissions, availability and cancellation terms. I may earn
        a commission from qualifying bookings.
      </p>
    </div>
  );
}
