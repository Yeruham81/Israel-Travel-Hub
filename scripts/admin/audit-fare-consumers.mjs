import fs from "node:fs";
import { execFileSync } from "node:child_process";
import { readFares } from "./apply-approved-fares.mjs";

const registry = fs.readFileSync("admin-app/private/src/airport-fares.json", "utf8");
const amounts = [...new Set(readFares(registry).values())];
const digits = amounts
  .flatMap((amount) => [String(amount), amount.toLocaleString("en-US")])
  .join("|");
const literal = new RegExp(
  "(?:₪|ILS\\s*|NIS\\s*)\\s*(?:" +
    digits +
    ")(?![\\d.,])|\\b(?:" +
    digits +
    ")\\s*(?:ILS|NIS|₪)\\b",
  "i",
);
const source =
  /airportTransferRates|getAirportRouteGuide|airportDestinationCards|airport-fares\.json|published_starting_rate/;
const files = execFileSync("git", ["ls-files", "-z", "src", "public", "scripts", "admin-app"])
  .toString()
  .split("\0")
  .filter((name) => /\.(?:tsx?|jsx?|mjs|php|html|json|md)$/.test(name));
let consumers = 0;
let candidates = 0;
for (const name of files) {
  const stat = fs.statSync(name);
  if (stat.size > 2_000_000) continue;
  const lines = fs.readFileSync(name, "utf8").split("\n");
  for (const [index, line] of lines.entries()) {
    if (source.test(line)) {
      console.log("CONSUMER " + name + ":" + (index + 1) + " " + line.trim().slice(0, 220));
      consumers++;
    }
    if (literal.test(line)) {
      console.log("CANDIDATE " + name + ":" + (index + 1) + " " + line.trim().slice(0, 220));
      candidates++;
    }
  }
}
console.log(
  "Fare inventory: " + consumers + " consumer references; " + candidates + " literal candidates.",
);
console.log(
  "Candidates require semantic review; public transit, meter tariffs and test fixtures may coincide.",
);
