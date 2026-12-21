import { ExternalProviderTourCard } from "@/components/ExternalProviderTourCard";
import { affiliateConfig } from "@/data/registry";
import { relFor } from "@/lib/outbound";
import { recordAffiliateTourClick } from "@/lib/tour-analytics";

// Prices and rating totals checked on the exact product pages on 2026-12-21.
// Editorial snapshots, not live inventory.
export const telAvivJerusalemTours = [
  {
    id: "tlv-jerusalem-day-viator",
    title: "Jerusalem Full-Day Tour from Tel Aviv",
    description:
      "Old and New Jerusalem, guided sightseeing and return transport from selected Tel Aviv hotels.",
    platform: "Viator",
    duration: "10 hrs",
    image: "/images/attractions/old-jerusalem-western-wall.webp",
    alt: "The Western Wall in Jerusalem",
    rating: { value: 4.4, count: 307 },
    price: { amount: 95, currency: "USD", basis: "per_person" },
    sourceUrl:
      "https://www.viator.com/tours/Tel-Aviv/Old-and-New-Jerusalem-Day-Trip-from-Tel-Aviv/d920-5209TEL211",
  },
  {
    id: "tlv-jerusalem-old-city-gyg",
    title: "Jerusalem Old City Guided Day Tour",
    description:
      "Explore the Old City on a guided walking tour, with return transport from Abraham Tel Aviv.",
    platform: "GetYourGuide",
    duration: "7.5 hrs",
    image: "/images/attractions/old-jerusalem-cardo.webp",
    alt: "The historic Cardo in the Jewish Quarter of Jerusalem",
    rating: { value: 4.7, count: 64 },
    price: { amount: 84, currency: "USD", basis: "per_person" },
    sourceUrl:
      "https://www.getyourguide.com/tel-aviv-l487/jerusalem-guided-day-tour-from-tel-aviv-t148005/",
  },
  {
    id: "tlv-jerusalem-mount-zion-viator",
    title: "Jerusalem Old City and Mount Zion",
    description:
      "Later morning departure from Tel Aviv, guided visits to the Old City and Mount Zion, and return transport.",
    platform: "Viator",
    duration: "8–10 hrs",
    image: "/images/jerusalem/mount-zion/zion-gate.webp",
    alt: "Zion Gate in Jerusalem's Old City walls",
    rating: { value: 4.9, count: 12 },
    price: { amount: 70, currency: "USD", basis: "per_person" },
    sourceUrl:
      "https://www.viator.com/tours/Tel-Aviv/Jerusalem-Old-City-and-Mount-Zion-from-Tel-Aviv/d920-5209P124",
  },
  {
    id: "tlv-jerusalem-private-viator",
    title: "Private Jerusalem Tour from Tel Aviv",
    description:
      "Private guided tour for up to four people, with Tel Aviv hotel pickup and return.",
    platform: "Viator",
    duration: "9 hrs",
    image: "/images/attractions/old-jerusalem-tower-of-david.webp",
    alt: "Tower of David by Jaffa Gate in Jerusalem",
    rating: { value: 5, count: 17 },
    price: { amount: 925, currency: "USD", basis: "per_group", maxPartySize: 4 },
    sourceUrl:
      "https://www.viator.com/tours/Tel-Aviv/Jerusalem-Small-Group-Tour-from-Tel-Aviv/d920-13386P1",
  },
  {
    id: "tlv-jerusalem-local-walk-viator",
    title: "Old City Guided Walking Tour",
    description:
      "Meet the guide at Jaffa Gate in Jerusalem and arrange your own return transport from Tel Aviv.",
    platform: "Viator",
    duration: "4 hrs",
    image: "/images/attractions/old-jerusalem-holy-sepulchre.webp",
    alt: "Church of the Holy Sepulchre in Jerusalem",
    rating: { value: 4.8, count: 74 },
    price: { amount: 53, currency: "USD", basis: "per_person" },
    sourceUrl: "https://www.viator.com/tours/Jerusalem/Old-Jerusalem-Holy-City-Tour/d921-6540P86",
  },
  {
    id: "tlv-jerusalem-bethlehem-gyg",
    title: "Jerusalem & Bethlehem Guided Day Trip",
    description:
      "Old City and Church of the Nativity, with pickup and return in Tel Aviv. Check entry eligibility.",
    platform: "GetYourGuide",
    duration: "10 hrs",
    image: "/images/attractions/old-jerusalem-temple-mount.webp",
    alt: "Dome of the Rock in Jerusalem",
    rating: { value: 4.3, count: 1366 },
    price: { amount: 121, currency: "USD", basis: "per_person" },
    sourceUrl:
      "https://www.getyourguide.com/tel-aviv-l487/jerusalem-and-bethlehem-full-day-trip-from-tel-aviv-t22202/",
  },
] as const;

export const telAvivJerusalemSearchLinks = [
  {
    id: "tlv-jerusalem-search-viator",
    provider: "Viator",
    sourceUrl: "https://www.viator.com/searchResults/all?text=Jerusalem%20from%20Tel%20Aviv",
  },
  {
    id: "tlv-jerusalem-search-gyg",
    provider: "GetYourGuide",
    sourceUrl: "https://www.getyourguide.com/s/?q=Jerusalem%20from%20Tel%20Aviv",
  },
] as const;

export function TelAvivJerusalemTourOptions() {
  const available = telAvivJerusalemTours.filter((tour) => affiliateConfig[tour.id]?.trackingUrl);
  const searchLinks = telAvivJerusalemSearchLinks.flatMap((link) => {
    const href = affiliateConfig[link.id]?.trackingUrl;
    return href ? [{ ...link, href }] : [];
  });
  if (!available.length) return null;
  return (
    <div className="mt-6">
      {searchLinks.length > 0 && (
        <p className="mb-4 text-sm leading-relaxed text-muted-foreground">
          Browse more Jerusalem tours from Tel Aviv on{" "}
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
                    pageId: "tlv_jerusalem",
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
        </p>
      )}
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
              rating={tour.rating}
              price={tour.price}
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
        These tours are operated by independent providers and booked through their own platforms.
        Prices and ratings shown were checked in December 2026. Tour details, availability, prices
        and booking conditions may change. Before booking, check pickup and return arrangements,
        itinerary, guiding, walking requirements, admissions and cancellation policy directly with
        the booking provider.
      </p>
    </div>
  );
}
