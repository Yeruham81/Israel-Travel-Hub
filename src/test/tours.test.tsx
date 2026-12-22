import { sectionHeadingText } from "@/lib/section-heading-case";
import { ALL_CATEGORIES, saveCookieConsent } from "@/lib/cookie-consent";
import {
  createMemoryHistory,
  createRouter,
  isRedirect,
  RouterContextProvider,
} from "@tanstack/react-router";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it } from "vitest";
import { routeTree } from "@/routeTree.gen";
import { Route as HubRoute } from "@/routes/tours.index";
import { Route as LegacyBethlehemRoute } from "@/routes/tours.bethlehem-from-jerusalem";
import { tourCategoryMeta } from "@/components/TourCategoryPage";
import { CurrencyRatesContext } from "@/components/CurrencyRates";
import {
  affiliateConfig,
  getSource,
  initialReferenceFx,
  operators,
  sources,
  tourBookingOffers,
  tourProducts,
  travelGuidePaths,
} from "@/data/registry";
import { guideDirectory } from "@/data/travelGuides";
import {
  tourCategories,
  tourCategoryPaths,
  tourPhotos,
  toursHubHero,
  toursHubPrivatePhoto,
  toursHubRecommendedIds,
} from "@/data/tours";
import { repeatedPhotos } from "@/lib/photo-uniqueness";
/** Keep adjacent editorial guide cards and third-party tour-product cards
 * individually distinct without replacing a linked guide's canonical photo. */
function expectDistinctGuideAndProductCards(root: ParentNode) {
  const sources = (selector: string) =>
    [...root.querySelectorAll<HTMLImageElement>(selector)].map(
      (img) => img.getAttribute("src") ?? "",
    );
  expect(repeatedPhotos(sources("a.editorial-card-link img"))).toEqual([]);
  expect(repeatedPhotos(sources('[data-testid="tour-card"] img'))).toEqual([]);
}

import {
  parseTourHubSearch,
  filterTours,
  isOwnerTour,
  offersForTour,
  parseTourSearch,
  tourSnapshotPrice,
  toursForCategory,
} from "@/lib/tours";
import { CANONICAL_ORIGIN } from "@/lib/site";
import { parsePrivateDriverSearch, privateTourPrefill } from "@/lib/private-driver-search";
import { readOutboundClicks } from "@/lib/outbound";

const historySubscriptions: (() => void)[] = [];
afterEach(() => {
  cleanup();
  historySubscriptions.splice(0).forEach((unsubscribe) => unsubscribe());
  localStorage.clear();
});
function routerAt(path: string) {
  return createRouter({
    routeTree,
    history: createMemoryHistory({ initialEntries: [path] }),
    trailingSlash: "always",
  });
}
async function renderPage(path: string) {
  const router = routerAt(path);
  await router.load();
  // Direct leaf rendering omits Transitioner; mirror its history subscription.
  historySubscriptions.push(router.history.subscribe(router.load));
  const routeId = router.matchRoutes(router.state.location.pathname).at(-1)!.routeId;
  const Page = router.routesById[routeId]!.options.component!;
  // Use valid, deterministic exchange-rate values for rendering assertions.
  // The app deliberately hides USD/EUR estimates if its cached rates expire.
  const now = new Date().toISOString();
  const testRates = { ...initialReferenceFx, publishedAt: now.slice(0, 10), checkedAt: now };
  render(
    <RouterContextProvider router={router}>
      <CurrencyRatesContext.Provider value={{ rates: testRates, status: "fresh", loading: false }}>
        <Page />
      </CurrencyRatesContext.Provider>
    </RouterContextProvider>,
  );
  return router;
}

describe("shared ordinary tour catalog", () => {
  it("keeps only genuine tour cards and restores the complete catalog", async () => {
    const router = await renderPage("/tours/jerusalem/?origin=tel-aviv");
    const grid = screen.getByRole("list", { name: "External tours" });
    expect(within(grid).getAllByTestId("tour-card")).toHaveLength(2);
    expect(grid).toHaveClass("lg:grid-cols-3");
    expect(grid.children.length).toBe(2);
    expect(screen.queryByTestId("tour-companion-card")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    await waitFor(() => expect(router.state.location.search).toEqual({}));
    const cards = screen.getAllByTestId("tour-card");
    expect(cards).toHaveLength(13);
    expect(screen.getByText("13 experiences")).toBeInTheDocument();
    for (const card of cards) {
      expect(card.textContent).toMatch(/US\$[0-9]/);
      expect(card.textContent).toMatch(/hrs?/);
      expect(card.textContent).toMatch(/reviews?|New activity/);
      expect(card.querySelector("img")).toHaveAttribute("loading", "lazy");
    }
    expect(screen.queryByTestId("tour-companion-card")).toBeNull();
  });

  it("avoids repeated editorial photos but retains Moshe portraits at separated top and bottom sections", async () => {
    const router = routerAt(tourCategoryPaths.jerusalem);
    await router.load();
    const matched = router.matchRoutes(tourCategoryPaths.jerusalem).at(-1)!;
    const Page = router.routesById[matched.routeId]!.options.component!;
    const doc = new DOMParser().parseFromString(
      renderToString(
        <RouterContextProvider router={router}>
          <Page />
        </RouterContextProvider>,
      ),
      "text/html",
    );
    const author = doc.querySelector('[data-testid="author-card"]')!;
    const contact = doc.querySelector("section#contact")!;
    const topPortrait = author.querySelector('img[data-photo-role="author-portrait"]')!;
    const bottomPortrait = contact.querySelector('img[data-photo-role="contact-portrait"]')!;
    expect(topPortrait).not.toBeNull();
    expect(bottomPortrait).not.toBeNull();
    expect(topPortrait.getAttribute("src")).toBe(bottomPortrait.getAttribute("src"));
    const interveningSections = [...doc.querySelectorAll("main section")].filter(
      (section) =>
        !!(author.compareDocumentPosition(section) & Node.DOCUMENT_POSITION_FOLLOWING) &&
        !!(section.compareDocumentPosition(contact) & Node.DOCUMENT_POSITION_FOLLOWING),
    );
    expect(interveningSections.length).toBeGreaterThanOrEqual(3);
    const allImages = [...doc.querySelectorAll("main img")];
    expect(allImages.length).toBeGreaterThanOrEqual(18);
    expectDistinctGuideAndProductCards(doc);
  });

  it("keeps product, operator, booking channel and source identities separate and complete", () => {
    expect(new Set(tourProducts.map((tour) => tour.id)).size).toBe(tourProducts.length);
    expect(new Set(tourBookingOffers.map((offer) => offer.id)).size).toBe(tourBookingOffers.length);
    for (const tour of tourProducts) {
      expect(
        operators.some((operator) => operator.id === tour.operatorId),
        tour.id,
      ).toBe(true);
      expect(tour.originIds.length).toBeGreaterThan(0);
      expect(tour.destinationIds.length).toBeGreaterThan(0);
      expect(tour.tagIds.length).toBeGreaterThan(0);
      expect(tourPhotos[tour.id]?.alt.length, tour.id).toBeGreaterThan(10);
      if (!isOwnerTour(tour)) expect(offersForTour(tour.id).length, tour.id).toBeGreaterThan(0);
    }
    for (const offer of tourBookingOffers) {
      expect(tourProducts.some((tour) => tour.id === offer.productId && !isOwnerTour(tour))).toBe(
        true,
      );
      expect(["getyourguide.com", "viator.com"]).toContain(
        new URL(offer.publicUrl).hostname.replace(/^www\./, ""),
      );
      expect(sources.find((source) => source.id === offer.id)).toMatchObject({
        url: offer.publicUrl,
        checkedAt: offer.checkedAt,
      });
    }
    for (const category of tourCategories) {
      const products = toursForCategory(category.id);
      expect(
        products.filter((tour) => !isOwnerTour(tour)).length,
        category.id,
      ).toBeGreaterThanOrEqual(2);
      expect(new Set(products.map((tour) => tourPhotos[tour.id]!.src)).size, category.id).toBe(
        products.length,
      );
    }
  });

  it("reuses the same object and affiliate configuration across destination and experience pages", () => {
    const fromCity = toursForCategory("tel-aviv-jaffa").find(
      (tour) => tour.id === "jaffa-carmel-walk",
    )!;
    const fromFood = toursForCategory("food-markets").find((tour) => tour.id === fromCity.id)!;
    expect(fromFood).toBe(fromCity);
    const offer = offersForTour(fromCity.id)[0]!;
    const before = affiliateConfig[offer.id];
    try {
      affiliateConfig[offer.id] = {
        trackingUrl: "https://www.getyourguide.com/test-approved-product/?partner_id=example",
      };
      for (const tour of [fromCity, fromFood])
        expect(offersForTour(tour.id)[0]!.provider).toMatchObject({
          url: affiliateConfig[offer.id]!.trackingUrl,
          isAffiliate: true,
        });
    } finally {
      affiliateConfig[offer.id] = before;
    }
    expect(offersForTour(fromCity.id)[0]!.provider.isAffiliate).toBe(false);
  });

  it("distinguishes origins from destinations and intersects valid filters without changing the registry", () => {
    expect(
      filterTours("jerusalem", { origin: "tel-aviv" }).every(
        (tour) => tour.originIds.includes("tel-aviv") && tour.destinationIds.includes("jerusalem"),
      ),
    ).toBe(true);
    expect(filterTours("jerusalem", { origin: "eilat" })).toEqual([]);
    const food = filterTours("jerusalem", { tag: "food", length: "short", q: "market" });
    expect(food.map((tour) => tour.id)).toEqual([
      "jerusalem-market-food-walk",
      "jerusalem-private-market-food",
    ]);
    expect(filterTours("tel-aviv-jaffa", { q: "street art" }).map((tour) => tour.id)).toContain(
      "tel-aviv-street-art",
    );
    expect(
      filterTours("masada-dead-sea", { destination: "ein-gedi", format: "independent" }).map(
        (tour) => tour.id,
      ),
    ).toEqual(["masada-ein-gedi-dead-sea"]);
    const original = [...tourProducts];
    expect(filterTours("jerusalem", { sort: "duration" })[0]!.id).toBe("jerusalem-silk-workshop");
    expect(tourProducts).toEqual(original);
    expect(
      parseTourSearch({
        origin: "bogus",
        supplier: "viator",
        q: "a".repeat(100),
        format: ["private"],
        sort: "price",
      }),
    ).toEqual({ q: "a".repeat(80) });
  });

  it("retains reference prices and rejects future, invalid and mismatched snapshots", () => {
    const offer = tourBookingOffers.find((offer) => offer.productId === "eilat-glass-bottom-boat")!;
    const now = new Date("2026-12-22T12:00:00Z");
    expect(tourSnapshotPrice(offer, now)?.amount).toBe(23);
    expect(tourSnapshotPrice(offer, new Date("2027-01-23T00:00:00Z"))?.amount).toBe(23);
    expect(tourSnapshotPrice(offer, new Date("2030-01-01T00:00:00Z"))?.amount).toBe(23);
    expect(tourSnapshotPrice(offer, new Date("2026-12-21T00:00:00Z"))).toBeUndefined();
    expect(
      tourSnapshotPrice({ ...offer, listedPrice: { ...offer.listedPrice!, amount: NaN } }, now),
    ).toBeUndefined();
    expect(
      tourSnapshotPrice(
        { ...offer, listedPrice: { ...offer.listedPrice!, sourceId: "unrelated" } },
        now,
      ),
    ).toBeUndefined();
    expect(
      tourSnapshotPrice(
        { ...offer, listedPrice: { ...offer.listedPrice!, basis: "per_group" } },
        now,
      ),
    ).toBeUndefined();
  });
});

describe("tours hub and SEO category pages", () => {
  it("keeps the published two-city private coastal transport rates and source identities", () => {
    for (const [id, origin, amount, duration] of [
      ["my-north-coast-day", "tel-aviv", 2000, 540],
      ["my-north-coast-jerusalem", "jerusalem", 2700, 600],
    ] as const) {
      const tour = tourProducts.find((tour) => tour.id === id)!;
      expect(tour.originIds).toEqual([origin]);
      expect(tour.durationMinutes).toBe(duration);
      expect(tour.price).toMatchObject({
        kind: "published_starting_rate",
        amount,
        currency: "ILS",
        basis: "per_vehicle",
        maxPartySize: 4,
      });
      const source = getSource(tour.price!.sourceId);
      expect(source).toMatchObject({ publisher: "Moshe Barak", url: "", checkedAt: "2026-10-22" });
      expect(sources.some((record) => record.id === tour.price!.sourceId)).toBe(false);
      expect(privateTourPrefill(parsePrivateDriverSearch({ tour: id }))?.itinerary).toContain(
        origin === "tel-aviv" ? "Tel Aviv" : "Jerusalem",
      );
    }
  });

  it("renders the ten category gateways first, curated tours, planning links and a local contact form", async () => {
    const router = await renderPage("/tours/");
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(
      screen.getByRole("heading", { name: "Tours & Day Trips in Israel" }),
    ).toBeInTheDocument();
    expect(document.querySelector("main > header")).toBe(screen.getByTestId("hub-header"));
    expect(document.querySelector('[data-section="moshe-private-tours"]')).not.toBeNull();
    expect(document.querySelector("main header .btn")).toBeNull();
    expect(
      screen.getByTestId("hub-header").querySelector('[data-testid="author-card"]'),
    ).toBeInTheDocument();
    const hero = screen.getByTestId("guide-hero-media").querySelector("img")!;
    expect(hero).toHaveAttribute("alt", toursHubHero.alt);
    expect(hero).toHaveAttribute("srcset");
    expect(tourCategories.map((category) => category.photo.src)).not.toContain(toursHubHero.src);
    const privateTrips = screen.getByRole("region", { name: "My Private Day Trips in Israel" });
    expect(within(privateTrips).getByRole("link", { name: "Request a Quote" })).toHaveAttribute(
      "href",
      "#contact",
    );
    expect(privateTrips.querySelector('a[href*="private-driver-in-israel"]')).toBeNull();
    const privateImage = within(privateTrips).getByRole("img", { name: toursHubPrivatePhoto.alt });
    expect(privateImage).toHaveAttribute("loading", "lazy");
    expect(privateImage).toHaveAttribute("srcset");
    expect(privateTrips).not.toHaveTextContent(/licensed guiding separately upon request/i);
    expect(document.getElementById("contact")).toContainElement(
      screen.getByRole("form", { name: "Guide contact message" }),
    );
    expect(screen.getByRole("button", { name: /Send message/i })).toBeInTheDocument();
    const jumpLinks = screen.getByRole("navigation", { name: "On this page" });
    for (const anchor of jumpLinks.querySelectorAll("a[href^='#']")) {
      expect(document.getElementById(anchor.getAttribute("href")!.slice(1))).not.toBeNull();
    }
    const selected = screen.getByRole("list", { name: "Recommended tours" });
    expect(
      document.getElementById("tour-categories")!.compareDocumentPosition(selected) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    const cards = within(selected).getAllByTestId("tour-card");
    expect(cards.map((card) => card.getAttribute("data-product-id"))).toEqual([
      ...toursHubRecommendedIds,
    ]);
    for (const card of cards) {
      expect(card.textContent).toMatch(/US\$[0-9]/);
      expect(card.textContent).toMatch(/hrs?/);
      expect(card.textContent).toMatch(/From /);
      expect(card.textContent).toMatch(/reviews?/);
      expect(card.querySelector("img")).toHaveAttribute("loading", "lazy");
      const id = card.getAttribute("data-product-id")!;
      const offer = offersForTour(id, "tours-hub").find((offer) => offer.provider.isAffiliate)!;
      const url = new URL(card.querySelector("a")!.href);
      expect(url.searchParams.get("u")).toBe(offer.publicUrl);
      expect(tourSnapshotPrice(offer)).toBeDefined();
    }
    const bookingLinks = document.querySelectorAll<HTMLAnchorElement>('main a[rel~="sponsored"]');
    expect(bookingLinks).toHaveLength(8);
    for (const link of bookingLinks) {
      const url = new URL(link.href);
      expect(url.hostname).toBe("tp.media");
      expect(url.searchParams.get("marker")).toBe("622032.tourshub");
      expect(url.searchParams.get("trs")).toBe("406243");
      expect(url.searchParams.get("u")).toMatch(/^https:\/\/www\.(viator|getyourguide)\.com\//);
    }
    expect(
      offersForTour("jerusalem-private-oldcity-walk", "tours-hub").every(
        (offer) => !offer.provider.isAffiliate,
      ),
    ).toBe(true);
    const cities = screen.getByRole("region", { name: "Day Trips by Departure City" });
    for (const provider of ["Viator", "GetYourGuide"]) {
      const browse = screen.getByRole("link", { name: `Browse More Tours on ${provider}` });
      expect(
        selected.compareDocumentPosition(browse) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
      expect(
        browse.compareDocumentPosition(cities) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    }
    expect(screen.queryByRole("heading", { name: "Explore More Tours Across Israel" })).toBeNull();
    expect(screen.queryByRole("heading", { name: "Find the Right Tour for You" })).toBeNull();
    expect(document.getElementById("tour-interests")).toBeNull();
    expect(jumpLinks.querySelector('a[href="#tour-interests"]')).toBeNull();
    const compare = screen.getByRole("region", { name: "Compare Tour Types" });
    const compareTable = within(compare).getByRole("table");
    for (const [name, path] of [
      ["Christian tours guide", travelGuidePaths.christianTours],
      ["Israel tours for seniors", travelGuidePaths.seniorTours],
    ] as const) {
      const link = within(compare).getByRole("link", { name });
      expect(link).toHaveAttribute("href", path);
      expect(
        compareTable.compareDocumentPosition(link) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    }
    for (const [name, path] of [
      ["5 Best Day Trips from Tel Aviv", "/travel-blog/day-trips-from-tel-aviv/"],
      ["5 Best Day Trips from Jerusalem", "/travel-blog/day-trips-from-jerusalem/"],
    ] as [string, string][]) {
      const link = within(cities).queryByRole("link", { name });
      if (Object.values(travelGuidePaths).some((candidate) => candidate === path)) {
        expect(link).toHaveAttribute("href", path);
        expect(router.matchRoutes(path).at(-1)?.routeId.replace(/\/$/, "")).toBe(
          path.replace(/\/$/, ""),
        );
      } else {
        expect(link).toBeNull();
      }
    }
    const cityCategoryLinks = cities.querySelectorAll<HTMLAnchorElement>("ul a");
    expect(cityCategoryLinks.length).toBeGreaterThan(0);
    for (const link of cityCategoryLinks) {
      const url = new URL(link.href);
      const category = tourCategories.find((item) => tourCategoryPaths[item.id] === url.pathname)!;
      expect(category).toBeDefined();
      const origin = parseTourSearch({ origin: url.searchParams.get("origin") }).origin;
      expect(origin).toBeDefined();
      expect(filterTours(category.id, { origin: origin! }).some((tour) => !isOwnerTour(tour))).toBe(
        true,
      );
    }
    expect(screen.queryByText("Choose how you want to spend the day")).not.toBeInTheDocument();
    expect(screen.queryByText("Inspiration for your next day out")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("navigation", { name: "Filter tour categories by destination" }),
    ).not.toBeInTheDocument();

    const categories = document.querySelectorAll("[data-category-id]");
    expect(categories).toHaveLength(10);
    expect([...categories].map((card) => card.getAttribute("data-category-id"))).toEqual(
      tourCategories.map((category) => category.id),
    );
    for (const category of categories) {
      expect(category.querySelectorAll("[data-product-id]")).toHaveLength(0);
      expect(category.querySelectorAll("img")).toHaveLength(1);
      const originalCategory = tourCategories.find(
        (item) => item.id === category.getAttribute("data-category-id"),
      )!;
      expect(category.querySelector("img")).toHaveAttribute("src", originalCategory.photo.src);
      expect(originalCategory.photo.alt.trim()).not.toBe("");
      expect(category.querySelector("img")).toHaveAttribute("alt", originalCategory.photo.alt);
      expect(category.querySelector("img")).toHaveAttribute("loading", "lazy");
      expect(category.querySelectorAll("a")).toHaveLength(1);
      const link = category.querySelector("a")!;
      const route = tourCategories.find(
        (item) => item.id === category.getAttribute("data-category-id"),
      )!;
      expect(new URL(link.href).pathname).toBe(tourCategoryPaths[route.id]);
      expect(
        router.matchRoutes(new URL(link.href).pathname).at(-1)?.routeId.replace(/\/$/, ""),
      ).toBe(tourCategoryPaths[route.id].replace(/\/$/, ""));
    }
    expect(document.querySelector("a a")).toBeNull();

    const planning = screen.getByRole("region", { name: "Plan Your Trip to Israel" });
    expect(within(planning).getAllByRole("link")).toHaveLength(6);
    expect(within(planning).getByRole("link", { name: /Shabbat in Israel/ })).toHaveAttribute(
      "href",
      travelGuidePaths.shabbatIsrael,
    );
    expect(
      within(planning).getByRole("link", { name: /Christian Tours in Israel/ }),
    ).toHaveAttribute("href", travelGuidePaths.christianTours);
    expect(within(planning).queryAllByRole("img")).toHaveLength(0);
    expect(planning.querySelector('a[href*="shore-excursions"]')).toBeNull();
    for (const link of planning.querySelectorAll("a")) {
      const href = link.getAttribute("href")!;
      expect(router.matchRoutes(href).at(-1)?.routeId.replace(/\/$/, "")).toBe(
        href.replace(/\/$/, ""),
      );
    }
    const cruise = screen.getByRole("region", { name: "Traveling to Israel on a Cruise Ship?" });
    expect(cruise).not.toHaveTextContent(/confirm port pickup/i);
    expect(within(cruise).queryAllByRole("img")).toHaveLength(0);
    expect(
      within(cruise)
        .getAllByRole("link")
        .map((link) => link.getAttribute("href")),
    ).toEqual(["/shore-excursions/haifa/", "/shore-excursions/ashdod/"]);
    expect(
      within(cruise).getByRole("navigation", { name: "Shore excursions by port" }),
    ).toBeInTheDocument();
    const faq = screen.getByRole("region", { name: "Frequently Asked Questions" });
    expect(
      within(faq).getAllByText("What's the difference between a guided tour and a private driver?"),
    ).toHaveLength(1);
    expect(faq.querySelectorAll("details")).toHaveLength(12);
  });

  it("offers distinct tours on each newly upgraded category page", () => {
    for (const id of ["food-markets", "eilat-red-sea"] as const) {
      const tours = toursForCategory(id).filter((tour) => !isOwnerTour(tour));
      const expectedCount = id === "food-markets" ? 10 : 9;
      expect(tours, id).toHaveLength(expectedCount);
      expect(new Set(tours.map((tour) => tour.id)).size).toBe(expectedCount);
      expect(new Set(tours.map((tour) => tourPhotos[tour.id]!.src)).size).toBe(expectedCount);
      for (const tour of tours) {
        const offer = offersForTour(tour.id, `tours-${id}`)[0]!;
        expect(offer.publicUrl).toMatch(/^https:\/\/(www\.viator\.com|www\.getyourguide\.com)\//);
        expect(offer.provider.url).toMatch(/^https:\/\//);
      }
    }
  });

  it.each([
    {
      id: "food-markets" as const,
      path: "/tours/food-market-tours/",
      local: "food-local-h",
      planning: "food-planning-h",
      chip: "Jerusalem",
      expected: "jerusalem-market-food-walk",
    },
    {
      id: "eilat-red-sea" as const,
      path: "/tours/eilat-red-sea/",
      local: "eilat-local-h",
      planning: "eilat-planning-h",
      chip: "Snorkeling",
      expected: "eilat-snorkeling",
    },
  ])(
    "matches the complete compact $id layout, affiliate links and one-click filters",
    async ({ id, path, local, planning, chip, expected }) => {
      const router = await renderPage(path);
      const expectedCount = id === "food-markets" ? 10 : 9;
      expect(screen.getByTestId("author-card")).toBeInTheDocument();
      expect(document.querySelectorAll('[data-testid="tour-card"]')).toHaveLength(expectedCount);
      const hrefs = [
        ...document.querySelectorAll('[data-testid="tour-card"] a[target="_blank"]'),
      ].map((a) => a.getAttribute("href")!);
      expect(hrefs).toHaveLength(expectedCount);
      expect(new Set(hrefs).size).toBe(expectedCount);
      hrefs.forEach((href) => expect(new URL(href).hostname).toMatch(/^tp\.media$/));
      expect(
        document
          .querySelector(`section[aria-labelledby="${local}"]`)
          ?.querySelectorAll("article img"),
      ).toHaveLength(6);
      expect(
        document
          .querySelector(`section[aria-labelledby="${planning}"]`)
          ?.querySelectorAll("a.group"),
      ).toHaveLength(6);
      const contact = document.querySelector("section#contact")!;
      expect(contact).not.toBeNull();
      expect(contact.querySelector('input[name="subject"]')).toHaveValue("");
      expect(contact.querySelector('textarea[name="message"]')).toHaveValue("");
      const nav = screen.getByRole("navigation", {
        name:
          "Filter " + (id === "food-markets" ? "Food & markets" : "Eilat & the Red Sea") + " tours",
      });
      fireEvent.click(within(nav).getByRole("button", { name: chip }));
      await waitFor(() =>
        expect(router.state.location.search).toEqual(
          id === "food-markets" ? { origin: "jerusalem" } : { q: "snorkeling" },
        ),
      );
      expect(
        screen
          .getAllByTestId("tour-card")
          .some((card) => card.getAttribute("data-product-id") === expected),
      ).toBe(true);
      fireEvent.click(within(nav).getByRole("button", { name: "All experiences" }));
      await waitFor(() => expect(router.state.location.search).toEqual({}));
      expect(screen.getAllByTestId("tour-card")).toHaveLength(expectedCount);
    },
  );

  it("renders every complete category and resolves all guide, category and product-anchor links", async () => {
    for (const category of tourCategories) {
      const router = routerAt(tourCategoryPaths[category.id]);
      await router.load();
      const matched = router.matchRoutes(tourCategoryPaths[category.id]).at(-1)!;
      const Page = router.routesById[matched.routeId]!.options.component!;
      const doc = new DOMParser().parseFromString(
        renderToString(
          <RouterContextProvider router={router}>
            <Page />
          </RouterContextProvider>,
        ),
        "text/html",
      );
      expect(doc.querySelectorAll("h1"), category.id).toHaveLength(1);
      expect(doc.querySelector("header time")?.textContent, category.id).toBe(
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
        ].includes(category.id)
          ? "December 2026"
          : "November 2026",
      );
      expect(doc.querySelector('[data-testid="author-card"]')?.textContent, category.id).toContain(
        "Written by Moshe Barak",
      );
      expect(
        doc
          .querySelector('[data-testid="author-card"]')
          ?.closest('[data-testid="guide-hero-layout"]'),
      ).toBeNull();
      if (category.id === "jerusalem") {
        expect(doc.querySelectorAll("#choosing-tour tbody button")).toHaveLength(7);
        expect(doc.querySelectorAll("#before-booking a")).toHaveLength(7);
      } else if (category.id === "tel-aviv-jaffa") {
        expect(doc.querySelectorAll("#choosing-tour tbody button")).toHaveLength(6);
        expect(doc.querySelectorAll("#before-booking a")).toHaveLength(5);
      } else if (
        [
          "masada-dead-sea",
          "bethlehem-jericho",
          "nazareth-galilee",
          "northern-coast",
          "food-markets",
          "negev-ramon",
          "golan-heights",
          "eilat-red-sea",
        ].includes(category.id)
      ) {
        expect(doc.querySelectorAll("#choosing-tour tbody button")).toHaveLength(6);
        expect(doc.querySelectorAll('#before-booking a[href^="/"]').length).toBeGreaterThanOrEqual(
          7,
        );
        for (const link of doc.querySelectorAll("main a[href]")) {
          const url = new URL(link.getAttribute("href")!, CANONICAL_ORIGIN);
          if (/viator|yourguide|tp\.media|tpm\.li|tpk\.lv/i.test(url.hostname)) {
            expect(url.hostname).toBe("tp.media");
            expect(url.searchParams.get("marker")).toBe(
              `622032.${({ "masada-dead-sea": "toursmasada", "bethlehem-jericho": "toursbethlehem", "nazareth-galilee": "toursgalilee", "northern-coast": "tourscoast", "food-markets": "toursfood", "negev-ramon": "toursnegev", "golan-heights": "toursgolan", "eilat-red-sea": "tourseilat" } as Record<string, string>)[category.id]}`,
            );
            expect(url.searchParams.get("trs")).toBe("406243");
            const target = new URL(url.searchParams.get("u")!);
            const viator = target.hostname === "www.viator.com";
            expect(["www.viator.com", "www.getyourguide.com"]).toContain(target.hostname);
            expect(url.searchParams.get("p")).toBe(viator ? "1922" : "3965");
            expect(url.searchParams.get("campaign_id")).toBe(viator ? "47" : "108");
            expect(link.getAttribute("rel")).toContain("sponsored");
          }
        }
      } else expect(doc.querySelectorAll("#choosing-tour article")).toHaveLength(3);
      expect(doc.querySelector('[data-testid="tour-companion-card"]')).toBeNull();
      expect(
        doc.querySelectorAll('[data-testid="tour-card"]').length,
        category.id,
      ).toBeGreaterThanOrEqual(2);
      if (
        category.id === "jerusalem" ||
        category.id === "tel-aviv-jaffa" ||
        category.id === "masada-dead-sea" ||
        category.id === "bethlehem-jericho" ||
        category.id === "nazareth-galilee" ||
        category.id === "northern-coast" ||
        category.id === "negev-ramon" ||
        category.id === "golan-heights" ||
        category.id === "food-markets" ||
        category.id === "eilat-red-sea"
      ) {
        const localId =
          category.id === "jerusalem"
            ? "jerusalem-local-h"
            : category.id === "tel-aviv-jaffa"
              ? "tel-aviv-local-h"
              : category.id === "masada-dead-sea"
                ? "masada-local-h"
                : category.id === "bethlehem-jericho"
                  ? "bethlehem-local-h"
                  : category.id === "nazareth-galilee"
                    ? "galilee-local-h"
                    : category.id === "northern-coast"
                      ? "northern-coast-local-h"
                      : category.id === "negev-ramon"
                        ? "negev-local-h"
                        : category.id === "golan-heights"
                          ? "golan-local-h"
                          : category.id === "food-markets"
                            ? "food-local-h"
                            : "eilat-local-h";
        const planningId =
          category.id === "jerusalem"
            ? "jerusalem-planning-h"
            : category.id === "tel-aviv-jaffa"
              ? "tel-aviv-planning-h"
              : category.id === "masada-dead-sea"
                ? "masada-planning-h"
                : category.id === "bethlehem-jericho"
                  ? "bethlehem-planning-h"
                  : category.id === "nazareth-galilee"
                    ? "galilee-planning-h"
                    : category.id === "northern-coast"
                      ? "northern-coast-planning-h"
                      : category.id === "negev-ramon"
                        ? "negev-planning-h"
                        : category.id === "golan-heights"
                          ? "golan-planning-h"
                          : category.id === "food-markets"
                            ? "food-planning-h"
                            : "eilat-planning-h";
        expect(
          doc.querySelectorAll(
            `section[aria-labelledby="${localId}"] ${["jerusalem", "tel-aviv-jaffa", "masada-dead-sea", "bethlehem-jericho", "nazareth-galilee", "northern-coast", "food-markets", "negev-ramon", "golan-heights", "eilat-red-sea"].includes(category.id) ? "article" : "a.group"} img`,
          ),
        ).toHaveLength(6);
        expect(
          doc.querySelectorAll(`section[aria-labelledby="${planningId}"] a.group`),
        ).toHaveLength(6);
      } else {
        expect(
          doc.querySelectorAll(
            'section[aria-label="Get to know the places on your itinerary"] article',
          ),
        ).toHaveLength(4);
      }
      for (const link of doc.querySelectorAll('main a[href^="/"]')) {
        const url = new URL(link.getAttribute("href")!, CANONICAL_ORIGIN);
        expect(
          router.matchRoutes(url.pathname).at(-1)?.routeId.replace(/\/$/, ""),
          link.outerHTML,
        ).toBe(url.pathname.replace(/\/$/, ""));
      }
      for (const card of doc.querySelectorAll('[data-testid="tour-card"]')) {
        const id = card.getAttribute("data-product-id")!;
        expect(card.id).toBe(id);
        const tour = tourProducts.find((tour) => tour.id === id)!;
        expect(tour.operatorId).not.toBe("moshe-barak");
        if (
          category.id !== "jerusalem" &&
          category.id !== "tel-aviv-jaffa" &&
          category.id !== "masada-dead-sea" &&
          category.id !== "bethlehem-jericho" &&
          category.id !== "nazareth-galilee" &&
          category.id !== "northern-coast" &&
          category.id !== "negev-ramon" &&
          category.id !== "golan-heights" &&
          category.id !== "food-markets" &&
          category.id !== "eilat-red-sea"
        )
          expect(card.textContent).toContain("Operated by");
        else expect(card.textContent).toMatch(/Viator|GetYourGuide/);
        for (const link of card.querySelectorAll('a[target="_blank"]')) {
          expect(link.getAttribute("rel")?.split(/\s+/)).toEqual(
            expect.arrayContaining(["noopener", "noreferrer"]),
          );
        }
      }
      if (
        category.id === "jerusalem" ||
        category.id === "tel-aviv-jaffa" ||
        category.id === "masada-dead-sea" ||
        category.id === "bethlehem-jericho" ||
        category.id === "nazareth-galilee" ||
        category.id === "northern-coast" ||
        category.id === "negev-ramon" ||
        category.id === "golan-heights" ||
        category.id === "food-markets" ||
        category.id === "eilat-red-sea"
      ) {
        const localId =
          category.id === "jerusalem"
            ? "jerusalem-local-h"
            : category.id === "tel-aviv-jaffa"
              ? "tel-aviv-local-h"
              : category.id === "masada-dead-sea"
                ? "masada-local-h"
                : category.id === "bethlehem-jericho"
                  ? "bethlehem-local-h"
                  : category.id === "nazareth-galilee"
                    ? "galilee-local-h"
                    : category.id === "northern-coast"
                      ? "northern-coast-local-h"
                      : category.id === "negev-ramon"
                        ? "negev-local-h"
                        : category.id === "golan-heights"
                          ? "golan-local-h"
                          : category.id === "food-markets"
                            ? "food-local-h"
                            : "eilat-local-h";
        const more = doc.querySelector(`section[aria-labelledby="${localId}"]`)!;
        expect(more).not.toBeNull();
        expect(
          more.querySelectorAll(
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
            ].includes(category.id)
              ? "article img"
              : "a.group img",
          ),
        ).toHaveLength(6);
        expect(doc.querySelector('section[aria-labelledby="more-tour-categories-h"]')).toBeNull();
      } else {
        const more = doc.querySelector('section[aria-labelledby="more-tour-categories-h"]')!;
        expect(more.querySelectorAll("article")).toHaveLength(tourCategories.length);
        expect(more.querySelectorAll("img")).toHaveLength(tourCategories.length);
        expect(more.querySelector(`a[href="${tourCategoryPaths[category.id]}"]`)).toBeNull();
        expect(more.querySelector('a[href="/tours/"]')).not.toBeNull();
      }
      const owner = doc.querySelector('[data-section="moshe-private-tours"]');
      expect(doc.querySelector("#external-tours-h")?.textContent).toBe(
        sectionHeadingText(
          category.id === "jerusalem" ||
            category.id === "tel-aviv-jaffa" ||
            category.id === "masada-dead-sea" ||
            category.id === "bethlehem-jericho" ||
            category.id === "nazareth-galilee" ||
            category.id === "northern-coast" ||
            category.id === "negev-ramon" ||
            category.id === "golan-heights" ||
            category.id === "food-markets" ||
            category.id === "eilat-red-sea"
            ? `Explore ${category.shortTitle} tours`
            : `${owner ? "More " : ""}${category.title}`,
        ),
      );
      expect(doc.body.textContent).not.toMatch(
        /Other operators' tours & experiences|Independent tour providers/,
      );
      if (owner) {
        const ownerGrid = owner.querySelector('ul[aria-label="My private day trips"]');
        expect(ownerGrid?.className).toMatch(/auto-rows-fr/);
        for (const card of owner.querySelectorAll('[data-testid="owner-tour-card"]')) {
          expect(card.getAttribute("class")).toContain("h-full");
          if (ownerGrid?.classList.contains("auto-rows-fr")) {
            expect(card.querySelector("article")?.getAttribute("class")).toContain("h-full");
            expect(card.querySelector("img")?.parentElement?.getAttribute("class")).toContain(
              "relative",
            );
            expect(card.querySelector("img")?.parentElement?.getAttribute("class")).toContain(
              "overflow-hidden",
            );
            expect(card.querySelector("img")?.getAttribute("class")).toContain("absolute");
            expect(card.querySelector("img")?.getAttribute("class")).toContain("object-cover");
          }
        }
        expect(owner.className).not.toContain("bg-navy");
        expect(owner.textContent).not.toContain("Arrange directly with me");
        for (const card of owner.querySelectorAll('[data-testid="owner-tour-card"]')) {
          if (
            category.id === "jerusalem" ||
            category.id === "tel-aviv-jaffa" ||
            category.id === "masada-dead-sea" ||
            category.id === "bethlehem-jericho" ||
            category.id === "nazareth-galilee" ||
            category.id === "northern-coast" ||
            category.id === "negev-ramon" ||
            category.id === "golan-heights" ||
            category.id === "food-markets" ||
            category.id === "eilat-red-sea"
          ) {
            expect(card.querySelector('a[href="#contact"]')).not.toBeNull();
          } else {
            const link = card.querySelector('a[href^="/private-driver-in-israel/?tour="]')!;
            expect(
              new URL(link.getAttribute("href")!, CANONICAL_ORIGIN).searchParams.get("tour"),
            ).toBe(card.getAttribute("data-product-id"));
          }
          if (
            category.id !== "jerusalem" &&
            category.id !== "tel-aviv-jaffa" &&
            category.id !== "masada-dead-sea" &&
            category.id !== "bethlehem-jericho" &&
            category.id !== "nazareth-galilee" &&
            category.id !== "northern-coast" &&
            category.id !== "negev-ramon" &&
            category.id !== "golan-heights" &&
            category.id !== "food-markets" &&
            category.id !== "eilat-red-sea"
          )
            expect(card.querySelector("dl")?.textContent).toContain("Includes:");
          else expect(card.textContent).toContain("Private car & driver");
        }
      }
      expect(doc.querySelector("a a")).toBeNull();
    }
  });

  it("keeps all ten categories discoverable even when old destination query parameters are present", async () => {
    const router = await renderPage("/tours/?destination=jerusalem&q=food&origin=tel-aviv");
    expect(screen.queryByRole("searchbox")).not.toBeInTheDocument();
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("navigation", { name: "Filter tour categories by destination" }),
    ).not.toBeInTheDocument();
    expect(document.querySelectorAll("[data-category-id]")).toHaveLength(10);
    const categoryLink = document.querySelector(
      '[data-category-id="masada-dead-sea"] a',
    ) as HTMLAnchorElement;
    expect(new URL(categoryLink.href).pathname).toBe("/tours/masada-dead-sea/");
    fireEvent.click(categoryLink);
    await waitFor(() => expect(router.state.location.pathname).toBe("/tours/masada-dead-sea/"));
    expect(parseTourHubSearch({ q: "food", origin: "tel-aviv", destination: "unknown" })).toEqual(
      {},
    );
  });

  it("matches the compact Jerusalem pattern for Tel Aviv, including eight tracked bookings and a blank bottom contact form", async () => {
    const router = await renderPage("/tours/tel-aviv-jaffa/");
    const nav = screen.getByRole("navigation", { name: "Filter Tel Aviv & Jaffa tours" });
    const externalCards = screen.getAllByTestId("tour-card");
    expect(externalCards).toHaveLength(12);
    const trackingLinks = externalCards.map((card) =>
      within(card).getByRole("link", { name: /^View tour:/ }),
    );
    expect(new Set(trackingLinks.map((link) => link.getAttribute("href"))).size).toBe(12);
    for (const link of trackingLinks) {
      expect(new URL(link.getAttribute("href")!).hostname).toMatch(
        /^(?:(?:viator|getyourguide)\.tpm\.li|tp\.media)$/,
      );
      expect(link.getAttribute("rel")).toContain("sponsored");
    }
    expect(screen.getByTestId("author-card")).toBeInTheDocument();
    const local = document.querySelector('section[aria-labelledby="tel-aviv-local-h"]')!;
    const planning = document.querySelector('section[aria-labelledby="tel-aviv-planning-h"]')!;
    expect(local.querySelectorAll("article img")).toHaveLength(6);
    expect(
      new Set([...local.querySelectorAll("article img")].map((image) => image.getAttribute("src")))
        .size,
    ).toBe(6);
    expect(planning.querySelectorAll("a.group")).toHaveLength(6);
    const owner = document.querySelector('[data-section="moshe-private-tours"]')!;
    expect(owner.querySelectorAll('[data-testid="owner-tour-card"]')).toHaveLength(1);
    expect(owner.querySelector('a[href="#contact"]')).not.toBeNull();
    const contact = document.querySelector("section#contact")!;
    expect(contact.querySelector('[data-photo-role="contact-portrait"]')).not.toBeNull();
    expect(contact.querySelector('input[name="subject"]')).toHaveValue("");
    expect(contact.querySelector('textarea[name="message"]')).toHaveValue("");
    expectDistinctGuideAndProductCards(document);
    fireEvent.click(within(nav).getByRole("button", { name: "Food & markets" }));
    await waitFor(() => expect(router.state.location.search).toEqual({ tag: "food" }));
    expect(screen.getAllByTestId("tour-card")).toHaveLength(4);
    fireEvent.click(within(nav).getByRole("button", { name: "All tours" }));
    await waitFor(() => expect(router.state.location.search).toEqual({}));
    expect(screen.getAllByTestId("tour-card")).toHaveLength(12);
  });

  it("uses the shared compact Masada design with ten exact affiliate tours, six local cards and two private journeys", async () => {
    const router = await renderPage("/tours/masada-dead-sea/");
    const nav = screen.getByRole("navigation", { name: "Filter Masada & the Dead Sea tours" });
    const external = screen.getAllByTestId("tour-card");
    expect(external).toHaveLength(10);
    const ids = external.map((card) => card.getAttribute("data-product-id")!);
    expect(new Set(ids).size).toBe(10);
    for (const card of external) {
      const tourId = card.getAttribute("data-product-id")!;
      const link = within(card).getByRole("link", { name: /^View tour:/ });
      const offer = offersForTour(tourId, "tours-masada-dead-sea")[0]!;
      expect(link).toHaveAttribute("href", offer.provider.url);
      expect(new URL(offer.provider.url).searchParams.get("u")).toBe(offer.publicUrl);
      expect(new URL(offer.provider.url).searchParams.get("marker")).toBe("622032.toursmasada");
      expect(tourSnapshotPrice(offer)).toBeDefined();
      expect(card.textContent).toMatch(/US\$[0-9]/);
      expect(card.textContent).toMatch(/hrs?/);
      expect(card.textContent).toMatch(/reviews?/);
      expect(new URL(offer.provider.url).hostname).toBe("tp.media");
      expect(link.getAttribute("rel")).toContain("sponsored");
      expect(link.getAttribute("rel")).toContain("noopener");
    }
    const owner = document.querySelector('[data-section="moshe-private-tours"]')!;
    expect(owner.querySelectorAll('[data-testid="owner-tour-card"]')).toHaveLength(2);
    expect(owner.querySelectorAll('a[href="#contact"]')).toHaveLength(2);
    const externalSection = document.querySelector('[data-section="external-tours"]')!;
    expect(
      externalSection.compareDocumentPosition(owner) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    for (const [id, city, price, minutes] of [
      ["my-masada-day", "tel-aviv", 2100, 540],
      ["my-masada-jerusalem", "jerusalem", 2100, 480],
    ] as const) {
      const tour = tourProducts.find((tour) => tour.id === id)!;
      expect(tour.originIds).toEqual([city]);
      expect(tour.durationMinutes).toBe(minutes);
      expect(tour.price?.amount).toBe(price);
    }
    expect(screen.getByTestId("author-card")).toBeInTheDocument();
    const local = document.querySelector('section[aria-labelledby="masada-local-h"]')!;
    const planning = document.querySelector('section[aria-labelledby="masada-planning-h"]')!;
    expect(local.querySelectorAll("article img")).toHaveLength(6);
    expect(planning.querySelectorAll("a.group")).toHaveLength(6);
    const contact = document.querySelector("section#contact")!;
    expect(contact.querySelector('[data-photo-role="contact-portrait"]')).not.toBeNull();
    expect(contact.querySelector('input[name="subject"]')).toHaveValue("");
    expect(contact.querySelector('textarea[name="message"]')).toHaveValue("");
    expectDistinctGuideAndProductCards(document);
    fireEvent.click(within(nav).getByRole("button", { name: "From Jerusalem" }));
    await waitFor(() => expect(router.state.location.search).toEqual({ origin: "jerusalem" }));
    expect(screen.getAllByTestId("tour-card")).toHaveLength(6);
    expect(screen.getAllByTestId("owner-tour-card")).toHaveLength(2);
    expect(owner.textContent).toContain("₪2,100");
    fireEvent.click(within(nav).getByRole("button", { name: "Dead Sea only" }));
    await waitFor(() =>
      expect(router.state.location.search).toEqual({ origin: "jerusalem", q: "relaxation" }),
    );
    expect(screen.getAllByTestId("tour-card")).toHaveLength(1);
    fireEvent.click(within(nav).getByRole("button", { name: "All tours" }));
    await waitFor(() => expect(router.state.location.search).toEqual({}));
    expect(screen.getAllByTestId("tour-card")).toHaveLength(10);
  });

  it("uses the shared compact Galilee layout with nine tracked offers, two owner journeys, six local guides and responsive filters", async () => {
    const router = await renderPage("/tours/nazareth-sea-of-galilee/");
    const nav = screen.getByRole("navigation", { name: "Filter Nazareth & Sea of Galilee tours" });
    const external = screen.getAllByTestId("tour-card");
    expect(external).toHaveLength(9);
    const links: string[] = [];
    for (const card of external) {
      const id = card.getAttribute("data-product-id")!;
      const offer = offersForTour(id, "tours-nazareth-galilee")[0]!;
      const link = within(card).getByRole("link", { name: /^View tour:/ });
      expect(link).toHaveAttribute("href", offer.provider.url);
      expect(new URL(offer.provider.url).hostname).toBe("tp.media");
      expect(link.getAttribute("rel")).toContain("sponsored");
      links.push(offer.provider.url);
    }
    expect(new Set(links).size).toBe(9);
    const owner = document.querySelector('[data-section="moshe-private-tours"]')!;
    expect(owner.querySelectorAll('[data-testid="owner-tour-card"]')).toHaveLength(2);
    expect(owner.querySelectorAll('a[href="#contact"]')).toHaveLength(2);
    expect(
      document.querySelector('[data-section="external-tours"]')!.compareDocumentPosition(owner) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    for (const [id, origin, price] of [
      ["my-galilee-day", "tel-aviv", 2300],
      ["my-galilee-jerusalem", "jerusalem", 2900],
    ] as const) {
      const tour = tourProducts.find((t) => t.id === id)!;
      expect(tour.originIds).toEqual([origin]);
      expect(tour.price?.amount).toBe(price);
      expect(tour.formatLabel).toBe("Private car & driver");
    }
    expect(screen.getByTestId("author-card")).toBeInTheDocument();
    const local = document.querySelector('section[aria-labelledby="galilee-local-h"]')!;
    const planning = document.querySelector('section[aria-labelledby="galilee-planning-h"]')!;
    expect(local.querySelectorAll("article img")).toHaveLength(6);
    expect(planning.querySelectorAll("a.group")).toHaveLength(6);
    expect(local.textContent).toContain("Yardenit");
    const contact = document.querySelector("section#contact")!;
    expect(contact.querySelector('[data-photo-role="contact-portrait"]')).not.toBeNull();
    expect(contact.querySelector('input[name="subject"]')).toHaveValue("");
    expect(contact.querySelector('textarea[name="message"]')).toHaveValue("");
    expect(
      repeatedPhotos(
        [...document.querySelectorAll("main img")]
          .filter((img) => !img.hasAttribute("data-photo-role") && img.getAttribute("alt") !== "")
          .map((img) => img.getAttribute("src") || ""),
      ),
    ).toEqual([]);
    fireEvent.click(within(nav).getByRole("button", { name: "From Jerusalem" }));
    await waitFor(() => expect(router.state.location.search).toEqual({ origin: "jerusalem" }));
    expect(screen.getAllByTestId("tour-card")).toHaveLength(4);
    expect(screen.getAllByTestId("owner-tour-card")).toHaveLength(2);
    fireEvent.click(within(nav).getByRole("button", { name: "Yardenit" }));
    await waitFor(() =>
      expect(router.state.location.search).toEqual({
        origin: "jerusalem",
        destination: "jordan-river",
      }),
    );
    expect(screen.getAllByTestId("tour-card")).toHaveLength(3);
    fireEvent.click(within(nav).getByRole("button", { name: "All tours" }));
    await waitFor(() => expect(router.state.location.search).toEqual({}));
    fireEvent.click(within(nav).getByRole("button", { name: "Magdala" }));
    await waitFor(() => expect(router.state.location.search).toEqual({ q: "Magdala" }));
    expect(screen.getAllByTestId("tour-card")).toHaveLength(1);
    expect(screen.getByTestId("tour-card")).toHaveAttribute(
      "data-product-id",
      "nazareth-magdala-private",
    );
    fireEvent.click(within(nav).getByRole("button", { name: "All tours" }));
    await waitFor(() => expect(router.state.location.search).toEqual({}));
    expect(screen.getAllByTestId("tour-card")).toHaveLength(9);
  });

  it("uses the compact northern coast template with nine tracked tours, two owner drivers, six local guides and working chips", async () => {
    const router = await renderPage("/tours/caesarea-haifa-acre/");
    const nav = screen.getByRole("navigation", { name: "Filter Caesarea, Haifa & Acre tours" });
    const external = screen.getAllByTestId("tour-card");
    expect(external).toHaveLength(9);
    const links: string[] = [];
    for (const card of external) {
      const id = card.getAttribute("data-product-id")!;
      const offer = offersForTour(id, "tours-northern-coast")[0]!;
      const link = within(card).getByRole("link", { name: /^View tour:/ });
      expect(link).toHaveAttribute("href", offer.provider.url);
      expect(new URL(offer.provider.url).hostname).toBe("tp.media");
      expect(link.getAttribute("rel")).toContain("sponsored");
      expect(link.getAttribute("rel")).toContain("noopener");
      links.push(offer.provider.url);
    }
    expect(new Set(links).size).toBe(9);
    const owner = document.querySelector('[data-section="moshe-private-tours"]')!;
    expect(owner.querySelectorAll('[data-testid="owner-tour-card"]')).toHaveLength(2);
    expect(owner.querySelectorAll('a[href="#contact"]')).toHaveLength(2);
    expect(
      document.querySelector('[data-section="external-tours"]')!.compareDocumentPosition(owner) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(screen.getByTestId("author-card")).toBeInTheDocument();
    const local = document.querySelector('section[aria-labelledby="northern-coast-local-h"]')!;
    const planning = document.querySelector(
      'section[aria-labelledby="northern-coast-planning-h"]',
    )!;
    expect(local.querySelectorAll("article img")).toHaveLength(6);
    expect(planning.querySelectorAll("a.group")).toHaveLength(6);
    expect(local.textContent).toContain("Rosh Hanikra");
    expect(local.textContent).toContain("Akko");
    const contact = document.querySelector("section#contact")!;
    expect(contact.querySelector('[data-photo-role="contact-portrait"]')).not.toBeNull();
    expect(contact.querySelector('input[name="subject"]')).toHaveValue("");
    expect(contact.querySelector('textarea[name="message"]')).toHaveValue("");
    expectDistinctGuideAndProductCards(document);
    fireEvent.click(within(nav).getByRole("button", { name: "From Jerusalem" }));
    await waitFor(() => expect(router.state.location.search).toEqual({ origin: "jerusalem" }));
    expect(screen.getAllByTestId("tour-card")).toHaveLength(3);
    expect(screen.getAllByTestId("owner-tour-card")).toHaveLength(2);
    fireEvent.click(within(nav).getByRole("button", { name: "From Tel Aviv" }));
    await waitFor(() => expect(router.state.location.search).toEqual({ origin: "tel-aviv" }));
    expect(screen.getAllByTestId("tour-card")).toHaveLength(5);
    expect(screen.getAllByTestId("owner-tour-card")).toHaveLength(2);
    fireEvent.click(within(nav).getByRole("button", { name: "Rosh Hanikra routes" }));
    await waitFor(() =>
      expect(router.state.location.search).toEqual({ origin: "tel-aviv", q: "Rosh Hanikra" }),
    );
    expect(screen.getAllByTestId("tour-card")).toHaveLength(2);
    fireEvent.click(within(nav).getByRole("button", { name: "All tours" }));
    await waitFor(() => expect(router.state.location.search).toEqual({}));
    expect(screen.getAllByTestId("tour-card")).toHaveLength(9);
  });

  it.each(["nazareth-galilee", "northern-coast", "food-markets"] as const)(
    "checks exact price, rating and tracking snapshots on %s",
    (category) => {
      const products = toursForCategory(category).filter((tour) => !isOwnerTour(tour));
      expect(products).toHaveLength(category === "food-markets" ? 10 : 9);
      const marker = {
        "nazareth-galilee": "toursgalilee",
        "northern-coast": "tourscoast",
        "food-markets": "toursfood",
      }[category];
      for (const product of products) {
        const [offer] = offersForTour(product.id, "tours-" + category);
        if (!offer) throw new Error(`Missing booking offer for ${product.id}`);
        expect(product.durationMinutes).toBeGreaterThan(0);
        expect(offer.provider.isAffiliate).toBe(true);
        const url = new URL(offer.provider.url);
        expect(url.hostname).toBe("tp.media");
        expect(url.searchParams.get("marker")).toBe("622032." + marker);
        expect(url.searchParams.get("trs")).toBe("406243");
        expect(url.searchParams.get("u")).toBe(offer.publicUrl);
        expect(
          tourSnapshotPrice(offer, new Date("2026-12-22T23:59:59Z"))?.amount,
          product.id,
        ).toBeGreaterThan(0);
        if (["jerusalem-market-food-walk", "tel-aviv-home-cooking"].includes(product.id)) {
          expect(product.rating).toBeUndefined();
          expect(product.noReviewsYet).toEqual({
            checkedAt: "2026-12-22",
            sourceUrl: offer.publicUrl,
          });
        } else {
          expect(product.rating?.count, product.id).toBeGreaterThan(0);
          expect(product.rating?.sourceUrl, product.id).toBe(offer.publicUrl);
        }
      }
    },
  );

  it.each([
    ["/tours/jerusalem/", "tours-jerusalem", "toursjerusalem"],
    ["/tours/food-market-tours/", "tours-food-markets", "toursfood"],
  ] as const)("renders the verified Mahane Yehuda offer on %s", async (path, pageId, marker) => {
    await renderPage(path);
    const card = document.getElementById("jerusalem-market-food-walk")!;
    expect(card).toHaveTextContent("US$117");
    expect(card).toHaveTextContent("No reviews yet");
    const offer = offersForTour("jerusalem-market-food-walk", pageId)[0]!;
    expect(offer.checkedAt).toBe("2026-12-22");
    const link = within(card).getByRole("link", { name: /^View tour:/ });
    expect(link).toHaveAttribute("href", offer.provider.url);
    const url = new URL(offer.provider.url);
    expect(url.searchParams.get("marker")).toBe("622032." + marker);
    expect(url.searchParams.get("u")).toBe(offer.publicUrl);
    expect(offer.publicUrl).toContain("d921-5677355P3");
    expect(link.getAttribute("rel")).toContain("sponsored");
  });

  it("replaces the unavailable cooking workshop with a priced home cooking class", async () => {
    const router = await renderPage("/tours/food-market-tours/");
    expect(screen.getAllByTestId("tour-card")).toHaveLength(10);
    expect(document.getElementById("carmel-market-cooking")).toBeNull();
    const card = document.getElementById("tel-aviv-home-cooking")!;
    expect(card).toHaveTextContent("US$168.06");
    expect(card).toHaveTextContent("3 hrs");
    expect(card).toHaveTextContent("No reviews yet");
    expect(card).toHaveTextContent("Starting price shown for 8 travelers.");
    const offer = offersForTour("tel-aviv-home-cooking", "tours-food-markets")[0]!;
    expect(offer.publicUrl).toContain("d920-75909P274");
    expect(within(card).getByRole("link", { name: /^View tour:/ })).toHaveAttribute(
      "href",
      offer.provider.url,
    );
    expect(toursForCategory("tel-aviv-jaffa").map((tour) => tour.id)).not.toContain(
      "tel-aviv-home-cooking",
    );
    fireEvent.click(screen.getByRole("button", { name: "Cooking workshops" }));
    await waitFor(() => expect(router.state.location.search).toEqual({ q: "cooking" }));
    expect(screen.getAllByTestId("tour-card").map((item) => item.id)).toEqual([
      "tel-aviv-home-cooking",
    ]);
  });

  it("matches both named stops in the Golan comparison and keeps the verified Viator URL", async () => {
    const router = await renderPage("/tours/golan-heights/");
    const card = document.getElementById("golan-small-group")!;
    const offer = offersForTour("golan-small-group", "tours-golan-heights")[0]!;
    // Viator uses 'Hights' in this exact product URL, not 'Heights'.
    expect(offer.publicUrl).toBe(
      "https://www.viator.com/tours/Tel-Aviv/Galilee-and-Golan-Hights-Tiny-group-from-Tel-Aviv/d920-58143P7",
    );
    const url = new URL(offer.provider.url);
    expect(url.searchParams.get("marker")).toBe("622032.toursgolan");
    expect(url.searchParams.get("u")).toBe(offer.publicUrl);
    expect(within(card).getByRole("link", { name: /^View tour:/ })).toHaveAttribute(
      "href",
      offer.provider.url,
    );
    fireEvent.click(screen.getByRole("button", { name: "Mount Bental & Katzrin" }));
    await waitFor(() => expect(router.state.location.search).toEqual({ q: "Bental Katzrin" }));
    expect(screen.getAllByTestId("tour-card").map((item) => item.id)).toEqual([
      "golan-coach-tel-aviv",
      "golan-coach-jerusalem",
      "golan-private-tel-aviv",
      "golan-safed-private",
      "golan-two-day",
    ]);
  });

  it.each([
    {
      id: "negev-ramon" as const,
      path: "/tours/negev-desert-ramon-crater/",
      local: "negev-local-h",
      planning: "negev-planning-h",
      chips: "Filter Negev & Ramon Crater tours",
      q: "stargazing",
      qChip: "Stargazing",
      qCount: 1,
    },
    {
      id: "golan-heights" as const,
      path: "/tours/golan-heights/",
      local: "golan-local-h",
      planning: "golan-planning-h",
      chips: "Filter Golan Heights tours",
      q: "Bental",
      qChip: "Mount Bental",
      qCount: 6,
    },
  ])(
    "renders the new compact $id catalog with nine unique tracked offers, images and destination-specific filters",
    async ({ id, path, local, planning, chips, q, qChip, qCount }) => {
      const router = await renderPage(path);
      const nav = screen.getByRole("navigation", { name: chips });
      const cards = screen.getAllByTestId("tour-card");
      expect(cards).toHaveLength(9);
      expect(document.querySelector('[data-section="moshe-private-tours"]')).toBeNull();
      expect(screen.getByTestId("author-card")).toBeInTheDocument();
      const urls: string[] = [];
      for (const card of cards) {
        const productId = card.getAttribute("data-product-id")!;
        const product = tourProducts.find((tour) => tour.id === productId)!;
        expect(product.destinationIds).toContain(id === "golan-heights" ? "golan" : "ramon-crater");
        expect(product.rating).toBeDefined();
        const offer = offersForTour(productId, "tours-" + id)[0]!;
        expect(offer.provider.url).toMatch(/^https:\/\/tp\.media\/r\?/);
        urls.push(offer.provider.url);
        expect(within(card).getByRole("link", { name: /^View tour:/ })).toHaveAttribute(
          "href",
          offer.provider.url,
        );
      }
      expect(new Set(urls).size).toBe(9);
      expect(
        document
          .querySelector('section[aria-labelledby="' + local + '"]')!
          .querySelectorAll("article img"),
      ).toHaveLength(6);
      expect(
        document
          .querySelector('section[aria-labelledby="' + planning + '"]')!
          .querySelectorAll("a.group"),
      ).toHaveLength(6);
      expect(document.querySelector('section#contact input[name="subject"]')).toHaveValue("");
      expect(document.querySelector('section#contact textarea[name="message"]')).toHaveValue("");
      expectDistinctGuideAndProductCards(document);
      fireEvent.click(within(nav).getByRole("button", { name: qChip }));
      await waitFor(() => expect(router.state.location.search).toEqual({ q }));
      expect(screen.getAllByTestId("tour-card")).toHaveLength(qCount);
      fireEvent.click(
        within(nav).getByRole("button", {
          name: id === "negev-ramon" ? "All experiences" : "All tours",
        }),
      );
      await waitFor(() => expect(router.state.location.search).toEqual({}));
      expect(screen.getAllByTestId("tour-card")).toHaveLength(9);
    },
  );

  it.each([
    ["negev-ramon", "toursnegev"],
    ["golan-heights", "toursgolan"],
    ["eilat-red-sea", "tourseilat"],
  ] as const)(
    "requires complete, independently priced and page-tracked %s offers",
    (id, marker) => {
      const now = new Date("2026-12-22T12:00:00Z");
      const products = toursForCategory(id);
      expect(products).toHaveLength(9);
      expect(new Set(products.map((tour) => tourPhotos[tour.id]!.src)).size).toBe(9);
      for (const tour of products) {
        expect(tour.durationMinutes).toBeGreaterThan(0);
        expect(tour.rating?.value).toBeGreaterThan(0);
        expect(tour.rating?.count).toBeGreaterThan(0);
        const [offer] = offersForTour(tour.id, "tours-" + id);
        if (!offer) throw new Error("Missing offer for " + tour.id);
        expect(tourSnapshotPrice(offer, now)?.amount).toBeGreaterThan(0);
        expect(offer.provider.isAffiliate).toBe(true);
        const url = new URL(offer.provider.url);
        expect(url.hostname).toBe("tp.media");
        expect(url.pathname).toBe("/r");
        expect(url.searchParams.get("marker")).toBe("622032." + marker);
        expect(url.searchParams.get("u")).toBe(offer.publicUrl);
        expect(url.searchParams.get("trs")).toBe("406243");
        expect(url.searchParams.get("p")).toBe(offer.partnerId === "viator" ? "1922" : "3965");
        expect(url.searchParams.get("campaign_id")).toBe(
          offer.partnerId === "viator" ? "47" : "108",
        );
        expect(tour.rating?.sourceUrl).toBe(offer.publicUrl);
      }
    },
  );

  it.each([
    ["negev-ramon", "/tours/negev-desert-ramon-crater/", "toursnegev"],
    ["golan-heights", "/tours/golan-heights/", "toursgolan"],
    ["eilat-red-sea", "/tours/eilat-red-sea/", "tourseilat"],
  ] as const)("renders complete metadata and affiliate URLs on %s", async (_id, path, marker) => {
    await renderPage(path);
    expect(screen.getAllByTestId("tour-card")).toHaveLength(9);
    const table = document.querySelector("#choosing-tour table");
    expect(table?.querySelectorAll("tbody tr")).toHaveLength(6);
    expect(document.querySelectorAll("#before-booking a[href^='/']").length).toBeGreaterThanOrEqual(
      6,
    );
    for (const a of document.querySelectorAll<HTMLAnchorElement>("main a[href*='tp.media']")) {
      const url = new URL(a.href);
      expect(url.searchParams.get("marker")).toBe("622032." + marker);
    }
    expect(
      document.querySelector("main a[href*='www.viator.com']:not([href*='tp.media'])"),
    ).toBeNull();
    expect(
      document.querySelector("main a[href*='www.getyourguide.com']:not([href*='tp.media'])"),
    ).toBeNull();
  });

  it("filters Jerusalem tours using combined filters and restores browser history", async () => {
    const router = await renderPage("/tours/jerusalem/");
    const nav = screen.getByRole("navigation", { name: "Filter Jerusalem tours" });
    fireEvent.click(within(nav).getByRole("button", { name: "From Tel Aviv" }));
    await waitFor(() => expect(router.state.location.search).toEqual({ origin: "tel-aviv" }));
    expect(screen.getAllByTestId("tour-card")).toHaveLength(2);
    fireEvent.click(within(nav).getByRole("button", { name: "Food & markets" }));
    await waitFor(() =>
      expect(router.state.location.search).toEqual({ origin: "tel-aviv", tag: "food" }),
    );
    expect(screen.queryAllByTestId("tour-card")).toHaveLength(0);
    expect(screen.getByTestId("owner-tour-card")).toBeInTheDocument();
    router.history.back();
    await waitFor(() => expect(router.state.location.search).toEqual({ origin: "tel-aviv" }));
    fireEvent.click(within(nav).getByRole("button", { name: "All tours" }));
    await waitFor(() => expect(router.state.location.search).toEqual({}));
    expect(screen.getAllByTestId("tour-card")).toHaveLength(13);
    fireEvent.click(within(nav).getByRole("button", { name: "Art workshop" }));
    await waitFor(() => expect(router.state.location.search).toEqual({ tag: "art" }));
    expect(screen.getByTestId("tour-card")).toHaveAttribute(
      "data-product-id",
      "jerusalem-silk-workshop",
    );
  });

  it("uses the shared Bethlehem template with exact tour links, Qasr al-Yahud filters, six local cards and no unauthorized owner transport offer", async () => {
    const router = await renderPage("/tours/bethlehem-jericho-jordan-river/");
    const nav = screen.getByRole("navigation", {
      name: "Filter Bethlehem, Jericho & Qasr al-Yahud tours",
    });
    const cards = screen.getAllByTestId("tour-card");
    expect(cards).toHaveLength(10);
    expect(document.querySelector('[data-section="moshe-private-tours"]')).toBeNull();
    expect(document.querySelector("main")?.textContent).not.toMatch(/Yardenit/i);
    const hrefs: string[] = [];
    for (const card of cards) {
      const id = card.getAttribute("data-product-id")!;
      const offer = offersForTour(id, "tours-bethlehem-jericho")[0]!;
      const link = within(card).getByRole("link", { name: /^View tour:/ });
      expect(link).toHaveAttribute("href", offer.provider.url);
      expect(new URL(offer.provider.url).searchParams.get("u")).toBe(offer.publicUrl);
      expect(new URL(offer.provider.url).searchParams.get("marker")).toBe("622032.toursbethlehem");
      expect(tourSnapshotPrice(offer)).toBeDefined();
      expect(card.textContent).toMatch(/US\$[0-9]/);
      expect(card.textContent).toMatch(/hrs?/);
      expect(card.textContent).toMatch(/reviews?/);
      expect(new URL(offer.provider.url).hostname).toBe("tp.media");
      expect(link.getAttribute("rel")).toContain("sponsored");
      hrefs.push(offer.provider.url);
    }
    expect(new Set(hrefs).size).toBe(10);
    expect(screen.getByTestId("author-card")).toBeInTheDocument();
    const local = document.querySelector('section[aria-labelledby="bethlehem-local-h"]')!;
    const planning = document.querySelector('section[aria-labelledby="bethlehem-planning-h"]')!;
    expect(local.querySelectorAll("article img")).toHaveLength(6);
    expect(planning.querySelectorAll("a.group")).toHaveLength(6);
    const contact = document.querySelector("section#contact")!;
    expect(contact.querySelector('[data-photo-role="contact-portrait"]')).not.toBeNull();
    expect(contact.querySelector('input[name="subject"]')).toHaveValue("");
    expect(contact.querySelector('textarea[name="message"]')).toHaveValue("");
    expectDistinctGuideAndProductCards(document);
    fireEvent.click(within(nav).getByRole("button", { name: "Qasr al-Yahud" }));
    await waitFor(() =>
      expect(router.state.location.search).toEqual({ destination: "jordan-river" }),
    );
    const qasrTours = screen.getAllByTestId("tour-card");
    expect(qasrTours).toHaveLength(4);
    for (const card of qasrTours)
      expect(
        tourProducts.find((t) => t.id === card.getAttribute("data-product-id"))!.destinationIds,
      ).toContain("jordan-river");
    fireEvent.click(within(nav).getByRole("button", { name: "All tours" }));
    await waitFor(() => expect(router.state.location.search).toEqual({}));
    expect(screen.getAllByTestId("tour-card")).toHaveLength(10);
  });

  it("loads shared filter links and offers Jerusalem departures in the main Bethlehem catalog", async () => {
    await renderPage("/tours/masada-dead-sea/?destination=ein-gedi&format=independent");
    expect(screen.getAllByTestId("tour-card")).toHaveLength(1);
    expect(screen.getByTestId("tour-card")).toHaveAttribute(
      "data-product-id",
      "masada-ein-gedi-dead-sea",
    );
    cleanup();
    await renderPage("/tours/bethlehem-jericho-jordan-river/?origin=jerusalem");
    const nav = screen.getByRole("navigation", {
      name: "Filter Bethlehem, Jericho & Qasr al-Yahud tours",
    });
    expect(within(nav).getByRole("button", { name: "From Jerusalem" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getAllByTestId("tour-card")).toHaveLength(6);
    for (const card of screen.getAllByTestId("tour-card"))
      expect(
        tourProducts.find((tour) => tour.id === card.getAttribute("data-product-id"))!.originIds,
      ).toContain("jerusalem");
    expect(document.querySelector('a[href*="beinharimtours.com"]')).toBeNull();
    expect(
      screen.getByRole("heading", {
        level: 2,
        name: "Explore Bethlehem, Jericho & Qasr al-Yahud Tours",
      }),
    ).toBeInTheDocument();
    expect(
      document.querySelector(
        'section[aria-labelledby="bethlehem-local-h"] a[href="' + travelGuidePaths.bethlehem + '"]',
      ),
    ).not.toBeNull();
  });

  it("permanently directs the former Bethlehem tour URL to one informative travel guide", async () => {
    let redirected = false;
    try {
      await LegacyBethlehemRoute.options.beforeLoad?.({
        search: { origin: "tel-aviv", q: "tour" },
        location: { hash: "tour-catalog" },
      } as never);
    } catch (error) {
      if (!isRedirect(error)) throw error;
      redirected = true;
      expect(error.status).toBe(301);
      expect(error.options.to).toBe(travelGuidePaths.bethlehem);
      expect(error.options.search).toEqual({});
      expect(error.options.hash).toBe("");
      expect(error.options.replace).toBe(true);
    }
    expect(redirected).toBe(true);
    expect(guideDirectory.filter((guide) => guide.to === travelGuidePaths.bethlehem)).toHaveLength(
      1,
    );
    expect(guideDirectory.some((guide) => guide.to === "/tours/bethlehem-from-jerusalem/")).toBe(
      false,
    );
    await renderPage(travelGuidePaths.bethlehem);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      /How to get from Jerusalem to Bethlehem/i,
    );
    const breadcrumbs = screen.getByRole("navigation", { name: "Breadcrumb" });
    expect(within(breadcrumbs).getByRole("link", { name: "Travel guides" })).toHaveAttribute(
      "href",
      "/travel-blog/",
    );
    expect(document.querySelector("#buses")).not.toBeNull();
    expect(document.querySelector("#private-taxi")).not.toBeNull();
    expect(document.querySelector('[data-testid="tour-card"]')).toBeNull();
    expect(
      screen.queryByRole("link", { name: "Compare organised Bethlehem tours" }),
    ).not.toBeInTheDocument();
    expect(screen.getAllByTestId("bethlehem-tour-card")).toHaveLength(6);
  });

  it("carries a unique owner itinerary into the existing private-driver request without accepting external tours", async () => {
    await renderPage("/private-driver-in-israel/?tour=my-masada-day#request-quote");
    const form = screen.getByRole("form", { name: "Private driver quote request" });
    expect(form.querySelector('select[name="service"]')).toHaveValue("day-hire");
    expect(form.querySelector('textarea[name="itinerary"]')).toHaveValue("");
    expect(form.querySelector('input[name="pickup"]')).toHaveValue("");
    expect(parsePrivateDriverSearch({ tour: "eilat-snorkeling" })).toEqual({});
    expect(
      parsePrivateDriverSearch({ tour: "my-masada-day", port: "haifa", transfer: "airport" }),
    ).toEqual({ port: "haifa", transfer: "airport" });
  });

  it("prefills only the subject of the selected private day trip and preserves other form entries", async () => {
    await renderPage("/tours/masada-dead-sea/");
    const contact = document.querySelector("#contact")!;
    const subject = contact.querySelector('input[name="subject"]')!;
    const message = contact.querySelector('textarea[name="message"]')!;
    expect(subject).toHaveValue("");
    fireEvent.change(message, { target: { value: "Two travelers in January" } });
    const owner = screen.getAllByTestId("owner-tour-card")[0]!;
    expect(owner.querySelector("h3")).toHaveTextContent(
      "Masada & Dead Sea Private Day from Tel Aviv",
    );
    fireEvent.click(within(owner).getByRole("link", { name: /^Get a quote/ }));
    await waitFor(() => expect(subject).toHaveValue("Masada & Dead Sea private day from Tel Aviv"));
    expect(message).toHaveValue("Two travelers in January");
  });

  it("tracks the product and offer separately on external booking clicks", async () => {
    act(() => saveCookieConsent(ALL_CATEGORIES));
    await renderPage("/tours/eilat-red-sea/");
    const card = screen
      .getAllByTestId("tour-card")
      .find((card) => card.getAttribute("data-product-id") === "eilat-glass-bottom-boat")!;
    fireEvent.click(within(card).getByRole("link", { name: /^View tour:/ }));
    expect(readOutboundClicks()[0]).toMatchObject({
      pageId: "tours-eilat-red-sea",
      productId: "eilat-glass-bottom-boat",
      offerId: "tour-eilat-glass-bottom-boat-getyourguide",
    });
  });

  it("declares distinct canonical collections, allows production indexing and does not invent live offers", async () => {
    const heads = [
      await HubRoute.options.head?.({} as never),
      ...tourCategories.map((category) => tourCategoryMeta(category.id)),
    ];
    const canonicals = new Set<string>();
    for (const head of heads) {
      expect(head?.meta).toContainEqual({ name: "robots", content: "index,follow" });
      const canonical = head?.links?.find((link) => link?.rel === "canonical")?.href;
      expect(canonical).toMatch(/\/$/);
      canonicals.add(canonical!);
      const schemas = (head?.scripts || []).map((script) => JSON.parse(String(script?.children)));
      const collection = schemas.find((schema) => schema["@type"] === "CollectionPage");
      expect(collection.author.name).toBe("Moshe Barak");
      expect(collection.mainEntity.itemListElement.length).toBeGreaterThanOrEqual(2);
      expect(JSON.stringify(schemas)).not.toMatch(
        /"(?:offers|aggregateRating|review)"|"@type":"(?:Product|FAQPage)"/,
      );
    }
    expect(canonicals.size).toBe(11);
  });
});
