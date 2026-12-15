import { originalPrimaryHeadingText } from "@/lib/primary-heading-case";
import { useCallback, useRef, useState } from "react";
import {
  knownDeliveryErrorCode,
  quoteRequestEndpoint,
  type DeliveryErrorCode,
  type QuoteRequest,
  type QuoteRequestPayload,
} from "@/lib/quote-request";
import { trackAcceptedEnquiry } from "@/lib/analytics";
import { getTurnstileToken, TurnstileVerificationError } from "@/lib/turnstile";

type SubmissionResult = {
  state: "idle" | "sending" | "sent" | "unavailable" | "failed";
  requestId?: string;
  error?: string;
  deliveryCode?: DeliveryErrorCode;
  httpStatus?: number;
};

/** Only an explicit, valid form submit transmits enquiry fields. Never retry automatically. */
export function useQuoteSubmission() {
  const [result, setResult] = useState<SubmissionResult>({ state: "idle" });
  const [website, setWebsite] = useState("");
  const sending = useRef(false);
  const turnstileContainer = useRef<HTMLDivElement>(null);
  const attempt = useRef<{ fingerprint: string; requestId: string; accepted: boolean } | null>(
    null,
  );

  const reset = useCallback(() => {
    if (!sending.current) setResult({ state: "idle" });
  }, []);

  async function submit(request: QuoteRequest) {
    if (sending.current) return;
    const heading = document.querySelector("main h1")?.textContent;
    const sourceTitle =
      (heading ? originalPrimaryHeadingText(heading) : document.title)
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 300) || undefined;
    const snapshot = { sourcePath: window.location.pathname, sourceTitle, website, request };
    const fingerprint = JSON.stringify(snapshot);
    if (attempt.current?.fingerprint === fingerprint && attempt.current.accepted) {
      setResult({ state: "sent", requestId: attempt.current.requestId });
      return;
    }
    sending.current = true;
    setResult({ state: "sending" });
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      // Retrying unchanged details reuses the same reference, including after an ambiguous timeout.
      if (attempt.current?.fingerprint !== fingerprint)
        attempt.current = { fingerprint, requestId: crypto.randomUUID(), accepted: false };
      const requestId = attempt.current!.requestId;
      const token = await getTurnstileToken(turnstileContainer.current);
      const payload: QuoteRequestPayload = { requestId, ...snapshot };
      timer = setTimeout(() => controller.abort(), 45_000);
      const response = await fetch(quoteRequestEndpoint, {
        method: "POST",
        credentials: "same-origin",
        cache: "no-store",
        signal: controller.signal,
        headers: {
          "Content-Type": "application/json",
          ...(token ? { "X-ITH-Turnstile-Token": token } : {}),
        },
        body: JSON.stringify(payload),
      });
      if (response.status === 503 || response.status === 429) {
        setResult({
          state: "unavailable",
          requestId,
          error:
            response.status === 429
              ? "Too many messages have been submitted. Please try again later."
              : "Message sending is temporarily unavailable. Please try again later.",
        });
        return;
      }
      if (response.status === 422) {
        setResult({
          state: "failed",
          requestId,
          error: "Security verification is required. Please try sending the form again.",
        });
        return;
      }
      if (response.status === 400) {
        setResult({
          state: "failed",
          requestId,
          error: "Please check your contact and request details, then send again.",
        });
        return;
      }
      if (response.status === 403 || response.status === 404) {
        setResult({
          state: "failed",
          requestId,
          httpStatus: response.status,
          deliveryCode: response.status === 403 ? "HTTP_403" : "HTTP_404",
          error:
            response.status === 403
              ? "This page could not validate your submission. Please refresh the page and try again."
              : "The message service could not be found. Please refresh the page or contact me.",
        });
        return;
      }
      let body: { accepted?: boolean; requestId?: string; deliveryCode?: unknown };
      try {
        body = (await response.json()) as typeof body;
      } catch {
        setResult({
          state: "failed",
          requestId,
          httpStatus: response.status,
          deliveryCode: response.ok ? "BAD_RESPONSE" : "HTTP_ERROR",
          error:
            "The message service returned an unexpected response. Email delivery could not be confirmed.",
        });
        return;
      }
      if (!response.ok || body?.accepted !== true || body.requestId !== requestId) {
        setResult({
          state: "failed",
          requestId,
          httpStatus: response.status,
          deliveryCode:
            knownDeliveryErrorCode(body?.deliveryCode) ??
            (response.ok ? "BAD_RESPONSE" : "HTTP_ERROR"),
          error:
            "Email delivery could not be confirmed. Please contact me before sending the same message again.",
        });
        return;
      }
      attempt.current!.accepted = true;
      trackAcceptedEnquiry(request.kind, requestId);
      setResult({ state: "sent", requestId });
    } catch (error) {
      if (error instanceof TurnstileVerificationError) {
        setResult({ state: "failed", error: error.message });
        return;
      }
      setResult({
        state: "failed",
        ...(attempt.current ? { requestId: attempt.current.requestId } : {}),
        deliveryCode: controller.signal.aborted ? "REQUEST_TIMEOUT" : "REQUEST_NETWORK",
        error:
          "Email delivery could not be confirmed. Please contact me before sending the same message again.",
      });
    } finally {
      if (timer !== undefined) clearTimeout(timer);
      sending.current = false;
    }
  }

  return {
    result,
    turnstileContainer,
    website,
    setWebsite,
    submit,
    reset,
    isSending: result.state === "sending",
    isSent: result.state === "sent",
  };
}

export type QuoteSubmission = ReturnType<typeof useQuoteSubmission>;
