/** A place is distinct from the editorial page that describes it. */
type PlaceDefinition = {
  path: string;
  name: string;
  attraction?: boolean;
};

const attractionNames = {
  "akko-acre": "Old Akko (Acre)",
  "basilica-of-the-annunciation": "Basilica of the Annunciation",
  caesarea: "Caesarea",
  capernaum: "Capernaum",
  "dead-sea": "Dead Sea",
  eilat: "Eilat",
  "ein-gedi": "Ein Gedi",
  haifa: "Haifa",
  jaffa: "Old Jaffa",
  magdala: "Magdala",
  masada: "Masada",
  "mitzpe-ramon-crater": "Makhtesh Ramon",
  "mount-of-beatitudes": "Mount of Beatitudes",
  "mount-of-olives": "Mount of Olives",
  "mount-precipice": "Mount Precipice",
  "mount-tabor": "Mount Tabor",
  "mount-zion": "Mount Zion",
  "old-city-jerusalem": "Old City of Jerusalem",
  "qasr-el-yahud": "Qasr el-Yahud",
  "rosh-hanikra": "Rosh Hanikra",
  "sea-of-galilee": "Sea of Galilee",
  tabgha: "Tabgha",
  "tel-megiddo": "Tel Megiddo",
  "via-dolorosa": "Via Dolorosa",
  yardenit: "Yardenit",
} as const;

const regionalDestinations = new Set(["dead-sea", "eilat", "haifa", "sea-of-galilee"]);
const places: Record<string, PlaceDefinition> = Object.fromEntries(
  Object.entries(attractionNames).map(([slug, name]) => [
    slug,
    {
      path: `/attractions/${slug}/`,
      name,
      attraction: !regionalDestinations.has(slug),
    },
  ]),
);

places.israel = { path: "/attractions/", name: "Israel" };
places.jerusalem = { path: "/travel-blog/jerusalem-travel-guide/", name: "Jerusalem" };
places["tel-aviv"] = { path: "/travel-blog/attractions-in-tel-aviv/", name: "Tel Aviv" };
places.tiberias = { path: "/accommodation/tiberias/", name: "Tiberias" };

const guides: Record<string, string[]> = {
  "/attractions/": ["israel"],
  "/travel-blog/jerusalem-travel-guide/": ["jerusalem"],
  "/travel-blog/attractions-in-tel-aviv/": ["tel-aviv"],
  "/travel-blog/beaches-in-tel-aviv/": ["tel-aviv"],
  "/travel-blog/museums-in-tel-aviv/": ["tel-aviv"],
  "/travel-blog/museums-in-haifa/": ["haifa"],
  "/travel-blog/museums-in-jerusalem/": ["jerusalem"],
  "/travel-blog/churches-in-jerusalem/": ["jerusalem"],
  "/travel-blog/shopping-in-jerusalem/": ["jerusalem"],
  "/travel-blog/dead-sea-attractions/": ["dead-sea"],
  "/travel-blog/baptism-in-the-jordan-river/": ["yardenit", "qasr-el-yahud"],
  "/travel-blog/top-10-things-to-do-in-israel/": ["israel"],
  "/travel-blog/where-to-stay-in-jerusalem/": ["jerusalem"],
  "/travel-blog/where-to-stay-in-tel-aviv/": ["tel-aviv"],
  "/travel-blog/best-hotels-in-haifa/": ["haifa"],
  "/travel-blog/best-hotels-in-tiberias/": ["tiberias"],
  "/travel-blog/best-dead-sea-hotels/": ["dead-sea"],
};

export function tourismEntities(
  pageUrl: string,
  origin: string,
  editorial: { description?: string; image?: string } = {},
) {
  const path = new URL(pageUrl).pathname;
  const attraction = path.match(/^\\/attractions\\/([^/]+)\\/$/)?.[1];
  const accommodation = path.match(/^\\/accommodation\\/([^/]+)\\//)?.[1];
  const keys = attraction
    ? [attraction]
    : accommodation
      ? [accommodation]
      : (guides[path] ?? []);
  return keys.flatMap((key) => {
    const place = places[key];
    if (!place) return [];
    const url = origin + place.path;
    const primary = path === place.path && path !== "/attractions/";
    const types = ["TouristAttraction", "TouristDestination"];
    const type = place.attraction ? types : "TouristDestination";
    return [
      {
        "@type": type,
        "@id": url + "#place",
        name: place.name,
        url,
        ...(primary && editorial.description ? { description: editorial.description } : {}),
        ...(primary && editorial.image ? { image: editorial.image } : {}),
      },
    ];
  });
}
