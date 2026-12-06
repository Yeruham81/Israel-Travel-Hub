import { Link, type LinkProps } from "@tanstack/react-router";
import { ArrowRight, MapPin } from "lucide-react";
import { GuideResponsiveImage } from "@/components/GuideResponsiveImage";
import { AreaMap } from "@/components/AreaMap";
import { GuideHeader, OnThisPage, Section, FaqList, SourceList } from "@/components/Guide";
import { HomeContactForm } from "@/components/HomeContactForm";
import { StayBookingChecklist } from "@/components/StayBookingChecklist";
import { StayHotelCard } from "@/components/StayHotelCard";
import { StayTripLinks } from "@/components/StayTripLinks";
import {
  StayBookingDisclosure,
  StayBrowseLink,
  StayComparison,
  StayPhotoCredits,
  hotelBooking,
  resortHotel,
} from "@/components/StayGuideParts";
import { accommodationEditorial } from "@/data/accommodationEditorial";
import { eilatCategoryGuides } from "@/data/eilatCategoryGuides";
import { eilatStayGuide as guide, eilatEditorialPhoto } from "@/data/eilatStayGuide";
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
    advice:
      "For an upscale North Beach holiday, compare Dan Eilat, Royal Beach, Herods Palace and Queen of Sheba. Herods Vitalis is a quieter adults-only option.",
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
    advice:
      "King Solomon is worth considering for family activities, while Royal Garden is a suite-style option. Compare room layouts, beds and meal plans before booking.",
    hotelIds: ["king-solomon-eilat", "royal-garden-eilat"],
  },
  {
    id: "all-inclusive",
    title: "All-inclusive holidays",
    advice:
      "Leonardo Club and Lagoona suit a central resort holiday. U Coral Beach Club and Orchid Eilat offer southern-coast alternatives; check the actual package available for your dates.",
    hotelIds: ["leonardo-club-eilat", "lagoona-eilat", "u-coral-beach-club-eilat", "orchid-eilat"],
  },
  {
    id: "diving",
    title: "Coral Beach & quieter coastal stays",
    advice:
      "Herbert Samuel Reef and Yam Suf suit visitors who prefer the southern shore and marine attractions to the busier northern promenade.",
    hotelIds: ["herbert-samuel-reef-eilat", "yam-suf-eilat"],
  },
  {
    id: "value",
    title: "Budget & independent stays",
    advice:
      "Sahara Hotel offers a city base, while Abraham Eilat has private rooms and hostel accommodation. Compare the full cost of meals and transport.",
    hotelIds: ["sahara-hotel-eilat", "abraham-eilat"],
  },
];

const editorialDescriptions: Record<string, string> = {
  "dan-eilat":
    "Choose this resort if the beach and the hotel's pool facilities will be central to your stay.",
  "royal-beach-eilat":
    "A premium North Beach base for travelers who want resort comforts within reach of the promenade.",
  "herods-palace-eilat":
    "Worth comparing for a family celebration with time set aside for the pools and resort dining.",
  "herods-vitalis-eilat":
    "My quieter alternative to the large resorts for a wellness-focused adult break.",
  "queen-of-sheba-eilat":
    "A central choice when dining out, shopping and walking around the marina matter as much as pool time.",
  "king-solomon-eilat":
    "Consider this option when the children's resort activities are a major part of the holiday.",
  "royal-garden-eilat":
    "A useful option for families who value a suite layout and more flexible daily routines.",
  "leonardo-club-eilat":
    "Consider the resort if you expect to spend most of your days around its pools and entertainment.",
  "lagoona-eilat":
    "Compare this inclusive stay when you also want to explore the northern promenade on foot.",
  "u-coral-beach-club-eilat":
    "A southern-coast option for guests who prefer a largely self-contained beach holiday.",
  "orchid-eilat":
    "A hillside alternative for visitors who value a distinctive resort setting over immediate access to the city center.",
  "herbert-samuel-reef-eilat":
    "Consider this quieter coastal base for a holiday built around the Red Sea rather than central shopping.",
  "yam-suf-eilat":
    "Worth comparing when diving or snorkeling is a central reason for visiting Eilat.",
  "sahara-hotel-eilat":
    "A practical independent base for travelers who expect to spend their days exploring rather than using resort facilities.",
  "abraham-eilat":
    "Consider this social accommodation if communal spaces and the choice of private or shared rooms appeal to you.",
};

const groupTips: Record<string, string> = {
  luxury:
    "Compare your room view, guest eligibility and spa access before paying extra for a premium room.",
  family: "Check actual bed arrangements and pool rules before choosing a suite or family room.",
  "all-inclusive":
    "Compare the same guest ages and dates; ask which meals, drinks and activities are included.",
  diving:
    "Allow time for travel into town and check diving schedules and beach entry arrangements.",
  value:
    "Add meals and transport to the room rate, and choose a private room or shared accommodation deliberately.",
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
        image={eilatEditorialPhoto}
        checkedAt={guide.reviewedAt}
      />
      <OnThisPage sections={sections} />
      <article className="mx-auto max-w-5xl px-4 [&_a]:no-underline">
        <Section id="choose" title="Which Eilat hotel suits your trip?" className="scroll-mt-32">
          {guide.overview.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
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
                  className={`group flex min-w-0 overflow-hidden rounded-2xl border bg-card shadow-sm no-underline transition-all hover:border-primary/60 hover:shadow-md ${featured ? "flex-col min-[360px]:col-span-2 sm:flex-row" : "flex-col"}`}
                  data-testid="eilat-category-card"
                >
                  <GuideResponsiveImage
                    src={photo.src}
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
                      {group.advice}
                    </p>
                  </div>
                </a>
              );
            })}
          </div>
          <p className="mt-5">{info.tip}</p>
        </Section>
        <Section id="compare" title="15 Eilat hotels at a glance" className="scroll-mt-32">
          <StayComparison
            hotelIds={hotelIds}
            columns={guide.comparison}
            caption="Compare 15 selected Eilat hotels"
          />
        </Section>
        <section id="hotels" className="mt-14 scroll-mt-32">
          <h2 className="text-3xl">My recommended Eilat hotels</h2>
          <StayBookingDisclosure />
          {eilatEditorialGroups.map((group) => {
            const category = eilatCategoryGuides.find((item) => item.id === group.id);
            const categoryOffer = linksForPage(`stay-eilat-${group.id}-browse`).find(
              (offer) => offer.isAffiliate,
            );
            return (
              <section
                key={group.id}
                id={"group-" + group.id}
                className="mt-8 scroll-mt-32 border-t pt-8"
              >
                <h3 className="text-2xl font-semibold">{group.title}</h3>
                <p className="mt-3">{group.advice}</p>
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
                <div className="mt-5 rounded-xl border bg-secondary/40 p-4 text-sm leading-relaxed">
                  <h4 className="font-semibold">My planning tip</h4>
                  <p className="mt-2">{groupTips[group.id]}</p>
                </div>
                {categoryOffer && <StayBrowseLink link={categoryOffer} pageId={pageId} />}
                {category && (
                  <Link to={category.path as LinkProps["to"]} className="btn btn-outline mt-5">
                    {category.shortTitle}: detailed comparison
                    <ArrowRight className="h-4 w-4" aria-hidden />
                  </Link>
                )}
              </section>
            );
          })}
          <aside className="mt-8 rounded-2xl border bg-secondary/30 p-5 sm:p-6">
            <h3 className="text-lg font-semibold">Looking for more hotels in Eilat?</h3>
            <p className="mt-2 text-sm text-muted-foreground">
              Compare more properties for your travel dates, guest ages and preferred location.
            </p>
            <StayBrowseLink link={linksForPage("stay-eilat-browse")[0]} pageId={pageId} />
          </aside>
        </section>
        <Section id="location" title="Where to stay in Eilat" className="scroll-mt-32">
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

          {guide.arrival.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
        </Section>
        <Section id="tips" title="Before you book" className="scroll-mt-32">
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
        <SourceList ids={[...new Set(sources)]} compact />
        <StayPhotoCredits photos={[eilatEditorialPhoto]} hotelIds={hotelIds} />
      </article>
    </main>
  );
}
