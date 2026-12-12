import { GuideResponsiveImage } from "@/components/GuideResponsiveImage";
import { sharedCardSrcSet } from "@/lib/shared-card-srcset";
import { RelatedPhotoCard } from "@/components/RelatedPhotoCard";
import { airportJourneyGuides } from "@/data/airportJourneyGuides";
import { airportTaxiFareRoutes } from "@/data/airportTaxiFareEstimates";

/** Destination cards always use the hero photograph of the linked route guide. */
export function AirportTaxiDestinationCards() {
  return (
    <nav
      aria-label="Airport taxi destination guides"
      className="mt-5"
      data-testid="airport-taxi-destination-cards"
    >
      <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        {airportTaxiFareRoutes.map((route) => {
          const photo = airportJourneyGuides[route.id].photo;
          return (
            <li key={route.id} className="min-w-0">
              <RelatedPhotoCard
                to={route.to}
                title={route.label}
                subtitle={route.travelTime + " by taxi"}
                description={route.destination}
                appearance="taxiDestination"
              >
                <GuideResponsiveImage
                  src={photo.src}
                  srcSet={sharedCardSrcSet(photo.src)}
                  sizes="auto, (min-width: 1024px) 360px, calc(50vw - 24px)"
                  alt={photo.alt}
                  width={600}
                  height={400}
                  loading="lazy"
                  decoding="async"
                  className="aspect-[3/2] w-full object-cover"
                />
              </RelatedPhotoCard>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
