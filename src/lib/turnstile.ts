import { quoteRequestEndpoint } from "@/lib/quote-request";

type WidgetOptions = {
  sitekey: string;
  action: string;
  execution: "execute";
  appearance: "interaction-only";
  size: "flexible";
  "response-field": false;
  callback: (token: string) => void;
  "error-callback": () => void;
  "expired-callback": () => void;
  "timeout-callback": () => void;
};

type TurnstileApi = {
  render: (container: HTMLElement, options: WidgetOptions) => string;
  execute: (id: string) => void;
  remove: (id: string) => void;
};

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

export class TurnstileVerificationError extends Error {}

type TurnstileStatus = { enabled: boolean; siteKey?: string };
let scriptPromise: Promise<TurnstileApi> | undefined;

async function readStatus(): Promise<TurnstileStatus> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const response = await fetch(quoteRequestEndpoint, {
      method: "GET",
      credentials: "same-origin",
      cache: "no-store",
      signal: controller.signal,
    });
    if (response.ok) {
      const status = (await response.json())?.turnstile;
      if (status?.enabled === true) {
        return typeof status.siteKey === "string"
          ? { enabled: true, siteKey: status.siteKey }
          : { enabled: true };
      }
    }
  } catch {
    // The POST handler remains authoritative, including when status is unavailable.
  } finally {
    clearTimeout(timeout);
  }
  return { enabled: false };
}

function loadScript(): Promise<TurnstileApi> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (scriptPromise) return scriptPromise;
  scriptPromise = new Promise<TurnstileApi>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    script.async = true;
    const timer = setTimeout(fail, 12_000);
    function fail() {
      clearTimeout(timer);
      script.remove();
      scriptPromise = undefined;
      reject(new TurnstileVerificationError("Security verification is temporarily unavailable."));
    }
    script.onerror = fail;
    script.onload = () => {
      clearTimeout(timer);
      if (window.turnstile) resolve(window.turnstile);
      else fail();
    };
    document.head.appendChild(script);
  });
  return scriptPromise;
}

/** Called only once a visitor approaches or interacts with a form. */
export async function warmTurnstile() {
  const status = await readStatus();
  if (status.enabled && status.siteKey) {
    try {
      await loadScript();
    } catch {
      // The user can retry at submit time.
    }
  }
}

/** Always recheck runtime settings; generate a fresh single-use token only on submit. */
export async function getTurnstileToken(container: HTMLElement | null) {
  const status = await readStatus();
  if (!status.enabled) return undefined;
  const siteKey = status.siteKey;
  if (!siteKey || !container)
    throw new TurnstileVerificationError("Security verification is temporarily unavailable.");
  const api = await loadScript();
  return new Promise<string>((resolve, reject) => {
    let id: string | undefined;
    let settled = false;
    const timer = setTimeout(fail, 90_000);
    function finish(token?: string) {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (id !== undefined) {
        try {
          api.remove(id);
        } catch {
          // Removing a failed widget is best-effort; never reuse the token.
        }
      }
      if (token) resolve(token);
      else
        reject(new TurnstileVerificationError("Security verification failed. Please try again."));
    }
    function fail() {
      finish();
    }
    try {
      id = api.render(container, {
        sitekey: siteKey,
        action: "quote",
        execution: "execute",
        appearance: "interaction-only",
        size: "flexible",
        "response-field": false,
        callback: finish,
        "error-callback": fail,
        "expired-callback": fail,
        "timeout-callback": fail,
      });
      api.execute(id);
    } catch {
      fail();
    }
  });
}
