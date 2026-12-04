import type { CookieCategories, CookieConsent } from "@/lib/cookie-consent";
import { PRODUCTION_CANONICAL_ORIGIN, SITE_CONFIG } from "@/lib/site";

export const CONSENT_POLICY_VERSION = "2026-12-v1";
export type ConsentAction = "accept_all" | "essential_only" | "custom";
type ConsentEventType = "initial" | "renewal" | "change" | "withdrawal";
const categoryKeys = ["analytics", "external", "marketing", "advertising"] as const;

export function consentReceipt(
  eventId: string,
  categories: CookieCategories,
  action: ConsentAction,
  previous: CookieConsent | null,
  expired: boolean,
  pathname: string,
) {
  const revokedMask = categoryKeys.reduce(
    (mask, key, index) =>
      previous?.categories[key] === true && !categories[key] ? mask | (1 << index) : mask,
    0,
  );
  const changed = categoryKeys.some((key) => previous?.categories[key] !== categories[key]);
  const eventType: ConsentEventType = previous
    ? revokedMask
      ? "withdrawal"
      : changed
        ? "change"
        : "renewal"
    : expired
      ? "renewal"
      : "initial";
  return {
    eventId,
    policyVersion: CONSENT_POLICY_VERSION,
    categories: {
      analytics: categories.analytics,
      external: categories.external,
      marketing: categories.marketing,
      advertising: categories.advertising,
    },
    action,
    eventType,
    revokedMask,
    ...(pathname.length <= 500 && /^\/(?:[a-z0-9-]+\/)*[a-z0-9-]*$/.test(pathname)
      ? { sourcePath: pathname }
      : {}),
  };
}

export function consentLedgerEnabled(
  flag: string | undefined,
  origin: string,
  indexable: boolean,
): boolean {
  return flag === "true" && origin === PRODUCTION_CANONICAL_ORIGIN && indexable;
}

/** Explicit-choice receipts only. No tracking ID, persistent retry queue, or external provider. */
export async function sendConsentReceipt(
  receipt: ReturnType<typeof consentReceipt>,
  fetcher: typeof fetch = fetch,
  pause: () => Promise<void> = () => new Promise((resolve) => setTimeout(resolve, 1500)),
): Promise<void> {
  const body = JSON.stringify(receipt);
  for (let attempt = 0; attempt < 2; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    try {
      const response = await fetcher("/admin/consent.php", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body,
        credentials: "omit",
        cache: "no-store",
        redirect: "error",
        keepalive: true,
        referrerPolicy: "origin",
        signal: controller.signal,
      });
      if (response.status < 500) return;
    } catch {
      // The visitor's locally saved choice is authoritative even if recording fails.
    } finally {
      clearTimeout(timer);
    }
    if (attempt === 0) await pause();
  }
}

export function recordConsentChoice(
  categories: CookieCategories,
  action: ConsentAction,
  previous: CookieConsent | null,
  expired: boolean,
): void {
  if (
    typeof window === "undefined" ||
    !consentLedgerEnabled(
      import.meta.env["VITE_CONSENT_LEDGER_ENABLED"],
      window.location.origin,
      SITE_CONFIG.indexable,
    )
  )
    return;
  try {
    const receipt = consentReceipt(
      window.crypto.randomUUID(),
      categories,
      action,
      previous,
      expired,
      window.location.pathname,
    );
    void sendConsentReceipt(receipt).catch(() => {
      // Optional delivery cannot interrupt browsing or consent enforcement.
    });
  } catch {
    // No insecure UUID fallback; skip the receipt if browser APIs are unavailable.
  }
}
