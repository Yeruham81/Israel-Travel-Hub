// Round-robin cold Chrome runs, using one fixed local origin and compressed assets.
import fs from "node:fs";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";

const require = createRequire("/tmp/stage5d1-fixed-tools/package.json");
const { launch } = await import(pathToFileURL(require.resolve("chrome-launcher")).href);
const { default: lighthouse } = await import(pathToFileURL(require.resolve("lighthouse")).href);
const { default: desktop } = await import(
  pathToFileURL("/tmp/stage5d1-fixed-tools/node_modules/lighthouse/core/config/desktop-config.js")
    .href
);
const out = "stage5d1-fixed-report";
const policies = ["lazy", "eager", "high", "three"];
const url = "https://www.israel-taxi.com/travel-blog/";
function requests() {
  return (
    fs.readFileSync("/tmp/stage5d1-fixed-server.log", "utf8").match(/"GET \/travel-blog\/ HTTP/g) ??
    []
  ).length;
}
for (const [method, rounds] of [
  ["simulate", 3],
  ["desktop", 3],
  ["devtools", 1],
]) {
  for (let round = 1; round <= rounds; round++) {
    const offset = (round - 1) % policies.length;
    for (const policy of [...policies.slice(offset), ...policies.slice(0, offset)]) {
      fs.writeFileSync("/tmp/stage5d1-fixed-builds/active", policy);
      const before = requests();
      const chrome = await launch({
        chromeFlags: [
          "--headless",
          "--no-sandbox",
          "--disable-dev-shm-usage",
          "--ignore-certificate-errors",
          "--no-proxy-server",
          "--host-resolver-rules=MAP www.israel-taxi.com 127.0.0.1:8443, MAP * ~NOTFOUND, EXCLUDE localhost",
        ],
      });
      try {
        const result = await lighthouse(
          url,
          {
            port: chrome.port,
            output: "json",
            logLevel: "error",
            onlyCategories: ["performance", "accessibility"],
            maxWaitForLoad: 45000,
            throttlingMethod: method === "devtools" ? "devtools" : "simulate",
          },
          method === "desktop" ? desktop : undefined,
        );
        const a = result.lhr;
        const u = a.audits;
        const net = u["network-requests"].details.items;
        if (
          a.runtimeError ||
          requests() <= before ||
          !net.some((n) => n.url === url && n.resourceType === "Document" && n.statusCode === 200)
        )
          throw Error("Unverified local document");
        const failed = net.filter(
          (n) => n.url.startsWith("https://www.israel-taxi.com/") && n.statusCode >= 400,
        );
        if (failed.length) throw Error("Failed local requests: " + JSON.stringify(failed));
        const rows = net.filter((n) => n.resourceType === "Image");
        const phase =
          u["lcp-breakdown-insight"]?.details?.items?.find((x) => x.type === "table")?.items ?? [];
        const node = u["largest-contentful-paint-element"]?.details?.items?.find(
          (x) => x.type === "table",
        )?.items?.[0]?.node;
        const row = {
          policy,
          method,
          round,
          score: Math.round(a.categories.performance.score * 100),
          accessibility: Math.round(a.categories.accessibility.score * 100),
          lcp: u["largest-contentful-paint"].numericValue,
          fcp: u["first-contentful-paint"].numericValue,
          si: u["speed-index"].numericValue,
          cls: u["cumulative-layout-shift"].numericValue,
          tbt: u["total-blocking-time"].numericValue,
          bytes: u["total-byte-weight"].numericValue,
          imageBytes: rows.reduce((s, n) => s + (n.transferSize ?? 0), 0),
          node: node?.snippet ?? null,
          phase,
          images: rows.map((n) => ({ url: n.url, bytes: n.transferSize, priority: n.priority })),
          version: a.lighthouseVersion,
          settings: a.configSettings.throttling,
          screen: a.configSettings.screenEmulation,
          benchmark: a.environment.benchmarkIndex,
        };
        fs.writeFileSync(
          out + "/" + policy + "-" + method + "-" + round + ".json",
          JSON.stringify(a),
        );
        fs.appendFileSync(out + "/measurements.jsonl", JSON.stringify(row) + "\n");
        console.log("FIXED_MEASUREMENT", JSON.stringify({ ...row, images: undefined }));
      } finally {
        await chrome.kill();
      }
    }
  }
}
