import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Analytics } from "@/components/Analytics";
import { ALL_CATEGORIES, getCookieConsent, NECESSARY_ONLY } from "@/lib/cookie-consent";
import { recordConsentChoice } from "@/lib/consent-ledger";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children }: { children: React.ReactNode }) => <a href="/privacy-policy/">{children}</a>,
  useRouterState: () => "/",
}));
vi.mock("@/lib/analytics", () => ({
  refreshAnalyticsChoice: vi.fn(),
  trackPageView: vi.fn(),
}));
vi.mock("@/lib/consent-ledger", () => ({
  recordConsentChoice: vi.fn(),
}));

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
});
afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe("explicit banner actions", () => {
  it("records refusals only after the local choice is saved; mount and manage do not report", () => {
    vi.mocked(recordConsentChoice).mockImplementation(() => {
      expect(getCookieConsent()?.categories).toEqual(NECESSARY_ONLY);
    });
    render(<Analytics />);
    expect(recordConsentChoice).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Manage preferences" }));
    expect(recordConsentChoice).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Accept essential" }));
    expect(recordConsentChoice).toHaveBeenCalledExactlyOnceWith(
      NECESSARY_ONLY,
      "essential_only",
      null,
      false,
    );
    cleanup();
    render(<Analytics />);
    expect(recordConsentChoice).toHaveBeenCalledTimes(1);
  });

  it("records a later explicit change, but not opening or cancelling settings", () => {
    vi.mocked(recordConsentChoice).mockImplementation(() => {});
    render(<Analytics />);
    fireEvent.click(screen.getByRole("button", { name: "Accept all" }));
    expect(recordConsentChoice).toHaveBeenCalledExactlyOnceWith(
      ALL_CATEGORIES,
      "accept_all",
      null,
      false,
    );
    act(() => window.dispatchEvent(new Event("ith:cookie-settings")));
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(recordConsentChoice).toHaveBeenCalledTimes(1);
    act(() => window.dispatchEvent(new Event("ith:cookie-settings")));
    fireEvent.click(screen.getByRole("checkbox", { name: /Analytics/ }));
    fireEvent.click(screen.getByRole("button", { name: "Save preferences" }));
    expect(recordConsentChoice).toHaveBeenCalledTimes(2);
    expect(recordConsentChoice).toHaveBeenLastCalledWith(
      { ...ALL_CATEGORIES, analytics: false },
      "custom",
      expect.objectContaining({ categories: ALL_CATEGORIES }),
      false,
    );
    expect(getCookieConsent()?.categories.analytics).toBe(false);
  });
});
