/** A place is distinct from the editorial page that describes it. */
type PlaceDefinition = {
  path: string;
  name: string;
  attraction?: boolean;
  fragment?: string;
  hasMap?: string;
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

// Reuse the named map searches and map links already provided in the visitor guides.
const mapSearch = (query: string) =>
  "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(query);

const attractionMaps: Record<keyof typeof attractionNames, string> = {
  "akko-acre": "https://www.akko.org.il/wp-content/uploads/2021/12/old-akko-eng.-map.pdf",
  "basilica-of-the-annunciation": mapSearch("Basilica of the Annunciation, Nazareth, Israel"),
  caesarea: mapSearch("Caesarea National Park, Israel"),
  capernaum: mapSearch("Capernaum, Israel"),
  "dead-sea": "https://maps.google.com/maps?q=Ein%20Bokek%2C%20Israel&hl=en&z=11&t=m&output=embed",
  eilat: "https://maps.google.com/maps?q=Eilat%2C%20Israel&hl=en&z=12&t=m&output=embed",
  "ein-gedi": mapSearch("Ein Gedi Nature Reserve, Israel"),
  haifa: "https://maps.google.com/maps?q=Haifa%2C%20Israel&hl=en&z=12&t=m&output=embed",
  jaffa: mapSearch("Jaffa Clock Tower, Tel Aviv-Yafo, Israel"),
  magdala: mapSearch("Magdala Archaeological Park, Migdal, Israel"),
  masada: mapSearch("Masada National Park Israel"),
  "mitzpe-ramon-crater": mapSearch("Makhtesh Ramon, Israel"),
  "mount-of-beatitudes": mapSearch("Church of the Beatitudes, Israel"),
  "mount-of-olives": mapSearch("Mount of Olives Jerusalem"),
  "mount-precipice": mapSearch("Mount Precipice Lookout, Nazareth, Israel"),
  "mount-tabor": mapSearch("Church of the Transfiguration, Mount Tabor, Israel"),
  "mount-zion": mapSearch("Mount Zion Jerusalem Israel"),
  "old-city-jerusalem": mapSearch("Old City Jerusalem Israel"),
  "qasr-el-yahud": mapSearch("Qasr el Yahud Baptismal Site"),
  "rosh-hanikra": mapSearch("Rosh Hanikra Grottoes, Israel"),
  "sea-of-galilee": mapSearch("Sea of Galilee, Israel"),
  tabgha: mapSearch("Tabgha, Israel"),
  "tel-megiddo": mapSearch("Tel Megiddo National Park, Israel"),
  "via-dolorosa": mapSearch("Via Dolorosa Jerusalem Israel"),
  yardenit: mapSearch("Yardenit Baptismal Site, Kibbutz Kinneret, Israel"),
};

const regionalDestinations = new Set(["dead-sea", "eilat", "haifa", "sea-of-galilee"]);
const places: Record<string, PlaceDefinition> = Object.fromEntries(
  Object.entries(attractionNames).map(([slug, name]) => [
    slug,
    {
      path: `/attractions/${slug}/`,
      name,
      attraction: !regionalDestinations.has(slug),
      hasMap: attractionMaps[slug as keyof typeof attractionNames],
    },
  ]),
);

places["israel"] = { path: "/attractions/", name: "Israel" };
places["jerusalem"] = { path: "/travel-blog/jerusalem-travel-guide/", name: "Jerusalem" };
places["tel-aviv"] = { path: "/travel-blog/attractions-in-tel-aviv/", name: "Tel Aviv" };
places["tiberias"] = { path: "/accommodation/tiberias/", name: "Tiberias" };

// Regions without a dedicated destination guide receive a distinct identifier
// on the most relevant existing guide. Keep these IDs independent of the Article.
const additionalPlaces: Record<string, { path: string; name: string }> = {
  "golan-heights": { path: "/tours/golan-heights/", name: "Golan Heights" },
  galilee: { path: "/tours/nazareth-sea-of-galilee/", name: "Galilee" },
  nazareth: { path: "/tours/nazareth-sea-of-galilee/", name: "Nazareth" },
  negev: { path: "/tours/negev-desert-ramon-crater/", name: "Negev Desert" },
  bethlehem: { path: "/travel-blog/jerusalem-to-bethlehem/", name: "Bethlehem" },
  jericho: { path: "/tours/bethlehem-jericho-jordan-river/", name: "Jericho" },
  ashdod: { path: "/shore-excursions/ashdod/", name: "Ashdod" },
  "red-sea": { path: "/tours/eilat-red-sea/", name: "Red Sea coast at Eilat" },
};

for (const [key, place] of Object.entries(additionalPlaces)) {
  places[key] = { ...place, fragment: "#place-" + key };
}

const shortItinerary = [
  "israel",
  "jerusalem",
  "old-city-jerusalem",
  "masada",
  "dead-sea",
  "tel-aviv",
  "jaffa",
];
const coastalItinerary = [...shortItinerary, "mount-of-olives", "caesarea", "haifa"];
const galileeItinerary = [
  ...coastalItinerary,
  "nazareth",
  "basilica-of-the-annunciation",
  "galilee",
  "sea-of-galilee",
  "tiberias",
  "magdala",
  "capernaum",
];

// Explicitly map guide subjects; no blanket inference from URL keywords.
const guides: Record<string, string[]> = {
  "/tours/": ["israel"],
  "/tours/jerusalem/": ["jerusalem", "old-city-jerusalem"],
  "/tours/tel-aviv-jaffa/": ["tel-aviv", "jaffa"],
  "/tours/masada-dead-sea/": ["masada", "dead-sea"],
  "/tours/bethlehem-jericho-jordan-river/": ["bethlehem", "jericho", "qasr-el-yahud"],
  "/tours/nazareth-sea-of-galilee/": ["nazareth", "galilee", "sea-of-galilee"],
  "/tours/caesarea-haifa-acre/": ["caesarea", "haifa", "akko-acre"],
  "/tours/negev-desert-ramon-crater/": ["negev", "mitzpe-ramon-crater"],
  "/tours/golan-heights/": ["golan-heights"],
  "/tours/eilat-red-sea/": ["eilat", "red-sea"],
  "/tours/food-market-tours/": ["israel", "jerusalem", "tel-aviv"],
  "/accommodation/": ["israel"],
  "/shore-excursions/": ["israel"],
  "/shore-excursions/ashdod/": ["ashdod"],
  "/shore-excursions/haifa/": ["haifa"],
  "/travel-blog/israel-itinerary-3-days/": shortItinerary,
  "/travel-blog/israel-itinerary-5-days/": coastalItinerary,
  "/travel-blog/israel-itinerary-7-days/": galileeItinerary,
  "/travel-blog/israel-itinerary-10-days/": [
    ...galileeItinerary,
    "akko-acre",
    "eilat",
    "negev",
    "mitzpe-ramon-crater",
  ],
  "/travel-blog/day-trips-from-jerusalem/": [
    "jerusalem",
    "tel-aviv",
    "jaffa",
    "masada",
    "dead-sea",
    "ein-gedi",
    "caesarea",
    "haifa",
    "nazareth",
    "basilica-of-the-annunciation",
    "galilee",
    "sea-of-galilee",
    "capernaum",
    "tabgha",
    "mount-of-beatitudes",
    "yardenit",
    "akko-acre",
    "rosh-hanikra",
  ],
  "/travel-blog/day-trips-from-tel-aviv/": [
    "tel-aviv",
    "jerusalem",
    "old-city-jerusalem",
    "mount-of-olives",
    "mount-zion",
    "masada",
    "dead-sea",
    "ein-gedi",
    "caesarea",
    "haifa",
    "nazareth",
    "basilica-of-the-annunciation",
    "galilee",
    "sea-of-galilee",
    "capernaum",
    "tabgha",
    "mount-of-beatitudes",
    "yardenit",
    "akko-acre",
    "rosh-hanikra",
  ],
  "/travel-blog/jerusalem-to-the-dead-sea/": ["jerusalem", "dead-sea"],
  "/travel-blog/tel-aviv-to-the-dead-sea/": ["tel-aviv", "dead-sea", "masada"],
  "/travel-blog/jerusalem-to-bethlehem/": ["jerusalem", "bethlehem"],
  "/travel-blog/tel-aviv-to-jerusalem/": ["tel-aviv", "jerusalem", "old-city-jerusalem"],
  "/travel-blog/tel-aviv-to-bethlehem/": ["tel-aviv", "bethlehem"],
  "/travel-blog/getting-around-israel/": ["israel"],
  "/travel-blog/getting-around-tel-aviv/": ["tel-aviv"],
  "/travel-blog/getting-around-jerusalem/": ["jerusalem"],
  "/travel-blog/getting-around-haifa/": ["haifa"],
  "/travel-blog/israel-travel-tips/": ["israel"],
  "/travel-blog/what-to-eat-in-israel/": ["israel", "jerusalem", "tel-aviv"],
  "/travel-blog/israel-tours-for-seniors/": ["israel", "jerusalem", "masada", "galilee"],
  "/travel-blog/christian-tours-in-israel/": [
    "israel",
    "jerusalem",
    "bethlehem",
    "nazareth",
    "sea-of-galilee",
    "yardenit",
    "qasr-el-yahud",
  ],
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
  "/travel-blog/best-hotels-in-eilat/": ["eilat"],
};

export function tourismEntities(
  pageUrl: string,
  origin: string,
  editorial: { description?: string; image?: string } = {},
) {
  const path = new URL(pageUrl).pathname;
  const [, section, slug] = path.split("/");
  let keys = guides[path] ?? [];
  if (slug && (section === "attractions" || section === "accommodation")) keys = [slug];
  return keys.flatMap((key) => {
    const place = places[key];
    if (!place) return [];
    const url = origin + place.path;
    const primary = !place.fragment && path === place.path && path !== "/attractions/";
    const types = ["TouristAttraction", "TouristDestination"];
    const type = place.attraction ? types : "TouristDestination";
    return [
      {
        "@type": type,
        "@id": url + (place.fragment ?? "#place"),
        name: place.name,
        url,
        ...(place.hasMap ? { hasMap: place.hasMap } : {}),
        ...(primary && editorial.description ? { description: editorial.description } : {}),
        ...(primary && editorial.image ? { image: editorial.image } : {}),
      },
    ];
  });
}
