/** Status checks never contain enquiry data; only the explicit POST delivers a message. */
export function quotePostCalls<T extends readonly unknown[]>(calls: readonly T[]): T[] {
  return calls.filter((call) => (call[1] as RequestInit | undefined)?.method === "POST");
}

export function mockQuoteSuccess(_url: RequestInfo | URL, options?: RequestInit) {
  if (options?.method === "GET")
    return Promise.resolve(Response.json({ available: true, turnstile: { enabled: false } }));
  if (options?.method !== "POST") throw new Error("Unexpected quote request method");
  const body = JSON.parse(String(options.body));
  return Promise.resolve(Response.json({ accepted: true, requestId: body.requestId }));
}
