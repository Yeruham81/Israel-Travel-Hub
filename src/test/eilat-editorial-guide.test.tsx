import "@/test/consent-fixture";
import type { AnchorHTMLAttributes, ReactNode } from "react";
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import {
  EilatHotelEditorialGuide,
  eilatEditorialGroups,
} from "@/components/EilatHotelEditorialGuide";
import { eilatHotelData } from "@/data/eilatHotelData";
import { eilatCategoryGuides } from "@/data/eilatCategoryGuides";
import { hotelBooking } from "@/components/StayGuideParts";
import { hotelAffiliateUrl } from "@/lib/hotel-affiliate";

vi.mock("@tanstack/react-router", async () => {
  const actual =
    await vi.importActual<typeof import("@tanstack/react-router")>("@tanstack/react-router");
  return {
    ...actual,
    Link: ({
      to,
      children,
      ...props
    }: AnchorHTMLAttributes<HTMLAnchorElement> & { to: string; children?: ReactNode }) => (
      <a href={to} {...props}>
        {children}
      </a>
    ),
  };
});

afterEach(cleanup);

it("compares all 15 properties once and links to the destination and category guides", () => {
  const ids = eilatEditorialGroups.flatMap((group) => group.hotelIds);
  expect(ids).toHaveLength(15);
  expect(new Set(ids)).toEqual(new Set(eilatHotelData.map((hotel) => hotel.id)));
  const { container } = render(<EilatHotelEditorialGuide />);
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
    "Best Hotels in Eilat: Where to Stay",
  );
  const hero = screen.getByTestId("guide-hero-media");
  const mobileSource = hero.querySelector("picture source");
  expect(mobileSource).toHaveAttribute("media", "(max-width: 480px)");
  expect(mobileSource).toHaveAttribute("sizes", "calc(100vw - 34px)");
  expect(mobileSource?.getAttribute("srcset")).toContain("755w");
  expect(mobileSource?.getAttribute("srcset")).toContain("320w");
  expect(mobileSource?.getAttribute("srcset")).toContain("marina-overview-mobile-v2-");
  expect(within(hero).getByRole("img")).toHaveAttribute("fetchpriority", "high");
  expect(screen.getAllByTestId("stay-comparison-row")).toHaveLength(15);
  expect(screen.getAllByTestId("eilat-category-card")).toHaveLength(5);
  expect(screen.getAllByTestId("hotel-location-link")).toHaveLength(15);
  expect(screen.getByRole("columnheader", { name: "Best for" })).toBeInTheDocument();
  expect(container).not.toHaveTextContent(
    /Enter dates on|confirm the location|Use the filter above/,
  );
  expect(container).not.toHaveTextContent(
    "I compare hotels by location, travel style and facilities",
  );
  const browseLinks = screen.getAllByTestId("hotel-browse-link");
  expect(browseLinks).toHaveLength(4);
  expect(browseLinks.map((link) => link.textContent)).toEqual([
    expect.stringContaining("Browse more luxury hotels"),
    expect.stringContaining("Browse more family hotels"),
    expect.stringContaining("Browse more all-inclusive hotels"),
    expect.stringContaining("Browse more Eilat hotels"),
  ]);
  for (const grid of screen.getAllByTestId("eilat-editorial-hotel-grid")) {
    expect(grid).toHaveClass("min-[360px]:grid-cols-2", "lg:grid-cols-3");
  }
  for (const code of ["31LkIQxw", "iNDr49tN", "oy6uGbFW"]) {
    expect(
      container.querySelector(`a[href^="https://expedia.tpk.lv/${code}?"]`),
    ).toBeInTheDocument();
  }
  const cards = screen.getAllByTestId("hotel-recommendation");
  expect(cards.map((card) => card.id)).toEqual(ids.map((id) => "hotel-" + id));
  expect(
    new Set(cards.map((card) => within(card).getByTestId("hotel-illustration").getAttribute("src")))
      .size,
  ).toBe(15);
  for (const card of cards) {
    const id = card.id.replace(/^hotel-/, "");
    const booking = hotelBooking(id)!;
    expect(within(card).getByTestId("hotel-location-link")).toHaveAttribute(
      "href",
      expect.stringContaining("https://www.google.com/maps/search/"),
    );
    expect(card).toHaveTextContent("Beach access:");
    expect(card).toHaveTextContent("Check before booking:");
    const link = within(card).getByRole("link", { name: new RegExp(booking.ctaLabel) });
    expect(link).toHaveTextContent("Check rooms & rates");
    expect(link).toHaveClass("bg-primary/5");
    expect(link.getAttribute("rel")).toContain("sponsored");
    expect(new URL(link.getAttribute("href")!).hostname).toBe("expedia.tpk.lv");
    expect(link).toHaveAttribute(
      "href",
      hotelAffiliateUrl(booking, "guide-best-hotels-in-eilat", id),
    );
  }
  expect(container.querySelector('a[href="/accommodation/eilat/"]')).toBeInTheDocument();
  for (const category of eilatCategoryGuides) {
    expect(container.querySelector('a[href="' + category.path + '"]')).toBeInTheDocument();
  }
  const credits = screen.getByTestId("page-photo-credits");
  expect(credits).toHaveTextContent("Tiia Monto");
  expect(credits).toHaveTextContent("Yonatan Dodin");
  expect(credits).toHaveTextContent("PikiWiki Israel");
});
