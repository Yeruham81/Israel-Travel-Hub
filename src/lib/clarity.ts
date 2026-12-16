import { getCookieConsent, readStoredConsent } from "@/lib/cookie-consent";
import { PRODUCTION_CANONICAL_ORIGIN, SITE_CONFIG } from "@/lib/site";

export const CLARITY_PROJECT_ID = "ztq3d2z28z";
const SCRIPT_ID = "ith-clarity";
type Clarity = ((...args: unknown[]) => void) & { q?: unknown[][] };
type ClarityWindow = Window & { clarity?: Clarity };
type LaunchConfig = { origin: string; indexable: boolean };

export function createClarity(
  win: Window,
  config: LaunchConfig,
  reload = () => win.location.reload(),
) {
  const browser = win as ClarityWindow;
  const eligible =
    config.indexable &&
    config.origin === PRODUCTION_CANONICAL_ORIGIN &&
    win.location.origin === PRODUCTION_CANONICAL_ORIGIN;
  let initialized = false;
  let revoked = false;

  function signal(granted: boolean) {
    browser.clarity?.("consentv2", {
      ad_Storage: "denied",
      analytics_Storage: granted ? "granted" : "denied",
    });
  }

  function refreshChoice() {
    if (!eligible || revoked) return;
    let consent = null;
    try {
      consent =
        win === globalThis.window ? getCookieConsent() : readStoredConsent(win.localStorage);
    } catch {
      // No storage access means no permission.
    }
    const granted = consent?.categories.analytics === true && consent.clarityNotice === true;
    if (granted && !initialized) {
      if (win.document.getElementById(SCRIPT_ID)) return;
      const queue: Clarity = (...args) => (queue.q ??= []).push(args);
      browser.clarity = queue;
      signal(true);
      const script = win.document.createElement("script");
      script.id = SCRIPT_ID;
      script.async = true;
      script.src = `https://www.clarity.ms/tag/${CLARITY_PROJECT_ID}`;
      initialized = true;
      win.document.head.appendChild(script);
    } else if (!granted && initialized) {
      revoked = true;
      // Denial alone permits limited cookieless recording. Reload to unload the runtime.
      try {
        signal(false);
      } finally {
        win.document.getElementById(SCRIPT_ID)?.remove();
        for (const name of ["_clck", "_clsk"]) {
          for (const domain of ["", win.location.hostname, ".israel-taxi.com"]) {
            win.document.cookie =
              name + "=; Max-Age=0; Path=/; SameSite=Lax" + (domain ? "; Domain=" + domain : "");
          }
        }
        reload();
      }
    }
  }

  return { eligible, refreshChoice };
}

let controller: ReturnType<typeof createClarity> | undefined;
function client() {
  if (typeof window === "undefined") return null;
  return (controller ??= createClarity(window, SITE_CONFIG));
}
export const clarityEligible = () => client()?.eligible ?? false;
export function refreshClarityChoice() {
  try {
    client()?.refreshChoice();
  } catch {
    // Optional measurement must not interrupt the website.
  }
}
