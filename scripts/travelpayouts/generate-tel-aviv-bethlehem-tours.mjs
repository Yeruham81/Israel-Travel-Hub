/**
 * Generate independently traceable Bethlehem tour deep links for the
 * Tel Aviv-to-Bethlehem guide, using the existing protected Travelpayouts token.
 * Writes candidates for review; never edits published affiliate links.
 */
import { mkdir, writeFile } from "node:fs/promises";

const pageId = "tel-aviv-to-bethlehem";
const projectId = 406243;
const partnerId = 622032;
const allTargets = [
  {
    id: "tlv-bethlehem-day-viator",
    url: "https://www.viator.com/tours/Tel-Aviv/Bethlehem-and-Jerusalem-Day-Tour-from-Tel-Aviv/d920-6540P98",
    sub_id: "tlv_bethlehem_day_viator",
  },
  {
    id: "tlv-bethlehem-nativity-gyg",
    url: "https://www.getyourguide.com/bethlehem-l13226/bethlehem-full-day-tour-t615538/",
    sub_id: "tlv_bethlehem_nativity_gyg",
  },
  {
    id: "tlv-bethlehem-private-viator",
    url: "https://www.viator.com/tours/Jerusalem/Bethlehem-Half-Day-Private-Tour-Free-Hotel-Pick-up-and-Drop-Off-from-Tel-Aviv/d921-115730P7",
    sub_id: "tlv_bethlehem_private_viator",
  },
  {
    id: "tlv-bethlehem-jerusalem-gyg",
    url: "https://www.getyourguide.com/tel-aviv-l487/jerusalem-and-bethlehem-full-day-trip-from-tel-aviv-t22202/",
    sub_id: "tlv_bethlehem_jerusalem_gyg",
  },
  {
    id: "tlv-bethlehem-jericho-viator",
    url: "https://www.viator.com/tours/Tel-Aviv/Bethlehem-and-Jericho-Day-Trip-from-Tel-Aviv/d920-5209TEL214",
    sub_id: "tlv_bethlehem_jericho_viator",
  },
  {
    id: "tlv-bethlehem-deadsea-tourist-israel-viator",
    url: "https://www.viator.com/tours/Tel-Aviv/Jerusalem-Dead-Sea-and-Bethlehem-from-Tel-Aviv/d920-26254P11",
    sub_id: "tlv_bethlehem_deadsea_touristisrael_viator",
  },
  {
    id: "tlv-bethlehem-search-viator",
    url: "https://www.viator.com/Tel-Aviv/Bethlehem/day-trips-d920-d22419",
    sub_id: "tlv_bethlehem_search_viator",
  },
  {
    id: "tlv-bethlehem-search-gyg",
    url: "https://www.getyourguide.com/s/?q=Bethlehem%20from%20Tel%20Aviv",
    sub_id: "tlv_bethlehem_search_gyg",
  },
];
const targets = process.argv.includes("--revision")
  ? allTargets.filter(
      (target) => target.id.includes("-search-") || target.id.includes("tourist-israel"),
    )
  : allTargets;
const unique = new Set();
for (const item of targets) {
  const url = new URL(item.url);
  if (
    url.protocol !== "https:" ||
    !["www.viator.com", "www.getyourguide.com"].includes(url.hostname)
  )
    throw new Error("Unsupported provider URL");
  if (
    !/^tlv_bethlehem_(day|nativity|private|jerusalem|jericho|deadsea_touristisrael|search)_(viator|gyg)$/.test(
      item.sub_id,
    )
  )
    throw new Error("Invalid SubID");
  if (unique.has(item.id) || unique.has(item.sub_id) || unique.has(item.url))
    throw new Error("Duplicate affiliate target");
  [item.id, item.sub_id, item.url].forEach((value) => unique.add(value));
}
if (process.argv.includes("--validate")) {
  console.log("Validated " + targets.length + " booking URLs for " + pageId);
  process.exit(0);
}
const token = process.env.TRAVELPAYOUTS_API_TOKEN;
if (!token) throw new Error("Missing protected Travelpayouts token");

const response = await fetch("https://api.travelpayouts.com/links/v1/create", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    Accept: "application/json",
    "X-Access-Token": token,
  },
  body: JSON.stringify({
    trs: projectId,
    marker: partnerId,
    shorten: true,
    links: targets.map(({ url, sub_id }) => ({ url, sub_id })),
  }),
  signal: AbortSignal.timeout(25000),
  redirect: "error",
});
if (!response.ok) throw new Error("Travelpayouts API HTTP " + response.status);
const payload = await response.json();
const returned = payload?.result?.links;
if (payload?.code !== "success" || !Array.isArray(returned) || returned.length !== targets.length)
  throw new Error("Unexpected API payload");
const results = targets.map((item, index) => {
  const matched = returned.find((x) => x.url === item.url);
  const result = matched || returned[index];
  const raw = result?.partner_url;
  let parsed;
  try {
    if (typeof raw === "string") parsed = new URL(raw);
  } catch {}
  // Return only safe diagnostic fields; never print credentials, response bodies or headers.
  console.log(
    item.id,
    "code:",
    result?.code,
    "exact URL match:",
    Boolean(matched),
    "link host:",
    parsed?.hostname || "none",
  );
  const valid =
    Boolean(matched) &&
    result?.code === "success" &&
    parsed?.protocol === "https:" &&
    !parsed.username &&
    !parsed.password &&
    (parsed.hostname.endsWith(".tpm.li") ||
      parsed.hostname.endsWith(".tpk.lv") ||
      parsed.hostname.endsWith(".tp.st") ||
      parsed.hostname === "tp.st" ||
      parsed.hostname === "tp.media");
  return {
    ...item,
    status: valid ? "generated_pending_review" : "failed",
    partner_url: valid ? parsed.toString() : null,
    message: valid ? undefined : "No valid matching affiliate link returned",
  };
});
await mkdir("artifacts", { recursive: true });
await writeFile(
  "artifacts/travelpayouts-tel-aviv-bethlehem-tours.json",
  JSON.stringify(
    { pageId, projectId, partnerId, generatedAt: new Date().toISOString(), results },
    null,
    2,
  ) + "\n",
);
for (const item of results)
  console.log(item.status + " " + item.id + " " + (item.partner_url || item.message));
console.log(
  "Verified-format candidates: " +
    results.filter((x) => x.partner_url).length +
    "/" +
    results.length,
);
if (results.some((x) => !x.partner_url)) process.exitCode = 1;
