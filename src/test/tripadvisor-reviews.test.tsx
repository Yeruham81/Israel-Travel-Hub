import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { tripadvisorProfileUrl, tripadvisorReviews } from "@/data/homeReviews";
import { TripadvisorReviewCarousel } from "@/components/TripadvisorReviewCarousel";

describe("Tripadvisor review authenticity and uniform cards", () => {
  it("keeps all ten supplied reviews with original titles, dates and full text", () => {
    expect(tripadvisorReviews.map((review) => review.author)).toEqual([
      "Kaye L",
      "Marc",
      "Lilach T",
      "Yaniv B",
      "david",
      "Janet",
      "Wendy S",
      "Moroszka",
      "613Visit",
      "X2550CNjohn",
    ]);
    expect(tripadvisorReviews.map((review) => review.period)).toEqual([
      "Aug 2025",
      "Aug 2024",
      "Jul 2025",
      "May 2025",
      "Apr 2025",
      "May 2025",
      "May 2025",
      "Apr 2019",
      "Jan 2019",
      "Mar 2018",
    ]);
    expect(new Set(tripadvisorReviews.map((review) => review.avatarColor)).size).toBe(10);
    for (const review of tripadvisorReviews) {
      expect(review).not.toHaveProperty("summary");
      expect(review.rating).toBe(5);
      expect(review.title.length).toBeGreaterThan(0);
      expect(review.body.split(/\s+/).length).toBeGreaterThan(20);
    }
    expect(tripadvisorReviews[0].body).toContain("I can recommend him highly.");
    expect(tripadvisorReviews[7].body).toContain("drived well");
    expect(tripadvisorReviews[9].body).toContain("superb chauffer");
    expect(tripadvisorReviews[9].body).toContain("\n\nPlease note");
    expect(tripadvisorReviews[9].body.endsWith("Moshe Barak was brilliant.")).toBe(true);
  });

  it("renders authentic blockquotes in equally stretching carousel cards with source links", () => {
    const markup = renderToString(<TripadvisorReviewCarousel />);
    const doc = new DOMParser().parseFromString(markup, "text/html");
    const cards = doc.querySelectorAll('[data-testid="tripadvisor-review-cards"] article');
    expect(cards).toHaveLength(3);
    for (const [i, card] of [...cards].entries()) {
      expect(card.className).toContain("h-full");
      expect(card.classList.contains("bg-accent/40")).toBe(true);
      expect(card.classList.contains("bg-background")).toBe(false);
      const quote = card.querySelector("blockquote");
      expect(quote).not.toBeNull();
      expect(quote?.getAttribute("cite")).toBe(tripadvisorProfileUrl);
      expect(quote?.textContent).toBe(tripadvisorReviews[i]!.body);
      expect(quote?.querySelector("p")?.classList.contains("line-clamp-6")).toBe(true);
      expect(card.querySelector("h3")?.textContent).toBe(tripadvisorReviews[i]!.title);
      expect(card.querySelector("a")?.textContent).toContain("Read more on TripAdvisor");
      expect(card.querySelector("a")?.getAttribute("href")).toBe(tripadvisorProfileUrl);
      expect(card.textContent).not.toMatch(
        /frequent business traveler|appreciated many years|David enjoyed/i,
      );
    }
  });
});
