import { sharedCardSrcSet } from "@/lib/shared-card-srcset";
import { eilatStaySrcSet } from "@/lib/eilat-stay-variants";
import { Link, type LinkProps } from "@tanstack/react-router";
import { ArrowRight, Lightbulb, MapPin } from "lucide-react";
import { GuideResponsiveImage } from "@/components/GuideResponsiveImage";
import { AreaMap } from "@/components/AreaMap";
import { GuideHeader, OnThisPage, Section, FaqList, SourceList } from "@/components/Guide";
import { HomeContactForm } from "@/components/HomeContactForm";
import { StayBookingChecklist } from "@/components/StayBookingChecklist";
import { StayHotelCard } from "@/components/StayHotelCard";
import { StayTripLinks } from "@/components/StayTripLinks";
import {
  StayBrowseLink,
  StayComparison,
  StayPhotoCredits,
  hotelBooking,
  resortHotel,
} from "@/components/StayGuideParts";
import { accommodationEditorial } from "@/data/accommodationEditorial";
import { eilatCategoryGuides } from "@/data/eilatCategoryGuides";
import { eilatStayGuide as guide, eilatEditorialPhoto } from "@/data/eilatStayGuide";
import { eilatEditorialMobileSrcSet } from "@/lib/eilat-editorial-mobile-hero";
import { resortHotelPhoto } from "@/data/resortHotelPhotos";
import { linksForPage } from "@/data/registry";
import { guideContactCopy } from "@/lib/guide-contact";

const pageId = "guide-best-hotels-in-eilat";
const info = accommodationEditorial.eilat;
const sections = [
  ["choose", "Choose your stay"],
  ["compare", "At a glance"],
  ["hotels", "Recommended hotels"],
  ["location", "Areas & arrival"],
  ["tips", "Booking tips"],
  ["faq", "FAQ"],
  ["explore", "Explore Eilat"],
  ["trip-planning", "Trip planning"],
  ["contact", "Contact me"],
  ["sources", "Sources"],
] as const;

// Primary editorial groups are mutually exclusive; the booking hub retains overlapping filters.
export const eilatEditorialGroups = [
  {
    id: "luxury",
    title: "Luxury resorts & spa retreats",
    teaser: "Seafront resorts and a quiet adults-only retreat",
    advice:
      "Dan Eilat, Royal Beach, Herods Palace and Queen of Sheba offer a classic North Beach resort holiday. Herods Vitalis is my choice to consider for a quieter spa break without children.",
    hotelIds: [
      "dan-eilat",
      "royal-beach-eilat",
      "herods-palace-eilat",
      "herods-vitalis-eilat",
      "queen-of-sheba-eilat",
    ],
  },
  {
    id: "family",
    title: "Family resorts & suites",
    teaser: "Water attractions, family rooms and spacious suites",
    advice:
      "King Solomon suits families who enjoy organized activities and water attractions. Royal Garden is a good alternative when separate sleeping areas and more flexible mealtimes matter.",
    hotelIds: ["king-solomon-eilat", "royal-garden-eilat"],
  },
  {
    id: "all-inclusive",
    title: "All-inclusive holidays",
    teaser: "Resort holidays with meals and entertainment",
    advice:
      "Leonardo Club and Lagoona are convenient for a holiday near the marina. U Coral Beach Club suits an active beach holiday, while Orchid offers a hillside resort setting opposite Coral Beach.",
    hotelIds: ["leonardo-club-eilat", "lagoona-eilat", "u-coral-beach-club-eilat", "orchid-eilat"],
  },
  {
    id: "diving",
    title: "Coral Beach & quieter coastal stays",
    teaser: "Diving, snorkeling and a quieter stretch of coast",
    advice:
      "Herbert Samuel Reef and Yam Suf are well placed for exploring the southern coast and the Red Sea rather than spending most evenings on the northern promenade.",
    hotelIds: ["herbert-samuel-reef-eilat", "yam-suf-eilat"],
  },
  {
    id: "value",
    title: "Budget & independent stays",
    teaser: "Affordable rooms and independent city stays",
    advice:
      "Sahara Hotel offers a straightforward city base, while Abraham Eilat has private rooms, dormitories and communal areas. Both suit travelers who spend most of the day away from their hotel.",
    hotelIds: ["sahara-hotel-eilat", "abraham-eilat"],
  },
];

const editorialDescriptions: Record<string, string> = {
  "dan-eilat": "A large North Beach resort with extensive pools, family facilities and a spa.",
  "royal-beach-eilat": "An upscale seaside resort with pools, dining and access to the promenade.",
  "herods-palace-eilat":
    "A grand waterfront resort with swimming pools and facilities for families.",
  "herods-vitalis-eilat":
    "An adults-only spa retreat within the Herods complex, with a quieter atmosphere.",
  "queen-of-sheba-eilat":
    "A landmark hotel near the marina, shops and restaurants, within walking distance of the beach.",
  "king-solomon-eilat":
    "A lagoon-side family resort with a children's program and a water complex.",
  "royal-garden-eilat":
    "An all-suite resort with landscaped pools, within walking distance of North Beach.",
  "leonardo-club-eilat":
    "An all-inclusive family resort with water slides, pools and children's entertainment.",
  "lagoona-eilat":
    "An all-inclusive hotel near the marina, convenient for both resort days and evening walks.",
  "u-coral-beach-club-eilat":
    "A southern-coast resort with beach sports, entertainment and all-inclusive dining.",
  "orchid-eilat":
    "A Thai-inspired hillside resort with tropical-style rooms and villas overlooking the Red Sea.",
  "herbert-samuel-reef-eilat":
    "A relaxed hotel on Almog Beach, away from the busy northern resort district.",
  "yam-suf-eilat": "A hotel near Coral Beach with swimming pools and the Manta diving center.",
  "sahara-hotel-eilat": "A straightforward city hotel for travelers exploring Eilat independently.",
  "abraham-eilat": "A sociable hostel with private rooms, dormitories and communal spaces.",
};

const groupTips: Record<string, { title: string; text: string }> = {
  luxury: {
    title: "Resort or spa retreat?",
    text: "Families can enjoy the larger North Beach resorts; couples seeking peace and quiet may prefer the adults-only Vitalis.",
  },
  family: {
    title: "Suites or family activities?",
    text: "A suite at Royal Garden may give families more room to relax, while King Solomon is better suited to a holiday centered on children's activities.",
  },
  "all-inclusive": {
    title: "North Beach or the southern coast?",
    text: "A central resort makes evening walks and shopping easy. The southern coast suits guests who prefer spending their holiday near the sea.",
  },
  diving: {
    title: "Plan your days around the reef",
    text: "Staying on the southern coast saves repeated trips from North Beach if you intend to dive or snorkel most days.",
  },
  value: {
    title: "Save on the room, not the holiday",
    text: "A city-center hotel can offer good value if you plan to eat out and explore. Allow for the cost of getting to the beaches.",
  },
};

const browseLabels: Record<string, string> = {
  luxury: "Browse more luxury hotels",
  family: "Browse more family hotels",
  "all-inclusive": "Browse more all-inclusive hotels",
};

export function EilatHotelEditorialGuide() {
  const hotelIds = eilatEditorialGroups.flatMap((group) => group.hotelIds);
  const sources = [...guide.sourceIds, ...hotelIds.map((id) => resortHotel(id).sourceId)];
  return (
    <main className="pb-10" data-testid="eilat-style-editorial">
      <GuideHeader
        crumbs={[
          { name: "Home", to: "/" },
          { name: "Travel guides", to: "/travel-blog/" },
          { name: info.title, to: info.path },
        ]}
        eyebrow="Travel guide · Eilat"
        title={info.title}
        intro={info.intro}
        image={{
          ...eilatEditorialPhoto,
          mobileSrcSet: eilatEditorialMobileSrcSet,
          srcSet: eilatStaySrcSet(
            eilatEditorialPhoto.src,
            sharedCardSrcSet(eilatEditorialPhoto.src),
          ),
        }}
        checkedAt={guide.reviewedAt}
      />
      <OnThisPage sections={sections} />
      <article className="mx-auto max-w-5xl px-4">
        <Section id="choose" title="Which Eilat hotel suits your trip?" className="scroll-mt-32">
          <p>{guide.overview[0]}</p>
          <Link
            to="/accommodation/eilat/"
            className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-lg border border-primary/30 bg-card px-4 py-2.5 text-sm font-semibold text-primary hover:border-primary/60 hover:bg-secondary"
          >
            Browse all Eilat hotels <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
          <div
            className="mt-6 grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 sm:gap-4"
            data-testid="eilat-category-grid"
          >
            {eilatEditorialGroups.map((group, index) => {
              const photo = guide.groups.find((item) => item.id === group.id)?.photo ?? guide.photo;
              const featured = index === eilatEditorialGroups.length - 1;
              return (
                <a
                  key={group.id}
                  href={"#group-" + group.id}
                  className={`editorial-card-link group flex min-w-0 overflow-hidden rounded-2xl border bg-card shadow-sm no-underline transition-all hover:border-primary/60 hover:shadow-md ${featured ? "flex-col min-[360px]:col-span-2 sm:flex-row" : "flex-col"}`}
                  data-testid="eilat-category-card"
                >
                  <GuideResponsiveImage
                    src={photo.src}
                    srcSet={eilatStaySrcSet(photo.src, sharedCardSrcSet(photo.src))}
                    sizes={
                      featured
                        ? "auto, (min-width: 1024px) 330px, (min-width: 640px) 33vw, calc(100vw - 34px)"
                        : "auto, (min-width: 1024px) 488px, (min-width: 360px) calc(50vw - 24px), calc(100vw - 34px)"
                    }
                    alt={photo.alt}
                    width={755}
                    height={503}
                    loading="lazy"
                    decoding="async"
                    className={`aspect-[16/10] w-full object-cover ${featured ? "sm:w-1/3" : ""}`}
                  />
                  <div className="flex min-w-0 flex-1 flex-col p-3 sm:p-4">
                    <h3 className="text-sm font-bold leading-snug text-foreground sm:text-lg">
                      {group.title}
                    </h3>
                    <p className="mt-2 text-xs leading-relaxed text-muted-foreground sm:text-sm">
                      {group.teaser}
                    </p>
                  </div>
                </a>
              );
            })}
          </div>
          <aside className="mt-6 flex gap-3 rounded-xl border border-amber-200 bg-amber-50/80 p-4 text-sm leading-relaxed dark:border-amber-900/50 dark:bg-amber-950/20">
            <Lightbulb className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" aria-hidden />
            <p>
              For a first visit with children, I would start around North Beach or the marina. If
              the coral reef is the main reason for your trip, choose the southern coast instead.
            </p>
          </aside>
        </Section>
        <Section id="compare" title="Eilat hotels at a glance" className="scroll-mt-32">
          <StayComparison
            hotelIds={hotelIds}
            columns={guide.comparison}
            caption="Compare 15 selected Eilat hotels"
            showBestFor
          />
        </Section>
        <section id="hotels" className="mt-14 scroll-mt-32" aria-labelledby="hotels-h">
          <p className="eyebrow">My selected places to stay</p>
          <h2 id="hotels-h" className="mt-2 text-3xl">
            Recommended hotels by travel style
          </h2>
          {eilatEditorialGroups.map((group) => {
            const category = eilatCategoryGuides.find((item) => item.id === group.id);
            const categoryOffer = linksForPage(`stay-eilat-${group.id}-browse`).find(
              (offer) => offer.isAffiliate,
            );
            return (
              <section
                key={group.id}
                id={"group-" + group.id}
                className="mt-8 scroll-mt-32 border-t py-8 sm:py-10"
                aria-labelledby={"group-" + group.id + "-h"}
              >
                <h3 id={"group-" + group.id + "-h"} className="text-2xl font-semibold sm:text-3xl">
                  {group.title}
                </h3>
                <p className="mt-3 max-w-4xl leading-relaxed">{group.advice}</p>
                {category && (
                  <Link
                    to={category.path as LinkProps["to"]}
                    className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-primary underline underline-offset-2"
                  >
                    {category.shortTitle}: detailed comparison
                    <ArrowRight className="h-4 w-4" aria-hidden />
                  </Link>
                )}
                <ul
                  className="mt-5 grid min-w-0 grid-cols-1 auto-rows-fr items-stretch gap-3 min-[360px]:grid-cols-2 sm:gap-4 lg:grid-cols-3"
                  data-testid="eilat-editorial-hotel-grid"
                >
                  {group.hotelIds.map((id) => (
                    <StayHotelCard
                      key={id}
                      hotel={resortHotel(id)}
                      details={resortHotel(id).resortFacts}
                      editorial={{
                        ...resortHotel(id),
                        summary: editorialDescriptions[id] ?? resortHotel(id).summary,
                      }}
                      booking={hotelBooking(id)}
                      pageId={pageId}
                      tile
                      photo={resortHotelPhoto(id)}
                    />
                  ))}
                </ul>
                {groupTips[group.id] && (
                  <aside className="mt-5 flex gap-3 rounded-xl border border-amber-200 bg-amber-50/80 p-4 text-sm leading-relaxed dark:border-amber-900/50 dark:bg-amber-950/20">
                    <Lightbulb className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" aria-hidden />
                    <div>
                      <h4 className="font-semibold">{groupTips[group.id]!.title}</h4>
                      <p className="mt-2">{groupTips[group.id]!.text}</p>
                    </div>
                  </aside>
                )}
                {categoryOffer && (
                  <StayBrowseLink
                    link={categoryOffer}
                    pageId={pageId}
                    label={browseLabels[group.id]}
                    presentation="category"
                  />
                )}
              </section>
            );
          })}
          <aside className="mt-3 flex flex-col items-start gap-3 rounded-2xl border bg-secondary/30 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
            <h3 className="text-lg font-semibold">Looking for more hotels in Eilat?</h3>
            <StayBrowseLink
              link={linksForPage("stay-eilat-browse")[0]}
              pageId={pageId}
              label="Browse more Eilat hotels"
              presentation="city"
            />
          </aside>
        </section>
        <Section id="location" title="Eilat hotel areas & getting around" className="scroll-mt-32">
          <div className="mt-5">
            <AreaMap
              area={{ name: "Eilat hotel areas", map: guide.map }}
              provider="google"
              googleZoom={12}
            />
          </div>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            {guide.locations.map((area) => (
              <div key={area.name} className="rounded-xl border bg-card p-4">
                <MapPin className="h-5 w-5 text-primary" aria-hidden />
                <h3 className="mt-3 text-lg font-semibold">{area.name}</h3>
                <p className="mt-2 text-sm">{area.text}</p>
              </div>
            ))}
          </div>

          <h3 className="mt-8 text-xl font-semibold">Arriving in Eilat and exploring the region</h3>
          <p>
            Ramon Airport is north of the city. Buses and taxis connect the airport with Eilat;
            allow a little longer if your hotel is on the southern coast.
          </p>
          <p>
            A car is useful for trips into the desert, but not essential for a beach holiday near
            the marina. See my{" "}
            <Link to="/attractions/eilat/" className="font-semibold text-primary">
              Eilat attractions guide
            </Link>{" "}
            and{" "}
            <Link to="/tours/eilat-red-sea/" className="font-semibold text-primary">
              Eilat & Red Sea tours
            </Link>{" "}
            for ideas beyond the hotel. On Fridays and Saturdays, plan around the available bus
            services or use a taxi.
          </p>
        </Section>
        <Section id="tips" title="What to check before booking" className="scroll-mt-32">
          <StayBookingChecklist
            groups={[
              { title: "Location & guests", items: guide.checklist.slice(0, 3) },
              { title: "Facilities & total price", items: guide.checklist.slice(3) },
            ]}
          />
        </Section>
        <FaqList faqs={guide.faqs} />
        <StayTripLinks region="eilat" currentPath={info.path} presentation="guide" />
        <HomeContactForm
          key={pageId}
          showTripadvisorBesidePortraitMobile
          guide={guideContactCopy(info.title, "accommodation", guide.name)}
        />
        <SourceList
          ids={[...new Set(sources)]}
          intro="Hotel websites and accommodation listings."
          compact
        />
        <StayPhotoCredits photos={[eilatEditorialPhoto]} hotelIds={hotelIds} />
      </article>
    </main>
  );
}
