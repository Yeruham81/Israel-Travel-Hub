import { pageTitleCase } from "@/lib/page-title-case";
import { sharedCardSrcSet } from "@/lib/shared-card-srcset";
import { eilatStaySrcSet } from "@/lib/eilat-stay-variants";
import { StayBookingChecklist } from "@/components/StayBookingChecklist";
import { Link, type LinkProps } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight } from "lucide-react";
import {
  hotelCategoryGuides,
  type HotelStayDestination,
  type HotelCategoryGuide,
} from "@/data/content";
import { accommodationEditorial } from "@/data/accommodationEditorial";
import { categoryDecisionExamples } from "@/data/localEditorialInsights";
import { linksForPage } from "@/data/registry";
import {
  GuideHeader,
  OnThisPage,
  Section,
  FaqList,
  ProviderSection,
  SourceList,
} from "@/components/Guide";
import { StayTripLinks } from "@/components/StayTripLinks";
import { HomeContactForm } from "@/components/HomeContactForm";
import { guideContactCopy } from "@/lib/guide-contact";
import { StayHotelCard } from "@/components/StayHotelCard";
import { resortHotelPhoto } from "@/data/resortHotelPhotos";
import {
  StayComparison,
  StayBookingDisclosure,
  StayPhotoCredits,
  resortHotel,
  hotelBooking,
} from "@/components/StayGuideParts";

export function HotelCategoryPage({
  guide: g,
  destination,
}: {
  guide: HotelCategoryGuide;
  destination: HotelStayDestination;
}) {
  const pageId = `stay-${destination.id}-${g.id}`;
  const practicalExample = categoryDecisionExamples[`${destination.id}:${g.id}`];
  const categoryOffers = linksForPage(`${pageId}-browse`);
  const browseOffers =
    destination.id === "eilat" && !categoryOffers.some((offer) => offer.isAffiliate)
      ? linksForPage("stay-eilat-browse")
      : categoryOffers;
  const sections = [
    ["overview", "How to choose"],
    ["compare", "Compare hotels"],
    ["book", "Hotel picks"],
    ["details", g.detailNavLabel],
    ["checklist", "Booking tips"],
    ["faq", "FAQ"],
    ["explore", "Local guides"],
    ["trip-planning", "Trip planning"],
    ["contact", "Contact me"],
    ["sources", "Sources"],
  ] as const;
  const otherGuides = hotelCategoryGuides.filter(
    (guide) => guide.destinationId === destination.id && guide.id !== g.id,
  );
  const editorial = accommodationEditorial[destination.id as keyof typeof accommodationEditorial];
  return (
    <main className="pb-8">
      <GuideHeader
        crumbs={[
          { name: "Home", to: "/" },
          { name: "Accommodation", to: "/accommodation/" },
          { name: destination.name, to: destination.path as LinkProps["to"] },
          { name: g.shortTitle, to: g.path as LinkProps["to"] },
        ]}
        eyebrow={`${destination.name}, Israel · ${g.shortTitle}`}
        title={g.title}
        intro={g.summary}
        image={
          destination.id === "eilat"
            ? { ...g.photo, srcSet: eilatStaySrcSet(g.photo.src, sharedCardSrcSet(g.photo.src)) }
            : g.photo
        }
        checkedAt={destination.reviewedAt}
      />
      <OnThisPage sections={sections} />
      <article className="mx-auto max-w-5xl px-4">
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Link
            to={destination.path as LinkProps["to"]}
            className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-primary/30 px-4 py-2 text-sm font-semibold text-primary"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden /> Browse all {destination.name} hotels
          </Link>
          {editorial && (
            <Link
              to={editorial.path as LinkProps["to"]}
              className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary underline underline-offset-2"
            >
              Read my full {destination.name} hotel comparison{" "}
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          )}
        </div>
        <Section id="overview" title={g.overviewTitle} className="scroll-mt-32">
          {g.overview.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            {g.decisions.map((decision) => (
              <div key={decision.title} className="rounded-2xl border bg-card p-5">
                <h3 className="text-xl">{pageTitleCase(decision.title)}</h3>
                <p className="mt-2 text-sm! leading-relaxed text-muted-foreground">
                  {decision.text}
                </p>
              </div>
            ))}
          </div>
          {practicalExample && (
            <aside className="mt-6 rounded-xl border-l-4 border-primary bg-secondary/40 p-5">
              <h3 className="text-lg font-semibold">{pageTitleCase(practicalExample.heading)}</h3>
              <p className="mt-2 text-sm leading-relaxed">{practicalExample.situation}</p>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                {practicalExample.decision}
              </p>
            </aside>
          )}
        </Section>
        <Section
          id="compare"
          title={`Compare ${g.picks.length} ${destination.name} ${g.shortTitle.toLowerCase()}`}
          className="scroll-mt-32"
        >
          <StayComparison
            hotelIds={g.picks.map((pick) => pick.hotelId)}
            columns={g.comparison}
            caption={`${destination.name} ${g.shortTitle.toLowerCase()}: practical comparison`}
          />
        </Section>
        <section id="book" aria-labelledby="book-h" className="mt-14 scroll-mt-32">
          <p className="eyebrow">A Shortlist for Your Trip</p>
          <h2 id="book-h" className="mt-2 text-3xl">
            {g.shortTitle}: Which Stay Suits You?
          </h2>
          <StayBookingDisclosure />
          {destination.id === "eilat" && (
            <p className="mt-3 text-sm text-muted-foreground">
              These are my selected {g.shortTitle.toLowerCase()}, not every matching property.{" "}
              <Link to="/accommodation/eilat/" className="font-semibold text-primary">
                Browse and filter the full Eilat shortlist
              </Link>
              .
            </p>
          )}
          <ul
            className="mt-6 grid min-w-0 grid-cols-1 auto-rows-fr items-stretch gap-3 min-[360px]:grid-cols-2 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3"
            data-testid="category-hotel-grid"
          >
            {g.picks.map((pick) => (
              <StayHotelCard
                key={pick.hotelId}
                hotel={resortHotel(pick.hotelId)}
                booking={hotelBooking(pick.hotelId)}
                pageId={pageId}
                editorial={pick}
                tile
                photo={resortHotelPhoto(pick.hotelId)}
              />
            ))}
          </ul>
        </section>
        <Section id="details" title={g.detailTitle} className="scroll-mt-32">
          {g.details.map((detail) => (
            <div key={detail.title} className="mt-6">
              <h3 className="text-2xl">{pageTitleCase(detail.title)}</h3>
              <p>{detail.text}</p>
            </div>
          ))}
          <p>
            <Link to={destination.path as LinkProps["to"]} hash="location">
              {destination.locationLinkText}
            </Link>
          </p>
        </Section>
        <Section id="checklist" title="Confirm before paying" className="scroll-mt-32">
          <StayBookingChecklist
            groups={[
              { title: g.checklistTitle, items: g.checklist.slice(0, 3) },
              { title: "The total & the travel dates", items: g.checklist.slice(3) },
            ]}
          />
        </Section>
        <ProviderSection
          id="more-stays"
          title={
            destination.id === "eilat" && !categoryOffers.some((offer) => offer.isAffiliate)
              ? "Browse more Eilat stays"
              : `Browse more ${g.shortTitle.toLowerCase()}`
          }
          intro="Check the hotel’s location, room and package before booking."
          links={browseOffers}
          pageId={pageId}
        />
        <nav aria-label="Other accommodation styles" className="mt-10 border-t pt-6">
          <p className="text-sm font-semibold">
            Compare other {destination.name} accommodation styles
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Link to={destination.path as LinkProps["to"]} className="chip">
              All {destination.name} hotels{" "}
              <ArrowRight className="ml-1 inline h-3.5 w-3.5" aria-hidden />
            </Link>
            {otherGuides.map((other) => (
              <Link key={other.id} to={other.path as LinkProps["to"]} className="chip">
                {other.title} <ArrowRight className="ml-1 inline h-3.5 w-3.5" aria-hidden />
              </Link>
            ))}
          </div>
        </nav>
        <FaqList faqs={g.faqs} />
        <StayTripLinks region={destination.id} currentPath={g.path} />
        <HomeContactForm
          key={pageId}
          showTripadvisorBesidePortraitMobile
          guide={guideContactCopy(g.title, "accommodation", destination.name)}
        />
        <SourceList
          ids={[
            ...new Set([
              destination.sourceIds[0]!,
              ...g.sourceIds,
              ...g.picks.map((pick) => resortHotel(pick.hotelId).sourceId),
            ]),
          ]}
        />
        <StayPhotoCredits
          photos={[g.photo]}
          hotelIds={destination.id === "eilat" ? g.picks.map((pick) => pick.hotelId) : []}
        />
      </article>
    </main>
  );
}
