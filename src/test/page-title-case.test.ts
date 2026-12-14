import { describe, expect, it } from "vitest";
import { pageTitleCase } from "@/lib/page-title-case";

describe("visible English page titles", () => {
  it.each([
    ["Travel guides & practical tips", "Travel Guides & Practical Tips"],
    [
      "How to get from Ben Gurion Airport to Jerusalem",
      "How to Get from Ben Gurion Airport to Jerusalem",
    ],
    ["Where to stay in Israel", "Where to Stay in Israel"],
    [
      "Best eSIM for Israel: prices, providers & my picks",
      "Best eSIM for Israel: Prices, Providers & My Picks",
    ],
    ["Israel in 3 days: a first-time itinerary", "Israel in 3 Days: A First-Time Itinerary"],
    [
      "Tel Aviv & Jaffa: Wi-Fi, iPhone and GPS tips",
      "Tel Aviv & Jaffa: Wi-Fi, iPhone and GPS Tips",
    ],
    ["Things to Do in Eilat", "Things to Do in Eilat"],
    ["Let me help you discover Israel", "Let Me Help You Discover Israel"],
    [
      "Israel's calendar of events: a practical guide for visitors",
      "Israel's Calendar of Events: A Practical Guide for Visitors",
    ],
    ["getting around Israel", "Getting Around Israel"],
    ["public transportation options", "Public Transportation Options"],
    ["estimated taxi fares", "Estimated Taxi Fares"],
    ["tours & day trips", "Tours & Day Trips"],
    ["plan your visit", "Plan Your Visit"],
    ["404", "404"],
  ])("formats %s", (original, expected) => {
    expect(pageTitleCase(original)).toBe(expected);
    expect(pageTitleCase(expected)).toBe(expected);
  });
  it("does not alter non-text React children or empty values", () => {
    const child = { type: "strong", props: { children: "Mixed case" } };
    expect(pageTitleCase(child)).toBe(child);
    expect(pageTitleCase(null)).toBeNull();
    expect(pageTitleCase(undefined)).toBeUndefined();
  });
});
