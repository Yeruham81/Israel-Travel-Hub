import {
  affiliateConfig,
  operators,
  partners,
  providerLinks,
  sources,
  tourBookingOffers,
  tourProducts,
} from "@/data/registry";
import { getTourCategory, tourCategories } from "@/data/tours";
import { tourCategoryPaths, type TourCategoryId } from "@/data/tour-category-paths";
import {
  tourPlaces,
  tourTags,
  type TourPlaceId,
  type TourProduct,
  type TourBookingOffer,
} from "@/data/tourTypes";
import {
  parseTourSearch,
  parseTourHubSearch,
  type TourSearch,
  type TourHubSearch,
} from "@/lib/tour-search";

export {
  parseTourSearch,
  parseTourHubSearch,
  type TourSearch,
  type TourHubSearch,
} from "@/lib/tour-search";

export function placeLabel(id: TourPlaceId) {
  return tourPlaces.find((place) => place.id === id)!.label;
}
export function isOwnerTour(tour: TourProduct) {
  return tour.operatorId === "moshe-barak";
}
export function offersForTour(productId: string, pageId?: string) {
  return tourBookingOffers
    .filter((offer) => offer.productId === productId)
    .flatMap((offer) => {
      const partner = partners.find((partner) => partner.id === offer.partnerId);
      const provider = providerLinks.find((provider) => provider.id === offer.id);
      if (!partner || !provider || !provider.url) return [];
      // Resolve from the one configuration, including edits made before a future DB query.
      const regionalPage = [
        "tours-nazareth-galilee",
        "tours-northern-coast",
        "tours-food-markets",
        "tours-negev-ramon",
        "tours-golan-heights",
        "tours-eilat-red-sea",
      ].includes(pageId || "");
      const trackingPage = regionalPage ? `${pageId}-v2` : pageId;
      const trackingUrl =
        (trackingPage && affiliateConfig[`${offer.id}@${trackingPage}`]?.trackingUrl) ||
        (!regionalPage &&
        !["tours-masada-dead-sea", "tours-bethlehem-jericho", "tours-hub"].includes(pageId || "")
          ? affiliateConfig[offer.id]?.trackingUrl
          : undefined);
      return [
        {
          ...offer,
          partner,
          provider: {
            ...provider,
            url: trackingUrl || offer.publicUrl,
            isAffiliate: Boolean(trackingUrl),
          },
        },
      ];
    });
}
/** Editorial food additions are featured in the dedicated food catalog; do not silently
 * expand the already-reviewed Jerusalem and Tel Aviv city shortlists.
 */
const foodOnlyProductIds = new Set([
  "levinsky-market-tasting",
  "carmel-market-cooking",
  "tel-aviv-home-cooking",
  "jerusalem-culinary-private",
  "jerusalem-shabbat-dinner",
  "tel-aviv-food-drink-private",
]);
export function toursForCategory(categoryId?: TourCategoryId) {
  const match = categoryId ? getTourCategory(categoryId).match : undefined;
  const products = tourProducts.filter(
    (tour) =>
      tour.status === "published" &&
      operators.some((operator) => operator.id === tour.operatorId) &&
      (isOwnerTour(tour) || offersForTour(tour.id).length > 0) &&
      (!categoryId ||
        categoryId === "food-markets" ||
        (categoryId === "tel-aviv-jaffa" && tour.id === "levinsky-market-tasting") ||
        !foodOnlyProductIds.has(tour.id)) &&
      (!match?.destinations?.length ||
        tour.destinationIds.some((id) => match.destinations!.includes(id))) &&
      // A Bethlehem/Jericho itinerary with a brief Dead Sea stop does not belong in the Masada tour catalog.
      (categoryId !== "masada-dead-sea" || !tour.destinationIds.includes("bethlehem")) &&
      (!match?.tags?.length || tour.tagIds.some((id) => match.tags!.includes(id))),
  );
  if (categoryId === "negev-ramon") {
    const order = [
      "ramon-jeep-adventure",
      "ramon-guided-jeep",
      "ramon-geology-private",
      "ramon-in-depth",
      "ramon-twilight-stars",
      "ramon-cliff-rappelling",
      "ramon-jeep-rappelling",
      "ramon-heart-negev",
      "ramon-day-tel-aviv",
    ];
    return order.flatMap((id) => products.filter((tour) => tour.id === id));
  }
  if (categoryId === "golan-heights") {
    const order = [
      "golan-coach-tel-aviv",
      "golan-coach-jerusalem",
      "golan-small-group",
      "golan-jeep-private",
      "golan-private-tel-aviv",
      "golan-national-parks",
      "golan-safed-private",
      "golan-north-premium",
      "golan-two-day",
    ];
    return order.flatMap((id) => products.filter((tour) => tour.id === id));
  }
  if (categoryId === "eilat-red-sea") {
    const order = [
      "eilat-glass-bottom-boat",
      "eilat-snorkeling",
      "eilat-intro-dive",
      "eilat-timna-jeep",
      "eilat-red-canyon-jeep",
      "eilat-mountains-jeep",
      "eilat-morning-jeep",
      "eilat-night-jeep",
      "eilat-ebike",
    ];
    return order.flatMap((id) => products.filter((tour) => tour.id === id));
  }
  if (categoryId === "nazareth-galilee") {
    const order = [
      "nazareth-galilee-tel-aviv",
      "galilee-entry-included-tel-aviv",
      "galilee-nazareth-jordan",
      "nazareth-galilee-jerusalem",
      "nazareth-local-private",
      "galilee-custom-private",
      "galilee-private-tel-aviv",
      "galilee-private-jerusalem",
      "nazareth-magdala-private",
      "my-galilee-day",
      "my-galilee-jerusalem",
    ];
    return order.flatMap((id) => products.filter((tour) => tour.id === id));
  }
  if (categoryId === "northern-coast") {
    const order = [
      "caesarea-haifa-akko",
      "coast-coach-tel-aviv",
      "coast-coach-jerusalem",
      "coast-akko-jerusalem",
      "north-coast-small-group",
      "haifa-local-private",
      "caesarea-ezraider",
      "coast-private-cross-israel",
      "coast-private-rosh-hanikra",
      "my-north-coast-day",
      "my-north-coast-jerusalem",
    ];
    return order.flatMap((id) => products.filter((tour) => tour.id === id));
  }
  if (categoryId === "food-markets") {
    const order = [
      "tel-aviv-carmel-group",
      "levinsky-market-tasting",
      "carmel-market-food-tour",
      "jaffa-carmel-walk",
      "tel-aviv-food-drink-private",
      "jerusalem-private-market-food",
      "jerusalem-culinary-private",
      "jerusalem-shabbat-dinner",
      "jerusalem-market-food-walk",
      "tel-aviv-home-cooking",
    ];
    return order.flatMap((id) => products.filter((tour) => tour.id === id));
  }
  if (categoryId === "masada-dead-sea") {
    const order = [
      "masada-dead-sea-jerusalem",
      "masada-dead-sea-tel-aviv",
      "masada-ein-gedi-jerusalem",
      "masada-ein-gedi-dead-sea",
      "masada-sunrise-jerusalem",
      "masada-sunrise-tel-aviv",
      "dead-sea-relax-jerusalem",
      "dead-sea-relax-tel-aviv",
      "masada-private-jerusalem",
      "masada-bedouin-small-group",
      "my-masada-day",
      "my-masada-jerusalem",
    ];
    return order.flatMap((id) => products.filter((tour) => tour.id === id));
  }
  if (categoryId === "bethlehem-jericho") {
    const order = [
      "bethlehem-halfday-jerusalem",
      "bethlehem-private-halfday",
      "bethlehem-jericho-jordan",
      "bethlehem-jericho-qasr-tel-aviv",
      "bethlehem-jericho-qasr-small-group",
      "jerusalem-bethlehem-jerusalem",
      "jerusalem-bethlehem-shared",
      "bethlehem-dead-sea-jerusalem",
      "jericho-jordan-dead-sea-tel-aviv",
      "jerusalem-bethlehem-dead-sea-tel-aviv",
    ];
    return order.flatMap((id) => products.filter((tour) => tour.id === id));
  }
  if (categoryId === "tel-aviv-jaffa") {
    const order = [
      "tel-aviv-jaffa-small-group",
      "old-jaffa-walk",
      "jaffa-carmel-walk",
      "neve-tzedek-walk",
      "tel-aviv-jaffa-private",
      "tel-aviv-jaffa-private-drive",
      "tel-aviv-street-art",
      "carmel-market-food-tour",
      "tel-aviv-carmel-group",
      "levinsky-market-tasting",
      "tel-aviv-jaffa-bike",
      "white-city-audio",
      "my-tel-aviv-day",
    ];
    return order.flatMap((id) => products.filter((tour) => tour.id === id));
  }
  if (categoryId === "jerusalem") {
    const order = [
      "jerusalem-old-city-walk",
      "jerusalem-olives-city",
      "jerusalem-full-local",
      "jerusalem-day-tel-aviv",
      "jerusalem-private-oldcity-walk",
      "jerusalem-guided-private",
      "jerusalem-christian-zion",
      "jerusalem-bethlehem-shared",
      "jerusalem-bethlehem-private",
      "jerusalem-city-market",
      "jerusalem-market-food-walk",
      "jerusalem-private-market-food",
      "jerusalem-silk-workshop",
      "my-jerusalem-day",
    ];
    // This curated list also controls the visible ItemList and source references.
    return order.flatMap((id) => products.filter((tour) => tour.id === id));
  }
  return products;
}
export function filterTours(categoryId: TourCategoryId, raw: TourSearch = {}) {
  const search = parseTourSearch(raw);
  const terms = search.q?.trim().toLocaleLowerCase("en").split(/\s+/) || [];
  const matches = toursForCategory(categoryId).filter((tour) => {
    const searchable = [
      tour.title,
      tour.summary,
      tour.formatLabel,
      ...tour.originIds.map(placeLabel),
      ...tour.destinationIds.map(placeLabel),
      ...tour.tagIds.map((id) => tourTags.find((tag) => tag.id === id)!.label),
    ]
      .join(" ")
      .toLocaleLowerCase("en");
    return (
      (!search.origin || tour.originIds.includes(search.origin)) &&
      (!search.destination || tour.destinationIds.includes(search.destination)) &&
      (!search.tag || tour.tagIds.includes(search.tag)) &&
      (!search.format || tour.format === search.format) &&
      (!search.length ||
        tour.length === search.length ||
        (categoryId === "jerusalem" &&
          tour.id === "jerusalem-olives-city" &&
          search.length === "full-day")) &&
      terms.every((term) => searchable.includes(term))
    );
  });
  if (search.sort === "duration")
    return matches.sort(
      (a, b) =>
        (a.durationMinutes ?? Infinity) - (b.durationMinutes ?? Infinity) ||
        a.title.localeCompare(b.title, "en"),
    );
  if (search.sort === "title") return matches.sort((a, b) => a.title.localeCompare(b.title, "en"));
  return matches;
}
/** The same product's stable anchor works in every category it belongs to. */
export function tourCardHref(categoryId: TourCategoryId, productId: string) {
  return `${tourCategoryPaths[categoryId]}#${productId}`;
}
export function tourSnapshotPrice(offer: TourBookingOffer, now = new Date()) {
  const price = offer.listedPrice;
  if (
    !price ||
    price.kind !== "published_snapshot" ||
    price.currency !== "USD" ||
    !Number.isFinite(price.amount) ||
    price.amount <= 0
  )
    return undefined;
  if (price.basis !== "per_person" && price.basis !== "per_group") return undefined;
  if (
    price.basis === "per_group" &&
    (!Number.isInteger(price.maxPartySize) || price.maxPartySize! < 1)
  )
    return undefined;
  const source = sources.find((source) => source.id === price.sourceId);
  const checked = Date.parse(`${price.checkedAt}T00:00:00Z`);
  const age = now.getTime() - checked;
  if (
    source?.id !== offer.id ||
    source.checkedAt !== price.checkedAt ||
    price.checkedAt !== offer.checkedAt ||
    !Number.isFinite(age) ||
    age < 0
  )
    return undefined;
  if (new Date(checked).toISOString().slice(0, 10) !== price.checkedAt) return undefined;
  return price;
}

export function tourCategoryResults(raw: TourHubSearch = {}) {
  const search = parseTourHubSearch(raw);
  return tourCategories.flatMap((category) => {
    const matches = filterTours(category.id, search);
    if (!matches.length) return [];
    const examples = [
      ...matches.filter((tour) => !isOwnerTour(tour)),
      ...matches.filter(isOwnerTour),
    ].slice(0, 2);
    return [{ category, examples, search }];
  });
}
