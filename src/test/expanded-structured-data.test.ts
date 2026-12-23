import { getContentDates } from "@/lib/content-dates";
import { describe, expect, it } from "vitest";
import { CANONICAL_ORIGIN, jsonLd, organizationPublisherLd } from "@/lib/site";
import { authorLd } from "@/lib/author";
import { tourismEntities } from "@/lib/tourism-schema";
import { guideDirectory } from "@/data/generated/guide-directory";
import { routeHead as aboutHead } from "@/route-heads/about-me.head";
import { routeHead as airportHead } from "@/route-heads/airport-transfers.index.head";
import { routeHead as driverHead } from "@/route-heads/private-driver-in-israel.head";
import { routeHead as blogHead } from "@/route-heads/travel-blog.index.head";

describe("expanded structured data", () => {
  it("uses one author entity for the profile page and publisher relationship", () => {
    const profile = aboutHead().scripts.map((script) => JSON.parse(script.children));
    const graph = profile.flatMap((node) => node["@graph"] ?? []);
    const page = graph.find((node) => node["@type"].includes("ProfilePage"));
    expect(page["@type"]).toEqual(["AboutPage", "ProfilePage"]);
    expect(page.mainEntity["@id"]).toBe(authorLd()["@id"]);
    expect(authorLd().worksFor).toEqual(organizationPublisherLd());
    expect(authorLd().image).toMatch(/^https:/);
  });

  it("models the airport taxi and private driver as distinct services", () => {
    const taxi = JSON.parse(airportHead().scripts.at(-1)!.children);
    const driver = JSON.parse(driverHead().scripts.at(-1)!.children);
    expect(taxi["@type"]).toEqual(["Service", "TaxiService"]);
    expect(driver["@type"]).toEqual(["Service", "TaxiService"]);
    expect(taxi["@id"]).not.toBe(driver["@id"]);
    expect(taxi.provider).toEqual(authorLd());
    expect(driver.provider).toEqual(authorLd());
  });

  it("connects the travel guide directory to its publisher and website", () => {
    const page = JSON.parse(blogHead().scripts.at(-1)!.children);
    expect(page["@type"]).toBe("CollectionPage");
    expect(page["@id"]).toBe(CANONICAL_ORIGIN + "/travel-blog/#webpage");
    expect(page.publisher).toEqual(organizationPublisherLd());
    expect(page.mainEntity.itemListElement.length).toBeGreaterThan(20);
  });

  it("distinguishes destinations from individual attractions", () => {
    const masada = tourismEntities(CANONICAL_ORIGIN + "/attractions/masada/", CANONICAL_ORIGIN);
    const haifa = tourismEntities(CANONICAL_ORIGIN + "/attractions/haifa/", CANONICAL_ORIGIN);
    expect(masada[0]?.["@type"]).toEqual(["TouristAttraction", "TouristDestination"]);
    expect(haifa[0]?.["@type"]).toBe("TouristDestination");
    expect(masada[0]?.name).toBe("Masada");
  });

  it("reuses the same destination across editorial and accommodation guides", () => {
    const getPlaces = (path: string) => tourismEntities(CANONICAL_ORIGIN + path, CANONICAL_ORIGIN);
    expect(getPlaces("/travel-blog/museums-in-haifa/")[0]?.["@id"]).toBe(
      getPlaces("/accommodation/haifa/family/")[0]?.["@id"],
    );
    const eilat = getPlaces("/attractions/eilat/")[0];
    expect(eilat?.name).toBe("Eilat");
    expect(getPlaces("/travel-blog/best-hotels-in-eilat/")).toEqual([eilat]);
    expect(getPlaces("/accommodation/eilat/")).toEqual([eilat]);
    expect(getPlaces("/accommodation/eilat/family/")).toEqual([eilat]);
    expect(getPlaces("/travel-blog/taxis-in-israel/")).toEqual([]);
    expect(getPlaces("/travel-blog/getting-around-jerusalem/")).toEqual(
      getPlaces("/travel-blog/jerusalem-travel-guide/"),
    );
  });

  it("requires mapped destinations for every current or future destination and attraction guide", () => {
    const destinationGuides = guideDirectory.filter(
      (guide) => guide.topics.includes("destinations") || guide.topics.includes("attractions"),
    );
    expect(destinationGuides.length).toBeGreaterThan(0);
    for (const guide of destinationGuides) {
      const places = tourismEntities(CANONICAL_ORIGIN + guide.to, CANONICAL_ORIGIN);
      expect(places.length, "Missing tourism mapping: " + guide.to).toBeGreaterThan(0);
    }
  });

  it("reuses stable IDs and existing maps for itinerary and tour subjects", () => {
    const getPlaces = (path: string) => tourismEntities(CANONICAL_ORIGIN + path, CANONICAL_ORIGIN);
    const short = getPlaces("/travel-blog/israel-itinerary-3-days/");
    const long = getPlaces("/travel-blog/israel-itinerary-10-days/");
    expect(short.map((place) => place.name)).toContain("Israel");
    expect(short.map((place) => place.name)).toContain("Masada");
    expect(long.map((place) => place.name)).toContain("Old Akko (Acre)");
    const masada = getPlaces("/attractions/masada/")[0]!;
    expect(short.find((place) => place.name === "Masada")?.["@id"]).toBe(masada["@id"]);
    expect(masada.hasMap).toContain("google.com/maps");
    const golan = getPlaces("/tours/golan-heights/")[0]!;
    expect(golan.name).toBe("Golan Heights");
    expect(golan["@type"]).toBe("TouristDestination");
    const northern = getPlaces("/tours/nazareth-sea-of-galilee/");
    expect(new Set(northern.map((place) => place["@id"])).size).toBe(northern.length);
  });

  it("maps all five Tel Aviv day-trip routes to existing tourism entities", () => {
    const getPlaces = (path: string) => tourismEntities(CANONICAL_ORIGIN + path, CANONICAL_ORIGIN);
    const dayTrips = getPlaces("/travel-blog/day-trips-from-tel-aviv/");
    expect(dayTrips.map((place) => place.name)).toEqual(
      expect.arrayContaining([
        "Tel Aviv",
        "Jerusalem",
        "Masada",
        "Dead Sea",
        "Caesarea",
        "Haifa",
        "Nazareth",
        "Sea of Galilee",
        "Old Akko (Acre)",
        "Rosh Hanikra",
      ]),
    );
    expect(new Set(dayTrips.map((place) => place["@id"])).size).toBe(dayTrips.length);
    for (const slug of ["masada", "caesarea", "sea-of-galilee", "akko-acre", "rosh-hanikra"]) {
      expect(dayTrips).toContainEqual(getPlaces("/attractions/" + slug + "/")[0]);
    }
  });

  it("maps the five Jerusalem day-trip routes to unique existing tourism entities", () => {
    const places = tourismEntities(
      CANONICAL_ORIGIN + "/travel-blog/day-trips-from-jerusalem/",
      CANONICAL_ORIGIN,
    );
    expect(places.map((place) => place.name)).toEqual(
      expect.arrayContaining([
        "Jerusalem",
        "Tel Aviv",
        "Old Jaffa",
        "Masada",
        "Dead Sea",
        "Caesarea",
        "Haifa",
        "Nazareth",
        "Sea of Galilee",
        "Old Akko (Acre)",
        "Rosh Hanikra",
      ]),
    );
    expect(new Set(places.map((place) => place["@id"])).size).toBe(places.length);
  });

  it("normalizes Article topics and links to the described place", () => {
    const url = CANONICAL_ORIGIN + "/attractions/masada/";
    const article = JSON.parse(
      jsonLd({
        "@type": "Article",
        mainEntityOfPage: url,
        about: ["History"],
      }).children,
    );
    expect(article["@id"]).toBe(url + "#article");
    expect(article.about[0]).toEqual({ "@type": "Thing", name: "History" });
    expect(article.mainEntity["@id"]).toBe(url + "#place");
    expect(article.datePublished).toBe(getContentDates("/attractions/masada/")!.publishedAt);
    expect(article.dateModified).toBe(getContentDates("/attractions/masada/")!.updatedAt);
  });
});
