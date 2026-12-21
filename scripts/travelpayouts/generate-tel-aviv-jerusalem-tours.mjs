/** Generate exact Tel Aviv–Jerusalem product and search link candidates for editorial review. */
import { mkdir, writeFile } from "node:fs/promises";

const pageId = "tel-aviv-to-jerusalem";
const projectId = 406243;
const partnerId = 622032;
const targets = [
  {
    id: "tlv-jerusalem-old-city-gyg",
    url: "https://www.getyourguide.com/tel-aviv-l487/jerusalem-guided-day-tour-from-tel-aviv-t148005/",
    sub_id: "tlv_jerusalem_old_city_gyg",
  },
  {
    id: "tlv-jerusalem-mount-zion-viator",
    url: "https://www.viator.com/tours/Tel-Aviv/Jerusalem-Old-City-and-Mount-Zion-from-Tel-Aviv/d920-5209P124",
    sub_id: "tlv_jerusalem_mount_zion_viator",
  },
  {
    id: "tlv-jerusalem-private-viator",
    url: "https://www.viator.com/tours/Tel-Aviv/Jerusalem-Small-Group-Tour-from-Tel-Aviv/d920-13386P1",
    sub_id: "tlv_jerusalem_private_viator",
  },
  {
    id: "tlv-jerusalem-search-viator",
    url: "https://www.viator.com/searchResults/all?text=Jerusalem%20from%20Tel%20Aviv",
    sub_id: "tlv_jerusalem_search_viator",
  },
  {
    id: "tlv-jerusalem-search-gyg",
    url: "https://www.getyourguide.com/s/?q=Jerusalem%20from%20Tel%20Aviv",
    sub_id: "tlv_jerusalem_search_gyg",
  },
];
const unique = new Set();
for (const item of targets) {
  const url = new URL(item.url);
  if (
    url.protocol !== "https:" ||
    !["www.viator.com", "www.getyourguide.com"].includes(url.hostname)
  )
    throw new Error("Unsupported provider URL");
  if (!/^tlv_jerusalem_(old_city|mount_zion|private|search)_(viator|gyg)$/.test(item.sub_id))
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
  "artifacts/travelpayouts-tel-aviv-jerusalem-tours.json",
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
