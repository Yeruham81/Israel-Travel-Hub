import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createClarity, CLARITY_PROJECT_ID } from "@/lib/clarity";
import { ALL_CATEGORIES, NECESSARY_ONLY, saveCookieConsent } from "@/lib/cookie-consent";

const origin = "https://www.israel-taxi.com";
const config = { origin, indexable: true };
const fake = () =>
  ({ document, localStorage, location: { origin, hostname: "www.israel-taxi.com" } }) as Window;

beforeEach(() => localStorage.clear());
afterEach(() => {
  document.getElementById("ith-clarity")?.remove();
  localStorage.clear();
});

it("blocks previews, unknown consent, essential-only and legacy analytics grants", () => {
  const win = fake();
  const tracker = createClarity(win, config, vi.fn());
  tracker.refreshChoice();
  saveCookieConsent(NECESSARY_ONLY, true);
  tracker.refreshChoice();
  saveCookieConsent(ALL_CATEGORIES);
  tracker.refreshChoice();
  expect(document.getElementById("ith-clarity")).toBeNull();
  saveCookieConsent(ALL_CATEGORIES, true);
  createClarity(win, { ...config, indexable: false }).refreshChoice();
  expect(document.getElementById("ith-clarity")).toBeNull();
});

it("loads once on fresh permission, denies advertising and reloads on withdrawal", () => {
  const win = fake();
  const reload = vi.fn();
  const tracker = createClarity(win, config, reload);
  saveCookieConsent(ALL_CATEGORIES, true);
  tracker.refreshChoice();
  tracker.refreshChoice();
  expect(document.querySelectorAll("#ith-clarity")).toHaveLength(1);
  expect((document.getElementById("ith-clarity") as HTMLScriptElement).src).toBe(
    `https://www.clarity.ms/tag/${CLARITY_PROJECT_ID}`,
  );
  const browser = win as Window & { clarity: { q: unknown[][] } };
  expect(browser.clarity.q).toEqual([
    ["consentv2", { ad_Storage: "denied", analytics_Storage: "granted" }],
  ]);
  saveCookieConsent(NECESSARY_ONLY, true);
  tracker.refreshChoice();
  expect(browser.clarity.q.at(-1)).toEqual([
    "consentv2",
    { ad_Storage: "denied", analytics_Storage: "denied" },
  ]);
  expect(document.getElementById("ith-clarity")).toBeNull();
  expect(reload).toHaveBeenCalledTimes(1);
});
