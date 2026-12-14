import { pageTitleCase } from "@/lib/page-title-case";
import { eilatHotelTileSizes, eilatStaySrcSet } from "@/lib/eilat-stay-variants";
import { HOTEL_BOOKING_BUTTON_CLASS } from "@/lib/hotel-booking-cta";
import { HeavyResponsiveImage } from "@/components/HeavyResponsiveImage";
import { sharedCardSrcSet } from "@/lib/shared-card-srcset";
import { useState } from "react";
import { Building2, ExternalLink, MapPin } from "lucide-react";
import { hotelGoogleMapsUrl } from "@/lib/hotel-google-maps";
import type { ResortHotelFacts } from "@/data/registry";
import type { HotelIllustration } from "@/data/telAvivHotelPhotos";
import { getSource, type HotelRecommendation, type ProviderLink } from "@/data/registry";
import { isPublisherUrl } from "@/data/site-identity";
import { recordOutboundClick, relFor } from "@/lib/outbound";
import { activeHotelNotice } from "@/lib/hotel-notices";
import { hotelAffiliateUrl } from "@/lib/hotel-affiliate";

export function StayHotelCard({
  hotel,
  booking,
  pageId,
  editorial,
  compact = false,
  tile = false,
  photo,
  fallbackPhoto,
  details,
  location,
}: {
  hotel: HotelRecommendation;
  booking: ProviderLink | undefined;
  pageId: string;
  editorial?: Pick<HotelRecommendation, "summary" | "bestFor" | "watch"> | undefined;
  compact?: boolean;
  tile?: boolean;
  photo?: HotelIllustration | undefined;
  fallbackPhoto?: { src: string; alt: string } | undefined;
  details?: ResortHotelFacts;
  location?: string | undefined;
}) {
  const [imageFailed, setImageFailed] = useState(false);
  const notice = activeHotelNotice(hotel);
  const imageSrc = imageFailed ? fallbackPhoto?.src || photo?.src : photo?.src;
  const imageSrcSet = pageId.includes("eilat")
    ? eilatStaySrcSet(imageSrc, sharedCardSrcSet(imageSrc))
    : sharedCardSrcSet(imageSrc);
  const source = getSource(hotel.sourceId);
  if (tile) {
    return (
      <li
        id={`hotel-${hotel.id}`}
        className="group flex h-full min-w-0 scroll-mt-32 flex-col overflow-hidden rounded-2xl border bg-card shadow-sm transition-all hover:border-primary/50 hover:shadow-md"
        data-testid="hotel-recommendation"
      >
        {photo && (
          <div className="relative w-full overflow-hidden bg-muted">
            <HeavyResponsiveImage
              src={imageFailed ? fallbackPhoto?.src || photo.src : photo.src}
              srcSet={imageSrcSet}
              sizes={
                pageId.includes("eilat")
                  ? eilatHotelTileSizes(imageSrc)
                  : "auto, (min-width: 1024px) 360px, (min-width: 640px) 50vw, calc(100vw - 34px)"
              }
              alt={imageFailed ? fallbackPhoto?.alt || photo.alt : photo.alt}
              loading="lazy"
              decoding="async"
              width={755}
              height={503}
              onError={() => {
                if (!imageFailed) setImageFailed(true);
              }}
              data-testid="hotel-illustration"
              className="aspect-[16/9] w-full object-cover"
            />
          </div>
        )}
        <div className="flex min-w-0 flex-1 flex-col px-4 pb-3 pt-4">
          <p className="text-xs font-medium text-primary">{hotel.style}</p>
          <h3 className="mt-1.5 text-lg font-semibold leading-snug">{hotel.name}</h3>
          {(details || location) && (
            <p
              className="mt-2 flex items-start gap-1.5 text-xs text-muted-foreground"
              data-testid="hotel-card-location"
            >
              <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden />
              {details?.location || location}
            </p>
          )}
          {details && (
            <a
              href={hotelGoogleMapsUrl(hotel)}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`View location of ${hotel.name} on Google Maps (opens in a new tab)`}
              className="mt-1.5 inline-flex w-fit items-center gap-1 text-xs font-medium text-primary underline underline-offset-2 hover:text-primary/80"
              data-testid="hotel-location-link"
            >
              View location on Google Maps <ExternalLink className="h-3.5 w-3.5" aria-hidden />
            </a>
          )}
          <p
            className={`mt-2 text-sm leading-relaxed text-muted-foreground ${editorial ? "" : "line-clamp-2"}`}
            data-testid="hotel-short-description"
          >
            {editorial?.summary || hotel.summary}
          </p>
          <p className="mt-2 text-sm leading-snug" data-testid="hotel-best-for">
            <span className="font-semibold">Best for:</span> {editorial?.bestFor || hotel.bestFor}
          </p>
          {details && (
            <p className="mt-2 text-sm leading-snug text-muted-foreground">
              <strong className="text-foreground">Beach access:</strong> {details.beach}
            </p>
          )}
          {editorial?.watch && (
            <p className="mt-3 text-sm leading-snug text-muted-foreground">
              <span className="font-semibold text-foreground">Check before booking:</span>{" "}
              {editorial.watch}
            </p>
          )}
          {notice && (
            <p
              className="mt-3 rounded-lg border border-primary/25 bg-secondary/70 p-3 text-xs leading-relaxed"
              data-testid="hotel-operating-notice"
            >
              {notice.message}
            </p>
          )}
        </div>
        {booking && (
          <div className="mt-auto border-t bg-secondary/20 px-3 py-3 sm:px-4">
            <a
              href={hotelAffiliateUrl(booking, pageId, hotel.id)}
              target="_blank"
              rel={relFor(booking.isAffiliate)}
              onClick={() =>
                recordOutboundClick({ pageId, productId: hotel.id, offerId: booking.id })
              }
              className={HOTEL_BOOKING_BUTTON_CLASS}
              aria-label={`${booking.ctaLabel} for ${hotel.name}`}
            >
              {booking.ctaLabel} <ExternalLink className="h-4 w-4 shrink-0" aria-hidden />
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          </div>
        )}
      </li>
    );
  }
  return (
    <li
      id={`hotel-${hotel.id}`}
      className="scroll-mt-32 overflow-hidden rounded-2xl border bg-card"
      data-testid="hotel-recommendation"
    >
      {photo && (
        <figure className="overflow-hidden bg-muted">
          <HeavyResponsiveImage
            src={imageFailed ? fallbackPhoto?.src || photo.src : photo.src}
            srcSet={sharedCardSrcSet(imageFailed ? fallbackPhoto?.src || photo.src : photo.src)}
            sizes="auto, (min-width: 1024px) 360px, (min-width: 640px) 50vw, calc(100vw - 34px)"
            alt={imageFailed ? fallbackPhoto?.alt || photo.alt : photo.alt}
            width={755}
            height={503}
            loading="lazy"
            decoding="async"
            onError={() => {
              if (!imageFailed) setImageFailed(true);
            }}
            data-testid="hotel-illustration"
            className={`w-full bg-secondary object-cover ${compact ? "aspect-[16/9]" : "aspect-[16/8]"}`}
          />
        </figure>
      )}
      <div className="p-5 sm:p-7">
        <div className="flex items-start gap-4">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-secondary text-primary">
            <Building2 className="h-6 w-6" aria-hidden />
          </span>
          <div>
            <p className="eyebrow">{pageTitleCase(hotel.style)}</p>
            <h3 className="mt-1 text-2xl sm:text-3xl">{hotel.name}</h3>
          </div>
        </div>
        <p className="mt-4 leading-relaxed text-muted-foreground">
          {editorial?.summary || hotel.summary}
        </p>
        {notice && (
          <p
            className="mt-4 rounded-xl border border-primary/25 bg-secondary p-4 text-sm leading-relaxed"
            data-testid="hotel-operating-notice"
          >
            {notice.message}
          </p>
        )}
        {!compact && (
          <dl className="mt-5 grid gap-4 sm:grid-cols-2">
            <div>
              <dt className="text-sm font-semibold">Who it suits</dt>
              <dd className="mt-1 text-sm leading-relaxed text-muted-foreground">
                {editorial?.bestFor || hotel.bestFor}
              </dd>
            </div>
            <div>
              <dt className="text-sm font-semibold">Check before booking</dt>
              <dd className="mt-1 text-sm leading-relaxed text-muted-foreground">
                {editorial?.watch || hotel.watch}
              </dd>
            </div>
          </dl>
        )}
        {!isPublisherUrl(source.url) && (
          <a
            href={source.url}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 inline-block text-xs text-muted-foreground underline underline-offset-2"
          >
            Hotel information source<span className="sr-only"> (opens in a new tab)</span>
          </a>
        )}
      </div>
      {booking && (
        <div className="flex flex-wrap items-center justify-between gap-4 border-t bg-secondary/50 px-5 py-4 sm:px-7">
          <div>
            <p className="text-sm font-semibold">Check room options for your dates</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {booking.providerName} · Price and availability on the booking site
            </p>
          </div>
          <a
            href={hotelAffiliateUrl(booking, pageId, hotel.id)}
            target="_blank"
            rel={relFor(booking.isAffiliate)}
            onClick={() =>
              recordOutboundClick({ pageId, productId: hotel.id, offerId: booking.id })
            }
            className={`${HOTEL_BOOKING_BUTTON_CLASS} sm:w-auto`}
            aria-label={`${booking.ctaLabel} for ${hotel.name}`}
          >
            {booking.ctaLabel} <span className="sr-only"> (opens in a new tab)</span>
          </a>
        </div>
      )}
    </li>
  );
}
