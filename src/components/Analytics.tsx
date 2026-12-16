import { Link, useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { refreshAnalyticsChoice, trackPageView } from "@/lib/analytics";
import { clarityEligible, refreshClarityChoice } from "@/lib/clarity";
import { useCookieConsent } from "@/hooks/use-cookie-consent";
import { recordConsentChoice, type ConsentAction } from "@/lib/consent-ledger";
import {
  ALL_CATEGORIES,
  NECESSARY_ONLY,
  COOKIE_CATEGORIES,
  COOKIE_SETTINGS_EVENT,
  getCookieConsent,
  hasExpiredCookieChoice,
  openCookieSettings,
  saveCookieConsent,
  type CookieCategories,
} from "@/lib/cookie-consent";

/** One navigation owner for GA4; the global preference applies to every optional provider. */
export function Analytics() {
  const path = useRouterState({
    select: (state) => state.resolvedLocation?.pathname ?? state.location.pathname,
  });
  const consent = useCookieConsent();
  const [ready, setReady] = useState(false);
  const [opened, setOpened] = useState(false);
  const [customize, setCustomize] = useState(false);
  const [selection, setSelection] = useState<CookieCategories>({ ...NECESSARY_ONLY });

  useEffect(() => {
    setReady(true);
    const show = () => {
      setSelection({ ...(getCookieConsent()?.categories ?? NECESSARY_ONLY) });
      setCustomize(true);
      setOpened(true);
    };
    window.addEventListener(COOKIE_SETTINGS_EVENT, show);
    if (window.location.hash === "#cookie-settings") show();
    return () => window.removeEventListener(COOKIE_SETTINGS_EVENT, show);
  }, []);

  useEffect(() => {
    refreshAnalyticsChoice();
    trackPageView(path, document.title);
    refreshClarityChoice();
  }, [path, consent]);

  function choose(categories: CookieCategories, action: ConsentAction) {
    const previous = getCookieConsent();
    const expired = !previous && hasExpiredCookieChoice();
    saveCookieConsent(categories, true);
    recordConsentChoice(categories, action, previous, expired);
    setOpened(false);
    setCustomize(false);
  }
  const needsClarityNotice =
    clarityEligible() && consent?.categories.analytics === true && !consent.clarityNotice;
  if (!ready || (consent && !opened && !needsClarityNotice)) return null;
  const buttonClass =
    "min-h-11 rounded-lg border border-primary bg-card px-3 py-2.5 text-sm font-semibold text-primary hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-2";
  const acceptAllClass =
    "col-span-2 min-h-14 rounded-lg border border-primary bg-primary px-4 py-3.5 text-base font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2";
  return (
    <section
      role="dialog"
      aria-labelledby="cookie-preferences-title"
      aria-describedby="cookie-preferences-description"
      className="fixed bottom-3 left-1/2 z-[80] max-h-[85dvh] w-[calc(100vw-1.5rem)] max-w-[32rem] -translate-x-1/2 overflow-y-auto rounded-2xl border-2 border-primary bg-card p-5 text-card-foreground shadow-xl"
    >
      <h2 id="cookie-preferences-title" className="text-lg font-semibold">
        Cookie settings
      </h2>
      <p id="cookie-preferences-description" className="mt-2 text-sm leading-relaxed">
        This website uses cookies and similar technologies to improve your browsing experience,
        analyze traffic (including masked session recordings and heatmaps with Microsoft Clarity)
        and enable optional features.{" "}
        <Link
          to="/privacy-policy/"
          hash="analytics-advertising"
          className="font-semibold text-primary underline"
        >
          Privacy policy
        </Link>
      </p>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => choose(ALL_CATEGORIES, "accept_all")}
          className={acceptAllClass}
        >
          Accept all
        </button>
        <button
          type="button"
          onClick={() => choose(NECESSARY_ONLY, "essential_only")}
          className={buttonClass}
        >
          Accept essential
        </button>
        <button
          type="button"
          aria-expanded={customize}
          aria-controls="cookie-categories"
          onClick={() => {
            setSelection({ ...(consent?.categories ?? NECESSARY_ONLY) });
            setCustomize(true);
          }}
          className={buttonClass}
        >
          Manage preferences
        </button>
      </div>
      {customize && (
        <div id="cookie-categories" className="mt-4 space-y-3 border-t pt-4">
          <div className="rounded-lg border p-3 text-sm">
            <p className="font-semibold">
              Essential <span className="font-normal text-muted-foreground">(always active)</span>
            </p>
            <p className="mt-1 text-muted-foreground">
              Essential for website functionality, security and saving your preferences.
            </p>
          </div>
          {COOKIE_CATEGORIES.map((category) => (
            <label
              key={category.id}
              className="flex cursor-pointer items-start gap-3 rounded-lg border p-3 text-sm"
            >
              <input
                type="checkbox"
                className="mt-1 h-4 w-4 shrink-0 accent-primary"
                checked={selection[category.id]}
                onChange={(event) =>
                  setSelection((current) => ({ ...current, [category.id]: event.target.checked }))
                }
              />
              <span>
                <span className="block font-semibold">{category.title}</span>
                <span className="mt-1 block text-muted-foreground">{category.description}</span>
              </span>
            </label>
          ))}
          <button
            type="button"
            onClick={() => choose(selection, "custom")}
            className={buttonClass + " w-full"}
          >
            Save preferences
          </button>
        </div>
      )}
      {opened && consent && (
        <button type="button" onClick={() => setOpened(false)} className="mt-3 text-sm underline">
          Cancel
        </button>
      )}
    </section>
  );
}

export function AnalyticsPreferencesLink() {
  return (
    <li>
      <button
        type="button"
        onClick={openCookieSettings}
        className="underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-4"
      >
        Cookie settings
      </button>
    </li>
  );
}
