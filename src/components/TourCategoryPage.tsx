import { primaryHeadingText } from "@/lib/primary-heading-case";
import { HeavyResponsiveImage } from "@/components/HeavyResponsiveImage";
import { useState } from "react";
import { PageUpdated } from "@/components/PageUpdated";
import { sharedCardSrcSet } from "@/lib/shared-card-srcset";
import {
  JerusalemClusterLinks,
  type JerusalemClusterKey,
} from "@/components/JerusalemClusterLinks";
import { AttractionRegionTrail } from "@/components/AttractionRegionTrail";
import { AuthorCard } from "@/components/AuthorCard";
import { HomeContactForm } from "@/components/HomeContactForm";
import { attractionRegionsForTours } from "@/data/attractionRegionLinks";
import { Link } from "@tanstack/react-router";
import { CalendarDays, CloudSun, Lightbulb, Smartphone, TrainFront, Utensils } from "lucide-react";
import { Breadcrumbs, FaqList, SourceList, OnThisPage } from "@/components/Guide";
import { RelatedGuideCards } from "@/components/ShoreReadingGuides";
import { PhotoCreditsDisclosure, photoCreditEntries } from "@/components/PhotoCreditsDisclosure";
import { GuideHeroLayout, GuideHeroMedia } from "@/components/GuideHeroMedia";
import { MoreTourCategories, TourCruiseCallout } from "@/components/TourDiscovery";
import { TourCatalog } from "@/components/TourCatalog";
import {
  getTourCategory,
  tourCategories,
  tourCruisePhoto,
  tourPhotos,
  tourReadingGuides,
  jerusalemTourLocalCards,
  jerusalemTourPlanningCards,
  telAvivTourLocalCards,
  masadaTourLocalCards,
  bethlehemTourLocalCards,
  galileeTourLocalCards,
  northernCoastTourLocalCards,
  negevTourLocalCards,
  golanTourLocalCards,
  foodTourLocalCards,
  eilatTourLocalCards,
} from "@/data/tours";
import { tourCategoryPaths, type TourCategoryId } from "@/data/tour-category-paths";
import {
  offersForTour,
  parseTourSearch,
  toursForCategory,
  filterTours,
  isOwnerTour,
  type TourSearch,
} from "@/lib/tours";
import { CANONICAL_ORIGIN, jsonLd, pageMeta } from "@/lib/site";
import { authorLd } from "@/lib/author";
import { guideHeroPhotoForPath } from "@/lib/guide-hero-photos";

export function tourCategoryMeta(id: TourCategoryId) {
  const category = getTourCategory(id);
  const path = tourCategoryPaths[id];
  const title = category.title;
  const description = category.description;
  const meta = pageMeta({
    title: `${title} | Israel Taxi & Travel`,
    description,
    path,
    image: category.photo.src,
    imageAlt: category.photo.alt,
    crumbs: [
      { name: "Home", path: "/" },
      { name: "Tours & day trips", path: "/tours/" },
      { name: title, path },
    ],
  });
  return {
    ...meta,
    scripts: [
      ...meta.scripts,
      jsonLd({
        "@context": "https://schema.org",
        "@type": "CollectionPage",
        name: title,
        description,
        url: CANONICAL_ORIGIN + path,
        author: authorLd(),
        mainEntity: {
          "@type": "ItemList",
          itemListElement: toursForCategory(id).map((tour, index) => ({
            "@type": "ListItem",
            position: index + 1,
            name: tour.title,
            url: CANONICAL_ORIGIN + path + "#" + tour.id,
          })),
        },
      }),
    ],
  };
}

export function TourPhotoCredits({
  photos,
}: {
  photos: { src: string; alt: string; sourceUrl?: string; credit?: string; licenseUrl?: string }[];
}) {
  return <PhotoCreditsDisclosure entries={photoCreditEntries(photos)} />;
}

const jerusalemPlanningIcons = {
  train: TrainFront,
  smartphone: Smartphone,
  "cloud-sun": CloudSun,
  "calendar-days": CalendarDays,
  utensils: Utensils,
  lightbulb: Lightbulb,
} as const;

export function TourCategoryPage({
  id,
  filters: rawFilters,
  onChange,
}: {
  id: TourCategoryId;
  filters: TourSearch;
  onChange: (next: TourSearch, replace?: boolean) => void;
}) {
  const category = getTourCategory(id);
  const finalRegional = id === "negev-ramon" || id === "golan-heights" || id === "eilat-red-sea";
  const isCityTemplate =
    id === "jerusalem" ||
    id === "tel-aviv-jaffa" ||
    id === "masada-dead-sea" ||
    id === "bethlehem-jericho" ||
    id === "nazareth-galilee" ||
    id === "northern-coast" ||
    id === "negev-ramon" ||
    id === "golan-heights" ||
    id === "food-markets" ||
    id === "eilat-red-sea";
  const localCards =
    id === "jerusalem"
      ? jerusalemTourLocalCards
      : id === "tel-aviv-jaffa"
        ? telAvivTourLocalCards
        : id === "masada-dead-sea"
          ? masadaTourLocalCards
          : id === "bethlehem-jericho"
            ? bethlehemTourLocalCards
            : id === "nazareth-galilee"
              ? galileeTourLocalCards
              : id === "northern-coast"
                ? northernCoastTourLocalCards
                : id === "negev-ramon"
                  ? negevTourLocalCards
                  : id === "golan-heights"
                    ? golanTourLocalCards
                    : id === "food-markets"
                      ? foodTourLocalCards
                      : eilatTourLocalCards;
  const cityName =
    id === "jerusalem"
      ? "Jerusalem"
      : id === "tel-aviv-jaffa"
        ? "Tel Aviv & Jaffa"
        : id === "masada-dead-sea"
          ? "Masada & the Dead Sea"
          : id === "bethlehem-jericho"
            ? "Bethlehem, Jericho & Qasr al-Yahud"
            : id === "nazareth-galilee"
              ? "Nazareth & the Sea of Galilee"
              : id === "northern-coast"
                ? "Caesarea, Haifa & Akko"
                : id === "negev-ramon"
                  ? "Negev & Ramon Crater"
                  : id === "golan-heights"
                    ? "Golan Heights"
                    : id === "food-markets"
                      ? "Israel’s food markets"
                      : "Eilat & the Red Sea";
  const localHeadingId =
    id === "jerusalem"
      ? "jerusalem-local-h"
      : id === "tel-aviv-jaffa"
        ? "tel-aviv-local-h"
        : id === "masada-dead-sea"
          ? "masada-local-h"
          : id === "bethlehem-jericho"
            ? "bethlehem-local-h"
            : id === "nazareth-galilee"
              ? "galilee-local-h"
              : id === "northern-coast"
                ? "northern-coast-local-h"
                : id === "negev-ramon"
                  ? "negev-local-h"
                  : id === "golan-heights"
                    ? "golan-local-h"
                    : id === "food-markets"
                      ? "food-local-h"
                      : "eilat-local-h";
  const planningHeadingId =
    id === "jerusalem"
      ? "jerusalem-planning-h"
      : id === "tel-aviv-jaffa"
        ? "tel-aviv-planning-h"
        : id === "masada-dead-sea"
          ? "masada-planning-h"
          : id === "bethlehem-jericho"
            ? "bethlehem-planning-h"
            : id === "nazareth-galilee"
              ? "galilee-planning-h"
              : id === "northern-coast"
                ? "northern-coast-planning-h"
                : id === "negev-ramon"
                  ? "negev-planning-h"
                  : id === "golan-heights"
                    ? "golan-planning-h"
                    : id === "food-markets"
                      ? "food-planning-h"
                      : "eilat-planning-h";
  const filters = parseTourSearch(rawFilters);
  const [subjectRequest, setSubjectRequest] = useState<{ value: string }>();
  const visibleOwner = filterTours(
    id,
    [
      "jerusalem",
      "tel-aviv-jaffa",
      "masada-dead-sea",
      "bethlehem-jericho",
      "nazareth-galilee",
      "northern-coast",
      "food-markets",
      "negev-ramon",
      "golan-heights",
      "eilat-red-sea",
    ].includes(id)
      ? {}
      : filters,
  ).some(isOwnerTour);
  const path = tourCategoryPaths[id];
  const title = category.title;
  const products = toursForCategory(id);
  const guides = tourReadingGuides(id);
  const attractionRegions = attractionRegionsForTours[id] ?? [];
  const sourceIds = products.flatMap((tour) => [
    ...(tour.price ? [tour.price.sourceId] : []),
    ...offersForTour(
      tour.id,
      [
        "jerusalem",
        "tel-aviv-jaffa",
        "masada-dead-sea",
        "bethlehem-jericho",
        "nazareth-galilee",
        "northern-coast",
        "food-markets",
        "negev-ramon",
        "golan-heights",
        "eilat-red-sea",
      ].includes(id)
        ? `tours-${id}`
        : undefined,
    )
      .filter(
        (offer) =>
          ![
            "jerusalem",
            "tel-aviv-jaffa",
            "masada-dead-sea",
            "bethlehem-jericho",
            "nazareth-galilee",
            "northern-coast",
            "food-markets",
            "negev-ramon",
            "golan-heights",
            "eilat-red-sea",
          ].includes(id) || offer.provider.isAffiliate,
      )
      .map((offer) => offer.id),
  ]);
  return (
    <main className="mx-auto max-w-5xl px-4 pb-12">
      <div className="pt-6">
        <Breadcrumbs
          items={[
            { name: "Home", to: "/" },
            { name: "Tours & day trips", to: "/tours/" },
            { name: title, to: path },
          ]}
        />
      </div>
      <header className="mt-2">
        <GuideHeroLayout
          image={
            <GuideHeroMedia
              src={category.photo.src}
              alt={category.photo.alt}
              width={1200}
              height={450}
              compact={isCityTemplate}
            />
          }
        >
          <p className="eyebrow">
            {id === "jerusalem"
              ? "Guided walks, small groups & private experiences"
              : id === "tel-aviv-jaffa"
                ? "Guided walks, food, art & private experiences"
                : id === "masada-dead-sea"
                  ? "Guided desert days, sunrise hikes & private transport"
                  : id === "bethlehem-jericho"
                    ? "Bethlehem, Jericho & Qasr al-Yahud guided experiences"
                    : id === "nazareth-galilee"
                      ? "Galilee churches, guided day trips & private journeys"
                      : id === "northern-coast"
                        ? "Coastal heritage days, small groups & private journeys"
                        : id === "negev-ramon"
                          ? "Crater jeep safaris, geology & desert adventure"
                          : id === "golan-heights"
                            ? "Golan heritage, nature & private guiding"
                            : id === "food-markets"
                              ? "Market tastings, culinary walks & cooking experiences"
                              : id === "eilat-red-sea"
                                ? "Red Sea cruises, snorkeling & desert adventures"
                                : `Tours & day trips · ${category.shortTitle}`}
          </p>
          <h1 className="guide-page-title mt-3 font-semibold">{primaryHeadingText(title)}</h1>
          <p
            data-guide-intro
            className="mt-4 max-w-3xl text-lg leading-relaxed text-muted-foreground"
          >
            {category.intro}
          </p>
          <PageUpdated path={path} />
          {!isCityTemplate && (
            <a href="#tour-catalog" className="btn btn-primary mt-5">
              Explore {category.shortTitle} experiences
            </a>
          )}
        </GuideHeroLayout>
      </header>
      {isCityTemplate ? (
        <div className="mt-4">
          <AuthorCard />
        </div>
      ) : (
        <AttractionRegionTrail links={attractionRegions} />
      )}
      {!isCityTemplate && (
        <section aria-labelledby="choose-day-h" className="mt-10">
          <h2 id="choose-day-h" className="text-3xl font-semibold">
            Find the right day for your trip
          </h2>
          <div className="mt-5 grid gap-4 md:grid-cols-3">
            {category.choices.map((choice) => (
              <article key={choice.title} className="rounded-2xl border bg-card p-5">
                <h3 className="text-xl font-semibold">{choice.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{choice.text}</p>
              </article>
            ))}
          </div>
        </section>
      )}
      <OnThisPage
        compactLabels={
          [
            "jerusalem",
            "tel-aviv-jaffa",
            "masada-dead-sea",
            "bethlehem-jericho",
            "nazareth-galilee",
            "northern-coast",
            "food-markets",
            "negev-ramon",
            "golan-heights",
            "eilat-red-sea",
          ].includes(id)
            ? { "choosing-tour": "Choosing a Tour" }
            : undefined
        }
        sections={[
          ["tour-catalog", "Tours & activities"],
          ...(visibleOwner ? ([["my-private-days", "My private day trips"]] as const) : []),
          [
            "choosing-tour",
            [
              "jerusalem",
              "tel-aviv-jaffa",
              "masada-dead-sea",
              "bethlehem-jericho",
              "nazareth-galilee",
              "northern-coast",
              "food-markets",
              "negev-ramon",
              "golan-heights",
              "eilat-red-sea",
            ].includes(id)
              ? "Choosing a Tour"
              : "Choosing the right tour",
          ],
          ...([
            "jerusalem",
            "tel-aviv-jaffa",
            "masada-dead-sea",
            "bethlehem-jericho",
            "nazareth-galilee",
            "northern-coast",
            "food-markets",
            "negev-ramon",
            "golan-heights",
            "eilat-red-sea",
          ].includes(id)
            ? ([["before-booking", "Before You Book"]] as const)
            : []),
          ["faq", "FAQ"],
          ["tour-local", "Related guides"],
          ["tour-planning", "Travel tips"],
          ["contact", "Contact me"],
        ]}
      />
      <TourCatalog
        categoryId={id}
        filters={filters}
        onChange={onChange}
        onRequestQuote={(tour) => setSubjectRequest({ value: tour.title })}
      />
      <section id="choosing-tour" aria-labelledby="planning-day-h" className="mt-12">
        <h2 id="planning-day-h" className="text-2xl font-semibold">
          {id === "jerusalem"
            ? "Choosing the right Jerusalem tour"
            : id === "tel-aviv-jaffa"
              ? "Choosing the right Tel Aviv & Jaffa tour"
              : id === "masada-dead-sea"
                ? "Choosing the right Masada & Dead Sea tour"
                : id === "bethlehem-jericho"
                  ? "Choosing the right Bethlehem & Jericho tour"
                  : id === "nazareth-galilee"
                    ? "Choosing the right Nazareth & Galilee tour"
                    : id === "northern-coast"
                      ? "Choosing the right northern coast tour"
                      : id === "negev-ramon"
                        ? "Choosing the right Ramon Crater tour"
                        : id === "golan-heights"
                          ? "Choosing the right Golan Heights tour"
                          : id === "food-markets"
                            ? "Choosing the right food & market experience"
                            : id === "eilat-red-sea"
                              ? "Choosing the right Eilat activity"
                              : `Planning your ${category.shortTitle} experience`}
        </h2>
        {id === "jerusalem" ? (
          <JerusalemTourPlanner choose={onChange} />
        ) : id === "tel-aviv-jaffa" ? (
          <TelAvivTourPlanner choose={onChange} />
        ) : id === "masada-dead-sea" || id === "bethlehem-jericho" ? (
          <DesertTourPlanner category={id} choose={onChange} />
        ) : id === "nazareth-galilee" ||
          id === "northern-coast" ||
          id === "food-markets" ||
          id === "negev-ramon" ||
          id === "golan-heights" ||
          id === "eilat-red-sea" ? (
          <RegionalTourPlanner category={id} choose={onChange} />
        ) : (
          <>
            {" "}
            <div className="mt-4 grid gap-3 md:grid-cols-3" aria-label="Compare tour options">
              {category.choices.map((choice) => (
                <article key={choice.title} className="rounded-xl border bg-secondary/25 p-4">
                  <h3 className="text-base font-semibold">{choice.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {choice.text}
                  </p>
                </article>
              ))}
            </div>
            <div className="mt-4 space-y-4 leading-relaxed text-muted-foreground">
              {category.paragraphs.map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
            </div>
          </>
        )}
        {id === "negev-ramon" && (
          <p className="mt-4 text-sm text-muted-foreground">
            The Negev can be affected by flash floods and extreme temperatures.{" "}
            <a
              href="https://en.parks.org.il/"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-primary underline"
            >
              Check official parks guidance
            </a>{" "}
            and the operator's weather and trail updates before visiting.
          </p>
        )}
        {id === "eilat-red-sea" && (
          <p className="mt-4 text-sm text-muted-foreground">
            Sea conditions, extreme heat and trail closures can affect activities. Check{" "}
            <a
              href="https://en.parks.org.il/"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-primary underline"
            >
              official parks guidance
            </a>{" "}
            and the operator’s current safety instructions before setting out.
          </p>
        )}
        {id === "northern-coast" && (
          <p className="mt-4 text-sm text-muted-foreground">
            The garden terraces and the northern grottos have separate visitor arrangements.{" "}
            <a
              href="https://ganbahai.org.il/visit-us-haifa/"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-primary underline"
            >
              Check official Bahá’í Gardens visiting options
            </a>{" "}
            and{" "}
            <a
              href="https://rosh-hanikra.com/tq/en/info/"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-primary underline"
            >
              Rosh Hanikra site information
            </a>{" "}
            for visiting arrangements.
          </p>
        )}
        {id === "jerusalem" && (
          <p className="mt-4 text-sm">
            For a culinary walk, compare{" "}
            <Link to="/tours/food-market-tours/" className="font-semibold text-primary underline">
              food and market tours
            </Link>
            .
          </p>
        )}
        {id === "tel-aviv-jaffa" && (
          <p className="mt-4 text-sm">
            For dedicated tastings and cooking experiences, explore{" "}
            <Link to="/tours/food-market-tours/" className="font-semibold text-primary underline">
              food and market tours
            </Link>
            .
          </p>
        )}
        {id === "nazareth-galilee" && (
          <p className="mt-4 text-sm">
            For a separate day in the north, compare{" "}
            <Link to="/tours/golan-heights/" className="font-semibold text-primary underline">
              Golan Heights tours
            </Link>
            .
          </p>
        )}
        {id === "golan-heights" && (
          <p className="mt-4 text-sm">
            For lakeside heritage and churches, explore{" "}
            <Link
              to="/tours/nazareth-sea-of-galilee/"
              className="font-semibold text-primary underline"
            >
              Nazareth and Sea of Galilee tours
            </Link>
            .
          </p>
        )}
        {id === "northern-coast" && (
          <p className="mt-4 text-sm">
            Cruise passengers can choose dedicated{" "}
            <Link to="/shore-excursions/haifa/" className="font-semibold text-primary underline">
              Haifa shore excursions
            </Link>
            .
          </p>
        )}
      </section>
      {!isCityTemplate &&
        (["bethlehem-jericho", "masada-dead-sea", "food-markets"] as string[]).includes(id) && (
          <JerusalemClusterLinks pageKey={("tour-" + id) as JerusalemClusterKey} />
        )}
      <FaqList faqs={category.faqs} />
      {isCityTemplate ? (
        <>
          <section id="tour-local" aria-labelledby={localHeadingId} className="mt-12 scroll-mt-24">
            <h2 id={localHeadingId} className="text-2xl font-semibold">
              Explore {cityName} further
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              {id === "masada-dead-sea"
                ? "Plan your fortress visit, check nature-trail access, discover desert attractions and choose a place to stay."
                : id === "bethlehem-jericho"
                  ? "Plan your Bethlehem visit, understand the Qasr al-Yahud site and check practical travel arrangements for the Jordan Valley."
                  : id === "nazareth-galilee"
                    ? "Explore Nazareth’s main church, lakeside Christian heritage sites and the Jordan River baptismal stop near the Kinneret."
                    : id === "northern-coast"
                      ? "Plan visits to Caesarea’s Roman ruins, Haifa’s gardens and museums, Akko’s Old City and the northern sea grottoes."
                      : id === "negev-ramon"
                        ? "Prepare for your desert visit, with related trip ideas and practical planning guides for southern Israel."
                        : id === "golan-heights"
                          ? "Explore nearby northern destinations and plan how to fit a Golan day into a larger Galilee journey."
                          : id === "food-markets"
                            ? "Explore Israeli food traditions, historic markets and nearby neighborhoods before your tasting walk."
                            : id === "eilat-red-sea"
                              ? "Plan your Red Sea stay and separate southern Israel excursions with practical guides."
                              : `Find places to visit, neighborhoods to explore and more ways to enjoy ${cityName}.`}
            </p>
            <div
              className={
                localCards.length === 6
                  ? "mt-4 grid grid-cols-2 gap-4 lg:grid-cols-3"
                  : "mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
              }
            >
              {[
                "jerusalem",
                "tel-aviv-jaffa",
                "masada-dead-sea",
                "bethlehem-jericho",
                "nazareth-galilee",
                "northern-coast",
                "food-markets",
                "negev-ramon",
                "golan-heights",
                "eilat-red-sea",
              ].includes(id)
                ? localCards.map((item) => (
                    <article
                      key={item.to}
                      className="group flex h-full min-w-0 flex-col overflow-hidden rounded-xl border bg-card"
                    >
                      <HeavyResponsiveImage
                        src={
                          finalRegional
                            ? item.photo.src
                            : (tourCategories.find(
                                (other) => String(tourCategoryPaths[other.id]) === String(item.to),
                              )?.photo.src ??
                              guideHeroPhotoForPath(String(item.to))?.src ??
                              item.photo.src)
                        }
                        srcSet={sharedCardSrcSet(
                          finalRegional
                            ? item.photo.src
                            : (tourCategories.find(
                                (other) => tourCategoryPaths[other.id] === item.to,
                              )?.photo.src ??
                                guideHeroPhotoForPath(String(item.to))?.src ??
                                item.photo.src),
                        )}
                        sizes="auto, (min-width: 1024px) 340px, 45vw"
                        alt={
                          finalRegional
                            ? item.photo.alt
                            : (tourCategories.find(
                                (other) => tourCategoryPaths[other.id] === item.to,
                              )?.photo.alt ??
                              guideHeroPhotoForPath(String(item.to))?.alt ??
                              item.photo.alt)
                        }
                        width={320}
                        height={176}
                        loading="lazy"
                        decoding="async"
                        className="aspect-[16/9] w-full object-cover"
                      />
                      <span className="flex flex-1 flex-col p-3.5">
                        <Link
                          to={item.to}
                          className="text-base font-semibold leading-snug text-foreground hover:text-primary focus-visible:outline-2 focus-visible:outline-primary"
                        >
                          {item.title}
                        </Link>
                        <span className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                          {item.description}
                        </span>
                      </span>
                    </article>
                  ))
                : localCards.map((item) => (
                    <Link
                      key={item.to}
                      to={item.to}
                      className="editorial-card-link group flex h-full min-w-0 flex-col overflow-hidden rounded-xl border bg-card transition-colors hover:border-primary hover:shadow-sm focus-visible:outline-2 focus-visible:outline-primary"
                    >
                      <HeavyResponsiveImage
                        src={
                          tourCategories.find(
                            (other) => String(tourCategoryPaths[other.id]) === String(item.to),
                          )?.photo.src ??
                          guideHeroPhotoForPath(String(item.to))?.src ??
                          item.photo.src
                        }
                        srcSet={sharedCardSrcSet(
                          tourCategories.find((other) => tourCategoryPaths[other.id] === item.to)
                            ?.photo.src ??
                            guideHeroPhotoForPath(String(item.to))?.src ??
                            item.photo.src,
                        )}
                        sizes="auto, (min-width: 1024px) 340px, 45vw"
                        alt={
                          tourCategories.find((other) => tourCategoryPaths[other.id] === item.to)
                            ?.photo.alt ??
                          guideHeroPhotoForPath(String(item.to))?.alt ??
                          item.photo.alt
                        }
                        width={320}
                        height={176}
                        loading="lazy"
                        decoding="async"
                        className="aspect-[16/9] w-full object-cover"
                      />
                      <span className="flex flex-1 flex-col p-3.5">
                        <span className="text-base font-semibold leading-snug text-foreground group-hover:text-primary">
                          {item.title}
                        </span>
                        <span className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                          {item.description}
                        </span>
                      </span>
                    </Link>
                  ))}
            </div>
          </section>
          <section
            id="tour-planning"
            aria-labelledby={planningHeadingId}
            className="mt-12 scroll-mt-24"
          >
            <h2 id={planningHeadingId} className="text-2xl font-semibold">
              Practical Guides for Your Trip to Israel
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Helpful information for planning your visit beyond {cityName}.
            </p>
            <div
              className={
                jerusalemTourPlanningCards.length === 6
                  ? "mt-4 grid grid-cols-2 gap-3 lg:grid-cols-3"
                  : "mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
              }
            >
              {jerusalemTourPlanningCards.map((item) => {
                const Icon = jerusalemPlanningIcons[item.icon];
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    className="group flex min-w-0 flex-col items-start gap-3 rounded-xl border bg-secondary/25 sm:flex-row p-3.5 transition-colors hover:border-primary hover:bg-secondary/50 focus-visible:outline-2 focus-visible:outline-primary"
                  >
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-background text-primary">
                      <Icon size={20} aria-hidden="true" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold text-foreground group-hover:text-primary">
                        {item.title}
                      </span>
                      <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">
                        {item.description}
                      </span>
                    </span>
                  </Link>
                );
              })}
            </div>
          </section>
          <HomeContactForm
            subjectRequest={subjectRequest}
            showTripadvisorBesidePortraitMobile
            guide={{
              heading:
                id === "masada-dead-sea"
                  ? "Need a private driver for Masada and the Dead Sea?"
                  : id === "bethlehem-jericho"
                    ? "Need private transport for your Jerusalem-area trip?"
                    : id === "nazareth-galilee"
                      ? "Need a private driver for Nazareth and the Galilee?"
                      : id === "northern-coast"
                        ? "Need a private driver for Caesarea, Haifa and Akko?"
                        : id === "negev-ramon"
                          ? "Need a private driver for the Negev and Ramon Crater?"
                          : id === "golan-heights"
                            ? "Need a private driver for the Golan Heights?"
                            : id === "food-markets"
                              ? "Need a private transfer for your city or market visit?"
                              : id === "eilat-red-sea"
                                ? "Need a private transfer or driver in Eilat?"
                                : `Need a private driver or transfer in ${cityName}?`,
              introduction:
                id === "bethlehem-jericho"
                  ? "I arrange private transfers on permitted routes around Jerusalem. Share your date, pickup and passenger count for a personal quote. Arrange transport within Palestinian areas with the licensed local operator."
                  : id === "food-markets"
                    ? "I arrange private transfers to markets and city attractions. Share your date, pickup and passenger count for a personal quote."
                    : id === "eilat-red-sea"
                      ? "I arrange private transfers and sightseeing journeys with a driver in southern Israel. Share your route, date and passenger count for a personal quote."
                      : `I arrange private transfers and day trips with a driver for ${cityName}. Share your date, pickup, preferred stops and passenger count for a personal quote.`,
              subject: "",
              placeholder: "Dates, number of travelers, places you want to visit or your question…",
            }}
          />
        </>
      ) : (
        <>
          <RelatedGuideCards title="Get to know the places on your itinerary" guides={guides} />
          <MoreTourCategories currentId={id} />
          <TourCruiseCallout />
        </>
      )}
      <SourceList
        ids={sourceIds}
        affiliateUrl={
          [
            "jerusalem",
            "tel-aviv-jaffa",
            "masada-dead-sea",
            "bethlehem-jericho",
            "nazareth-galilee",
            "northern-coast",
            "food-markets",
            "negev-ramon",
            "golan-heights",
            "eilat-red-sea",
          ].includes(id)
            ? (sourceId) =>
                products
                  .flatMap((tour) => offersForTour(tour.id, `tours-${id}`))
                  .find((offer) => offer.id === sourceId && offer.provider.isAffiliate)?.provider
                  .url
            : undefined
        }
      />
      <TourPhotoCredits
        photos={[
          category.photo,
          ...products.map((tour) => tourPhotos[tour.id]!),
          ...(!isCityTemplate
            ? [
                tourCruisePhoto,
                ...tourCategories.map((item) => item.photo),
                ...guides.map((guide) => guide.photo),
              ]
            : []),
          ...(isCityTemplate ? localCards.map((card) => card.photo) : []),
        ]}
      />
    </main>
  );
}

const comparisons: [string, string, string, TourSearch][] = [
  [
    "Old City walk",
    "3–4 hrs",
    "A first visit on foot",
    { q: "Old City", length: "short", tag: "heritage" },
  ],
  [
    "Full-day group tour",
    "7–10 hrs",
    "More sights with transport",
    { length: "full-day", format: "shared" },
  ],
  [
    "Private experiences",
    "1.5–10 hrs",
    "A flexible pace in Jerusalem",
    { format: "private", origin: "jerusalem" },
  ],
  ["Christian heritage", "7–8 hrs", "Mount Zion and the Via Dolorosa", { q: "Mount Zion" }],
  ["Jerusalem & Bethlehem", "10 hrs", "Two cities in one day", { destination: "bethlehem" }],
  ["Market tasting", "2–2.5 hrs", "Local dishes and market stalls", { tag: "food" }],
  ["Silk painting", "1.5 hrs", "Hands-on art", { tag: "art" }],
];
function JerusalemTourPlanner({ choose }: { choose: (filters: TourSearch) => void }) {
  return (
    <>
      <div className="mt-5 overflow-x-auto rounded-xl border">
        <table className="w-full text-left text-sm">
          <caption className="p-3 text-left">
            Select a tour type to see matching options above.
          </caption>
          <thead className="bg-secondary">
            <tr>
              {["Tour type", "Typical duration", "Best for"].map((h) => (
                <th scope="col" key={h} className="p-3">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {comparisons.map(([title, duration, why, filters]) => (
              <tr key={title} className="border-t">
                <th scope="row" className="p-3">
                  <button
                    type="button"
                    className="text-left text-primary underline"
                    onClick={() => {
                      choose(filters);
                      document
                        .querySelector<HTMLElement>("#tour-catalog button")
                        ?.focus({ preventScroll: true });
                      document.getElementById("tour-catalog")?.scrollIntoView();
                    }}
                  >
                    {title}
                  </button>
                </th>
                <td className="p-3">{duration}</td>
                <td className="p-3">{why}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <section
        id="before-booking"
        className="mt-8 scroll-mt-24 space-y-4 leading-relaxed [&_a]:text-primary [&_a]:underline"
      >
        <h2 className="text-2xl font-semibold">Before You Book a Jerusalem Tour</h2>
        <p>
          <strong>Plan your arrival.</strong> Check whether your hotel is on the pickup list or you
          need to reach a meeting point. If you travel{" "}
          <a href="/travel-blog/tel-aviv-to-jerusalem/">from Tel Aviv to Jerusalem</a>{" "}
          independently, allow time to get from the station to the start of your walk. See my guide
          to <a href="/travel-blog/getting-around-jerusalem/">getting around Jerusalem</a>.
        </p>
        <p>
          <strong>Check the walking route.</strong> The{" "}
          <a href="/attractions/mount-of-olives/">Mount of Olives</a> has steep slopes. Ask about
          steps and rest stops on the <a href="/attractions/via-dolorosa/">Via Dolorosa</a> and{" "}
          <a href="/attractions/mount-zion/">Mount Zion</a>. Bring clothes that cover your shoulders
          and knees for religious sites.
        </p>
        <p>
          <strong>Confirm what the price covers.</strong> Check admission fees, lunch, return
          transport and group size. My private car service covers transport. I can arrange a
          licensed guide separately.
        </p>
        <p>
          <strong>Check your date.</strong> For Fridays, Saturdays and holidays, confirm site access
          and the ride back. Read about{" "}
          <a href="/travel-blog/shabbat-in-israel/">Shabbat in Israel</a> before planning an
          independent return.
        </p>
        <p>
          <strong>Adding Bethlehem?</strong> Ask the operator about passport requirements, crossing
          eligibility and any change of guide or vehicle. See{" "}
          <a href="/travel-blog/jerusalem-to-bethlehem/">how to get from Jerusalem to Bethlehem</a>.
        </p>
      </section>
    </>
  );
}

const telAvivChoices: [string, string, string, TourSearch][] = [
  ["Jaffa highlights", "1.5–4 hrs", "History and the old port", { q: "Jaffa" }],
  ["Food and markets", "2–6 hrs", "Tastings and local stories", { tag: "food" }],
  ["Street art", "2 hrs", "Florentin murals", { q: "graffiti" }],
  ["Bauhaus audio walk", "40–60 min", "Independent exploring", { format: "independent" }],
  ["Guided cycling", "3 hrs", "Seafront and neighborhoods", { q: "bike" }],
  ["Private guided tour", "5–6 hrs", "A personalized itinerary", { format: "private" }],
];
function TelAvivTourPlanner({ choose }: { choose: (filters: TourSearch) => void }) {
  return (
    <>
      <div className="mt-5 overflow-x-auto rounded-xl border">
        <table className="w-full text-left text-sm">
          <caption className="p-3 text-left">
            Select a tour type to see matching options above.
          </caption>
          <thead className="bg-secondary">
            <tr>
              {["Tour type", "Typical duration", "Best for"].map((h) => (
                <th key={h} scope="col" className="p-3">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {telAvivChoices.map(([name, duration, why, filters]) => (
              <tr key={name} className="border-t">
                <th scope="row" className="p-3">
                  <button
                    className="text-left text-primary underline"
                    type="button"
                    onClick={() => {
                      choose(filters);
                      document.getElementById("tour-catalog")?.scrollIntoView();
                    }}
                  >
                    {name}
                  </button>
                </th>
                <td className="p-3">{duration}</td>
                <td className="p-3">{why}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <section
        id="before-booking"
        className="mt-8 scroll-mt-24 space-y-4 leading-relaxed [&_a]:text-primary [&_a]:underline"
      >
        <h2 className="text-2xl font-semibold">Before You Book a Tel Aviv Tour</h2>
        <p>
          <strong>Check the meeting point.</strong> Jaffa and central Tel Aviv are several
          kilometers apart. Allow time to reach the start and see{" "}
          <a href="/travel-blog/getting-around-tel-aviv/">getting around Tel Aviv</a>.
        </p>
        <p>
          <strong>Plan for the weather and walking.</strong> Bring water, sun protection and
          comfortable shoes. <a href="/attractions/jaffa/">Old Jaffa</a> has slopes and steps, so
          confirm the route if accessibility matters.
        </p>
        <p>
          <strong>Compare inclusions.</strong> Food and drinks, bicycle hire and headphones vary by
          tour. Check group size, dietary requirements and cancellation terms on the booking page.
        </p>
        <p>
          <strong>Check operating days.</strong> Market hours and transport can change on Fridays,
          Saturdays and holidays. See{" "}
          <a href="/travel-blog/shabbat-in-israel/">Shabbat in Israel</a> for planning tips.
        </p>
        <p>
          <strong>Choose the right service.</strong> I arrange private transport. A licensed guide
          can be arranged separately. For more trip planning, explore{" "}
          <a href="/travel-blog/where-to-stay-in-tel-aviv/">where to stay in Tel Aviv</a> and{" "}
          <a href="/travel-blog/tel-aviv-to-jerusalem/">how to travel from Tel Aviv to Jerusalem</a>
          .
        </p>
      </section>
    </>
  );
}

const masadaChoices: [string, string, string, TourSearch][] = [
  [
    "Masada & Dead Sea classic",
    "9–10 hrs",
    "Fortress history and a beach stop",
    { q: "fortress designated", format: "shared", destination: "masada" },
  ],
  [
    "Ein Gedi combination",
    "10–12 hrs",
    "Desert landscapes and nature",
    { destination: "ein-gedi" },
  ],
  ["Sunrise hike", "10–12 hrs", "An early start and a demanding climb", { q: "sunrise" }],
  ["Dead Sea beach day", "10 hrs", "More time at the water", { q: "relaxation" }],
  [
    "Private guided tour",
    "10 hrs",
    "A flexible itinerary with your own guide",
    { format: "private" },
  ],
  [
    "Small group & Bedouin hospitality",
    "7–8 hrs",
    "A smaller group and cultural stop",
    { q: "Bedouin" },
  ],
];
const bethlehemChoices: [string, string, string, TourSearch][] = [
  [
    "Bethlehem half-day",
    "3–5 hrs",
    "Main Christian landmarks",
    { destination: "bethlehem", length: "short" },
  ],
  [
    "Bethlehem, Jericho & Jordan River",
    "7–11 hrs",
    "Churches, ancient sites and Qasr al-Yahud",
    { q: "Bethlehem Jericho", destination: "jordan-river" },
  ],
  [
    "Jericho & Jordan River with Dead Sea",
    "10–12 hrs",
    "Jordan Valley highlights without Bethlehem",
    { q: "Mount of Temptation area" },
  ],
  [
    "Jerusalem & Bethlehem",
    "10 hrs",
    "Two historic cities",
    { q: "Jerusalem Bethlehem", destination: "jerusalem" },
  ],
  [
    "Bethlehem & Dead Sea",
    "8–11 hrs",
    "Pilgrimage sites and a beach stop",
    { destination: "dead-sea", q: "Nativity" },
  ],
  [
    "Private Bethlehem visit",
    "3–5 hrs",
    "A personal guide and flexible timing",
    { format: "private" },
  ],
];

function DesertTourPlanner({
  category,
  choose,
}: {
  category: "masada-dead-sea" | "bethlehem-jericho";
  choose: (filters: TourSearch) => void;
}) {
  const masada = category === "masada-dead-sea";
  return (
    <>
      <div className="mt-5 overflow-x-auto rounded-xl border">
        <table className="w-full text-left text-sm">
          <caption className="p-3 text-left">
            Select a tour type to see matching options above.
          </caption>
          <thead className="bg-secondary">
            <tr>
              {["Tour type", "Typical duration", "Best for"].map((h) => (
                <th key={h} scope="col" className="p-3">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {(masada ? masadaChoices : bethlehemChoices).map(([name, duration, why, filters]) => (
              <tr key={name} className="border-t">
                <th scope="row" className="p-3">
                  <button
                    type="button"
                    className="text-left text-primary underline"
                    onClick={() => {
                      choose(filters);
                      document.getElementById("tour-catalog")?.scrollIntoView();
                    }}
                  >
                    {name}
                  </button>
                </th>
                <td className="p-3">{duration}</td>
                <td className="p-3">{why}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <section
        id="before-booking"
        className="mt-8 scroll-mt-24 space-y-4 leading-relaxed [&_a]:text-primary [&_a]:underline"
      >
        {masada ? (
          <>
            <h2 className="text-2xl font-semibold">Before You Book a Masada & Dead Sea Tour</h2>
            <p>
              <strong>Choose your departure city.</strong> The drive from Jerusalem is usually
              shorter than from Tel Aviv. Confirm whether pickup is at your hotel or at a central
              meeting point and check the expected return time. Compare my guides to traveling from{" "}
              <a href="/travel-blog/jerusalem-to-the-dead-sea/">Jerusalem to the Dead Sea</a> and{" "}
              <a href="/travel-blog/tel-aviv-to-the-dead-sea/">Tel Aviv to the Dead Sea</a> for
              independent travel options.
            </p>
            <p>
              <strong>Plan your Masada visit.</strong> Classic guided tours generally use the cable
              car. Sunrise tours may involve climbing the steep Snake Path on foot. Choose a route
              that suits your mobility, ask about operating hours and read my{" "}
              <a href="/attractions/masada/">Masada visitor guide</a> for the two entrances, tickets
              and walking routes.
            </p>
            <p>
              <strong>Check the nature stop.</strong> Access at{" "}
              <a href="/attractions/ein-gedi/">Ein Gedi</a> can change with flood damage, heat and
              weather. Check the{" "}
              <a
                href="https://en.parks.org.il/reserve-park/en-gedi-nature-reserve/"
                target="_blank"
                rel="noopener noreferrer"
              >
                official reserve information
              </a>{" "}
              and confirm the route, any substitute stop and park reservations with the operator.
            </p>
            <p>
              <strong>Prepare for the beach.</strong> Bring water, a swimsuit, shoes suitable for
              the shoreline and sun protection. Use designated bathing beaches and follow posted
              safety instructions. My <a href="/attractions/dead-sea/">Dead Sea visitor guide</a>{" "}
              explains beach facilities and practical precautions.
            </p>
            <p>
              <strong>Compare the final cost.</strong> Check whether national park entry, the cable
              car, beach admission, meals and return transport are included. A private guide is
              different from my private car-and-driver service, which includes transport. For a
              longer visit, compare <a href="/travel-blog/best-dead-sea-hotels/">Dead Sea hotels</a>{" "}
              and <a href="/travel-blog/dead-sea-attractions/">other attractions in the area</a>.
            </p>
            <p>
              <strong>Choose the right date.</strong> Confirm opening hours and transport for
              weekends and holidays, especially if you need to reach a meeting point independently.
              Read my <a href="/travel-blog/shabbat-in-israel/">Shabbat travel guide</a>.
            </p>
          </>
        ) : (
          <>
            <h2 className="text-2xl font-semibold">Before You Book a Bethlehem or Jericho Tour</h2>
            <p>
              <strong>Confirm your travel eligibility first.</strong> Bethlehem and parts of Jericho
              are in Palestinian Authority-administered areas. The permitted route and documentation
              requirements depend on nationality and current conditions. Check your government's
              current travel advice, for example{" "}
              <a
                href="https://www.gov.uk/foreign-travel-advice/israel/regional-risks"
                target="_blank"
                rel="noopener noreferrer"
              >
                the UK regional travel guidance
              </a>
              , and confirm your specific circumstances with the operator before paying. Carry the
              required passport and entry documents.
            </p>
            <p>
              <strong>Choose your pickup and return.</strong> Check the departure city, the exact
              meeting point and any checkpoint handover or vehicle change. Read my guides on
              traveling{" "}
              <a href="/travel-blog/jerusalem-to-bethlehem/">from Jerusalem to Bethlehem</a> and{" "}
              <a href="/travel-blog/tel-aviv-to-bethlehem/">from Tel Aviv to Bethlehem</a>. Allow
              extra time for checkpoints and do not schedule a tight onward connection.
            </p>
            <p>
              <strong>Plan church visits.</strong> Cover shoulders and knees, and allow time for
              queues, services and restricted access at the Church of the Nativity. Admission to the
              church does not guarantee a visit to the Birth Grotto. Ask the local guide which
              churches and additional stops are included. For pilgrimage planning, read my{" "}
              <a href="/travel-blog/christian-tours-in-israel/">Christian tours guide</a> and{" "}
              <a href="/travel-blog/churches-in-jerusalem/">guide to churches in Jerusalem</a>.
            </p>
            <p>
              <strong>Choose the correct Jordan River site.</strong>{" "}
              <a href="/attractions/qasr-el-yahud/">Qasr al-Yahud</a> is near Jericho. A sightseeing
              stop does not automatically include a baptism ceremony. Check the{" "}
              <a
                href="https://en.parks.org.il/reserve-park/baptismal-site-on-the-jordan-river-qasr-al-yahud/"
                target="_blank"
                rel="noopener noreferrer"
              >
                official visitor information
              </a>{" "}
              for site access and see my{" "}
              <a href="/travel-blog/baptism-in-the-jordan-river/">Jordan River baptism guide</a> for
              practical arrangements.
            </p>
            <p>
              <strong>Compare guiding and admissions.</strong> Some tours guide only in Bethlehem,
              with free time in Jericho. Confirm if the archaeological sites, Mount of Temptation
              cable car, beach entry, meals and local transfers are included. If you want more time
              at the water, compare <a href="/tours/masada-dead-sea/">Masada and Dead Sea tours</a>{" "}
              for a separate day.
            </p>
            <p>
              <strong>Check your date and local transport.</strong> Churches and transport schedules
              can change during religious holidays and{" "}
              <a href="/travel-blog/shabbat-in-israel/">Shabbat</a>. I arrange private transfers on
              permitted routes around Jerusalem. Transport in Palestinian-administered areas should
              be arranged with the licensed local operator.
            </p>
          </>
        )}
      </section>
    </>
  );
}

type RegionalComparisonCategory =
  | "nazareth-galilee"
  | "northern-coast"
  | "food-markets"
  | "negev-ramon"
  | "golan-heights"
  | "eilat-red-sea";
const regionalChoices: Record<RegionalComparisonCategory, [string, string, string, TourSearch][]> =
  {
    "nazareth-galilee": [
      [
        "Group day trip from Tel Aviv",
        "10–12 hrs",
        "A single day covering the main pilgrimage sites",
        { origin: "tel-aviv", format: "shared" },
      ],
      [
        "Group day trip from Jerusalem",
        "About 12 hrs",
        "A guided northern excursion from Jerusalem",
        { origin: "jerusalem", format: "shared" },
      ],
      [
        "Nazareth walking tour",
        "3 hrs",
        "Historic churches and market streets at a slower pace",
        { origin: "nazareth" },
      ],
      [
        "Yardenit and the Jordan River",
        "6–12 hrs",
        "A river stop alongside the lakeside sites",
        { destination: "jordan-river" },
      ],
      ["Magdala", "6–8 hrs", "Archaeology and Christian heritage", { q: "Magdala" }],
      [
        "Private guided routes",
        "3–10 hrs",
        "Flexible pickup, timing and sightseeing",
        { format: "private" },
      ],
    ],
    "northern-coast": [
      [
        "Group day trip from Tel Aviv",
        "8–11 hrs",
        "Caesarea, Haifa and Acre in one day",
        { origin: "tel-aviv", format: "shared" },
      ],
      [
        "Group day trip from Jerusalem",
        "12–13 hrs",
        "A complete coastal excursion from Jerusalem",
        { origin: "jerusalem", format: "shared" },
      ],
      [
        "Local Caesarea activity",
        "2 hrs",
        "Coastal scenery and a shorter outdoor experience",
        { origin: "caesarea" },
      ],
      ["Local Haifa tour", "3 hrs", "City neighborhoods and garden views", { origin: "haifa" }],
      [
        "Rosh Hanikra routes",
        "8–12 hrs",
        "Northern coastal scenery, subject to current access",
        { q: "Rosh Hanikra" },
      ],
      [
        "Private guided tours",
        "3–10 hrs",
        "Personalized sightseeing and timing",
        { format: "private" },
      ],
    ],
    "negev-ramon": [
      [
        "Local Jeep safari",
        "2 hrs",
        "A short private off-road introduction",
        { q: "jeep", length: "short" },
      ],
      [
        "Geology & crater exploration",
        "2–4 hrs",
        "Rock formations and the story of the makhtesh",
        { q: "geology" },
      ],
      ["Stargazing", "About 4 hrs", "A clear evening away from city lights", { q: "stargazing" }],
      ["Rappelling", "2–3 hrs", "A supervised cliff activity", { q: "rappelling" }],
      [
        "Full-day local desert trip",
        "8 hrs",
        "Crater landscapes and ancient desert heritage",
        { origin: "mitzpe-ramon", length: "full-day" },
      ],
      [
        "Day trip from Tel Aviv",
        "10 hrs",
        "A private route including transport from the coast",
        { origin: "tel-aviv" },
      ],
    ],
    "golan-heights": [
      [
        "Group trip from Tel Aviv",
        "8–12 hrs",
        "A guided northern day with shared transport",
        { origin: "tel-aviv", format: "shared" },
      ],
      [
        "Group trip from Jerusalem",
        "13 hrs–2 days",
        "Guided routes from Jerusalem",
        { origin: "jerusalem", format: "shared" },
      ],
      [
        "Mount Bental & Katzrin",
        "6 hrs–2 days",
        "Plateau views and Golan heritage",
        { q: "Bental Katzrin" },
      ],
      ["Nature reserves", "8 hrs", "Tel Dan, Banias and northern heritage", { q: "Banias" }],
      [
        "Local private Jeep tour",
        "8 hrs",
        "A flexible route when staying in the north",
        { origin: "galilee" },
      ],
      [
        "Private departures",
        "6–12 hrs",
        "A personalized northern itinerary",
        { format: "private" },
      ],
    ],
    "eilat-red-sea": [
      [
        "Glass-bottom boat cruise",
        "2 hrs",
        "Marine scenery without entering the water",
        { q: "boat" },
      ],
      ["Guided snorkeling", "1½ hrs", "Reef exploration with an instructor", { q: "snorkeling" }],
      ["Introductory scuba diving", "2 hrs", "A guided underwater introduction", { q: "scuba" }],
      [
        "Desert Jeep tours",
        "3–5 hrs",
        "Mountain viewpoints, Timna and canyon routes",
        { q: "jeep" },
      ],
      ["Night Jeep trip", "3 hrs", "A seasonal evening desert outing", { q: "night" }],
      ["Electric mountain biking", "2 hrs", "Active mountain and gulf views", { q: "bike" }],
    ],
    "food-markets": [
      [
        "Jerusalem food tours",
        "2–2.5 hrs",
        "Market tastings and local culinary traditions",
        { origin: "jerusalem", q: "market" },
      ],
      ["Carmel Market", "2–6 hrs", "Street food, market stalls and neighborhoods", { q: "Carmel" }],
      ["Levinsky Market", "2 hrs", "Spices, small shops and traditional dishes", { q: "Levinsky" }],
      ["Cooking workshops", "3 hrs", "Hands-on preparation and a shared meal", { q: "cooking" }],
      [
        "Private food experiences",
        "2–3.5 hrs",
        "More flexible tastings and personalized guiding",
        { format: "private" },
      ],
      ["Shabbat dinner", "2.5 hrs", "A hosted Friday evening meal", { q: "Shabbat" }],
    ],
  };

function RegionalTourPlanner({
  category,
  choose,
}: {
  category: RegionalComparisonCategory;
  choose: (filters: TourSearch) => void;
}) {
  return (
    <>
      <div className="mt-5 overflow-x-auto rounded-xl border">
        <table className="w-full text-left text-sm">
          <caption className="p-3 text-left">
            Select a tour type to see matching options above.
          </caption>
          <thead className="bg-secondary">
            <tr>
              {["Tour type", "Typical duration", "Best for"].map((heading) => (
                <th key={heading} scope="col" className="p-3">
                  {heading}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {regionalChoices[category].map(([name, duration, why, filters]) => (
              <tr key={name} className="border-t">
                <th scope="row" className="p-3">
                  <button
                    type="button"
                    className="text-left text-primary underline"
                    onClick={() => {
                      choose(filters);
                      document.getElementById("tour-catalog")?.scrollIntoView();
                    }}
                  >
                    {name}
                  </button>
                </th>
                <td className="p-3">{duration}</td>
                <td className="p-3">{why}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <section
        id="before-booking"
        className="mt-8 scroll-mt-24 space-y-4 leading-relaxed [&_a]:text-primary [&_a]:underline"
      >
        {category === "nazareth-galilee" ? (
          <>
            <h2 className="text-2xl font-semibold">Before You Book a Nazareth & Galilee Tour</h2>
            <p>
              <strong>Choose your base and departure point.</strong> Most organized day trips leave
              Tel Aviv or Jerusalem and spend much of the day on the road. If you are already in
              northern Israel, compare the private option with Haifa pickup or a three-hour walk in
              Nazareth. Read my guides to the{" "}
              <a href="/attractions/sea-of-galilee/">Sea of Galilee</a> and{" "}
              <a href="/travel-blog/getting-around-haifa/">getting around Haifa</a> for planning a
              northern stay.
            </p>
            <p>
              <strong>Compare the actual pilgrimage stops.</strong> The{" "}
              <a href="/attractions/basilica-of-the-annunciation/">Basilica of the Annunciation</a>{" "}
              is a central Nazareth highlight. Lakeside routes vary: some visit{" "}
              <a href="/attractions/capernaum/">Capernaum</a>,{" "}
              <a href="/attractions/tabgha/">Tabgha</a> and the{" "}
              <a href="/attractions/mount-of-beatitudes/">Mount of Beatitudes</a>. Choose a route
              that specifically includes <a href="/attractions/magdala/">Magdala</a> if the
              archaeological site is a priority.
            </p>
            <p>
              <strong>Plan a Jordan River visit.</strong> Selected itineraries include{" "}
              <a href="/attractions/yardenit/">Yardenit</a>, at the southern end of the lake. A
              sightseeing stop differs from a prearranged baptism ceremony. My{" "}
              <a href="/travel-blog/baptism-in-the-jordan-river/">Jordan River baptism guide</a>{" "}
              explains the sites and practical arrangements.
            </p>
            <p>
              <strong>Check what the price covers.</strong> Shared trips can be economical for
              individuals, while a private guide offers more flexibility. Compare admission fees,
              lunches, pickup, guiding language and group-size pricing. Religious sites may have
              specific opening hours and dress requirements. See{" "}
              <a href="/travel-blog/christian-tours-in-israel/">Christian tours in Israel</a> for
              planning a longer pilgrimage.
            </p>
            <p>
              <strong>Allow time for travel.</strong> Confirm your return location and time,
              especially if you have evening travel plans. Check my{" "}
              <a href="/travel-blog/shabbat-in-israel/">Shabbat travel guide</a> when visiting over
              a weekend or holiday.
            </p>
          </>
        ) : category === "northern-coast" ? (
          <>
            <h2 className="text-2xl font-semibold">
              Before You Book a Caesarea, Haifa & Acre Tour
            </h2>
            <p>
              <strong>Choose a full-day route or a local experience.</strong> A coastal day trip
              usually combines <a href="/attractions/caesarea/">Caesarea</a>,{" "}
              <a href="/attractions/haifa/">Haifa</a> and{" "}
              <a href="/attractions/akko-acre/">Akko (Acre)</a>. Shorter experiences in Haifa and
              Caesarea are useful if you are already in the north. Check the departure point and
              expected return before booking, especially from Jerusalem.
            </p>
            <p>
              <strong>Leave time for Caesarea and Akko.</strong> The archaeological park in Caesarea
              has a Roman theatre, harbor and ruins. In Akko, check whether the Knights’ Halls and
              other underground attractions are included. Compare admissions, walking distances,
              stairs and free time across itineraries. The{" "}
              <a href="/tours/nazareth-sea-of-galilee/">Nazareth and Galilee tours</a> are another
              option for a separate northern day.
            </p>
            <p>
              <strong>Plan the Haifa visit.</strong> Many group tours include a garden viewpoint
              rather than a guided visit inside the Bahá’í Gardens. Confirm the exact itinerary and
              garden access. If staying locally, use the{" "}
              <a href="/travel-blog/getting-around-haifa/">Haifa transport guide</a> and explore the{" "}
              <a href="/travel-blog/museums-in-haifa/">museums in Haifa</a> for additional time in
              the city.
            </p>
            <p>
              <strong>Review Rosh Hanikra access.</strong> Trips advertising{" "}
              <a href="/attractions/rosh-hanikra/">Rosh Hanikra</a> may offer alternatives when the
              grottoes or access routes are unavailable. Confirm the current itinerary with the
              operator. Cruise visitors should compare{" "}
              <a href="/shore-excursions/haifa/">Haifa shore excursions</a> with port-specific
              pickup and return arrangements.
            </p>
            <p>
              <strong>Compare transport and price inclusions.</strong> Check group size, vehicle,
              admission fees, guiding language and meals. A private vehicle is often useful for
              families and travelers who prefer fewer stops. Review{" "}
              <a href="/travel-blog/shabbat-in-israel/">Shabbat travel arrangements</a> for weekend
              trips.
            </p>
          </>
        ) : category === "negev-ramon" ? (
          <>
            <h2 className="text-2xl font-semibold">Before You Book a Negev & Ramon Crater Tour</h2>
            <p>
              <strong>Choose where to start.</strong> Most shorter experiences depart from Mitzpe
              Ramon itself, even if their booking page is filed under Sde Boker. A private day from
              Tel Aviv or Jerusalem is also available. For the region's viewpoints and geography,
              read my{" "}
              <a href="/attractions/mitzpe-ramon-crater/">Mitzpe Ramon and Ramon Crater guide</a>.
              My <a href="/travel-blog/getting-around-israel/">getting around Israel guide</a>{" "}
              compares transport options if you need to reach Mitzpe Ramon independently.
            </p>
            <p>
              <strong>Allow time to explore the crater.</strong> A two-hour Jeep trip provides a
              useful introduction to the landscape. For more geology, a longer guided day can
              include rock formations, desert heritage and walks around Avdat. Compare the exact
              stops and walking requirements before choosing a tour.
            </p>
            <p>
              <strong>Plan adventure and stargazing separately.</strong> Rappelling is a supervised
              activity with specific age, mobility and equipment requirements. Evening tours depend
              on cloud cover, the moon and access. Confirm whether stargazing equipment,
              refreshments and time at the viewpoint are included.
            </p>
            <p>
              <strong>Compare the total cost.</strong> Private Jeeps often have a price for the
              whole party, while guided activities may be priced per person or vary with group size.
              Check park admissions, meals and pickup, and confirm the vehicle's capacity. My{" "}
              <a href="/travel-blog/best-time-to-visit-israel/">best time to visit Israel guide</a>{" "}
              helps plan travel in different seasons.
            </p>
            <p>
              <strong>Plan a wider southern itinerary.</strong> The central Negev is distinct from{" "}
              <a href="/tours/masada-dead-sea/">Masada and Dead Sea tours</a>. Continue south for{" "}
              <a href="/tours/eilat-red-sea/">Eilat and Red Sea activities</a> on another day. See
              my <a href="/travel-blog/israel-itinerary-10-days/">ten-day Israel itinerary</a> for
              combining destinations at a comfortable pace and the{" "}
              <a href="/travel-blog/shabbat-in-israel/">Shabbat travel guide</a> for weekend
              transport arrangements.
            </p>
          </>
        ) : category === "golan-heights" ? (
          <>
            <h2 className="text-2xl font-semibold">Before You Book a Golan Heights Tour</h2>
            <p>
              <strong>Pick the right departure point.</strong> The Golan is a long day from Tel Aviv
              or Jerusalem. If you are already in northern Israel, a private route from the Galilee
              offers more sightseeing time. Compare{" "}
              <a href="/travel-blog/best-hotels-in-tiberias/">hotels in Tiberias</a> and explore the{" "}
              <a href="/attractions/sea-of-galilee/">Sea of Galilee</a> when planning a northern
              base.
            </p>
            <p>
              <strong>Choose heritage or nature.</strong> Mount Bental and Katzrin feature in
              classic Golan routes, while Tel Dan, Banias and Nimrod Fortress are a different kind
              of day with nature trails and historic sites. Some routes continue to Safed or Rosh
              Pina. Confirm the actual stops, admission fees and walking distances.
            </p>
            <p>
              <strong>Consider an overnight visit.</strong> A two-day northern tour combines Golan
              landscapes with Nazareth and the lake. For more time at lakeside pilgrimage sites,
              compare{" "}
              <a href="/tours/nazareth-sea-of-galilee/">Nazareth and Sea of Galilee tours</a> or
              explore <a href="/attractions/capernaum/">Capernaum</a>,{" "}
              <a href="/attractions/tabgha/">Tabgha</a> and{" "}
              <a href="/attractions/mount-of-beatitudes/">Mount of Beatitudes</a> independently.
            </p>
            <p>
              <strong>Confirm access shortly before traveling.</strong> Regional access and park
              openings can change. Use authorized roads and marked trails, follow official
              restrictions and confirm the operator's current route. A private tour can adapt the
              visit to permitted destinations. Review the cancellation policy and my{" "}
              <a href="/travel-blog/israel-travel-tips/">Israel travel tips</a> before departure.
            </p>
            <p>
              <strong>Compare inclusions and return plans.</strong> Check transport, guiding
              languages, meals, admission fees and group capacity. If continuing toward the coast,
              consider <a href="/tours/caesarea-haifa-acre/">Caesarea, Haifa and Acre tours</a>.
              Read the <a href="/travel-blog/shabbat-in-israel/">Shabbat travel guide</a> for
              weekend transport arrangements.
            </p>
          </>
        ) : category === "eilat-red-sea" ? (
          <>
            <h2 className="text-2xl font-semibold">Before You Book an Eilat & Red Sea Activity</h2>
            <p>
              <strong>Plan your stay and local pickup.</strong> Activities on this page start in
              Eilat. Choose your accommodation first, then compare dive-centre, beach and desert
              meeting points. See my <a href="/attractions/eilat/">Eilat visitor guide</a>,{" "}
              <a href="/accommodation/eilat/">Eilat accommodation listings</a> and{" "}
              <a href="/travel-blog/best-hotels-in-eilat/">Eilat hotel guide</a> for a base that
              suits your plans.
            </p>
            <p>
              <strong>Choose how to experience the reef.</strong> A glass-bottom cruise permits
              viewing from the boat. Snorkeling is a guided surface activity, while introductory
              scuba involves instruction and specialist equipment. Check the actual time in the
              water, age and swimming requirements, appropriate medical screening, equipment and the
              operator's safety guidance.
            </p>
            <p>
              <strong>Compare desert routes.</strong> Timna Park is a separate destination north of
              Eilat, with geological and archaeological highlights. The Red Canyon itinerary may
              include a hike over uneven ground and ladders. Shorter mountain Jeep excursions focus
              on viewpoints, while an electric mountain bike tour is an active alternative. Confirm
              fitness, equipment and park admission requirements.
            </p>
            <p>
              <strong>Choose timing and season.</strong> Plan sea and desert experiences around the
              forecast and your operator's advice. An evening mountain outing is a seasonal option.
              Leave room in the schedule for changes caused by sea conditions, heat or park
              closures. See my{" "}
              <a href="/travel-blog/best-time-to-visit-israel/">
                guide to the best time to visit Israel
              </a>
              .
            </p>
            <p>
              <strong>Allow time for onward travel.</strong> Combine a few days in Eilat with a
              separate <a href="/tours/negev-desert-ramon-crater/">Ramon Crater tour</a> or{" "}
              <a href="/tours/masada-dead-sea/">Masada and Dead Sea excursion</a>. My{" "}
              <a href="/travel-blog/israel-itinerary-10-days/">ten-day route</a> and{" "}
              <a href="/travel-blog/getting-around-israel/">transport guide</a> provide context for
              a longer trip. Review{" "}
              <a href="/travel-blog/shabbat-in-israel/">Shabbat transport arrangements</a> if
              traveling over the weekend.
            </p>
          </>
        ) : (
          <>
            <h2 className="text-2xl font-semibold">Before You Book a Food & Market Tour</h2>
            <p>
              <strong>Choose the city and market.</strong> Jerusalem's Mahane Yehuda is ideal for
              learning about the city's food traditions. In Tel Aviv, Carmel Market focuses on
              market stalls and street food, while Levinsky Market offers a different mix of spices
              and small food shops. Read about{" "}
              <a href="/travel-blog/what-to-eat-in-israel/">what to eat in Israel</a> and{" "}
              <a href="/travel-blog/shopping-in-jerusalem/">Jerusalem's markets</a> before choosing
              a route.
            </p>
            <p>
              <strong>Choose tastings, cooking or a hosted meal.</strong> Short tasting walks suit a
              packed sightseeing day. A longer itinerary can link food with{" "}
              <a href="/attractions/jaffa/">Old Jaffa</a> and the surrounding neighborhoods. A
              cooking workshop includes hands-on preparation, while a hosted Shabbat dinner offers a
              different setting for enjoying local food. Compare more{" "}
              <a href="/tours/tel-aviv-jaffa/">Tel Aviv and Jaffa tours</a> and{" "}
              <a href="/tours/jerusalem/">Jerusalem tours</a> for combined sightseeing.
            </p>
            <p>
              <strong>Confirm the food inclusions.</strong> Check the number of tastings, included
              beverages, whether a full meal is provided and the group size. If you have allergies,
              kosher requirements or vegetarian preferences, confirm suitable options directly with
              the host or guide before booking.
            </p>
            <p>
              <strong>Choose the right day and meeting point.</strong> Markets have different
              opening schedules on Friday, Shabbat and holidays. My{" "}
              <a href="/travel-blog/shabbat-in-israel/">Shabbat guide</a> explains the practical
              differences. Most tours meet within the city. Use my guides to{" "}
              <a href="/travel-blog/getting-around-jerusalem/">getting around Jerusalem</a> and{" "}
              <a href="/travel-blog/getting-around-tel-aviv/">getting around Tel Aviv</a> to plan
              the journey.
            </p>
            <p>
              <strong>Allow time for your own discoveries.</strong> Take a little extra time to
              browse after the tour or return to your favorite shops. If you want to stay nearby,
              compare <a href="/travel-blog/where-to-stay-in-tel-aviv/">Tel Aviv neighborhoods</a>{" "}
              for easy access to the markets.
            </p>
          </>
        )}
      </section>
    </>
  );
}
