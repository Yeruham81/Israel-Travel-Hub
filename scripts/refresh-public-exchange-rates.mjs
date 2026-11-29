// Public reference rates, refreshed in GitHub Actions without rebuilding or
// republishing the website. Never store credentials or customer data here.
import { readFile, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { setTimeout as sleep } from "node:timers/promises";

export const officialUrl = "https://www.boi.org.il/PublicApi/GetExchangeRates?asXml=false";
export const mirrorUrl = "https://www.israel-taxi.com/api/exchange-rates/";
const target = "public/data/boi-exchange-rates.json";
const maxAgeMs = 7 * 24 * 60 * 60 * 1000;
const toleranceMs = 5 * 60 * 1000;

async function fetchJson(url, fetchImpl) {
  const response = await fetchImpl(url, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(15000),
    redirect: "error",
    cache: "no-store",
  });
  if (!response.ok) {
    const error = new Error(`FX source returned HTTP ${response.status}`);
    error.retryable = response.status === 408 || response.status === 429 || response.status >= 500;
    const header = response.headers.get("retry-after");
    if (header) {
      const seconds = Number(header);
      error.retryAfterMs = Number.isFinite(seconds)
        ? Math.max(0, seconds * 1000)
        : Math.max(0, Date.parse(header) - Date.now());
    }
    throw error;
  }
  const body = await response.text();
  if (body.length > 65536) throw new Error("Oversized FX response");
  return JSON.parse(body);
}

function validateRates(rates, now) {
  const { publishedAt, checkedAt, ilsPerUnit } = rates ?? {};
  if (typeof publishedAt !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(publishedAt))
    throw new Error("Invalid FX publication date");
  const published = Date.parse(`${publishedAt}T00:00:00Z`);
  if (
    !Number.isFinite(published) ||
    new Date(published).toISOString().slice(0, 10) !== publishedAt ||
    now.getTime() - published > maxAgeMs ||
    published > now.getTime() + toleranceMs
  )
    throw new Error("Published FX rates are stale or dated in the future");
  const checked = Date.parse(checkedAt);
  if (!Number.isFinite(checked) || checked < published || checked > now.getTime() + toleranceMs)
    throw new Error("Invalid FX verification timestamp");
  if (
    !ilsPerUnit ||
    ["USD", "EUR"].some(
      (key) =>
        typeof ilsPerUnit[key] !== "number" ||
        !Number.isFinite(ilsPerUnit[key]) ||
        ilsPerUnit[key] <= 0 ||
        ilsPerUnit[key] >= 1000,
    )
  )
    throw new Error("Invalid USD/EUR FX amounts");
  return { publishedAt, checkedAt, ilsPerUnit: { USD: ilsPerUnit.USD, EUR: ilsPerUnit.EUR } };
}

function parseOfficial(body, now) {
  if (!Array.isArray(body?.exchangeRates)) throw new Error("Invalid Bank of Israel payload");
  const observations = ["USD", "EUR"].map((currency) => {
    const matches = body.exchangeRates.filter(
      (row) => row && typeof row === "object" && row.key === currency,
    );
    if (matches.length !== 1) throw new Error(`Missing or duplicate ${currency} observation`);
    const row = matches[0];
    if (
      row.unit !== 1 ||
      typeof row.currentExchangeRate !== "number" ||
      typeof row.lastUpdate !== "string" ||
      !Number.isFinite(Date.parse(row.lastUpdate))
    )
      throw new Error(`Invalid ${currency} observation`);
    return { date: row.lastUpdate.slice(0, 10), value: row.currentExchangeRate };
  });
  if (observations[0].date !== observations[1].date)
    throw new Error("USD and EUR publication dates disagree");
  return validateRates(
    {
      publishedAt: observations[0].date,
      checkedAt: now.toISOString(),
      ilsPerUnit: { USD: observations[0].value, EUR: observations[1].value },
    },
    now,
  );
}

function parseMirror(body, now) {
  if (body?.rates?.sourceId !== "fx-bank-of-israel" || !["fresh", "cached"].includes(body.status))
    throw new Error("Hostinger did not return verified Bank of Israel rates");
  return validateRates(body.rates, now);
}

function describeError(error) {
  const code = error?.cause?.code ?? error?.code;
  return code ? `${String(error)} (${code})` : String(error);
}

async function readSource(label, url, parse, { fetchImpl, pause, logger, now }) {
  const delays = [2000, 5000];
  for (let attempt = 0; attempt <= delays.length; attempt++) {
    let body;
    try {
      body = await fetchJson(url, fetchImpl);
    } catch (error) {
      logger.warn(`${label} attempt ${attempt + 1}/3 failed: ${describeError(error)}`);
      const networkFailure =
        error instanceof TypeError || ["TimeoutError", "AbortError"].includes(error?.name);
      if (
        attempt === delays.length ||
        !(error.retryable ?? networkFailure) ||
        (error.retryAfterMs ?? 0) > 30000
      )
        throw error;
      await pause(Math.max(delays[attempt], error.retryAfterMs || 0));
      continue;
    }
    try {
      const rates = parse(body, now);
      logger.log(`${label}: validated publication ${rates.publishedAt}`);
      return rates;
    } catch (error) {
      logger.warn(`${label}: rejected payload: ${describeError(error)}`);
      throw error;
    }
  }
  throw new Error("Unexpected FX retry state");
}

export async function resolveRates({
  fetchImpl = fetch,
  pause = sleep,
  logger = console,
  now = new Date(),
  mirrorOnly = false,
} = {}) {
  const options = { fetchImpl, pause, logger, now };
  if (!mirrorOnly) {
    try {
      const rates = await readSource("Bank of Israel", officialUrl, parseOfficial, options);
      return { rates, status: "fresh" };
    } catch (error) {
      logger.warn(`Bank of Israel unavailable: ${describeError(error)}; trying Hostinger`);
    }
  }
  try {
    let status;
    const rates = await readSource(
      "Hostinger production FX",
      mirrorUrl,
      (body, time) => {
        const result = parseMirror(body, time);
        status = body.status;
        return result;
      },
      options,
    );
    return { rates, status };
  } catch (error) {
    throw new Error(`No verified FX source available: ${describeError(error)}`, { cause: error });
  }
}

export function nextSnapshot(previous, current) {
  const { rates, status } = current;
  if (previous?.rates?.publishedAt && rates.publishedAt < previous.rates.publishedAt)
    throw new Error("Refusing to overwrite a newer publication");
  if (
    previous?.rates?.publishedAt === rates.publishedAt &&
    previous.rates.ilsPerUnit?.USD === rates.ilsPerUnit.USD &&
    previous.rates.ilsPerUnit?.EUR === rates.ilsPerUnit.EUR
  )
    return null;
  return { rates: { sourceId: "fx-bank-of-israel", ...rates }, status };
}

async function main() {
  const mirrorOnly = process.argv.includes("--verify-mirror");
  const dryRun = mirrorOnly || process.argv.includes("--dry-run");
  const current = await resolveRates({ mirrorOnly });
  const previous = JSON.parse(await readFile(target, "utf8"));
  const output = nextSnapshot(previous, current);
  if (dryRun) {
    console.log("Read-only verification successful; no files changed.");
  } else if (!output) {
    console.log(`Bank of Israel publication ${current.rates.publishedAt} unchanged`);
  } else {
    await writeFile(target, JSON.stringify(output, null, 2) + "\n");
    console.log(`Published updated Bank of Israel reference rates: ${current.rates.publishedAt}`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main();
}
