import { createMemoryHistory, createRouter, RouterContextProvider } from "@tanstack/react-router";
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { HomeHero } from "@/components/HomeHero";
import { eilatSite } from "@/data/eilatSite";
import caesareaTheaterPhoto from "@/assets/home/caesarea-theatre.webp";
import { Route as HomeRoute, services, homeGuideCards } from "@/routes/index";
import { guideHeroPhotoForPath } from "@/lib/guide-hero-photos";
import { routeTree } from "@/routeTree.gen";

afterEach(cleanup);

describe("homepage marketing copy and service sections", () => {
  it("shows a welcoming hero introduction without redundant marketing buttons", () => {
    const { container } = render(<HomeHero />);
    expect(
      screen.getByRole("heading", { level: 1, name: "Discover Israel, Travel Smarter" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Your journey starts here")).toBeInTheDocument();
    expect(
      screen.getByText(
        "Plan your trip to Israel with practical advice on airport transfers, local transportation, day trip suggestions, where to stay and what to see.",
      ),
    ).toBeInTheDocument();
    const headline = screen.getByRole("heading", {
      level: 1,
      name: "Discover Israel, Travel Smarter",
    });
    expect(headline).toHaveClass(
      "mt-5",
      "w-full",
      "font-semibold",
      "whitespace-nowrap",
      "max-md:text-[length:calc((100vw_-_3rem)/15.5)]",
      "md:text-[length:min(3rem,calc((100vw_-_6rem)/15.5))]",
      "lg:text-[clamp(3rem,3.65vw,3.25rem)]",
    );
    expect(headline.firstElementChild).toHaveClass("inline-block");
    expect(headline).not.toHaveClass("max-md:-mx-3");
    expect(headline.parentElement).toHaveClass("px-6");
    expect(headline.nextElementSibling).toHaveClass("mt-4", "max-w-2xl", "lg:max-w-none");
    expect(headline.parentElement).toHaveClass("lg:max-w-none");
    expect(headline.nextElementSibling).not.toHaveClass("whitespace-nowrap");
    expect(headline.nextElementSibling).not.toHaveClass("lg:whitespace-nowrap");
    const caption = screen.getByText("Tel Aviv beachfront skyline");
    expect(caption).not.toHaveClass("sr-only");
    expect(caption).toHaveClass(
      "text-left",
      "text-white/90",
      "lg:absolute",
      "lg:bottom-4",
      "lg:left-8",
    );
    expect(caption).toHaveStyle({
      textShadow: "0 1px 3px rgba(0,0,0,0.95), 0 2px 8px rgba(0,0,0,0.75)",
    });
    expect(caption.parentElement).toHaveClass("mt-14", "md:mt-20");
    expect(screen.getAllByRole("button", { name: /^Show / })).toHaveLength(12);
    expect(screen.queryByRole("button", { name: "Pause slideshow" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Play slideshow" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Previous place" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Next place" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Find where to stay" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Browse destinations" })).not.toBeInTheDocument();
    expect(container.querySelectorAll("a")).toHaveLength(0);
    expect(screen.getByRole("region", { name: "Places in Israel" })).toBeInTheDocument();
    // On ultrawide monitors, the picture and image fill the slide frame
    // instead of depending on intrinsic image dimensions.
    const picture = container.querySelector("picture");
    expect(picture).toHaveClass("absolute", "inset-0", "h-full", "w-full");
    expect(picture?.querySelector("img")).toHaveClass(
      "absolute",
      "inset-0",
      "h-full",
      "w-full",
      "object-cover",
    );
    expect(screen.getByRole("group", { name: "Choose a place" })).toBeInTheDocument();
  });
  it("shows service sections without the redundant shortcut navigation under the hero", async () => {
    const router = createRouter({
      routeTree,
      history: createMemoryHistory({ initialEntries: ["/"] }),
      trailingSlash: "always",
    });
    await router.load();
    const View = HomeRoute.options.component!;
    render(
      <RouterContextProvider router={router}>
        <View />
      </RouterContextProvider>,
    );
    expect(screen.queryByRole("navigation", { name: "Services" })).not.toBeInTheDocument();
    // The first section follows the hero with compact spacing, without a second menu.
    const firstSection = document.getElementById("transfers")!;
    for (const service of services) {
      const section = document.getElementById(service.id)!;
      const description = within(section).getByText(service.text, { exact: true });
      expect(description).not.toHaveClass("max-w-2xl");
      expect(description).not.toHaveClass("whitespace-nowrap");
    }
    expect(firstSection).toBeInTheDocument();
    expect(firstSection.parentElement).toHaveClass("mt-8");
    const sectionHeadings = [
      "Airport Transfers",
      "Tours & Day Trips",
      "Shore Excursions",
      "Where to Stay in Israel",
      "Attractions & Experiences",
      "What Travelers Say",
      "Practical Israel Travel Guides",
      "Personal Messages from Past Clients",
      "Need a private transfer or day trip in Israel?",
    ];
    const actualHeadings = screen
      .getAllByRole("heading", { level: 2 })
      .map((heading) => heading.textContent);
    expect(actualHeadings).toEqual(sectionHeadings);
    const attractionSection = document.getElementById("attractions")!;
    const tripadvisorSection = screen
      .getByRole("heading", { name: "What Travelers Say" })
      .closest("section")!;
    const guidesSectionForOrder = document.getElementById("guides")!;
    expect(
      attractionSection.compareDocumentPosition(tripadvisorSection) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      tripadvisorSection.compareDocumentPosition(guidesSectionForOrder) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();

    // Every broad-category CTA follows its own cards rather than preceding them.
    for (const [sectionId, linkName, target] of [
      ["transfers", "Explore all airport transfers", "/airport-transfers/"],
      ["tours", "Explore all tours & day trips", "/tours/"],
      ["shore-excursions", "Explore all shore excursions", "/shore-excursions/"],
      ["accommodation", "Explore all accommodation", "/accommodation/"],
      ["attractions", "Explore all attractions & experiences", "/attractions/"],
    ] as const) {
      const section = document.getElementById(sectionId)!;
      const button = within(section).getByRole("link", { name: new RegExp(linkName, "i") });
      expect(button).toHaveAttribute("href", target);
      expect(section.querySelector("header")?.contains(button)).toBe(false);
      expect(section.lastElementChild).toContainElement(button);
      expect(
        section
          .querySelector('[data-testid="service-layout-' + sectionId + '"]')!
          .compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    }
    // Four airport routes use bold, full-photo destination tiles rather than compact text rows.
    const transferSection = document.getElementById("transfers")!;
    const transferDestinations = within(transferSection).getByRole("list", {
      name: "Airport transfer destinations",
    });
    expect(transferDestinations).toHaveClass("grid-cols-2", "auto-rows-fr");
    expect(transferSection.querySelector('[data-testid="service-layout-transfers"]')).toHaveClass(
      "lg:min-h-[280px]",
      "lg:items-stretch",
    );
    expect(
      transferSection.querySelector('[data-testid="service-layout-transfers"]'),
    ).not.toHaveClass("lg:h-[280px]");
    const transferCards = within(transferDestinations).getAllByRole("link");
    expect(transferCards).toHaveLength(4);
    expect(transferCards.map((card) => card.textContent?.trim())).toEqual([
      "To Jerusalem",
      "To Tel Aviv",
      "To Haifa",
      "To Ein Bokek",
    ]);
    expect(transferCards.map((card) => card.getAttribute("href"))).toEqual([
      "/airport-transfers/jerusalem/",
      "/airport-transfers/tel-aviv/",
      "/airport-transfers/haifa/",
      "/airport-transfers/ein-bokek/",
    ]);
    for (const card of transferCards) {
      expect(card).toHaveClass("relative", "group");
      expect(card).toHaveClass("aspect-[16/9]", "lg:h-full");
      expect(within(card).getByRole("img")).toHaveClass("h-full", "w-full", "object-cover");
    }
    expect(within(transferSection).getAllByRole("img")).toHaveLength(5);
    expect(transferCards.map((card) => within(card).getByRole("img").getAttribute("src"))).toEqual([
      "/images/home/transfer-jerusalem-tower-of-david.webp",
      "/images/home/transfer-tel-aviv-beach-skyline.webp",
      "/images/home/transfer-haifa-bahai-gardens.webp",
      "/images/home/transfer-ein-bokek-aerial.webp",
    ]);
    const transferHeroPhoto = transferSection.querySelector(
      '[data-testid="service-layout-transfers"] > picture > img',
    );
    expect(transferHeroPhoto).toHaveClass("aspect-[16/9]", "lg:h-full");
    expect(transferHeroPhoto).toHaveAttribute(
      "src",
      services.find((s) => s.id === "transfers")?.feature?.src,
    );
    expect(transferHeroPhoto).toHaveAttribute("alt", expect.stringContaining("BEN GURION AIRPORT"));

    // Homepage overview buttons and guide card prompts have no trailing arrows.
    for (const label of [
      "Explore all airport transfers",
      "Explore all tours & day trips",
      "Explore all shore excursions",
      "Explore all accommodation",
      "Explore all attractions & experiences",
      "Browse all guides",
    ]) {
      const button = screen.getByRole("link", { name: new RegExp("^" + label + "$", "i") });
      expect(button.textContent?.trim().toLowerCase()).toBe(label.toLowerCase());
      expect(button.textContent).not.toContain("→");
    }
    const homepageGuides = document.getElementById("guides")!;
    const guideIntroduction = within(homepageGuides).getByText(
      "My guides cover transport, sightseeing, accommodation and everyday travel essentials.",
    );
    expect(guideIntroduction).not.toHaveClass("max-w-2xl");
    expect(guideIntroduction).not.toHaveClass("whitespace-nowrap");
    const guideCards = within(homepageGuides).getAllByTestId("guide-directory-card");
    expect(guideCards).toHaveLength(6);
    for (const card of guideCards) {
      expect(card).toHaveClass("editorial-card-link");
      const titleLink = within(card).getAllByRole("link")[0]!;
      expect(titleLink).toHaveAttribute("href");
      expect(titleLink).toHaveAttribute("data-card-title-link");
      expect(titleLink.textContent?.trim()).toBe(card.querySelector("h3")?.textContent?.trim());
      expect(titleLink.querySelector("img, p")).toBeNull();
      expect(card).not.toHaveTextContent("Read more");
    }

    // Six distinct destinations link directly to the matching tour-category pages.
    const toursSection = document.getElementById("tours")!;
    const tourList = within(toursSection).getByRole("list", { name: "Tour destinations" });
    const tourTiles = within(tourList).getAllByRole("link");
    expect(tourTiles).toHaveLength(6);
    expect(tourTiles.map((tile) => tile.getAttribute("href"))).toEqual([
      "/tours/jerusalem/",
      "/tours/tel-aviv-jaffa/",
      "/tours/masada-dead-sea/",
      "/tours/bethlehem-jericho-jordan-river/",
      "/tours/nazareth-sea-of-galilee/",
      "/tours/caesarea-haifa-acre/",
    ]);
    expect(tourTiles.map((tile) => tile.textContent?.trim())).toEqual([
      "Jerusalem",
      "Tel Aviv & Jaffa",
      "Masada & Dead Sea",
      "Bethlehem & Jericho",
      "Nazareth & Galilee",
      "Caesarea, Haifa & Acre",
    ]);
    for (const tile of tourTiles) {
      expect(within(tile).getByRole("img")).toHaveAttribute("loading", "lazy");
      expect(tile).toHaveClass("group", "relative");
    }
    expect(within(toursSection).getAllByRole("img")).toHaveLength(7); // Guide photo + six destinations
    expect(toursSection.querySelector('[data-testid="service-layout-tours"]')).toHaveClass(
      "lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]",
    );

    // Six featured attraction destinations use the same image-tile layout as the tour cards.
    const attractionsSection = document.getElementById("attractions")!;
    const attractionsList = within(attractionsSection).getByRole("list", {
      name: "Featured attractions",
    });
    const attractionTiles = within(attractionsList).getAllByRole("link");
    expect(attractionTiles).toHaveLength(6);
    expect(attractionTiles.map((tile) => tile.getAttribute("href"))).toEqual([
      "/attractions/rosh-hanikra/",
      "/attractions/mitzpe-ramon-crater/",
      "/attractions/capernaum/",
      "/attractions/mount-tabor/",
      "/attractions/mount-of-olives/",
      "/attractions/caesarea/",
    ]);
    expect(attractionTiles.map((tile) => tile.textContent?.trim())).toEqual([
      "Rosh Hanikra",
      "Ramon Crater",
      "Capernaum",
      "Mount Tabor",
      "Mount of Olives",
      "Caesarea",
    ]);
    const caesareaImage = within(attractionTiles[5]!).getByRole("img");
    expect(caesareaImage).toHaveAttribute("src", caesareaTheaterPhoto);
    expect(caesareaImage).toHaveAttribute(
      "alt",
      "Tiered stone seating and stage area of the Roman theater at Caesarea",
    );
    expect(caesareaImage.getAttribute("srcset")).toMatch(/320w.*640w.*768w/);
    expect(caesareaImage).toHaveAttribute("sizes", expect.stringContaining("auto,"));
    for (const tile of attractionTiles) {
      expect(tile).toHaveClass("group", "relative");
      expect(within(tile).getByRole("img")).toHaveAttribute("loading", "lazy");
    }
    expect(
      attractionsSection.querySelector('[data-testid="service-layout-attractions"]'),
    ).toHaveClass("lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]");
    expect(within(attractionsSection).getAllByRole("img")).toHaveLength(7);

    // Shore-port images keep a landscape ratio, and both cards align with the shorter ship photo on desktop.
    const shoreSection = document.getElementById("shore-excursions")!;
    const shoreLayout = shoreSection.querySelector(
      '[data-testid="service-layout-shore-excursions"]',
    )!;
    // A fixed 280px height lets two text-heavy port cards overflow onto the CTA
    // on wide monitors. Keep 280px as a minimum so the layout grows with its content.
    expect(shoreLayout).toHaveClass("lg:min-h-[280px]", "lg:grid-cols-2", "lg:items-stretch");
    expect(shoreLayout).not.toHaveClass("lg:h-[280px]");
    const shorePhoto = shoreLayout.querySelector(":scope > img")!;
    expect(shorePhoto).toHaveClass("aspect-[16/9]", "lg:h-full", "object-cover");
    const portList = within(shoreSection).getByRole("list", { name: "Shore excursions by port" });
    expect(portList).toHaveClass("gap-3", "auto-rows-fr");
    expect(portList).not.toHaveClass("lg:h-full", "lg:grid-rows-2");
    const portLinks = within(portList).getAllByRole("link");
    expect(portLinks).toHaveLength(2);
    expect(portLinks.map((link) => link.getAttribute("href"))).toEqual([
      "/shore-excursions/ashdod/",
      "/shore-excursions/haifa/",
    ]);
    expect(portLinks.map((link) => link.textContent)).toEqual([
      expect.stringContaining("From Ashdod Port"),
      expect.stringContaining("From Haifa Port"),
    ]);
    expect(portLinks.map((link) => link.textContent?.trim())).toEqual([
      "From Ashdod Port",
      "From Haifa Port",
    ]);
    const portDescriptions = [
      "Tel Aviv–Jaffa, Masada or the Dead Sea",
      "Akko, Nazareth and the Galilee",
    ];
    for (const [index, portLink] of portLinks.entries()) {
      const card = portLink.closest("[data-stretched-card]")!;
      expect(card).toHaveClass("h-full", "editorial-card-link", "stretched-card");
      expect(portLink).toHaveClass("stretched-card-link");
      expect(portLink).toHaveAttribute("data-card-title-link");
      expect(card).toHaveTextContent(portDescriptions[index]!);
      expect(portLink).not.toHaveTextContent(portDescriptions[index]!);
      const photo = within(card as HTMLElement).getByRole("img");
      expect(portLink).not.toContainElement(photo);
      expect(photo).toHaveClass("h-full", "object-cover");
      expect(photo.parentElement).toHaveClass("aspect-[16/9]", "min-[480px]:aspect-auto");
      expect(card.querySelector(".line-clamp-2")).toBeInTheDocument();
      expect(card.textContent).not.toContain("→");
    }
    expect(within(shoreSection).getAllByRole("img")).toHaveLength(3);

    // The former bottom destination strip is consolidated into the accommodation section.
    const accommodationSection = document.getElementById("accommodation")!;
    const destinationGrid = accommodationSection.querySelector<HTMLElement>(
      '[data-testid="service-layout-accommodation"]',
    )!;
    const destinationLinks = within(destinationGrid).getAllByRole("link");
    expect(destinationLinks).toHaveLength(6);
    // Only the destination name appears over each accommodation image.
    for (const [link, destination] of destinationLinks.map(
      (link, i) =>
        [
          link,
          ["Jerusalem", "Tel Aviv & Jaffa", "Tiberias & Galilee", "Dead Sea", "Haifa", "Eilat"][i]!,
        ] as const,
    )) {
      expect(link.textContent?.trim()).toBe(destination);
    }
    for (const removedDescription of [
      "Old City, city centre & boutique hotels",
      "Beachfront, Jaffa & city hotels",
      "Lakeside, luxury & family hotels",
      "Spa retreats & beachfront resorts",
      "Carmel views, boutique & family hotels",
      "Red Sea resorts & all-inclusive hotels",
    ]) {
      expect(accommodationSection).not.toHaveTextContent(removedDescription);
    }
    expect(destinationLinks.map((link) => link.getAttribute("href"))).toEqual([
      "/accommodation/jerusalem/",
      "/accommodation/tel-aviv/",
      "/accommodation/tiberias/",
      "/accommodation/dead-sea/",
      "/accommodation/haifa/",
      "/accommodation/eilat/",
    ]);
    expect(within(accommodationSection).getAllByRole("img")).toHaveLength(6);
    // The landscape source images keep more of each destination view than the old portrait crops.
    const stayImages = within(accommodationSection).getAllByRole("img");
    expect(stayImages.map((image) => image.getAttribute("src"))).toEqual([
      "/images/home/accommodation-jerusalem-ai.webp",
      "/images/home/accommodation-tel-aviv-jaffa-ai.webp",
      "/images/home/accommodation-tiberias-galilee-ai.webp",
      "/images/home/accommodation-dead-sea-ai.webp",
      "/images/home/accommodation-haifa-ai.webp",
      eilatSite.hero.src,
    ]);
    for (const image of stayImages) {
      expect(image).toHaveClass("aspect-[8/5]", "xl:aspect-[4/3]", "object-cover");
    }
    const eilatHotelImage = stayImages[5]!;
    expect(eilatHotelImage).toHaveAttribute("alt", eilatSite.hero.alt);
    expect(eilatHotelImage.getAttribute("srcset")).toMatch(/240w.*755w/);
    // Photo cards remain bright; destination titles are white with a text-only shadow, not a background.
    for (const photoLink of [
      ...transferCards,
      ...tourTiles,
      ...attractionTiles,
      ...destinationLinks,
    ]) {
      expect(photoLink.querySelector('[class*="bg-gradient-to-t"]')).not.toBeInTheDocument();
      const photoTitle = Array.from(photoLink.querySelectorAll("span")).find(
        (label) => label.textContent?.trim() === photoLink.textContent?.trim(),
      );
      expect(photoTitle).toHaveClass("text-white");
      expect(photoTitle).not.toHaveClass("bg-background/95");
      expect(photoTitle).toHaveStyle({
        textShadow: "0 1px 3px rgba(0, 0, 0, 0.95), 0 2px 8px rgba(0, 0, 0, 0.75)",
      });
    }
    expect(
      within(accommodationSection).getByRole("link", { name: /Explore all accommodation/i }),
    ).toHaveAttribute("href", "/accommodation/");
    expect(screen.queryByText("Where to Base Yourself")).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Popular Destinations" })).not.toBeInTheDocument();

    const guidesSection = document.getElementById("guides")!;
    expect(homeGuideCards.first.find((guide) => guide.id === "uber")?.photo?.src).toBe(
      guideHeroPhotoForPath("/travel-blog/uber-in-israel/")?.src,
    );
    const uberLink = guidesSection.querySelector('a[href="/travel-blog/uber-in-israel/"]')!;
    const uberCard = uberLink.closest("[data-stretched-card]")!;
    expect(uberLink).toHaveAttribute("data-card-title-link");
    expect(uberLink.querySelector("img")).toBeNull();
    expect(uberCard.querySelector("img")).toHaveAttribute(
      "src",
      guideHeroPhotoForPath("/travel-blog/uber-in-israel/")?.src,
    );
    const guideButton = within(guidesSection).getByRole("link", { name: /Browse all guides/i });
    expect(guideButton).toHaveAttribute("href", "/travel-blog/");
    expect(guidesSection.lastElementChild).toContainElement(guideButton);

    const aboutMoshe = screen.getByRole("complementary", { name: "About Moshe Barak" });
    expect(within(aboutMoshe).getByRole("img", { name: "Moshe Barak" })).toBeInTheDocument();
    expect(within(aboutMoshe).getByRole("link", { name: "Read more about me" })).toHaveAttribute(
      "href",
      "/about-me/",
    );
    expect(
      within(aboutMoshe).getByRole("link", { name: /Read Reviews on TripAdvisor/i }),
    ).toBeInTheDocument();
    const homepageContact = document.getElementById("contact")!;
    expect(homepageContact).toBeInTheDocument();
    expect(homepageContact.querySelector('[data-photo-role="contact-portrait"]')).toBeNull();
    expect(homepageContact.querySelector('[data-testid="contact-reviews-row"]')).toBeNull();
    expect(
      homepageContact.querySelector(
        '[data-testid="contact-tripadvisor-reviews"] a[href*="tripadvisor"]',
      ),
    ).toBeNull();
    expect(
      within(homepageContact).getByRole("form", { name: "Homepage contact message" }),
    ).toBeInTheDocument();

    expect(
      screen.queryByRole("heading", { name: /Airport Transfers & Private Drivers/i }),
    ).not.toBeInTheDocument();
  });
});
