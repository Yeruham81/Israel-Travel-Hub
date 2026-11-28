import assert from "node:assert/strict";
import { existsSync, statSync } from "node:fs";
import { join } from "node:path";
import { createSchemaIdentityAudit } from "./schema-identity-audit.mjs";

const types = (node) => [node?.["@type"]].flat().filter(Boolean);
const hasType = (node, type) => types(node).includes(type);
const nonempty = (value) => typeof value === "string" && value.trim().length > 0;

const destinationGuides = new Set([
  "/attractions/",
  "/travel-blog/jerusalem-travel-guide/",
  "/travel-blog/attractions-in-tel-aviv/",
  "/travel-blog/beaches-in-tel-aviv/",
  "/travel-blog/museums-in-tel-aviv/",
  "/travel-blog/museums-in-haifa/",
  "/travel-blog/museums-in-jerusalem/",
  "/travel-blog/churches-in-jerusalem/",
  "/travel-blog/shopping-in-jerusalem/",
  "/travel-blog/dead-sea-attractions/",
  "/travel-blog/baptism-in-the-jordan-river/",
  "/travel-blog/top-10-things-to-do-in-israel/",
  "/travel-blog/where-to-stay-in-jerusalem/",
  "/travel-blog/where-to-stay-in-tel-aviv/",
  "/travel-blog/best-hotels-in-haifa/",
  "/travel-blog/best-hotels-in-tiberias/",
  "/travel-blog/best-dead-sea-hotels/",
  "/travel-blog/israel-itinerary-3-days/",
  "/travel-blog/israel-itinerary-5-days/",
  "/travel-blog/israel-itinerary-7-days/",
  "/travel-blog/israel-itinerary-10-days/",
  "/travel-blog/jerusalem-to-the-dead-sea/",
  "/travel-blog/jerusalem-to-bethlehem/",
  "/travel-blog/getting-around-israel/",
  "/travel-blog/getting-around-tel-aviv/",
  "/travel-blog/israel-travel-tips/",
  "/travel-blog/what-to-eat-in-israel/",
  "/travel-blog/israel-tours-for-seniors/",
  "/travel-blog/christian-tours-in-israel/",
  "/accommodation/",
  "/shore-excursions/",
  "/shore-excursions/ashdod/",
  "/shore-excursions/haifa/",
]);

const destinationOnly = new Set([
  "/attractions/dead-sea/",
  "/attractions/eilat/",
  "/attractions/haifa/",
  "/attractions/sea-of-galilee/",
]);

/** Inspect the actual deployed JSON-LD, not just source templates. */
export function verifyStructuredData({ root, origin, paths, structuredNodes }) {
  const issues = [];
  const identity = createSchemaIdentityAudit(origin, paths);
  const collections = new Set();
  const taxiPages = new Set();
  const destinations = new Set();
  const mappedAttractions = new Set();
  const itineraryPages = new Set();
  let articles = 0;
  let attractions = 0;
  const organizationId = origin + "/#organization";
  const authorId = origin + "/about-me/#moshe-barak";
  const websiteId = origin + "/#website";
  const require = (condition, route, message) => {
    if (!condition) issues.push(route + ": " + message);
  };

  function verifyImage(value, route) {
    for (const image of [value].flat()) {
      const source = typeof image === "string" ? image : image?.url || image?.contentUrl;
      if (!nonempty(source)) {
        require(false, route, "empty image URL");
        continue;
      }
      let url;
      try {
        url = new URL(source);
      } catch {
        require(false, route, "invalid image URL");
        continue;
      }
      require(url.protocol === "https:", route, "image URL is not HTTPS");
      if (url.origin === origin) {
        const file = join(root, decodeURIComponent(url.pathname).slice(1));
        const present = existsSync(file) && statSync(file).isFile();
        require(present, route, "missing image " + url.pathname);
      }
    }
  }

  function visit(value, route) {
    if (Array.isArray(value)) {
      for (const child of value) visit(child, route);
      return;
    }
    if (!value || typeof value !== "object") return;
    const id = value["@id"];
    identity.visit(value, route);
    if (value.image !== undefined) verifyImage(value.image, route);
    if (hasType(value, "ImageObject") && value.url) verifyImage(value.url, route);
    for (const field of ["dateModified", "datePublished", "dateCreated"]) {
      if (value[field] !== undefined) {
        const date = value[field];
        const valid = typeof date === "string" && !Number.isNaN(Date.parse(date));
        require(valid, route, "invalid " + field);
      }
    }
    if (value.datePublished && value.dateModified) {
      require(Date.parse(value.datePublished) <=
        Date.parse(value.dateModified), route, "datePublished follows dateModified");
    }
    if (hasType(value, "TouristDestination")) {
      destinations.add(route);
      require(nonempty(value.name), route, "destination missing name");
      const placeId = nonempty(id) && id.startsWith(value.url + "#place");
      require(placeId, route, "destination ID mismatch");
      const destinationPath = new URL(value.url).pathname;
      require(paths.has(destinationPath), route, "destination URL missing from sitemap");
      if (
        route === destinationPath &&
        route.startsWith("/attractions/") &&
        route !== "/attractions/"
      ) {
        require(nonempty(value.hasMap), route, "destination map missing");
        if (nonempty(value.hasMap)) mappedAttractions.add(route);
        if (hasType(value, "TouristAttraction")) attractions++;
      }
      if (value.hasMap !== undefined) {
        let validMap = false;
        try {
          validMap = new URL(value.hasMap).protocol === "https:";
        } catch {
          // Report all malformed map URLs in the audit, rather than aborting the scan.
        }
        require(validMap, route, "invalid destination map URL");
      }
    }
    if (hasType(value, "Service") || hasType(value, "TaxiService")) {
      require(value["@id"] === origin + route + "#service", route, "service ID mismatch");
      require(value.url === origin + route, route, "service URL mismatch");
      require(nonempty(value.name), route, "service name missing");
      require(nonempty(value.description), route, "service description missing");
      require(value.provider?.["@id"] === authorId, route, "service provider ID mismatch");
      require(value.provider?.worksFor?.["@id"] === organizationId, route, "provider business ID");
      require(Boolean(value.areaServed), route, "service area missing");
      if (hasType(value, "TaxiService")) taxiPages.add(route);
    }
    for (const child of Object.values(value)) visit(child, route);
  }

  for (const route of paths) {
    const nodes = structuredNodes(route);
    const url = origin + route;
    const articleNodes = nodes.filter((node) => hasType(node, "Article"));
    require(articleNodes.length <= 1, route, "duplicate primary Article");
    for (const node of nodes) {
      if (hasType(node, "Article") || hasType(node, "CollectionPage")) {
        const article = hasType(node, "Article");
        const expectedId = url + (article ? "#article" : "#webpage");
        require(node["@id"] === expectedId, route, "editorial ID mismatch");
        require(node.publisher?.["@id"] === organizationId, route, "publisher ID mismatch");
        require(node.isPartOf?.["@id"] === websiteId, route, "website ID mismatch");
        require(node.inLanguage === "en", route, "language mismatch");
        require(nonempty(node.description), route, "description missing");
        if (article) {
          articles++;
          require(node.author?.["@id"] === authorId, route, "author ID mismatch");
          require(node.mainEntityOfPage === url, route, "Article canonical mismatch");
          require(nonempty(node.headline), route, "headline missing");
          require(nonempty(node.dateModified), route, "dateModified missing");
          require(Boolean(node.image), route, "Article image missing");
          const topics = [node.about ?? []].flat();
          require(topics.every(
            (topic) => typeof topic === "object",
          ), route, "invalid about topics");
        } else {
          collections.add(route);
          require(node.url === url, route, "collection canonical mismatch");
          require(nonempty(node.name), route, "collection name missing");
          require(hasType(node.mainEntity, "ItemList"), route, "collection ItemList missing");
        }
      }
      visit(node, route);
    }
    const attractionPage = route.startsWith("/attractions/") && route !== "/attractions/";
    const destinationPage =
      destinationGuides.has(route) || attractionPage || route.startsWith("/tours/");
    if (destinationPage || (route.startsWith("/accommodation/") && route !== "/accommodation/")) {
      require(destinations.has(route), route, "TouristDestination missing");
    }
    if (attractionPage && !destinationOnly.has(route)) {
      const place = articleNodes.flatMap((node) => [node.about ?? []].flat());
      const hasAttraction = place.some((node) => hasType(node, "TouristAttraction"));
      require(hasAttraction, route, "TouristAttraction missing");
    }
    if (route.startsWith("/airport-transfers/")) {
      require(taxiPages.has(route), route, "TaxiService missing");
    }
    if (route === "/private-driver-in-israel/") {
      require(taxiPages.has(route), route, "private-driver TaxiService missing");
    }
    if (route.startsWith("/travel-blog/israel-itinerary-")) {
      const places = articleNodes.flatMap((node) => [node.about ?? []].flat());
      const names = places.filter((place) => hasType(place, "TouristDestination"));
      const country = names.some((place) => place["@id"] === origin + "/attractions/#place");
      require(country, route, "itinerary Israel destination missing");
      require(names.length >= 5, route, "itinerary destination coverage incomplete");
      itineraryPages.add(route);
    }
  }
  const hubs = [
    "/travel-blog/",
    "/tours/",
    "/attractions/",
    "/accommodation/",
    "/shore-excursions/",
  ];
  for (const route of hubs) {
    require(collections.has(route), route, "CollectionPage missing");
  }
  const profile = structuredNodes("/about-me/").find((node) => hasType(node, "ProfilePage"));
  require(hasType(profile, "AboutPage"), "/about-me/", "AboutPage/ProfilePage identity missing");
  require(profile?.mainEntity?.["@id"] ===
    authorId, "/about-me/", "ProfilePage mainEntity mismatch");
  const person = structuredNodes("/about-me/").find((node) => hasType(node, "Person"));
  require(person?.worksFor?.["@id"] === organizationId, "/about-me/", "Person worksFor missing");
  require(nonempty(person?.jobTitle), "/about-me/", "Person jobTitle missing");
  require(Boolean(person?.image), "/about-me/", "Person image missing");
  require(Boolean(person?.knowsAbout?.length), "/about-me/", "Person knowsAbout missing");
  require(person?.workLocation?.name === "Israel", "/about-me/", "Person workLocation missing");

  issues.push(...identity.finish());
  for (const issue of issues) console.error(issue);
  assert.equal(issues.length, 0, "Structured data audit failed");
  console.log("Structured data pages checked:", paths.size);
  console.log("Article schemas:", articles, "CollectionPage schemas:", collections.size);
  console.log("TaxiService pages:", taxiPages.size, "TouristDestination pages:", destinations.size);
  console.log("TouristAttraction entities:", attractions, "schema issues:", issues.length);
  console.log(
    "Attraction pages with map:",
    mappedAttractions.size,
    "itineraries:",
    itineraryPages.size,
  );
  console.log(
    "Entity IDs checked:",
    identity.entityCount(),
    "references:",
    identity.referenceCount(),
  );
}
