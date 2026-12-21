import { EditorialDataText } from "@/components/EditorialDataText";
import { GuideResponsiveImage } from "@/components/GuideResponsiveImage";
import { sharedCardSrcSet } from "@/lib/shared-card-srcset";
import { guideHeroPhotoForPath } from "@/lib/guide-hero-photos";
import { type LinkProps } from "@tanstack/react-router";
import { SiteLink as Link } from "@/components/SiteLink";
import { type GuideDirectoryEntry } from "@/data/travelGuides";
import { guideDirectory, type GuideTopicId } from "@/data/generated/guide-directory";
import { attractionHubCards } from "@/data/attractionsHub";
import { uniqueGuideCardPhotos } from "@/lib/guide-card-photos";
import { BookOpen } from "lucide-react";
import type { ReactNode } from "react";
import { ExtLink } from "@/components/Layout";
import { carRentalAffiliateUrl } from "@/lib/car-rental-affiliate";
import { publicSources, type ProviderLink } from "@/data/registry";
import { AuthorCard } from "@/components/AuthorCard";
import { PageUpdated } from "@/components/PageUpdated";
import { GuideHeroLayout, GuideHeroMedia } from "@/components/GuideHeroMedia";
import { SourcesDisclosure } from "@/components/SourcesDisclosure";
import { modeNote, relationshipLabel } from "@/lib/booking";
import { recordOutboundClick, relFor } from "@/lib/outbound";
import { hotelBrowseAffiliateUrl } from "@/lib/hotel-affiliate";

export type UiCrumb = { name: string; to: LinkProps["to"] };

export function Breadcrumbs({ items }: { items: UiCrumb[] }) {
  return (
    <nav aria-label="Breadcrumb" className="text-sm text-muted-foreground">
      <ol className="flex flex-wrap gap-1">
        {items.map((c, i) =>
          i === items.length - 1 ? (
            <li key={c.name} aria-current="page" className="text-foreground">
              {c.name}
            </li>
          ) : (
            <li key={c.name}>
              <Link to={c.to} className="hover:text-primary">
                {c.name}
              </Link>{" "}
              /
            </li>
          ),
        )}
      </ol>
    </nav>
  );
}

/**
 * Compact guide navigation labels for narrow screens.
 * Article headings, link titles, accessible names and the All sections list
 * always preserve the full wording. Author-provided compactLabels take priority.
 */
const conciseSectionNames: Readonly<Record<string, string>> = {
  "at-a-glance": "Overview",
  "uber-status": "Uber availability",
  "booking-without-app": "Without an app",
  "prices-payments": "Prices & payment",
  "setup-backups": "Setup & backups",
  "nesher-amal": "Nesher & Amal",
  "where-to-go": "Airport destinations",
  "booked-shared": "Shared shuttle offers",
  "what-is-sherut": "What is sherut?",
  "airport-shuttle": "Terminal shuttle",
  "official-taxi": "Official airport taxis",
  "local-sherut": "Local sherut",
  plan: "Data plans",
  calling: "Phone calls & SMS",
  compatibility: "Phone compatibility",
  "before-you-fly": "Before you fly",
  "arrival-terminal": "Arrival terminal",
  "passport-control": "Passport control",
  "arrivals-hall": "Arrivals hall",
  "phones-money": "Phones & money",
  "leave-airport": "Leaving the airport",
  "arrival-timing": "Arrival timing",
  "city-transport": "City transport",
  "intercity-trains": "Intercity trains",
  "taxis-apps": "Taxis & apps",
  "day-trips": "Day trips",
  "weekend-and-bikes": "Weekends & bikes",
  "buses-light-rail": "Buses & light rail",
  "shabbat-hours": "Shabbat hours",
  "arrival-time": "Arrival time",
  "weekend-711": "Weekend bus 711",
  "terminal-transfer": "Terminal transfer",
  "taxis-transfers": "Taxis & transfers",
  restart: "Transport restart",
  "before-booking": "Before booking",
  "arrival-and-travel": "Arrival & transport",
  "everyday-essentials": "Travel essentials",
  "respectful-visits": "Respectful visits",
  "first-itinerary": "Trip length",
  "hillsides-and-heritage": "Mounts & Ein Karem",
  "museums-and-market": "Museums & market",
  "staying-and-arriving": "Staying & arriving",
  "beyond-city": "Beyond the city",
  "choose-shore": "Choose your shore",
  "tour-or-driver": "Tour or driver",
  "driving-and-stops": "Driving & stops",
  "beach-plan": "Beach planning",
  "ceremony-and-kit": "Ceremony & kit",
  "baptism-itinerary": "Baptism day plan",
  "old-city-churches": "Old City churches",
  "mount-olives": "Mount of Olives",
  "mount-zion": "Mount Zion",
  "church-visit-plan": "Church visit tips",
  "old-city-shopping": "Old City shopping",
  "market-food": "Mahane Yehuda",
  "central-shopping": "Central shopping",
  "malha-and-neighbourhoods": "Malha & Emek Refaim",
  "crafts-and-practicalities": "Crafts & shopping",
  "northern-coast": "Northern coast",
  "choose-format": "Choose a tour format",
  "northern-pilgrimage": "Nazareth & Galilee",
  "coastal-day": "Coastal day trips",
  "trip-format": "Day-trip formats",
  scope: "Fare coverage",
  "time-distance": "Meter calculations",
  "tariff-hours": "Tariff hours",
  extras: "Extra charges",
  estimates: "Fare estimates",
  disputes: "Fare disputes",
  steps: "Ordering a taxi",
  terminal3: "Terminal 3",
  terminal1: "Terminal 1",
  scheduled: "Scheduled pickup",
  "versus-transfer": "Taxi or transfer",
  destinations: "Destinations",
  support: "Receipts & support",
  "special-needs": "Luggage & access",
  "getting-there": "Getting there",
  "choose-site": "Choose your site",
  "fees-hours": "Hours & admission",
  "day-plan": "Plan the day",
  "airport-alternatives": "Airport alternatives",
  "airport-journey-jerusalem": "Airport to Jerusalem",
  "airport-journey-tel-aviv": "Airport to Tel Aviv",
  "airport-journey-ein-bokek": "Airport to Ein Bokek",
};

export function compactOnThisPageLabel(id: string, label: string): string {
  if (label.length <= 22) return label;
  const known = conciseSectionNames[id];
  if (known) return known;

  // Section IDs are written as concise, human-readable topic slugs. Use those
  // instead of chopping full article headings in the middle of a word.
  const slug = id
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/([a-z])([0-9])/g, "$1 $2")
    .replace(/-/g, " ")
    .replace(/\band\b/gi, "&")
    .trim();
  if (!slug || /^section \d+$/i.test(slug)) {
    return label.slice(0, 21).trimEnd() + "…";
  }
  const readable = slug.charAt(0).toUpperCase() + slug.slice(1);
  if (readable.length <= 22) return readable;
  const words = readable.split(/\s+/);
  let short = "";
  for (const word of words) {
    const candidate = short ? `${short} ${word}` : word;
    if (candidate.length > 21) break;
    short = candidate;
  }
  return short && short !== readable ? `${short}…` : readable.slice(0, 21).trimEnd() + "…";
}

/**
 * Display up to ten jump links in two columns on narrow screens (five rows).
 * More links appear at wider breakpoints, with the rest in an accessible disclosure menu.
 */
export function OnThisPage({
  sections,
  sticky = false,
  compactLabels,
  fullLabels = false,
}: {
  sections: readonly (readonly [string, string])[];
  sticky?: boolean;
  compactLabels?: Readonly<Record<string, string>> | undefined;
  fullLabels?: boolean;
}) {
  // Sources remain at the end of each guide in their own collapsed disclosure.
  // They are deliberately excluded from both the visible jump links and All sections.
  const visibleSections = sections.filter(
    ([id, label]) => id.toLowerCase() !== "sources" && label.trim().toLowerCase() !== "sources",
  );
  const overflowVisibility =
    visibleSections.length <= 10
      ? "hidden"
      : visibleSections.length <= 12
        ? "lg:hidden"
        : visibleSections.length <= 15
          ? "xl:hidden"
          : "";
  return (
    <nav
      aria-label="On this page"
      className={`${sticky ? "sticky top-[57px] z-30" : ""} on-this-page relative mt-5 min-w-0 rounded-xl border border-primary/25 bg-secondary/40 p-3 shadow-sm backdrop-blur sm:p-4`}
    >
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 pb-3">
        <span className="shrink-0 text-xs font-bold uppercase tracking-wider text-foreground">
          On this page
        </span>
        {visibleSections.length > 10 && (
          <details className={`group relative ${overflowVisibility}`}>
            <summary className="cursor-pointer list-none rounded-md px-2 py-1 text-sm font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-primary">
              All sections{" "}
              <span
                aria-hidden="true"
                className="inline-block transition-transform group-open:rotate-180"
              >
                ⌄
              </span>
            </summary>
            <ul className="absolute right-0 top-full z-40 mt-1 max-h-[min(60vh,420px)] w-[min(88vw,340px)] space-y-0.5 overflow-y-auto rounded-xl border bg-card p-2 shadow-lg">
              {visibleSections.map(([id, label]) => (
                <li key={id}>
                  <a
                    href={`#${id}`}
                    className="block rounded-md px-3 py-2 text-sm leading-snug text-foreground hover:bg-secondary focus-visible:outline-2 focus-visible:outline-primary"
                  >
                    {label}
                  </a>
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>
      <ul className="grid min-w-0 grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {visibleSections.map(([id, label], index) => {
          const visibility =
            index >= 15
              ? "hidden"
              : index >= 12
                ? "hidden xl:block"
                : index >= 10
                  ? "hidden lg:block"
                  : "";
          const visibleLabel = fullLabels
            ? label
            : (compactLabels?.[id] ?? compactOnThisPageLabel(id, label));
          return (
            <li key={id} className={`min-w-0 ${visibility}`}>
              <a
                href={`#${id}`}
                title={label}
                aria-label={visibleLabel === label ? label : `${visibleLabel}: ${label}`}
                className="chip chip-dense w-full min-w-0"
              >
                <span className="block min-w-0">{visibleLabel}</span>
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function GuideHeader({
  crumbs,
  eyebrow,
  title,
  intro,
  image,
}: {
  crumbs: UiCrumb[];
  eyebrow: string;
  title: string;
  intro: ReactNode;
  image?: { src: string; alt: string; srcSet?: string | undefined };
  checkedAt?: string;
}) {
  return (
    <header className="mx-auto max-w-5xl px-4 pt-6">
      <Breadcrumbs items={crumbs} />
      <GuideHeroLayout
        image={image && <GuideHeroMedia src={image.src} alt={image.alt} srcSet={image.srcSet} />}
      >
        <p className="eyebrow">
          <EditorialDataText value={eyebrow} />
        </p>
        <h1 className="guide-page-title mt-3">
          <EditorialDataText value={title} primaryHeading />
        </h1>
        <div data-guide-intro className="mt-4 max-w-3xl text-lg leading-relaxed text-foreground">
          <EditorialDataText value={intro} />
        </div>
        <PageUpdated path={String(crumbs.at(-1)?.to ?? "")} />
      </GuideHeroLayout>
      <AuthorCard />
    </header>
  );
}

export function Section({
  id,
  title,
  children,
  className = "",
}: {
  id: string;
  title: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-h`} className={`mt-14 ${className}`}>
      <h2 id={`${id}-h`} className="text-3xl">
        <EditorialDataText value={title} sectionHeading />
      </h2>
      <div className="prose-guide">{children}</div>
    </section>
  );
}

export function Checklist({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="rounded-xl border bg-card p-5">
      <h3 className="font-serif text-lg">
        <EditorialDataText value={title} />
      </h3>
      <ul className="mt-2 space-y-1 text-sm">
        {items.map((i) => (
          <li key={i}>✓ {i}</li>
        ))}
      </ul>
    </div>
  );
}

export function FaqList({
  faqs,
  groups,
  compact = false,
}: {
  faqs: { q: string; a: string }[];
  groups?: { title: string; indexes: number[] }[];
  compact?: boolean;
}) {
  const renderAnswer = (f: { q: string; a: string }) => (
    <details key={f.q} className="group p-5">
      <summary className="flex cursor-pointer list-none justify-between gap-4 font-semibold">
        <EditorialDataText value={f.q} />
        <span aria-hidden className="text-primary transition-transform group-open:rotate-45">
          +
        </span>
      </summary>
      <p className="mt-3 leading-relaxed text-foreground">
        <EditorialDataText value={f.a} />
      </p>
    </details>
  );
  return (
    <section id="faq" aria-labelledby="faq-h" className={compact ? "mt-9" : "mt-14"}>
      <h2 id="faq-h" className={compact ? "text-2xl font-semibold" : "text-3xl"}>
        Frequently Asked Questions
      </h2>
      {groups?.length ? (
        <div className="mt-5 space-y-7">
          {groups.map((group) => (
            <section key={group.title} aria-label={group.title}>
              <h3 className="mb-3 text-xl font-semibold">{group.title}</h3>
              <div className="divide-y rounded-2xl border bg-card">
                {group.indexes
                  .map((i) => faqs[i])
                  .filter((f): f is { q: string; a: string } => Boolean(f))
                  .map(renderAnswer)}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <div className="mt-4 divide-y rounded-2xl border bg-card">{faqs.map(renderAnswer)}</div>
      )}
    </section>
  );
}

export function SourceList({
  ids,
  intro = "",
  compact = false,
  linksOnly = false,
  affiliateUrl,
}: {
  ids: string[];
  intro?: string;
  compact?: boolean;
  linksOnly?: boolean;
  affiliateUrl?: ((id: string) => string | undefined) | undefined;
}) {
  const sources = publicSources(ids);
  if (!sources.length) return null;
  return (
    <SourcesDisclosure>
      {intro && <p className="mt-2 text-sm text-muted-foreground">{intro}</p>}
      <ul className={compact ? "mt-4 grid gap-2 sm:grid-cols-2" : "mt-4 space-y-3"}>
        {sources.map((s) => (
          <li
            key={s.id}
            className={
              compact
                ? "min-w-0 rounded-lg border bg-card p-3 text-sm"
                : "rounded-xl border bg-card p-4 text-sm"
            }
          >
            {affiliateUrl?.(s.id) ? (
              <a
                href={affiliateUrl(s.id)}
                target="_blank"
                rel="sponsored noopener noreferrer"
                className="font-semibold text-primary"
              >
                {(compact ? s.title : `${s.publisher}: ${s.title}`).replaceAll(" — ", " - ")}
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            ) : (
              <ExtLink href={s.url} className="font-semibold text-primary">
                {(compact ? s.title : `${s.publisher}: ${s.title}`).replaceAll(" — ", " - ")}
              </ExtLink>
            )}
            {!linksOnly && s.note && (!compact || !s.id.startsWith("hotel-")) && (
              <p className="mt-1 text-muted-foreground">{s.note}</p>
            )}
          </li>
        ))}
      </ul>
    </SourcesDisclosure>
  );
}

function ProviderAction({
  link: l,
  pageId,
  className,
  children,
  showArrow = true,
}: {
  link: ProviderLink;
  pageId: string;
  className: string;
  children: ReactNode;
  showArrow?: boolean;
}) {
  const internal = l.url.startsWith("/");
  return (
    <a
      href={
        l.id === "cars-discovercars"
          ? carRentalAffiliateUrl(`/${pageId}/`)
          : hotelBrowseAffiliateUrl(l, pageId)
      }
      target={internal ? undefined : "_blank"}
      rel={internal ? undefined : relFor(l.isAffiliate)}
      onClick={
        internal ? undefined : () => recordOutboundClick({ pageId, productId: l.id, offerId: l.id })
      }
      className={className}
    >
      {children}
      {showArrow && internal && (
        <>
          {" "}
          <span aria-hidden>→</span>
        </>
      )}
      {!internal && showArrow && <span className="sr-only"> (opens in a new tab)</span>}
    </a>
  );
}

/** Text links in editorial eSIM comparisons use the same affiliate URL and click attribution as provider buttons. */
export function ProviderNameLink({
  link,
  pageId,
  children,
}: {
  link: ProviderLink;
  pageId: string;
  children?: ReactNode;
}) {
  return (
    <ProviderAction
      link={link}
      pageId={pageId}
      showArrow={false}
      className="font-semibold text-primary underline underline-offset-4 hover:text-primary/80 focus-visible:outline-2 focus-visible:outline-primary"
    >
      {children ?? link.providerName}
    </ProviderAction>
  );
}

export function ProviderCard({ link: l, pageId }: { link: ProviderLink; pageId: string }) {
  return (
    <li className="rounded-2xl border bg-card p-5 md:p-6" data-testid="provider-card">
      <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        {relationshipLabel[l.relationship]} · {l.providerName}
      </p>
      <h3 className="mt-1 text-2xl">
        <EditorialDataText value={l.title} />
      </h3>
      {l.relationship === "publisher_operator" && (
        <p className="mt-1 text-sm font-medium text-warning">
          Disclosure: operated by the publisher's local transport business.
        </p>
      )}
      <p className="mt-2 text-muted-foreground">
        <EditorialDataText value={l.summary} />
      </p>
      <p className="mt-3 text-sm">
        <span className="font-medium">Confirm on the offer:</span> {l.confirm.join(", ")}.
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <ProviderAction link={l} pageId={pageId} className="btn btn-primary">
          <EditorialDataText value={l.ctaLabel} />
        </ProviderAction>
        <p className="text-xs text-muted-foreground">
          {l.url.startsWith("/")
            ? "Review the service and send a quote request."
            : modeNote[l.mode]}
          {l.reentryNote ? ` ${l.reentryNote}` : ""}
        </p>
      </div>
    </li>
  );
}

export function ProviderSection({
  id = "book",
  title,
  intro,
  links,
  pageId,
}: {
  id?: string;
  title: string;
  intro?: ReactNode;
  links: ProviderLink[];
  pageId: string;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-h`} className="mt-14">
      <h2 id={`${id}-h`} className="text-3xl">
        {title}
      </h2>
      {intro && (
        <p className="mt-2 max-w-3xl text-muted-foreground">
          <EditorialDataText value={intro} />
        </p>
      )}
      <ul className="mt-5 space-y-4">
        {links.map((l) => (
          <ProviderCard key={l.id} link={l} pageId={pageId} />
        ))}
      </ul>
    </section>
  );
}

function GuideCardPhoto({ photo }: { photo?: { src: string; alt: string } | null }) {
  return photo ? (
    <GuideResponsiveImage
      src={photo.src}
      srcSet={sharedCardSrcSet(photo.src)}
      sizes="auto, (min-width: 1024px) 360px, (min-width: 640px) 50vw, 45vw"
      alt={photo.alt}
      loading="lazy"
      decoding="async"
      width={600}
      height={340}
      className="aspect-[16/9] w-full object-cover"
    />
  ) : (
    <span
      aria-hidden="true"
      className="flex aspect-[16/9] w-full items-center justify-center bg-secondary/50 text-muted-foreground"
    >
      <BookOpen className="h-10 w-10 opacity-50" />
    </span>
  );
}

/**
 * Illustrate and describe only genuine, editorially selected guide links.
 * Six guide cards use two desktop rows of three; smaller groups use pairs.
 * Service/action links keep their own compact link-card presentation.
 */
/** Related recommendations may lead to a practical guide or an individual attraction. */
const relatedDirectory: GuideDirectoryEntry[] = [
  ...guideDirectory,
  ...attractionHubCards.map((card) => ({
    id: `site-${card.id}`,
    title: card.title,
    description: card.description,
    to: card.to,
    topics: ["attractions", "destinations"] as GuideTopicId[],
    photo: guideHeroPhotoForPath(String(card.to)) ?? card.photo,
  })),
];

export function RelatedLinks({
  title = "Plan the rest of your trip",
  items,
  currentPath,
  illustrated = false,
  maxPhotoCards = 4,
  descriptionLines = 3,
  titleOnly = false,
}: {
  title?: string;
  items: { label: string; to: LinkProps["to"]; note?: string }[];
  currentPath?: string;
  illustrated?: boolean;
  maxPhotoCards?: number;
  descriptionLines?: 2 | 3;
  titleOnly?: boolean;
}) {
  const heading = title === "Plan the rest of your trip" ? "Plan the Rest of Your Trip" : title;
  // Use the same licensed, locally stored guide photographs as the taxi and Shabbat
  // recommendation cards. Only explicitly selected related links are illustrated.
  // Keep service/directory links as compact secondary navigation rather than dropping them.
  if (illustrated) {
    const normalized = (path: string) => path.replace(/\/+$/, "");
    const seen = new Set<string>();
    const unique = items.filter((item) => {
      const path = normalized(String(item.to));
      if (path === normalized(currentPath ?? "") || seen.has(path)) return false;
      seen.add(path);
      return true;
    });
    const withPhoto = unique.flatMap((item) => {
      const guide = relatedDirectory.find(
        (entry) => normalized(String(entry.to)) === normalized(String(item.to)) && entry.photo,
      );
      return guide ? [{ item, guide }] : [];
    });
    const pictured = uniqueGuideCardPhotos(withPhoto.slice(0, maxPhotoCards), [
      relatedDirectory.find(
        (guide) => normalized(String(guide.to)) === normalized(currentPath || ""),
      )?.photo?.src || "",
    ]);
    const picturedPaths = new Set(pictured.map(({ item }) => normalized(String(item.to))));
    const remaining = unique.filter((item) => !picturedPaths.has(normalized(String(item.to))));
    if (!pictured.length && !remaining.length) return null;
    return (
      <section aria-label={title} className="mt-12" data-testid="stay-trip-planning">
        <h2 className="text-2xl font-bold leading-tight sm:text-3xl">{heading}</h2>
        {pictured.length > 0 && (
          <ul
            className={
              pictured.length === 6
                ? "mt-4 grid grid-cols-2 gap-3 lg:grid-cols-3"
                : "mt-4 grid gap-4 sm:grid-cols-2"
            }
            data-testid="stay-trip-photo-grid"
          >
            {pictured.map(({ item, guide, cardPhoto }) => (
              <li key={String(item.to)} className="min-w-0">
                {titleOnly ? (
                  <div className="flex h-full min-w-0 flex-col overflow-hidden rounded-xl border bg-card">
                    <GuideCardPhoto photo={cardPhoto ?? null} />
                    <div className="flex flex-1 flex-col p-4">
                      <Link
                        to={item.to}
                        className="text-base font-bold leading-snug text-foreground hover:text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                      >
                        {item.label}
                      </Link>
                      <span
                        className={`mt-2 flex-1 text-sm leading-relaxed text-muted-foreground ${descriptionLines === 2 ? "line-clamp-2" : "line-clamp-3"}`}
                      >
                        {item.note || guide.description}
                      </span>
                    </div>
                  </div>
                ) : (
                  <Link
                    to={item.to}
                    className="editorial-card-link group flex h-full min-w-0 flex-col overflow-hidden rounded-xl border bg-card transition-colors hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  >
                    <GuideCardPhoto photo={cardPhoto ?? null} />
                    <span className="flex flex-1 flex-col p-4">
                      <span className="text-base font-bold leading-snug text-foreground group-hover:text-primary">
                        {item.label}
                      </span>
                      <span
                        className={`mt-2 flex-1 text-sm leading-relaxed text-muted-foreground ${descriptionLines === 2 ? "line-clamp-2" : "line-clamp-3"}`}
                      >
                        {item.note || guide.description}
                      </span>
                    </span>
                  </Link>
                )}
              </li>
            ))}
          </ul>
        )}
        {remaining.length > 0 && (
          <nav aria-label="More trip planning options" className="mt-5">
            <p className="text-sm font-semibold text-muted-foreground">
              More ways to plan your stay
            </p>
            <ul
              className={
                remaining.length === 6
                  ? "mt-3 grid grid-cols-2 gap-2 lg:grid-cols-3"
                  : "mt-3 grid gap-2 sm:grid-cols-2"
              }
            >
              {remaining.map((item) => (
                <li key={String(item.to)}>
                  <Link
                    to={item.to}
                    className="group flex h-full flex-col justify-center rounded-xl border bg-card px-4 py-3 text-sm transition-colors hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  >
                    <span className="font-semibold text-foreground group-hover:text-primary">
                      {item.label}
                    </span>
                    {item.note && (
                      <span className="mt-1 text-xs leading-relaxed text-muted-foreground">
                        {item.note}
                      </span>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        )}
      </section>
    );
  }
  const guideSection = /\bguides?\b/i.test(title);
  const normalized = (path: string) => path.replace(/\/+$/, "");
  const current = currentPath
    ? relatedDirectory.find((guide) => normalized(String(guide.to)) === normalized(currentPath))
    : undefined;
  const titleWords = new Set(
    (current?.title.toLowerCase().match(/[a-z]{4,}/g) || [])
      .map((w) => w.replace(/s$/, ""))
      .filter(
        (w) =>
          !["israel", "travel", "guide", "with", "from", "your", "what", "about", "best"].includes(
            w,
          ),
      ),
  );
  const guideItems = guideSection
    ? items
        .flatMap((item, order) => {
          const guide = relatedDirectory.find(
            (candidate) => candidate.to === item.to && Boolean(candidate.photo),
          );
          if (!guide || (current && guide.to === current.to)) return [];
          const strongTopics = guide.topics.filter(
            (topic) => topic !== "tips" && current?.topics.includes(topic),
          ).length;
          const words = new Set(
            (guide.title.toLowerCase().match(/[a-z]{4,}/g) || []).map((w) => w.replace(/s$/, "")),
          );
          const titleOverlap = [...titleWords].filter((word) => words.has(word)).length;
          // Avoid generic "tips" tag alone making off-topic eSIM/hotel pages appear in a taxi cluster.
          if (
            current &&
            current.topics.some((topic) => topic !== "tips") &&
            strongTopics === 0 &&
            titleOverlap === 0
          )
            return [];
          return [{ item, guide, order, score: strongTopics * 3 + titleOverlap * 2 }];
        })
        .filter(
          ({ guide }, index, all) =>
            all.findIndex((entry) => entry.guide.to === guide.to) === index,
        )
        .sort((a, b) => b.score - a.score || a.order - b.order)
        .slice(0, 6)
    : [];
  // For broad planning topics (e.g. eSIM), retain a compact pair from the editor's
  // explicitly selected guides when taxonomy alone cannot find two matches.
  // When editors explicitly choose exactly six practical guides, keep all six
  // instead of letting generic topic-ranking remove a locally relevant guide.
  // Only use this override when all six distinct guide routes are valid.
  const curatedSix =
    guideSection && items.length === 6
      ? items
          .flatMap((item, order) => {
            const guide = relatedDirectory.find(
              (candidate) => candidate.to === item.to && Boolean(candidate.photo),
            );
            return guide && (!current || guide.to !== current.to)
              ? [{ item, guide, order, score: 0 }]
              : [];
          })
          .filter(
            ({ guide }, index, all) =>
              all.findIndex((entry) => entry.guide.to === guide.to) === index,
          )
      : [];
  const selectedGuides =
    curatedSix.length === 6
      ? curatedSix
      : guideItems.length >= 2
        ? guideItems
        : items
            .flatMap((item, order) => {
              const guide = relatedDirectory.find(
                (candidate) => candidate.to === item.to && Boolean(candidate.photo),
              );
              return guide && (!current || guide.to !== current.to)
                ? [{ item, guide, order, score: 0 }]
                : [];
            })
            .filter(
              ({ guide }, index, all) =>
                all.findIndex((entry) => entry.guide.to === guide.to) === index,
            )
            .slice(0, 6);
  // When an editorial list is odd, prefer a genuinely related additional guide.
  // If none qualifies, show the strongest complete pairs rather than inventing relevance.
  const supplemental =
    current &&
    selectedGuides.length > 0 &&
    selectedGuides.length % 2 === 1 &&
    selectedGuides.length < 6
      ? relatedDirectory
          .filter(
            (candidate) =>
              String(candidate.to).startsWith("/travel-blog/") &&
              candidate.photo &&
              candidate.to !== current.to &&
              !selectedGuides.some((entry) => entry.guide.to === candidate.to),
          )
          .map((candidate) => {
            const shared = candidate.topics.filter(
              (topic) => topic !== "tips" && current.topics.includes(topic),
            );
            const words = new Set(
              (candidate.title.toLowerCase().match(/[a-z]{4,}/g) || []).map((word) =>
                word.replace(/s$/, ""),
              ),
            );
            const overlap = [...titleWords].filter((word) => words.has(word)).length;
            const specificTopic = shared.some(
              (topic) => !["destinations", "attractions"].includes(topic),
            );
            return {
              guide: candidate,
              score: shared.length * 3 + overlap * 2,
              relevant: specificTopic || overlap > 0,
            };
          })
          .filter((candidate) => candidate.relevant && candidate.score >= 3)
          .sort((a, b) => b.score - a.score)[0]
      : undefined;
  const completedGuides = supplemental
    ? [
        ...selectedGuides,
        {
          item: {
            label: supplemental.guide.title,
            to: supplemental.guide.to,
            note: supplemental.guide.description,
          },
          guide: supplemental.guide,
          score: supplemental.score,
          order: items.length,
        },
      ]
    : selectedGuides;
  const pairedGuides = uniqueGuideCardPhotos(
    completedGuides.slice(0, completedGuides.length - (completedGuides.length % 2)),
    current?.photo?.src ? [current.photo.src] : [],
  );
  if (guideSection && pairedGuides.length === 0) return null;
  if (!guideSection && items.length === 0) return null;

  return (
    <section aria-label={title} className="mt-12">
      <h2 className="text-2xl font-bold leading-tight sm:text-3xl">{heading}</h2>
      {guideSection ? (
        <ul
          className={
            pairedGuides.length === 6
              ? "mt-4 grid grid-cols-2 gap-4 lg:grid-cols-3"
              : "mt-4 grid gap-4 sm:grid-cols-2"
          }
        >
          {pairedGuides.map(({ item, guide, cardPhoto }) => (
            <li key={String(guide.to)} className="min-w-0">
              <Link
                to={guide.to}
                className="editorial-card-link group flex h-full min-w-0 flex-col overflow-hidden rounded-xl border bg-card transition-colors hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <GuideCardPhoto photo={cardPhoto ?? null} />
                <span className="flex flex-1 flex-col p-4">
                  <span className="text-base font-bold leading-snug text-foreground group-hover:text-primary">
                    {item.label}
                  </span>
                  <span className="mt-2 line-clamp-3 flex-1 text-sm leading-relaxed text-muted-foreground">
                    {item.note || guide.description}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <ul
          className={
            items.length === 6
              ? "mt-4 grid grid-cols-2 gap-3 lg:grid-cols-3"
              : "mt-4 grid gap-3 sm:grid-cols-2"
          }
        >
          {items.map((item) => (
            <li key={String(item.to)}>
              <Link
                to={item.to}
                className="block h-full rounded-xl border bg-card p-4 hover:border-primary focus-visible:outline-2 focus-visible:outline-primary"
              >
                <span className="font-medium">{item.label}</span>
                {item.note && (
                  <span className="mt-1 block text-sm text-muted-foreground">{item.note}</span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function EndCta({
  title,
  links,
  pageId,
}: {
  title: string;
  links: ProviderLink[];
  pageId: string;
}) {
  return (
    <section className="mt-14 rounded-2xl bg-primary p-8 text-primary-foreground">
      <h2 className="text-3xl">{title}</h2>
      <p className="mt-2 opacity-85">
        Confirm the final price and arrangements with the provider before paying.
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        {links.map((l) => (
          <ProviderAction key={l.id} link={l} pageId={pageId} className="btn btn-light">
            {l.partnerId === "expedia"
              ? l.ctaLabel
              : `${l.providerName}: ${l.ctaLabel.replace(/ on .+$/, "")}`}
          </ProviderAction>
        ))}
      </div>
    </section>
  );
}

/** Hub card linking to an internal page. */
export function HubCard({
  to,
  eyebrow,
  title,
  text,
  cta,
}: {
  to: LinkProps["to"];
  eyebrow?: string;
  title: string;
  text: string;
  cta: string;
}) {
  return (
    <Link
      to={to}
      className="group flex h-full flex-col rounded-2xl border bg-card p-6 transition-colors hover:border-primary"
    >
      {eyebrow && <p className="eyebrow">{eyebrow}</p>}
      <h3 className="mt-2 text-2xl">
        <EditorialDataText value={title} />
      </h3>
      <p className="mt-2 flex-1 text-muted-foreground">
        <EditorialDataText value={text} />
      </p>
      <span className="mt-4 font-semibold text-primary">{cta} →</span>
    </Link>
  );
}

export function HubHeader({
  crumbs,
  eyebrow,
  title,
  intro,
  actions,
  showAuthor = true,
  image,
  imageLayout = "compact",
}: {
  crumbs: UiCrumb[];
  eyebrow?: string;
  title: string;
  intro: ReactNode;
  actions?: ReactNode;
  checkedAt?: string;
  showAuthor?: boolean;
  /** Optional right-hand photograph on a single hub; other hub headers remain unchanged. */
  image?: ReactNode;
  /** Focused service pages can use the same measured cover layout as guides. */
  imageLayout?: "compact" | "guide";
}) {
  const guideImage = Boolean(image) && imageLayout === "guide";
  const content = (
    <>
      {eyebrow && <p className={guideImage ? "eyebrow" : "eyebrow mt-6"}>{eyebrow}</p>}
      <h1 className="guide-page-title mt-3 max-w-4xl">
        <EditorialDataText value={title} primaryHeading />
      </h1>
      <div
        data-guide-intro
        className="mt-4 max-w-3xl text-lg leading-relaxed text-muted-foreground"
      >
        <EditorialDataText value={intro} />
      </div>
      {actions && <div className="mt-5 flex flex-wrap gap-3">{actions}</div>}
    </>
  );
  return (
    <header className="hub-header mx-auto max-w-5xl px-4 pt-6" data-testid="hub-header">
      <Breadcrumbs items={crumbs} />
      {guideImage ? (
        <GuideHeroLayout image={image}>{content}</GuideHeroLayout>
      ) : image ? (
        <div className="mt-4 grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,1.9fr)_minmax(0,0.95fr)] lg:gap-6">
          <div className="min-w-0">{content}</div>
          <div className="min-w-0">{image}</div>
        </div>
      ) : (
        content
      )}
      <PageUpdated path={String(crumbs.at(-1)?.to ?? "")} />
      {showAuthor && <AuthorCard />}
    </header>
  );
}
