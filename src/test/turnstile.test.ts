import { afterEach, describe, expect, it, vi } from "vitest";
import { getTurnstileToken, warmTurnstile } from "@/lib/turnstile";

afterEach(() => {
  vi.unstubAllGlobals();
  delete window.turnstile;
});

describe("optional Turnstile", () => {
  it("does not load Cloudflare or generate a token while disabled", async () => {
    const fetch = vi
      .fn()
      .mockImplementation(() => Promise.resolve(Response.json({ turnstile: { enabled: false } })));
    vi.stubGlobal("fetch", fetch);
    await warmTurnstile();
    expect(await getTurnstileToken(document.createElement("div"))).toBeUndefined();
    expect(document.querySelector('script[src*="challenges.cloudflare.com"]')).toBeNull();
    expect(fetch.mock.calls.every((call) => call[1].method === "GET")).toBe(true);
  });

  it("generates a new token on submit, not during warmup, and removes the widget", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockImplementation(() =>
          Promise.resolve(
            Response.json({ turnstile: { enabled: true, siteKey: "test-site-key" } }),
          ),
        ),
    );
    let callback: (token: string) => void = () => {};
    const render = vi.fn((_container, options) => {
      callback = options.callback;
      return "widget";
    });
    const execute = vi.fn(() => callback("test-token"));
    const remove = vi.fn();
    window.turnstile = { render, execute, remove };
    await warmTurnstile();
    expect(render).not.toHaveBeenCalled();
    expect(await getTurnstileToken(document.createElement("div"))).toBe("test-token");
    expect(render).toHaveBeenCalledWith(
      expect.any(HTMLElement),
      expect.objectContaining({
        execution: "execute",
        appearance: "interaction-only",
        action: "quote",
      }),
    );
    expect(execute).toHaveBeenCalledWith("widget");
    expect(remove).toHaveBeenCalledWith("widget");
  });

  it("blocks submission if enabled without a usable public key", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockImplementation(() => Promise.resolve(Response.json({ turnstile: { enabled: true } }))),
    );
    await expect(getTurnstileToken(document.createElement("div"))).rejects.toThrow(
      "Security verification is temporarily unavailable",
    );
  });
});
