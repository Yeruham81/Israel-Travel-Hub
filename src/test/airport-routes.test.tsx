import { subsectionHeadingText } from "@/lib/subsection-heading-case";
import { sectionHeadingText } from "@/lib/section-heading-case";
import { primaryHeadingText } from "@/lib/primary-heading-case";
import { getContentDates } from "@/lib/content-dates";
import { mockQuoteSuccess, quotePostCalls } from "@/test/quote-fetch-fixture";
import { ALL_CATEGORIES, saveCookieConsent } from "@/lib/cookie-consent";
import { createMemoryHistory, createRouter, RouterContextProvider } from "@tanstack/react-router";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AirportRoutePage, airportRouteMeta } from "@/components/AirportRoutePage";
import { getAirportRouteGuide } from "@/data/airportRoutes";
import {
  airportTransferRates,
  airportTransferRoutes,
  getSource,
  linksForPage,
  mosheBarakAuthor,
} from "@/data/registry";
import { guideHeroPhotoForPath } from "@/lib/guide-hero-photos";
import { readOutboundClicks, relFor } from "@/lib/outbound";
import { routeTree } from "@/routeTree.gen";

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.restoreAllMocks();
});

describe("four dedicated airport transfer routes", () => {
  it.each(airportTransferRoutes)(
    "provides a complete, route-specific quote journey for $id",
    async (route) => {
      const guide = getAirportRouteGuide(route.id);
      const router = createRouter({
        routeTree,
        history: createMemoryHistory({ initialEntries: [`${route.path}?destination=unrelated`] }),
        trailingSlash: "always",
      });
      await router.load();
      const { container } = render(
        <RouterContextProvider router={router}>
          <AirportRoutePage id={route.id} />
        </RouterContextProvider>,
      );
      expect(router.matchRoutes(route.path).at(-1)?.routeId).toBe(route.path.replace(/\/$/, ""));
      expect(route.path).toMatch(/^\/airport-transfers\/(?:jerusalem|tel-aviv|haifa|ein-bokek)\/$/);
      expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
      expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
        primaryHeadingText(guide.title),
      );
      const visibleBreadcrumbs = screen.getByRole("navigation", { name: "Breadcrumb" });
      expect(
        within(visibleBreadcrumbs)
          .getAllByRole("link")
          .map((link) => [link.textContent, link.getAttribute("href")]),
      ).toEqual([
        ["Home", "/"],
        ["Airport transfers", "/airport-transfers/"],
      ]);
      expect(within(visibleBreadcrumbs).getByText(guide.city)).toHaveAttribute(
        "aria-current",
        "page",
      );
      expect(visibleBreadcrumbs).not.toHaveTextContent("Ben Gurion Airport");
      const bookingCopy = ["header", "#journey-details", "#drop-off", "#request-quote"]
        .map((selector) => container.querySelector(selector)?.textContent)
        .join(" ");
      expect(bookingCopy).not.toMatch(
        /taxi rank|\btrain\b|\bbuses\b|live availability|guaranteed pickup/i,
      );
      expect(container.querySelector("main")).toHaveTextContent(
        "Want to compare trains, buses and taxis for this route?",
      );
      expect(screen.getByTestId("route-starting-rate")).toHaveTextContent(
        `From ₪${guide.rate.price.amount.toLocaleString("en-US")}`,
      );
      expect(screen.getByTestId("airport-route-fx-note")).toHaveTextContent(
        "I confirm the full price before booking.",
      );
      expect(screen.getByTestId("route-starting-rate")).toHaveTextContent(
        "Per vehicle · up to 4 passengers",
      );
      expect(screen.getByTestId("route-starting-rate")).toHaveTextContent(
        "One-way weekday airport pickup",
      );
      expect(screen.getByTestId("airport-route-fx-note").previousElementSibling).toHaveTextContent(
        /quote return trips, larger vehicles and extra stops separately/i,
      );
      expect(screen.getByTestId("route-starting-rate")).toHaveTextContent(route.driveTime);
      expect(screen.getByRole("link", { name: "Get a quote" })).toHaveAttribute(
        "href",
        "#request-quote",
      );
      expect(screen.getByRole("link", { name: "Get a quote" })).toHaveClass("bg-primary");
      const hero = screen.getByTestId("guide-hero-layout");
      expect(within(hero).getByTestId("guide-hero-media").querySelector("img")).toHaveAttribute(
        "src",
        expect.stringMatching(/transfer-/),
      );
      const updateLine = within(hero).getByText(/^Updated/);
      expect(updateLine).toHaveTextContent("Updated November 2026");
      expect(updateLine.querySelector("time")).toHaveAttribute(
        "datetime",
        getContentDates(route.path)!.updatedAt,
      );
      expect(updateLine.compareDocumentPosition(screen.getByTestId("route-starting-rate"))).toBe(
        Node.DOCUMENT_POSITION_FOLLOWING,
      );
      const byline = screen.getByTestId("airport-route-author-position");
      expect(within(byline).getByText(/Written by/)).toBeInTheDocument();
      expect(
        Boolean(updateLine.compareDocumentPosition(byline) & Node.DOCUMENT_POSITION_FOLLOWING),
      ).toBe(true);
      expect(
        Boolean(
          byline.compareDocumentPosition(screen.getByTestId("route-starting-rate")) &
          Node.DOCUMENT_POSITION_FOLLOWING,
        ),
      ).toBe(true);
      const routeHero = within(hero).getByTestId("guide-hero-media");
      expect(routeHero.querySelector('source[media="(max-width: 480px)"]')).toHaveAttribute(
        "type",
        "image/webp",
      );
      const quoteIntro = container.querySelector(
        '#request-quote [data-testid="quote-form-intro"]',
      )! as HTMLElement;
      const quoteReview = within(quoteIntro).getByRole("link", {
        name: /Read Reviews on TripAdvisor for Moshe Barak/i,
      });
      expect(quoteReview).toHaveAttribute("href", mosheBarakAuthor.reviewsUrl);
      expect(quoteReview).toHaveClass("bg-[#34E0A1]");
      expect(
        within(screen.getByTestId("author-card")).getByRole("link", {
          name: /Read Reviews on TripAdvisor/i,
        }),
      ).toHaveAttribute("href", mosheBarakAuthor.reviewsUrl);
      expect(
        within(quoteIntro).getByRole("img", { name: /Moshe Barak seated in his vehicle/ }),
      ).toBeInTheDocument();
      expect(quoteIntro).toHaveClass("grid", "grid-cols-[auto_minmax(0,1fr)]", "sm:flex");
      expect(quoteIntro.querySelector("img[alt]")).toHaveClass("col-start-1", "row-start-1");
      expect(quoteIntro.firstElementChild?.lastElementChild).toHaveClass(
        "col-span-2",
        "row-start-2",
      );
      expect(quoteIntro.lastElementChild).toHaveClass("col-start-2", "row-start-1", "lg:w-auto");
      expect(screen.getByTestId("quote-fields-arrival")).toHaveClass(
        "min-[380px]:grid-cols-2",
        "xl:grid-cols-3",
      );
      expect(screen.getByLabelText("Flight number").closest("label")).toHaveClass(
        "min-[380px]:col-span-2",
        "xl:col-span-1",
      );
      expect(screen.getByTestId("quote-fields-party")).toHaveClass("grid-cols-3", "gap-1.5");

      expect(
        within(screen.getByTestId("author-card")).getByRole("img", { name: "Moshe Barak" }),
      ).toBeInTheDocument();
      const pickup = screen.getByRole("region", { name: `Private Transfer to ${guide.city}` });
      expect(pickup).toHaveTextContent("Agreed Price, No Extra Charges");
      expect(pickup).toHaveTextContent("Flight Tracking");
      expect(pickup).toHaveTextContent("Free Cancellation up to 24 Hours");
      expect(pickup.querySelector(".lg\\:gap-8")).not.toBeNull();
      expect(pickup.querySelectorAll(".sm\\:px-2")).toHaveLength(3);
      expect(screen.getByRole("list", { name: "Airport transfer checklist" })).toHaveTextContent(
        "if you need them.",
      );
      expect(pickup).toHaveTextContent(guide.journeyText);
      const dropOff = screen.getByRole("region", { name: sectionHeadingText(guide.areasTitle) });
      expect(within(dropOff).getAllByRole("heading", { level: 3 })).toHaveLength(4);
      expect(dropOff).toHaveTextContent(guide.example.situation);
      expect(dropOff).toHaveTextContent(guide.example.response);
      const checklist = screen.getByRole("list", { name: "Airport transfer checklist" });
      expect(within(checklist).getAllByRole("listitem")).toHaveLength(5);
      expect(checklist).toHaveTextContent(guide.checklistTip);
      const related = screen.getByRole("region", { name: "Plan Your Arrival and Stay" });
      expect(within(related).getAllByRole("link")).toHaveLength(6);
      expect(within(related).getAllByRole("img")).toHaveLength(6);
      expect(related.querySelector("ul")).toHaveClass("grid-cols-2", "lg:grid-cols-3");
      expect(
        new Set(
          within(related)
            .getAllByRole("link")
            .map((link) => link.getAttribute("href")),
        ).size,
      ).toBe(6);
      for (const link of within(related).getAllByRole("link")) {
        const photo = within(link).getByRole("img") as HTMLImageElement;
        const expectedPhoto = guideHeroPhotoForPath(link.getAttribute("href")!);
        if (expectedPhoto) expect(photo).toHaveAttribute("src", expectedPhoto.src);
        expect(photo).toHaveClass("group-hover:scale-[1.045]");
      }
      expect(
        screen.getByRole("link", { name: /Ben Gurion Airport to .* transport guide/ }),
      ).toHaveAttribute("href", expect.stringMatching(/\/travel-blog\/ben-gurion-airport-to-/));
      const faq = screen.getByRole("region", { name: "Frequently Asked Questions" });
      expect(faq.querySelectorAll("details")).toHaveLength(6);
      expect(faq).toHaveTextContent("Where will I meet my driver at Ben Gurion Airport?");
      expect(faq).toHaveTextContent("How can I pay for my transfer?");
      expect(faq).toHaveTextContent("Can I arrange a transfer on Shabbat or late at night?");
      expect(container.querySelector("#taxi-or-transfer")).toBeNull();
      expect(container.querySelector("#ready-h")).toBeNull();
      expect(container.querySelector("main > .fixed")).toBeNull();
      const form = screen.getByRole("form", { name: "Private airport transfer quote request" });
      const journey = container.querySelector("#journey-details");
      if (!journey) throw new Error("Missing route information");
      expect(journey.compareDocumentPosition(form)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
      expect(screen.getByLabelText("Destination *")).toHaveValue(guide.rate.destination);
      expect(screen.getByLabelText("Destination *")).toHaveAttribute("readonly");
      expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
      expect(
        screen.getByRole("heading", {
          name: sectionHeadingText(guide.areasTitle),
        }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("heading", { name: subsectionHeadingText(guide.example.title) }),
      ).toBeInTheDocument();
      for (const area of guide.areas)
        expect(
          screen.getByRole("heading", { name: subsectionHeadingText(area.title) }),
        ).toBeInTheDocument();
      const otherRoutes = screen.getByRole("region", {
        name: "Other Airport Transfer Destinations",
      });
      const destinationLinks = within(otherRoutes).getAllByRole("link");
      expect(destinationLinks).toHaveLength(4);
      for (const other of airportTransferRoutes.filter((item) => item.id !== route.id)) {
        const link = destinationLinks.find((item) => item.getAttribute("href") === other.path);
        expect(link).toHaveTextContent(getAirportRouteGuide(other.id).city);
        expect(link).toHaveClass("rounded-xl", "shadow-sm");
      }
      expect(within(otherRoutes).getByRole("link", { name: /All destinations/ })).toHaveAttribute(
        "href",
        "/airport-transfers/",
      );
      expect(getSource(route.sourceId).url).toBe(""); // First-party source notes are retained internally, not linked as external references.
      expect(guide.rate).toBe(airportTransferRates.find((rate) => rate.id === route.id));
      const platformSection = screen.getByRole("region", {
        name: "Compare Other Transfer Providers",
      });
      const platformLinks = linksForPage(`airport-route-${route.id}`);
      const banners = within(platformSection).getAllByTestId("airport-platform-banner");
      expect(platformLinks.map((platform) => platform.providerName)).toEqual([
        "Kiwitaxi",
        "Welcome Pickups",
        "Intui.travel",
        "GetTransfer.com",
      ]);
      expect(banners).toHaveLength(4);
      expect(banners.every((banner) => Boolean(banner.querySelector(".self-center")))).toBe(true);
      expect(platformSection).toHaveTextContent(
        "You can also search for a private transfer to " +
          guide.city +
          " on one of the booking websites below.",
      );
      expect(platformSection).toHaveTextContent(
        "Each independent booking website sets its own prices and terms.",
      );
      expect(platformSection).toHaveTextContent("Check the details before booking.");
      expect(
        within(platformSection).getByTestId("airport-external-providers-note"),
      ).toBeInTheDocument();
      expect(platformSection.compareDocumentPosition(container.querySelector("#faq")!)).toBe(
        Node.DOCUMENT_POSITION_FOLLOWING,
      );
      for (const [index, platform] of platformLinks.entries()) {
        expect(
          within(banners[index]!).getByRole("img", { name: `${platform.providerName} logo` }),
        ).toHaveAttribute("src");
        expect(banners[index]).toHaveAttribute("href", platform.url);
        expect(banners[index]).toHaveAttribute("target", "_blank");
        expect(banners[index]).toHaveAttribute("rel", relFor(platform.isAffiliate));
      }
      const metadata = airportRouteMeta(route.id);
      expect(metadata.meta).toEqual(
        expect.arrayContaining([
          { title: guide.title },
          { name: "description", content: guide.description },
          { name: "robots", content: "index,follow" },
        ]),
      );
      expect(metadata.links).toEqual([
        { rel: "canonical", href: expect.stringMatching(new RegExp(`${route.path}$`)) },
      ]);
      const breadcrumb = JSON.parse(metadata.scripts[0]!.children);
      expect(breadcrumb.itemListElement.map((item: { name: string }) => item.name)).toEqual([
        "Home",
        "Airport transfers",
        guide.city,
      ]);

      fireEvent.change(screen.getByLabelText("Full name *"), { target: { value: "Jamie Smith" } });
      fireEvent.change(screen.getByLabelText("Email address *"), {
        target: { value: "jamie+israel@example.com" },
      });
      fireEvent.change(screen.getByLabelText("Flight arrival date *"), {
        target: { value: "2099-11-01" },
      });
      fireEvent.change(screen.getByLabelText("Flight arrival time *"), {
        target: { value: "22:30" },
      });
      fireEvent.change(screen.getByLabelText("Drop-off hotel or address"), {
        target: { value: `Example Hotel, ${guide.city}` },
      });
      fireEvent.change(screen.getByLabelText("Passengers *"), { target: { value: "6" } });
      expect(
        screen.getByText(/I'll provide a customized quote for a suitable vehicle/),
      ).toBeInTheDocument();
      fireEvent.click(screen.getByRole("checkbox"));
      const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(mockQuoteSuccess);
      fireEvent.submit(form);
      expect(await screen.findByText("Thank you for your message")).toBeInTheDocument();
      expect(quotePostCalls(fetchSpy.mock.calls)).toHaveLength(1);
      expect(fetchSpy).toHaveBeenCalledWith(
        "/api/quote-request/",
        expect.objectContaining({ method: "POST" }),
      );
      expect(JSON.parse(String(quotePostCalls(fetchSpy.mock.calls)[0]![1]?.body))).toMatchObject({
        sourceTitle: guide.title,
        request: {
          kind: "transfer",
          fields: {
            destinationId: route.id,
            address: `Example Hotel, ${guide.city}`,
            passengers: "6",
            consent: true,
          },
        },
      });
      expect(localStorage.length).toBe(0);
      act(() => saveCookieConsent(ALL_CATEGORIES));
      fireEvent.click(banners[0]!);
      expect(readOutboundClicks()).toEqual([
        expect.objectContaining({
          pageId: `airport-route-${route.id}`,
          productId: "airport-kiwitaxi",
          offerId: "airport-kiwitaxi",
        }),
      ]);
      expect(JSON.stringify(readOutboundClicks())).not.toMatch(/Jamie|jamie\+israel|Example Hotel/);
    },
  );

  it.each(airportTransferRoutes)(
    "sends an outbound $id airport request with the correct local pickup and departure flight",
    async (route) => {
      const router = createRouter({
        routeTree,
        history: createMemoryHistory({ initialEntries: [route.path] }),
        trailingSlash: "always",
      });
      await router.load();
      render(
        <RouterContextProvider router={router}>
          <AirportRoutePage id={route.id} />
        </RouterContextProvider>,
      );
      fireEvent.click(screen.getByRole("radio", { name: "To Ben Gurion Airport" }));
      expect(screen.getByLabelText("Pickup area *")).toHaveAttribute("readonly");
      expect(screen.getByLabelText("Pickup area *")).toHaveValue(
        getAirportRouteGuide(route.id).rate.destination,
      );
      expect(screen.getByLabelText("Flight departure date *")).toBeInTheDocument();
      expect(screen.getByLabelText("Flight departure time *")).toBeInTheDocument();
      expect(screen.getByLabelText("Pickup hotel or address *")).toBeRequired();
      fireEvent.change(screen.getByLabelText("Full name *"), { target: { value: "Jamie Smith" } });
      fireEvent.change(screen.getByLabelText("Email address *"), {
        target: { value: "jamie@example.com" },
      });
      fireEvent.change(screen.getByLabelText("Flight number"), { target: { value: "LY555" } });
      fireEvent.change(screen.getByLabelText("Flight departure date *"), {
        target: { value: "2099-11-01" },
      });
      fireEvent.change(screen.getByLabelText("Flight departure time *"), {
        target: { value: "21:30" },
      });
      fireEvent.change(screen.getByLabelText("Pickup hotel or address *"), {
        target: { value: "Example Hotel" },
      });
      fireEvent.click(screen.getByRole("checkbox"));
      const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(mockQuoteSuccess);
      fireEvent.click(screen.getByRole("button", { name: "Send quote request" }));
      expect(await screen.findByText("Thank you for your message")).toBeInTheDocument();
      const body = JSON.parse(String(quotePostCalls(fetchSpy.mock.calls)[0]![1]?.body));
      expect(body.request.kind).toBe("contact");
      expect(body.request.fields.subject).toBe("Private transfer to Ben Gurion Airport");
      expect(body.request.fields.message).toContain(
        "Pickup area: " + getAirportRouteGuide(route.id).rate.destination,
      );
      expect(body.request.fields.message).toContain("Pickup hotel / address: Example Hotel");
      expect(body.request.fields.message).toContain("Flight departure: 2099-11-01 at 21:30");
      expect(body.request.fields.message).not.toContain("Pickup: Ben Gurion Airport");
      fireEvent.click(screen.getByRole("radio", { name: "From Ben Gurion Airport" }));
      expect(screen.getByLabelText("Flight arrival date *")).toBeInTheDocument();
    },
  );

  it("keeps the scope to four distinct guides and separates the Ein Bokek rate from other Dead Sea destinations", () => {
    expect(airportTransferRoutes.map((route) => route.id).sort()).toEqual([
      "dead-sea",
      "haifa",
      "jerusalem",
      "tel-aviv",
    ]);
    const guides = airportTransferRoutes.map((route) => getAirportRouteGuide(route.id));
    expect(new Set(guides.map((guide) => guide.title)).size).toBe(4);
    expect(new Set(guides.map((guide) => guide.description)).size).toBe(4);
    expect(new Set(guides.map((guide) => guide.journeyText)).size).toBe(4);
    expect(new Set(guides.map((guide) => guide.planningText)).size).toBe(4);
    expect(new Set(guides.map((guide) => guide.checklistTip)).size).toBe(4);
    const deadSea = getAirportRouteGuide("dead-sea");
    expect(deadSea.rate.price.amount).toBe(
      airportTransferRates.find((rate) => rate.id === "dead-sea")?.price.amount,
    );
    expect(deadSea.areas.map((area) => area.text).join(" ")).toMatch(
      /Ein Bokek.*Neve|Ein Bokek.*every hotel/s,
    );
    expect(deadSea.faqs.find((faq) => faq.q.includes("every Dead Sea hotel"))?.a).toMatch(
      /starting fare applies to Ein Bokek only.*separate quote to Ein Gedi, Neve Zohar/s,
    );
  });
});
