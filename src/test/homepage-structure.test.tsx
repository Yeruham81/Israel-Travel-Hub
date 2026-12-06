import { describe, expect, it } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, vi } from "vitest";
import { HomeTestimonials } from "@/components/HomeTestimonials";
import { serviceDomains, allNavGroups } from "@/data/nav";
import { accommodationDestinationCards } from "@/routes/index";
import {
  customerTestimonials,
  tripadvisorReviews,
  tripadvisorProfileUrl,
  tripadvisorSnapshot,
} from "@/data/homeReviews";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("homepage navigation and review sources", () => {
  it("sends all six homepage accommodation cards to their accommodation city pages", () => {
    expect(accommodationDestinationCards.map((card) => card.to)).toEqual([
      "/accommodation/jerusalem/",
      "/accommodation/tel-aviv/",
      "/accommodation/tiberias/",
      "/accommodation/dead-sea/",
      "/accommodation/haifa/",
      "/accommodation/eilat/",
    ]);
    expect(
      accommodationDestinationCards.every((card) => !String(card.to).startsWith("/travel-blog/")),
    ).toBe(true);
  });
  it("keeps six ordered primary entries and rental only in the sidebar", () => {
    expect(serviceDomains.map((x) => x.label)).toEqual([
      "Airport transfers",
      "Tours & day trips",
      "Shore excursions",
      "Accommodation",
      "Attractions",
      "Travel guides",
    ]);
    expect(serviceDomains.map((x) => x.to)).not.toContain("/car-rental/");
    expect(serviceDomains.map((x) => x.to)).not.toContain("/tickets/");
    const sidebar = allNavGroups.flatMap((group) => group.items.filter((item) => "to" in item));
    expect(sidebar.some((x) => "to" in x && x.to === "/car-rental/")).toBe(true);
    expect(sidebar.some((x) => "to" in x && x.to === "/accommodation/eilat/")).toBe(true);
    expect(sidebar.flatMap((x) => ("to" in x ? [x.to] : []))).not.toContain("/tickets/");
  });
  it("keeps all supplied reviews and links to Tripadvisor", () => {
    expect(tripadvisorReviews).toHaveLength(10);
    expect(tripadvisorReviews.filter((review) => "summary" in review)).toHaveLength(0);
    expect(new Set(tripadvisorReviews.map((review) => review.author)).size).toBe(10);
    expect(customerTestimonials).toHaveLength(4);
    expect(
      customerTestimonials.every((review) => review.photo.includes("/assets/testimonials/")),
    ).toBe(true);
    expect(new Set(customerTestimonials.map((review) => review.photo)).size).toBe(4);
    expect(tripadvisorSnapshot).toMatchObject({ rating: 5, reviewCount: 11 });
    expect(tripadvisorProfileUrl).toMatch(/^https:\/\/www\.tripadvisor\.com\//);
  });
  it("shows three Tripadvisor cards with compact dot-only navigation and stops rotation after selection", () => {
    vi.useFakeTimers();
    render(<HomeTestimonials />);
    const cards = screen.getByTestId("tripadvisor-review-cards");
    expect(cards.querySelectorAll("article")).toHaveLength(3);
    expect(cards).toHaveTextContent("Kaye L");
    expect(cards).toHaveTextContent("Lilach T");
    expect(cards).toHaveTextContent("Marc");
    expect(screen.getByRole("heading", { name: "What Travelers Say" })).toBeInTheDocument();

    const reviewSection = screen
      .getByRole("heading", { name: "What Travelers Say" })
      .closest("section")!;
    expect(reviewSection.querySelector(".bg-navy")).toBeNull();
    const allReviews = within(reviewSection).getByRole("link", {
      name: "Read all TripAdvisor reviews",
    });
    expect(allReviews).toHaveAttribute("href", tripadvisorProfileUrl);
    expect(allReviews).toHaveClass("bg-[#34E0A1]");
    expect(allReviews.querySelector('img[src="/images/tripadvisor-owl-black.svg"]')).not.toBeNull();
    const controls = screen.getByRole("group", { name: "Choose a TripAdvisor review" });
    expect(within(controls).getAllByRole("button")).toHaveLength(tripadvisorReviews.length);
    expect(controls).toHaveClass("flex-wrap");
    expect(
      screen.queryByRole("button", {
        name: /Previous Tripadvisor reviews|Next Tripadvisor reviews|Pause Tripadvisor reviews|Play Tripadvisor reviews/,
      }),
    ).not.toBeInTheDocument();

    act(() => vi.advanceTimersByTime(6000));
    expect(cards).toHaveTextContent("Yaniv B");
    expect(cards).not.toHaveTextContent("Kaye L");

    for (const review of tripadvisorReviews) {
      const reviewDot = within(controls).getByRole("button", {
        name: "Show TripAdvisor review from " + review.author,
      });
      fireEvent.click(reviewDot);
      const card = cards.querySelector("article")!;
      const avatar = within(card).getByTestId("tripadvisor-review-avatar");
      expect(avatar).toHaveTextContent(review.author.slice(0, 1).toUpperCase());
      expect(avatar).toHaveStyle({ backgroundColor: review.avatarColor });
      expect(avatar).toHaveClass("rounded-full", "text-white");
      expect(card.querySelector("h3")?.textContent).toBe(review.title);
      expect(card.querySelector("blockquote")?.textContent).toBe(review.body);
      expect(card.querySelector("a")?.textContent).toContain("Read more on TripAdvisor");
      const rating = within(card).getByRole("img", { name: "5 out of 5 rating" });
      expect(rating).toHaveAttribute("data-testid", "tripadvisor-rating-circles");
      expect(rating.children).toHaveLength(5);
    }
    const dot = screen.getByRole("button", { name: "Show TripAdvisor review from Marc" });
    fireEvent.click(dot);
    expect(dot).toHaveAttribute("aria-pressed", "true");
    expect(cards).toHaveTextContent("Marc");
    act(() => vi.advanceTimersByTime(18000));
    expect(cards).toHaveTextContent("Marc");
    expect(dot).toHaveAttribute("aria-pressed", "true");
  });

  it("shows compact, dot-only personal testimonials with the correct photograph for each client", () => {
    render(<HomeTestimonials />);
    const personal = screen
      .getByRole("heading", { name: "Personal Messages from Past Clients" })
      .closest("section")!;
    const tripadvisor = screen
      .getByRole("heading", { name: "What Travelers Say" })
      .closest("section")!;
    expect(personal).toHaveClass("mt-8", "sm:mt-10");
    expect(personal.firstElementChild).toHaveClass("rounded-2xl", "bg-card", "shadow-sm");
    expect(tripadvisor.firstElementChild).toHaveClass("rounded-2xl", "bg-card", "shadow-sm");
    expect(personal.querySelector(".bg-secondary\\/30")).toBeNull();
    expect(screen.queryByRole("button", { name: "Previous testimonial" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Next testimonial" })).not.toBeInTheDocument();

    const controls = within(personal).getByRole("group", { name: "Choose testimonial" });
    const dots = within(controls).getAllByRole("button");
    expect(dots).toHaveLength(customerTestimonials.length);
    for (const client of customerTestimonials) {
      const dot = within(controls).getByRole("button", {
        name: "Show testimonial from " + client.author,
      });
      fireEvent.click(dot);
      expect(dot).toHaveAttribute("aria-pressed", "true");
      const carousel = screen.getByTestId("original-testimonial-carousel");
      expect(carousel).toHaveClass("gap-4", "p-4", "bg-background");
      const photo = carousel.querySelector("img");
      expect(photo).toHaveAttribute("src", client.photo);
      expect(photo).toHaveAttribute(
        "alt",
        "Photo featured alongside the testimonial from " + client.author,
      );
      expect(photo).toHaveClass("max-w-[160px]");
      expect(carousel.querySelector("blockquote")).toHaveClass(
        "text-[0.9375rem]",
        "leading-relaxed",
      );
      expect(carousel).toHaveTextContent(client.author);
      expect(carousel).toHaveTextContent(client.quote);
    }
    fireEvent.click(
      within(controls).getByRole("button", {
        name: "Show testimonial from " + customerTestimonials[0]!.author,
      }),
    );
    expect(
      screen.getByTestId("original-testimonial-carousel").querySelector("img"),
    ).toHaveAttribute("src", customerTestimonials[0]!.photo);
  });
});
