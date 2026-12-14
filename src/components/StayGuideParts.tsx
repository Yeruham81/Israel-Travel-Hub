import { pageTitleCase } from "@/lib/page-title-case";
import { eilatStaySrcSet } from "@/lib/eilat-stay-variants";
import { GuideResponsiveImage } from "@/components/GuideResponsiveImage";
import { sharedCardSrcSet } from "@/lib/shared-card-srcset";
import { PhotoCreditsDisclosure, photoCreditEntries } from "@/components/PhotoCreditsDisclosure";
import { resortHotelPhoto } from "@/data/resortHotelPhotos";
import { ExternalLink } from "lucide-react";
import { Link, type LinkProps } from "@tanstack/react-router";
import type { HotelCategoryGuide, StayGuidePhoto } from "@/data/content";
import {
  deadSeaHotelRecommendations,
  tiberiasHotelRecommendations,
  haifaHotelRecommendations,
  eilatHotelRecommendations,
  providerLinks,
  type ResortHotelFacts,
  type ProviderLink,
} from "@/data/registry";
import { recordOutboundClick, relFor } from "@/lib/outbound";
import { hotelBrowseAffiliateUrl } from "@/lib/hotel-affiliate";
import { isPublisherUrl } from "@/data/site-identity";

const resortHotels = [
  ...deadSeaHotelRecommendations,
  ...tiberiasHotelRecommendations,
  ...haifaHotelRecommendations,
  ...eilatHotelRecommendations,
];
export const resortHotel = (id: string) => resortHotels.find((hotel) => hotel.id === id)!;
export const hotelBooking = (id: string) =>
  providerLinks.find((link) => link.id === `hotel-${id}-expedia`);

export function StayComparison({
  hotelIds,
  columns,
  caption,
  showBestFor = false,
}: {
  hotelIds: string[];
  columns: { key: keyof ResortHotelFacts; label: string }[];
  caption: string;
  showBestFor?: boolean;
}) {
  return (
    <div
      className="mt-5 overflow-x-auto rounded-2xl border bg-card"
      role="region"
      aria-label={caption}
      tabIndex={0}
    >
      <table className="w-full min-w-[760px] text-left text-sm">
        <caption className="sr-only">{pageTitleCase(caption)}</caption>
        <thead className="bg-secondary">
          <tr>
            <th scope="col" className="px-4 py-3 font-semibold">
              Place to stay
            </th>
            {showBestFor && (
              <th scope="col" className="px-4 py-3 font-semibold">
                Best for
              </th>
            )}
            {columns.map((column) => (
              <th key={column.key} scope="col" className="px-4 py-3 font-semibold">
                {column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y">
          {hotelIds.map((id) => {
            const hotel = resortHotel(id);
            return (
              <tr key={id} data-testid="stay-comparison-row">
                <th scope="row" className="min-w-44 px-4 py-4">
                  <a
                    href={`#hotel-${id}`}
                    className="font-semibold text-primary underline underline-offset-2"
                  >
                    {hotel.name}
                  </a>
                  {!showBestFor && (
                    <span className="mt-1 block text-xs font-normal text-muted-foreground">
                      {hotel.style}
                    </span>
                  )}
                </th>
                {showBestFor && (
                  <td className="min-w-40 px-4 py-4 align-top leading-relaxed">{hotel.bestFor}</td>
                )}
                {columns.map((column) => (
                  <td
                    key={column.key}
                    className="min-w-40 px-4 py-4 align-top leading-relaxed text-muted-foreground"
                  >
                    {hotel.resortFacts[column.key]}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function StayCategoryCard({ guide }: { guide: HotelCategoryGuide }) {
  return (
    <Link
      to={guide.path as LinkProps["to"]}
      className="group flex h-full flex-col overflow-hidden rounded-2xl border bg-card transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/60 hover:bg-secondary/20 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      data-testid="stay-category-card"
    >
      <div className="overflow-hidden bg-muted">
        <GuideResponsiveImage
          src={guide.photo.src}
          srcSet={
            guide.destinationId === "eilat"
              ? eilatStaySrcSet(guide.photo.src, sharedCardSrcSet(guide.photo.src))
              : sharedCardSrcSet(guide.photo.src)
          }
          sizes={
            guide.destinationId === "eilat"
              ? "auto, (min-width: 1024px) 320px, (min-width: 640px) calc(50vw - 24px), calc(100vw - 34px)"
              : "auto, (min-width: 1024px) 400px, calc(100vw - 34px)"
          }
          alt={guide.photo.alt}
          width={755}
          height={503}
          loading="lazy"
          decoding="async"
          className="aspect-[16/9] w-full object-cover transition-transform duration-300 group-hover:scale-[1.035]"
        />
      </div>
      <div className="flex flex-1 flex-col p-4 sm:p-5">
        <p className="eyebrow">Hotel Comparison</p>
        <h3 className="mt-2 text-xl font-semibold group-hover:text-primary sm:text-2xl">
          {pageTitleCase(guide.shortTitle)}
        </h3>
        <p className="mt-2 flex-1 text-sm leading-relaxed text-muted-foreground">{guide.summary}</p>
      </div>
    </Link>
  );
}

export function StayBookingDisclosure({
  listingSources = false,
}: { listingSources?: boolean } = {}) {
  return (
    <div className="mt-5 rounded-xl border bg-secondary/60 p-4 text-sm leading-relaxed">
      <p>
        {listingSources
          ? "I compare hotels by location, travel style and facilities using available hotel listings."
          : "I compare hotels by location, travel style and facilities, using information from the properties themselves and available hotel listings."}
      </p>
      <p className="mt-2">
        Check room prices, availability and cancellation terms on the booking site. Ask the hotel
        about occupancy, guest and facility age limits, meals, seasonal pools, beach access and
        parking where relevant.
      </p>
    </div>
  );
}

export function StayBrowseLink({
  link,
  pageId,
  label,
  presentation = "default",
}: {
  link: ProviderLink | undefined;
  pageId: string;
  label?: string | undefined;
  presentation?: "default" | "category" | "city";
}) {
  if (!link) return null;
  const buttonClass =
    presentation === "category"
      ? "inline-flex min-h-11 max-w-full items-center justify-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-center text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      : "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-primary/40 bg-card px-4 py-2 text-center text-sm font-semibold text-primary";
  return (
    <div className={presentation === "category" ? "mt-6 flex justify-center" : ""}>
      <a
        href={hotelBrowseAffiliateUrl(link, pageId)}
        target="_blank"
        rel={relFor(link.isAffiliate)}
        onClick={() => recordOutboundClick({ pageId, productId: link.id, offerId: link.id })}
        className={buttonClass}
        data-testid="hotel-browse-link"
      >
        {label ?? link.title} <ExternalLink className="h-4 w-4 shrink-0" aria-hidden />
        <span className="sr-only"> (opens in a new tab)</span>
      </a>
    </div>
  );
}

export function StayPhotoCredits({
  photos,
  hotelIds = [],
}: {
  photos: StayGuidePhoto[];
  hotelIds?: string[];
}) {
  const unique = [
    ...new Map(
      photos
        .filter((photo) => Boolean(photo.sourceUrl?.trim()) && !isPublisherUrl(photo.sourceUrl))
        .map((photo) => [photo.sourceUrl, photo]),
    ).values(),
  ];
  return (
    <PhotoCreditsDisclosure
      entries={[
        ...unique.map((photo) => ({ label: photo.label, sourceUrl: photo.sourceUrl })),
        ...photoCreditEntries(hotelIds.map(resortHotelPhoto)),
      ]}
    />
  );
}
