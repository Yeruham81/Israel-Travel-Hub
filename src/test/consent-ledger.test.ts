import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ALL_CATEGORIES,
  COOKIE_CONSENT_KEY,
  NECESSARY_ONLY,
  getCookieConsent,
  hasExpiredCookieChoice,
  type CookieConsent,
} from "@/lib/cookie-consent";
import { consentLedgerEnabled, consentReceipt, sendConsentReceipt } from "@/lib/consent-ledger";

const id = "12345678-1234-4234-8234-123456789012";
const origin = "https://www.israel-taxi.com";
const previous: CookieConsent = {
  version: 2,
  categories: { ...ALL_CATEGORIES },
  expiresAt: Date.now() + 10000,
};

afterEach(() => {
  window.localStorage.clear();
  vi.restoreAllMocks();
});

describe("consent receipts", () => {
  it("requires an explicit enabled production configuration", () => {
    expect(consentLedgerEnabled(undefined, origin, true)).toBe(false);
    expect(consentLedgerEnabled("false", origin, true)).toBe(false);
    expect(consentLedgerEnabled("true", "https://preview.example", true)).toBe(false);
    expect(consentLedgerEnabled("true", origin, false)).toBe(false);
    expect(consentLedgerEnabled("true", origin, true)).toBe(true);
  });

  it("records only a limited explicit choice with independent action and category fields", () => {
    expect(consentReceipt(id, NECESSARY_ONLY, "essential_only", null, false, "/")).toEqual({
      eventId: id,
      policyVersion: "2026-12-v1",
      categories: NECESSARY_ONLY,
      action: "essential_only",
      eventType: "initial",
      revokedMask: 0,
      sourcePath: "/",
    });
    expect(
      consentReceipt(id, ALL_CATEGORIES, "custom", null, false, "/travel-blog/example/").action,
    ).toBe("custom");
  });

  it("distinguishes changes, explicit renewals and withdrawals", () => {
    const partial = { ...ALL_CATEGORIES, analytics: false, marketing: false };
    expect(consentReceipt(id, partial, "custom", previous, false, "/")).toMatchObject({
      eventType: "withdrawal",
      revokedMask: 5,
    });
    expect(
      consentReceipt(id, NECESSARY_ONLY, "essential_only", previous, false, "/").revokedMask,
    ).toBe(15);
    expect(
      consentReceipt(
        id,
        ALL_CATEGORIES,
        "accept_all",
        { ...previous, categories: partial },
        false,
        "/",
      ),
    ).toMatchObject({ eventType: "change", revokedMask: 0 });
    expect(consentReceipt(id, ALL_CATEGORIES, "accept_all", previous, false, "/").eventType).toBe(
      "renewal",
    );
    expect(consentReceipt(id, NECESSARY_ONLY, "essential_only", null, true, "/").eventType).toBe(
      "renewal",
    );
  });

  it("recognises expired valid preferences without granting permission", () => {
    window.localStorage.setItem(
      COOKIE_CONSENT_KEY,
      JSON.stringify({ ...previous, expiresAt: Date.now() - 1000 }),
    );
    expect(hasExpiredCookieChoice()).toBe(true);
    expect(getCookieConsent()).toBeNull();
    window.localStorage.setItem(COOKIE_CONSENT_KEY, '{"expiresAt":1}');
    expect(hasExpiredCookieChoice()).toBe(false);
  });

  it("omits unsafe source paths", () => {
    for (const path of ["/?email=secret", "/foo#fragment", "/%40", "//example/", "/foo\nbar"]) {
      expect(consentReceipt(id, NECESSARY_ONLY, "custom", null, false, path)).not.toHaveProperty(
        "sourcePath",
      );
    }
  });

  it("retries transient failure once with identical receipt and no cookies", async () => {
    const receipt = consentReceipt(id, NECESSARY_ONLY, "essential_only", null, false, "/");
    const fetcher = vi.fn<typeof fetch>();
    fetcher.mockResolvedValueOnce(new Response(null, { status: 503 }));
    fetcher.mockResolvedValueOnce(new Response(null, { status: 202 }));
    const pause = vi.fn(async () => {});
    await sendConsentReceipt(receipt, fetcher, pause);
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(pause).toHaveBeenCalledTimes(1);
    for (const [url, options] of fetcher.mock.calls) {
      expect(url).toBe("/admin/consent.php");
      expect(options).toMatchObject({
        method: "POST",
        credentials: "omit",
        referrerPolicy: "origin",
        cache: "no-store",
        redirect: "error",
        keepalive: true,
        body: JSON.stringify(receipt),
      });
    }
  });

  it("does not retry rate limits or invalid requests", async () => {
    const receipt = consentReceipt(id, NECESSARY_ONLY, "essential_only", null, false, "/");
    for (const status of [400, 403, 409, 429]) {
      const fetcher = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status }));
      await sendConsentReceipt(receipt, fetcher, async () => {});
      expect(fetcher).toHaveBeenCalledTimes(1);
    }
  });

  it("does not propagate persistent delivery failures", async () => {
    const receipt = consentReceipt(id, NECESSARY_ONLY, "essential_only", null, false, "/");
    const fetcher = vi.fn<typeof fetch>().mockRejectedValue(new Error("offline"));
    await expect(sendConsentReceipt(receipt, fetcher, async () => {})).resolves.toBeUndefined();
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
});
