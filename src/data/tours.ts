import telAvivTourHero from "@/assets/home/hero-tel-aviv-large.webp";
import type { TourPlaceId, TourTagId } from "@/data/tourTypes";
import type { GuidePhoto } from "@/data/travelGuides";
import type { ShoreReadingGuide } from "@/data/shoreReading";
import { migrationPhotos as migration } from "@/data/guideMigrationPhotos";
import { airportTransferPhotos as airport } from "@/data/airportTransfers";
import { mahaneYehudaTourPhoto, florentinTourPhoto } from "@/data/neighborhood-tour-photos";
import type { TourCategoryId } from "@/data/tour-category-paths";
export { tourCategoryPaths, type TourCategoryId } from "@/data/tour-category-paths";
import { travelGuidePaths } from "@/data/travel-guide-paths";
import jaffa from "@/assets/tel-aviv/jaffa.webp";
import neveTzedek from "@/assets/tel-aviv/neve-tzedek.webp";
import telAvivBeachfront from "@/assets/tel-aviv/beachfront.webp";
import telAvivDizengoff from "@/assets/tel-aviv/dizengoff.webp";
import keremHaTeimanim from "@/assets/tel-aviv/kerem-hateimanim.webp";
import rothschild from "@/assets/tel-aviv/rothschild.webp";
import akko from "@/assets/shore-excursions/akko-port.jpg";
import heroHaifa from "@/assets/home/hero-haifa.webp";
import haifaBotanica from "@/assets/haifa/botanica.webp";
import haifaColony from "@/assets/haifa/colony.webp";
import roshHanikraCave from "@/assets/guides/rosh-hanikra.jpg";
import caesareaTheatreCard from "@/assets/home/caesarea-theatre-card.webp";
import caesareaDusk from "@/assets/home/caesarea-dusk.webp";
import haifaPortImage from "@/assets/home/haifa-port.webp";
import roshHanikraPhoto from "@/assets/home/rosh-hanikra-grottos.jpg";
import holySepulchre from "@/assets/guides/holy-sepulchre.jpg";
import jerusalemOldCityStreet from "@/assets/guides/2026-11/jerusalem-old-city-market-lanes.webp";
import jerusalemDowntown from "@/assets/jerusalem/downtown.webp";
import jerusalemMamilla from "@/assets/jerusalem/mamilla.webp";
import museumsJerusalem from "@/assets/guides/museums-in-jerusalem.jpg";
import nativityCourtyard from "@/assets/guides/bethlehem/nativity-courtyard.jpg";
import bethlehemMangerSquare from "@/assets/guides/bethlehem/manger-square.jpg";
import bethlehemMilkGrotto from "@/assets/guides/bethlehem/milk-grotto.jpg";
import bethlehemCatholicGrottos from "@/assets/guides/bethlehem/catholic-grottos.jpg";
import bethlehemShepherdsField from "@/assets/guides/bethlehem/shepherds-field-chapel.webp";
import jordanQasrPhoto from "@/assets/guides/dead-sea-excursions/jordan-river-qasr-al-yahud.webp";
import qasrPhoto from "@/assets/guides/dead-sea-excursions/qasr-al-yahud.webp";
import palestinianTaxi from "@/assets/guides/bethlehem/palestinian-taxi.jpg";
import coralReef from "@/assets/eilat/coral-reef.webp";
import eilatHubPhoto from "@/assets/airport-transfers/eilat-hub.webp";
import timnaPark from "@/assets/home/timna-park-feature.jpg";
import cruiseShip from "@/assets/home/cruise-port.webp";
import roadTrip from "@/assets/home/road-trip.webp";
import esim from "@/assets/guides/esim-israel.jpeg";
import hotelRoom from "@/assets/home/hotel-room.webp";
import masadaCableCar from "@/assets/home/masada-cable-car.webp";
import caesareaAqueduct from "@/assets/home/caesarea-aqueduct.webp";
import capernaum from "@/assets/guides/capernaum.jpg";
import mountBeatitudes from "@/assets/guides/mount-of-beatitudes.jpg";
import mountTabor from "@/assets/guides/mount-tabor.jpg";
import tabgha from "@/assets/guides/tabgha.jpg";
import yardenitPhoto from "@/assets/guides/yardenit.jpg";
import tiberiasWaterfront from "@/assets/tiberias/waterfront.webp";
import tiberiasSunrise from "@/assets/tiberias/sunrise.webp";
import tiberiasCentral from "@/assets/tiberias/central.webp";
import tiberiasHeritage from "@/assets/tiberias/heritage.webp";
import mountPrecipice from "@/assets/guides/2026-10/mount-precipice.webp";
import galileeHero from "@/assets/home/hero-galilee.webp";
import privateMasadaPhoto from "@/assets/guides/dead-sea-excursions/private-masada-dead-sea.webp";
import saltShorePhoto from "@/assets/guides/dead-sea-excursions/dead-sea-salt-shore.webp";
import qasrRiverDeck from "@/assets/guides/dead-sea-excursions/qasr-el-yahud-river-deck.jpg";
import masadaAerial from "@/assets/guides/dead-sea-excursions/masada-aerial.webp";
import masadaPalace from "@/assets/guides/dead-sea-excursions/masada-palace.webp";
import masadaSnakePath from "@/assets/guides/dead-sea-excursions/masada-snake-path.webp";
import masadaRuins from "@/assets/guides/dead-sea-excursions/masada-ruins.webp";
import einGediWaterfall from "@/assets/guides/dead-sea-excursions/ein-gedi-waterfall.webp";
import einGediOasis from "@/assets/guides/dead-sea-excursions/ein-gedi-oasis.webp";
import qumranCaves from "@/assets/guides/dead-sea-excursions/qumran-caves.webp";
import deadSeaMud from "@/assets/guides/dead-sea-excursions/dead-sea-mud-bathing.webp";
import deadSeaSunbeds from "@/assets/dead-sea/sunbeds.webp";
import deadSeaPool from "@/assets/dead-sea/pool.webp";
import deadSeaLandscape from "@/assets/dead-sea/landscape.webp";
import deadSeaRouteRoad from "@/assets/guides/dead-sea-route-road.webp";
import heroMasada from "@/assets/home/hero-masada.webp";
import ramonClouds from "@/assets/negev/ramon-clouds.webp";
import ramonWide from "@/assets/negev/ramon-wide.webp";
import ramonRocks from "@/assets/negev/ramon-rocks.webp";
import ramonPanorama from "@/assets/negev/ramon-panorama.webp";
import ramonJeep from "@/assets/negev/ramon-jeep.webp";
import ramonIbex from "@/assets/negev/ramon-ibex.webp";
import ramonIbexes from "@/assets/negev/ramon-ibexes.webp";
import ramonCamelHill from "@/assets/negev/ramon-camel-hill.webp";
import ramonRappellingPhoto from "@/assets/guides/mitzpe-ramon-crater.jpg";
import golanBentalHill from "@/assets/golan/bental-hill.jpg";
import golanBentalView from "@/assets/golan/bental-view.jpg";
import golanNimrod from "@/assets/golan/nimrod-fortress.jpg";
import golanNimrodRuins from "@/assets/golan/nimrod-ruins.jpg";
import golanBanias from "@/assets/golan/banias-waterfall.jpg";
import golanElAl from "@/assets/golan/el-al-waterfall.jpg";
import golanKatzrin from "@/assets/golan/katzrin.jpg";
import golanLandscape from "@/assets/golan/golan-landscape.jpg";

export const tourPhotos: Record<string, GuidePhoto> = {
  "my-jerusalem-day": {
    src: "/images/jerusalem/mount-zion/mount-zion-hillside.webp",
    alt: "Green hillside and historic buildings on Jerusalem's Mount Zion",
  },
  "my-tel-aviv-day": {
    src: "/images/travel-blog/taxi-in-tel-aviv.webp",
    alt: "A taxi on a Tel Aviv street, illustrating private transport",
  },
  "my-masada-day": airport["dead-sea"]!,
  "my-masada-jerusalem": {
    src: masadaCableCar,
    alt: "A cable-car cabin below Masada's desert cliffs",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Masada_Cable_Car_1438_(511094328).jpg",
    credit: "James Emery · CC BY 2.0 · resized and converted to WebP",
    licenseUrl: "https://creativecommons.org/licenses/by/2.0/",
  },
  "my-north-coast-day": airport["haifa"]!,
  "my-north-coast-jerusalem": {
    src: caesareaAqueduct,
    alt: "The ancient aqueduct beside the Mediterranean beach at Caesarea",
    sourceUrl:
      "https://commons.wikimedia.org/wiki/File:125359_caesarea_national_park_PikiWiki_Israel.jpg",
    credit: "זאב שטיין (Zeev Stein) · CC BY 2.5 · resized and converted to WebP",
    licenseUrl: "https://creativecommons.org/licenses/by/2.5/",
  },
  "my-galilee-day": airport["nazareth"]!,
  "my-galilee-jerusalem": {
    src: capernaum,
    alt: "Archaeological remains and the ancient synagogue at Capernaum beside the Sea of Galilee",
    sourceUrl: "",
  },
  "jerusalem-city-market": {
    src: jerusalemDowntown,
    alt: "Pedestrian street in downtown Jerusalem",
  },
  "jerusalem-silk-workshop": {
    src: "/images/jerusalem/hutzot-hayotzer.webp",
    alt: "Jerusalem artists’ quarter, illustrating local arts and crafts",
  },
  "jerusalem-full-local": {
    src: "/images/attractions/jerusalem.webp",
    alt: "Old City skyline across the valley",
  },
  "jerusalem-guided-private": {
    src: "/images/attractions/old-jerusalem-western-wall.webp",
    alt: "Western Wall in Jerusalem",
  },
  "jerusalem-christian-zion": {
    src: "/images/attractions/old-jerusalem-holy-sepulchre.webp",
    alt: "Church of the Holy Sepulchre in Jerusalem",
  },
  "jerusalem-olives-city": {
    src: "/images/jerusalem/church-of-all-nations.webp",
    alt: "Church of All Nations on the Mount of Olives",
  },
  "jerusalem-old-city-walk": {
    src: jerusalemOldCityStreet,
    alt: "Market lane in Jerusalem’s Old City",
    sourceUrl: "",
  },
  "jerusalem-private-oldcity-walk": {
    src: holySepulchre,
    alt: "Church of the Holy Sepulchre in the Old City of Jerusalem",
  },
  "jerusalem-beyond-walls": {
    src: jerusalemDowntown,
    alt: "Pedestrian street in central Jerusalem beyond the Old City walls",
  },
  "jerusalem-street-art-walk": {
    src: "/images/jerusalem/hutzot-hayotzer.webp",
    alt: "Jerusalem artists' quarter, illustrating the city's creative side",
  },
  "jerusalem-day-tel-aviv": {
    src: "/images/jerusalem/mount-zion/dormition-abbey-and-bell-tower.webp",
    alt: "Dormition Abbey on Mount Zion in Jerusalem",
  },
  "jerusalem-bethlehem-private": {
    src: nativityCourtyard,
    alt: "Courtyard of the Church of the Nativity in Bethlehem",
  },
  "jaffa-carmel-walk": {
    src: jaffa,
    alt: "Old Jaffa's historic buildings above the Mediterranean harbour",
    sourceUrl: "",
  },
  "tel-aviv-street-art": florentinTourPhoto,
  "old-jaffa-walk": {
    src: "/images/attractions/tel-aviv-jaffa.webp",
    alt: "Boats and historic stone buildings in Jaffa harbor",
  },
  "neve-tzedek-walk": {
    src: neveTzedek,
    alt: "Historic streets and restored homes in Neve Tzedek",
  },
  "carmel-market-food-tour": migration["food-5"],
  "tel-aviv-cycling": { src: telAvivBeachfront, alt: "Tel Aviv seafront and promenade" },
  "tel-aviv-jaffa-bike": { src: telAvivBeachfront, alt: "Tel Aviv seafront and promenade" },
  "white-city-audio": {
    src: telAvivDizengoff,
    alt: "Dizengoff neighborhood streets in central Tel Aviv",
  },
  "tel-aviv-carmel-group": migration["food-6"],
  "tel-aviv-jaffa-private": { src: rothschild, alt: "Rothschild Boulevard in Tel Aviv" },
  "tel-aviv-jaffa-private-drive": { src: telAvivTourHero, alt: "Tel Aviv shoreline and skyline" },
  "tel-aviv-jaffa-small-group": {
    src: keremHaTeimanim,
    alt: "Historic central Tel Aviv neighborhood and streets",
  },
  "masada-dead-sea-tel-aviv": {
    src: masadaPalace,
    alt: "Ancient palace remains on Masada overlooking the desert",
  },
  "masada-ein-gedi-dead-sea": migration["jerusalem-to-the-dead-sea"],
  "masada-dead-sea-jerusalem": {
    src: masadaAerial,
    alt: "Masada plateau and the surrounding Judean Desert seen from above",
  },
  "masada-ein-gedi-jerusalem": {
    src: einGediWaterfall,
    alt: "Waterfall and vegetation in the Ein Gedi oasis",
  },
  "masada-sunrise-tel-aviv": {
    src: masadaSnakePath,
    alt: "The steep Snake Path leading up Masada in the desert",
  },
  "masada-sunrise-jerusalem": {
    src: heroMasada,
    alt: "Masada fortress and the Judean Desert landscape",
  },
  "dead-sea-relax-tel-aviv": {
    src: deadSeaSunbeds,
    alt: "Sun loungers at a designated Dead Sea beach",
  },
  "dead-sea-relax-jerusalem": { src: deadSeaMud, alt: "Dead Sea mud bathing experience" },
  "jerusalem-bethlehem-shared": { src: bethlehemMangerSquare, alt: "Manger Square in Bethlehem" },
  "bethlehem-jericho-jordan": migration["EXISTING:qasr"],
  "bethlehem-halfday-jerusalem": {
    src: bethlehemShepherdsField,
    alt: "Chapel at Shepherds' Field near Bethlehem",
  },
  "bethlehem-private-halfday": {
    src: bethlehemCatholicGrottos,
    alt: "Ancient stone chapel and grottos in Bethlehem",
  },
  "bethlehem-jericho-qasr-small-group": {
    src: bethlehemMilkGrotto,
    alt: "The Milk Grotto Chapel in Bethlehem on the combined guided itinerary",
  },
  "bethlehem-jericho-qasr-tel-aviv": {
    src: jordanQasrPhoto,
    alt: "Jordan River banks at Qasr al-Yahud",
  },
  "bethlehem-qasr-dead-sea": {
    src: deadSeaMud,
    alt: "Visitors bathing in mineral-rich Dead Sea mud",
  },
  "masada-private-jerusalem": {
    src: privateMasadaPhoto,
    alt: "Masada and Dead Sea landscape on a private desert day trip",
  },
  "masada-bedouin-small-group": {
    src: saltShorePhoto,
    alt: "Salt formations along the Dead Sea shoreline",
  },
  "jericho-jordan-dead-sea-tel-aviv": {
    src: qasrRiverDeck,
    alt: "Viewing deck at the Qasr al-Yahud baptismal site",
  },
  "bethlehem-dead-sea-jerusalem": { src: deadSeaMud, alt: "Visitors bathing in Dead Sea mud" },
  "jerusalem-bethlehem-jerusalem": {
    src: nativityCourtyard,
    alt: "Courtyard of the Church of the Nativity in Bethlehem",
  },
  "jerusalem-bethlehem-dead-sea-tel-aviv": {
    src: jerusalemOldCityStreet,
    alt: "Market lane in the Old City of Jerusalem",
  },
  "nazareth-galilee-tel-aviv": migration["basilica-of-the-annunciation"],
  "galilee-nazareth-jordan": {
    src: tiberiasSunrise,
    alt: "Sunrise over the Sea of Galilee and Tiberias waterfront",
  },
  "nazareth-galilee-jerusalem": {
    src: mountTabor,
    alt: "Mount Tabor rises over the Galilee landscape",
  },
  "galilee-christian-jerusalem": {
    src: tiberiasHeritage,
    alt: "Historic stone surroundings in Tiberias near the Sea of Galilee",
  },
  "nazareth-tiberias-tel-aviv": {
    src: galileeHero,
    alt: "Green Galilee hills and countryside near the Sea of Galilee",
  },
  "galilee-private-tel-aviv": {
    src: tiberiasCentral,
    alt: "Central streets of Tiberias near the Sea of Galilee",
  },
  "galilee-private-jerusalem": migration["magdala-archaeology"],
  "nazareth-magdala-private": {
    src: mountPrecipice,
    alt: "View from Mount Precipice over Nazareth and the Galilee countryside",
  },
  "caesarea-haifa-akko": {
    src: "/images/attractions/haifa-coast.webp",
    alt: "The Mediterranean coast at Haifa, a stop on the Caesarea and Akko day route",
  },
  "north-coast-small-group": {
    src: "/images/hotel-cards/haifa-port-inn.webp",
    alt: "Traditional stone architecture in Haifa’s Lower City",
  },
  "coast-coach-tel-aviv": {
    src: caesareaDusk,
    alt: "Historic coastal Caesarea in the evening light",
  },
  "coast-coach-jerusalem": {
    src: haifaPortImage,
    alt: "Port of Haifa with the coastal city rising behind it",
  },
  "coast-akko-jerusalem": {
    src: haifaBotanica,
    alt: "Evening panorama of Haifa and the illuminated Bahá’í Gardens",
  },
  "coast-private-jerusalem-tel-aviv": {
    src: heroHaifa,
    alt: "Panoramic cityscape of Haifa on the slopes of Mount Carmel",
  },
  "coast-private-cross-israel": {
    src: roshHanikraCave,
    alt: "Natural sea grotto at Rosh Hanikra, subject to access",
  },
  "coast-private-rosh-hanikra": {
    src: haifaColony,
    alt: "Historic stone façade in Haifa’s German Colony district",
  },

  "ramon-heart-negev": {
    src: ramonRocks,
    alt: "Rugged hills and rock formations near Mitzpe Ramon",
  },
  "ramon-day-tel-aviv": { src: roadTrip, alt: "Car on a scenic desert road in southern Israel" },
  "golan-small-group": { src: galileeHero, alt: "Green countryside and hills in the Galilee" },
  "golan-safed-private": {
    src: golanLandscape,
    alt: "Open green landscapes in the Golan Heights",
    sourceUrl:
      "https://commons.wikimedia.org/wiki/File:Golan_Heights_by_Dainis_Matisons_(3324614867).jpg",
    credit: "Dainis Matisons · Creative Commons license on Wikimedia Commons",
  },
  "golan-national-parks": {
    src: golanNimrod,
    alt: "Nimrod Fortress ruins overlooking the northern Golan",
    sourceUrl:
      "https://commons.wikimedia.org/wiki/File:117242_nimrod_fortress_golan_heights_PikiWiki_Israel.jpg",
    credit: "PikiWiki Israel · CC license details on Wikimedia Commons",
  },
  "golan-two-day": { src: tiberiasSunrise, alt: "Sunrise over the Sea of Galilee at Tiberias" },
  "eilat-intro-dive": {
    src: eilatHubPhoto,
    alt: "Eilat and the Red Sea coast, illustrating the dive destination",
  },
  "eilat-night-jeep": {
    src: ramonJeep,
    alt: "Jeep in the southern Israel desert, illustrative daytime photograph",
  },
  "eilat-ebike": {
    src: ramonCamelHill,
    alt: "Desert slopes in southern Israel, illustrative photograph",
  },
  "ramon-jeep-adventure": {
    src: ramonJeep,
    alt: "4x4 off-road tour in the Ramon Crater in the Negev",
  },
  "ramon-guided-jeep": {
    src: ramonWide,
    alt: "Rock formations across the Ramon Crater in southern Israel",
  },
  "ramon-jeep-hiking": { src: ramonRocks, alt: "Rugged Negev desert hills beside Mitzpe Ramon" },
  "ramon-twilight-stars": {
    src: ramonPanorama,
    alt: "Panoramic view of Makhtesh Ramon and desert horizon",
  },
  "ramon-cliff-rappelling": {
    src: ramonCamelHill,
    alt: "Camel Hill at Mitzpe Ramon above the crater",
  },
  "ramon-geology-private": { src: ramonIbex, alt: "Nubian ibex in the Ramon Crater area" },
  "ramon-in-depth": { src: ramonIbexes, alt: "Group of Nubian ibexes in the Negev desert" },
  "ramon-jeep-rappelling": {
    src: ramonRappellingPhoto,
    alt: "Ramon Crater geology and cliffs near Mitzpe Ramon",
  },
  "golan-coach-tel-aviv": {
    src: golanBentalHill,
    alt: "Mount Bental in the Golan Heights",
    sourceUrl:
      "https://commons.wikimedia.org/wiki/File:117531_mount_bental_golan_heights_PikiWiki_Israel.jpg",
    credit: "PikiWiki Israel · CC license details on Wikimedia Commons",
  },
  "golan-coach-jerusalem": {
    src: golanKatzrin,
    alt: "Village and landscape around Katzrin in the Golan Heights",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Katzrin._Golan_heights._07.jpg",
    credit: "Wikimedia Commons · CC license and author details on source page",
  },
  "golan-click-tel-aviv": {
    src: golanBanias,
    alt: "Banias waterfall and forest in the northern Golan region",
    sourceUrl:
      "https://commons.wikimedia.org/wiki/File:PikiWiki_Israel_83777_the_banias_waterfall.jpg",
    credit: "PikiWiki Israel · CC license details on Wikimedia Commons",
  },
  "golan-click-jerusalem": {
    src: golanNimrod,
    alt: "Nimrod Fortress ruins overlooking the northern Golan",
    sourceUrl:
      "https://commons.wikimedia.org/wiki/File:117242_nimrod_fortress_golan_heights_PikiWiki_Israel.jpg",
    credit: "PikiWiki Israel · CC license details on Wikimedia Commons",
  },
  "golan-jeep-private": {
    src: golanElAl,
    alt: "Waterfall in the El Al stream nature area in the Golan Heights",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:PikiWiki_Israel_84194_el_al_waterfall.jpg",
    credit: "PikiWiki Israel · CC license details on Wikimedia Commons",
  },
  "golan-private-tel-aviv": {
    src: golanBanias,
    alt: "Banias waterfall and forest in the northern Golan region",
    sourceUrl:
      "https://commons.wikimedia.org/wiki/File:PikiWiki_Israel_83777_the_banias_waterfall.jpg",
    credit: "PikiWiki Israel · CC license details on Wikimedia Commons",
  },
  "golan-heritage-private": {
    src: golanNimrodRuins,
    alt: "Stone walls at Nimrod Fortress in the northern Golan area",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:PikiWiki_Israel_67396_nimrod_fortress.jpg",
    credit: "PikiWiki Israel · CC license details on Wikimedia Commons",
  },
  "golan-north-premium": {
    src: "/images/attractions/sea-of-galilee.webp",
    alt: "Sea of Galilee at the foot of the Golan Heights, a scenic route toward the northern plateau",
  },
  "mahane-yehuda-tasting": mahaneYehudaTourPhoto,
  "eilat-glass-bottom-boat": {
    src: "/images/attractions/eilat.webp",
    alt: "Eilat waterfront and the Red Sea, illustrating a boat cruise",
  },
  "eilat-snorkeling": {
    src: coralReef,
    alt: "Corals and fish in the waters of Eilat's Red Sea reef",
    sourceUrl:
      "https://commons.wikimedia.org/wiki/File:Corals_in_Eilat_coral_reef_nature_reserve_1.jpg",
    credit: "Yoav95179 · CC BY-SA 4.0 · resized and converted to WebP",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
  },
  "levinsky-market-tasting": migration["food-2"],
  "jerusalem-private-market-food": migration["food-3"],
  "jerusalem-market-food-walk": migration["food-4"],
  "carmel-market-cooking": migration["food-8"],
  "tel-aviv-home-cooking": migration["food-8"],
  "galilee-entry-included-tel-aviv": {
    src: tiberiasHeritage,
    alt: "Historic stone buildings in Tiberias",
  },
  "galilee-custom-private": { src: galileeHero, alt: "Green hills and countryside in the Galilee" },
  "nazareth-local-private": {
    src: "/images/attractions/annunciation-grotto.webp",
    alt: "Grotto at the Basilica of the Annunciation in Nazareth",
  },
  "haifa-local-private": { src: heroHaifa, alt: "Haifa and Mount Carmel cityscape" },
  "caesarea-ezraider": { src: caesareaTheatreCard, alt: "Ancient Roman theatre at Caesarea" },
  "jerusalem-culinary-private": migration["food-10"],
  "jerusalem-shabbat-dinner": migration["food-7"],
  "tel-aviv-food-drink-private": migration["food-1"],
  "eilat-red-mountains-sea": {
    src: ramonJeep,
    alt: "Off-road vehicle in a southern Israel desert setting; illustrative photograph",
  },
  "eilat-timna-jeep": { src: timnaPark, alt: "Rock formations in Timna Park north of Eilat" },
  "eilat-red-canyon-jeep": {
    src: ramonRocks,
    alt: "Red-brown desert rocks in the Negev; illustrative photograph",
  },
  "eilat-mountains-jeep": {
    src: ramonPanorama,
    alt: "Wide desert ridge landscape in southern Israel; illustrative photograph",
  },
  "eilat-morning-jeep": {
    src: ramonClouds,
    alt: "Negev desert panorama under a clouded sky; illustrative photograph",
  },
  "eilat-private-red-canyon": {
    src: ramonCamelHill,
    alt: "Sandstone desert slopes in the Negev; illustrative photograph",
  },
};

/**
 * Page-specific editorial photography never repeats across a rendered page.
 * A separated Moshe Barak portrait in the introduction and bottom contact
 * form is intentional and does not count as duplicate editorial photography.
 */
/** Six Jerusalem-only editorial links: one distinct photo per card. */
export const jerusalemTourLocalCards = [
  {
    to: "/attractions/old-city-jerusalem/",
    cta: "Discover the Old City",
    title: "Jerusalem's Old City",
    description: "Discover the historic quarters, landmarks and streets inside the city walls.",
    photo: {
      src: "/images/attractions/jerusalem.webp",
      alt: "Jerusalem's Old City and historic skyline from across the valley",
    },
  },
  {
    to: "/travel-blog/where-to-stay-in-jerusalem/",
    cta: "Compare neighborhoods",
    title: "Where to stay in Jerusalem",
    description: "Compare neighborhoods and find the right base for your visit.",
    photo: { src: jerusalemMamilla, alt: "Jerusalem's Mamilla neighborhood" },
  },
  {
    to: "/travel-blog/museums-in-jerusalem/",
    cta: "Find museums",
    title: "Museums in Jerusalem",
    description: "Explore art, archaeology, history and culture across the city.",
    photo: { src: museumsJerusalem, alt: "Rockefeller Archaeological Museum in Jerusalem" },
  },
  {
    to: "/travel-blog/shopping-in-jerusalem/",
    cta: "Browse shopping tips",
    title: "Shopping in Jerusalem",
    description: "Browse local markets, crafts, boutiques and shopping streets.",
    photo: {
      src: "/images/attractions/jerusalem-shopping.webp",
      alt: "Historic shopping street in central Jerusalem",
    },
  },
  {
    to: "/travel-blog/churches-in-jerusalem/",
    cta: "Explore sacred sites",
    title: "Churches in Jerusalem",
    description: "Plan visits to important churches and Christian heritage sites.",
    photo: {
      src: "/images/jerusalem/church-of-all-nations.webp",
      alt: "Church of All Nations on the Mount of Olives in Jerusalem",
    },
  },
  {
    to: "/travel-blog/jerusalem-travel-guide/",
    cta: "Read the travel guide",
    title: "Jerusalem travel guide",
    description: "Discover highlights, neighborhoods and practical visitor advice.",
    photo: {
      src: "/images/hotels/jerusalem-night.webp",
      alt: "Illuminated Jerusalem Old City walls and skyline after dark",
    },
  },
] as const;

/** Six Tel Aviv editorial links, each illustrated with a distinct local image. */
export const telAvivTourLocalCards = [
  {
    to: "/attractions/jaffa/",
    cta: "Explore historic Jaffa",
    title: "Old Jaffa",
    description: "Explore the old port, stone alleys, flea market and viewpoints.",
    photo: {
      src: "/images/city-stays/tel-aviv-jaffa.webp",
      alt: "Historic buildings in Old Jaffa",
    },
  },
  {
    to: "/travel-blog/attractions-in-tel-aviv/",
    cta: "See city highlights",
    title: "Tel Aviv attractions",
    description: "Beaches, markets, Bauhaus architecture and neighborhood highlights.",
    photo: { src: rothschild, alt: "Rothschild Boulevard and city architecture in Tel Aviv" },
  },
  {
    to: "/travel-blog/beaches-in-tel-aviv/",
    cta: "Discover the beaches",
    title: "Tel Aviv beaches",
    description: "Choose a beach and plan a relaxing walk along the promenade.",
    photo: migration["beaches-in-tel-aviv"],
  },
  {
    to: "/travel-blog/museums-in-tel-aviv/",
    cta: "Find museums",
    title: "Museums in Tel Aviv",
    description: "Art, design and local history, with practical visitor details.",
    photo: migration["museums-in-tel-aviv"],
  },
  {
    to: "/travel-blog/where-to-stay-in-tel-aviv/",
    cta: "Compare neighborhoods",
    title: "Where to stay in Tel Aviv",
    description: "Find the best base for the seafront, cafés and cultural sites.",
    photo: {
      src: "/images/city-stays/tel-aviv-dizengoff.webp",
      alt: "Central Tel Aviv neighborhood near Dizengoff",
    },
  },
  {
    to: "/travel-blog/getting-around-tel-aviv/",
    cta: "Plan local transport",
    title: "Getting around Tel Aviv",
    description: "Explore walking, light rail, buses and taxi options.",
    photo: {
      src: "/images/city-stays/tel-aviv-beachfront.webp",
      alt: "Tel Aviv beachfront and seafront streets",
    },
  },
] as const;

/** Six destination-specific editorial links for Masada and the Dead Sea. */
export const masadaTourLocalCards = [
  {
    to: "/attractions/masada/",
    cta: "Plan your fortress visit",
    title: "Masada visitor guide",
    description: "Understand the fortress, cable car, hiking routes and entry arrangements.",
    photo: { src: masadaRuins, alt: "Ancient archaeological ruins at Masada" },
  },
  {
    to: "/attractions/dead-sea/",
    cta: "Explore the Dead Sea",
    title: "The Dead Sea travel guide",
    description: "Find designated bathing areas, facilities and practical safety advice.",
    photo: { src: deadSeaLandscape, alt: "The Dead Sea and the surrounding desert mountains" },
  },
  {
    to: "/attractions/ein-gedi/",
    cta: "Check reserve access",
    title: "Ein Gedi Nature Reserve",
    description: "Plan around changed trail access, advance booking and weather conditions.",
    photo: { src: einGediOasis, alt: "Green vegetation and water in the Ein Gedi desert oasis" },
  },
  {
    to: "/travel-blog/dead-sea-attractions/",
    cta: "Discover more stops",
    title: "Attractions around the Dead Sea",
    description: "Explore desert viewpoints, historic sites and other possible stops.",
    photo: { src: qumranCaves, alt: "Caves in the cliffs near Qumran by the Dead Sea" },
  },
  {
    to: "/travel-blog/best-dead-sea-hotels/",
    cta: "Compare places to stay",
    title: "Where to stay at the Dead Sea",
    description: "Compare Ein Bokek hotels, spa facilities and overnight options.",
    photo: { src: deadSeaPool, alt: "Swimming pool in a Dead Sea resort setting" },
  },
  {
    to: "/travel-blog/jerusalem-to-the-dead-sea/",
    cta: "Compare travel options",
    title: "Jerusalem to the Dead Sea",
    description: "Compare buses, driving and private transport to the Dead Sea.",
    photo: { src: deadSeaRouteRoad, alt: "A desert highway leading toward the Dead Sea" },
  },
] as const;

/** Bethlehem, Jericho and Qasr al-Yahud: six unique editorial links to existing local guides. */
export const bethlehemTourLocalCards = [
  {
    to: travelGuidePaths.bethlehem,
    cta: "Plan your Bethlehem visit",
    title: "Jerusalem to Bethlehem",
    description:
      "Learn about checkpoints, travel eligibility, local transport and Nativity Church visits.",
    photo: { src: palestinianTaxi, alt: "Local Palestinian taxi in Bethlehem" },
  },
  {
    to: travelGuidePaths.qasr,
    cta: "Explore the baptismal site",
    title: "Qasr al-Yahud",
    description:
      "Plan a visit to the Jordan River baptismal site near Jericho, including access and site hours.",
    photo: { src: qasrPhoto, alt: "The Jordan River baptismal area at Qasr al-Yahud" },
  },
  {
    to: travelGuidePaths.baptism,
    cta: "Read baptism guidance",
    title: "Jordan River baptism visits",
    description:
      "Understand the practical arrangements and preparation for visiting the baptismal site.",
    photo: {
      src: "/images/attractions/jordan-river-baptism.webp",
      alt: "Baptismal steps leading into the Jordan River",
    },
  },
  {
    to: travelGuidePaths.jerusalemChurches,
    cta: "Explore Jerusalem churches",
    title: "Churches in Jerusalem",
    description: "Plan visits to historic churches in the Old City and surrounding hills.",
    photo: {
      src: "/images/attractions/old-jerusalem-holy-sepulchre.webp",
      alt: "Church of the Holy Sepulchre in Jerusalem",
    },
  },
  {
    to: "/travel-blog/dead-sea-attractions/",
    cta: "Discover the Jordan Valley",
    title: "Jordan Valley & Dead Sea stops",
    description:
      "Learn about nearby historic and desert attractions beyond the main pilgrimage stops.",
    photo: { src: qumranCaves, alt: "Ancient caves in the Judean Desert near Qumran" },
  },
  {
    to: travelGuidePaths.jerusalemDeadSea,
    cta: "Plan the journey",
    title: "Jerusalem to the Dead Sea",
    description:
      "Compare road travel options if your itinerary continues through the Jordan Valley.",
    photo: { src: deadSeaRouteRoad, alt: "Desert road winding through the Jordan Valley" },
  },
] as const;

/** Six Galilee-specific illustrated guides. Each image differs from the hero and tour thumbnails. */
export const galileeTourLocalCards = [
  {
    to: travelGuidePaths.annunciation,
    cta: "Explore Nazareth’s basilica",
    title: "Basilica of the Annunciation",
    description:
      "Plan a visit to Nazareth’s landmark church and understand its visiting arrangements.",
    photo: migration["annunciation-interior"],
  },
  {
    to: "/attractions/sea-of-galilee/",
    cta: "Explore the lake",
    title: "Sea of Galilee travel guide",
    description:
      "Discover Tiberias, lakeside viewpoints and the main visitor stops around the shore.",
    photo: {
      src: tiberiasWaterfront,
      alt: "Waterfront and boats at Tiberias on the Sea of Galilee",
    },
  },
  {
    to: travelGuidePaths.magdala,
    cta: "Discover Magdala",
    title: "Magdala archaeological site",
    description: "Explore ancient remains and the modern Duc in Altum prayer center.",
    photo: migration["magdala"],
  },
  {
    to: "/attractions/mount-of-beatitudes/",
    cta: "Visit the hillside",
    title: "Mount of Beatitudes",
    description: "Plan a visit to the hilltop church and its views over the Sea of Galilee.",
    photo: {
      src: mountBeatitudes,
      alt: "Church of the Beatitudes on the hillside above the Sea of Galilee",
    },
  },
  {
    to: "/attractions/tabgha/",
    cta: "Explore Tabgha",
    title: "Tabgha churches",
    description: "Visit the Church of the Multiplication and nearby lakeside pilgrimage sites.",
    photo: { src: tabgha, alt: "Church surroundings in Tabgha beside the Sea of Galilee" },
  },
  {
    to: travelGuidePaths.yardenit,
    cta: "Plan a river visit",
    title: "Yardenit baptismal site",
    description:
      "Understand the baptismal visitor site on the Jordan River south of the Sea of Galilee.",
    photo: {
      src: yardenitPhoto,
      alt: "Designated Jordan River baptismal steps and visitors at Yardenit",
    },
  },
] as const;

/** Northern coast guides for the same compact page layout; no image is repeated from the hero or tour thumbnails. */
export const northernCoastTourLocalCards = [
  {
    to: "/attractions/caesarea/",
    cta: "Explore ancient Caesarea",
    title: "Caesarea National Park",
    description: "Plan a visit to the Roman theatre, ancient harbour, aqueduct and coastal ruins.",
    photo: { src: caesareaTheatreCard, alt: "The Roman theatre at Caesarea National Park" },
  },
  {
    to: "/attractions/haifa/",
    cta: "Discover Haifa",
    title: "Haifa city travel guide",
    description: "Explore the Bahá’í Gardens viewpoints, Mount Carmel and the German Colony.",
    photo: {
      src: "/images/home/transfer-haifa-bahai-gardens.webp",
      alt: "The Bahá’í Gardens in Haifa overlooking the port",
    },
  },
  {
    to: "/attractions/akko-acre/",
    cta: "Visit historic Akko",
    title: "Akko (Acre) Old City",
    description: "Find the Knights’ Halls, markets, harbour and winding Crusader-era streets.",
    photo: { src: akko, alt: "Fishing boats moored beside Akko's historic stone harbour" },
  },
  {
    to: "/attractions/rosh-hanikra/",
    cta: "Check grotto access",
    title: "Rosh Hanikra grottos",
    description:
      "Find out about the coastal cliffs and verify current visitor access before including a stop.",
    photo: {
      src: roshHanikraPhoto,
      alt: "White coastal cliffs and turquoise sea grottoes at Rosh Hanikra",
    },
  },
  {
    to: "/travel-blog/museums-in-haifa/",
    cta: "Browse local museums",
    title: "Museums in Haifa",
    description: "Explore art, archaeology and city museums as options for more time in Haifa.",
    photo: migration["museums-in-haifa"],
  },
  {
    to: "/travel-blog/best-hotels-in-haifa/",
    cta: "Compare Haifa stays",
    title: "Where to stay in Haifa",
    description: "Choose a hotel base near the Lower City, German Colony or Mount Carmel.",
    photo: {
      src: "/images/hotel-cards/haifa-nof.webp",
      alt: "Hotel terrace with a panoramic sunset view over Haifa",
    },
  },
] as const;

/** Mitzpe Ramon editorial guides and related Negev journey planning; never imply that related sites are part of every tour. */
export const negevTourLocalCards = [
  {
    to: "/attractions/mitzpe-ramon-crater/",
    cta: "Explore the crater",
    title: "Mitzpe Ramon visitor guide",
    description: "Understand the makhtesh, the viewpoints and the town overlooking the crater.",
    photo: {
      src: "/images/attractions/ramon-crater.webp",
      alt: "The layered rock landscape of Ramon Crater",
    },
  },
  {
    to: "/attractions/masada/",
    cta: "Read the fortress guide",
    title: "Masada & desert heritage",
    description: "Another Negev-region heritage day to consider separately from Mitzpe Ramon.",
    photo: { src: masadaRuins, alt: "Ancient fortress ruins at Masada" },
  },
  {
    to: "/travel-blog/dead-sea-attractions/",
    cta: "Discover desert sites",
    title: "Dead Sea area attractions",
    description: "Explore possible stops if your wider journey continues east toward the Dead Sea.",
    photo: { src: qumranCaves, alt: "Desert cliffs and caves at Qumran" },
  },
  {
    to: "/attractions/eilat/",
    cta: "Plan an onward journey",
    title: "Eilat attractions & Red Sea",
    description: "Ideas for a separate trip south, beyond the central Negev and Ramon Crater.",
    photo: { src: coralReef, alt: "Coral reef and colourful fish in the Red Sea at Eilat" },
  },
  {
    to: "/travel-blog/israel-itinerary-7-days/",
    cta: "See a week-long route",
    title: "Seven-day Israel itinerary",
    description:
      "Fit a desert experience into a broader Israel trip when the driving distances permit.",
    photo: {
      src: masadaPalace,
      alt: "Historic palace remains at Masada, a stop on an Israel itinerary",
    },
  },
  {
    to: "/travel-blog/israel-itinerary-10-days/",
    cta: "Plan more time",
    title: "Ten-day Israel itinerary",
    description: "Compare a longer trip with time for the south, cities and historic destinations.",
    photo: { src: deadSeaRouteRoad, alt: "Highway winding through the Israeli desert" },
  },
] as const;

/** Golan-specific tours with six separate nearby destination-planning guides. */
export const golanTourLocalCards = [
  {
    to: "/attractions/sea-of-galilee/",
    cta: "Explore the lake",
    title: "Sea of Galilee travel guide",
    description: "Plan the region below the Golan plateau and its waterfront towns.",
    photo: { src: tiberiasWaterfront, alt: "Tiberias waterfront on the Sea of Galilee" },
  },
  {
    to: "/attractions/capernaum/",
    cta: "Explore Capernaum",
    title: "Capernaum archaeological site",
    description: "Discover a major lakeside heritage stop near the Golan approach roads.",
    photo: { src: capernaum, alt: "Ancient synagogue ruins at Capernaum" },
  },
  {
    to: "/attractions/mount-of-beatitudes/",
    cta: "Explore a viewpoint",
    title: "Mount of Beatitudes",
    description: "A nearby Galilee hillside destination for a separate day in the north.",
    photo: {
      src: mountBeatitudes,
      alt: "Church on the Mount of Beatitudes near the Sea of Galilee",
    },
  },
  {
    to: "/attractions/tabgha/",
    cta: "Explore Tabgha",
    title: "Tabgha churches",
    description: "A lakeside church and pilgrimage site west of the Golan Heights.",
    photo: { src: tabgha, alt: "Church and grounds at Tabgha beside the lake" },
  },
  {
    to: "/attractions/mount-tabor/",
    cta: "Visit Mount Tabor",
    title: "Mount Tabor guide",
    description:
      "Another northern Israel viewpoint and heritage destination for a different itinerary.",
    photo: { src: mountTabor, alt: "Mount Tabor rising above the Galilee landscape" },
  },
  {
    to: "/travel-blog/best-hotels-in-tiberias/",
    cta: "Compare nearby hotels",
    title: "Where to stay in Tiberias",
    description: "Choose a base for local northbound day trips and lake visits.",
    photo: { src: tiberiasHeritage, alt: "Historic stone buildings in Tiberias" },
  },
] as const;

/** Food and market guides: six distinct photos and existing destination-specific guides. */
export const foodTourLocalCards = [
  {
    to: "/travel-blog/what-to-eat-in-israel/",
    cta: "Discover local dishes",
    title: "What to eat in Israel",
    description: "A quick introduction to local food, snacks, desserts and market favourites.",
    photo: migration["food-9"],
  },
  {
    to: "/travel-blog/shopping-in-jerusalem/",
    cta: "Explore market streets",
    title: "Shopping in Jerusalem",
    description: "Browse Mahane Yehuda, Old City market lanes and local craft shops.",
    photo: {
      src: "/images/attractions/jerusalem-shopping.webp",
      alt: "Shopping lane in Jerusalem",
    },
  },
  {
    to: "/attractions/jaffa/",
    cta: "Explore Jaffa",
    title: "Old Jaffa travel guide",
    description: "Get to know the old port and neighborhoods before a combined walking tour.",
    photo: {
      src: "/images/city-stays/tel-aviv-jaffa.webp",
      alt: "Historic buildings in Old Jaffa",
    },
  },
  {
    to: "/travel-blog/attractions-in-tel-aviv/",
    cta: "Explore city highlights",
    title: "Tel Aviv attractions",
    description: "Find markets, neighborhoods and cultural sites for the rest of your city stay.",
    photo: { src: rothschild, alt: "Rothschild Boulevard in Tel Aviv" },
  },
  {
    to: "/travel-blog/where-to-stay-in-tel-aviv/",
    cta: "Choose a local base",
    title: "Where to stay in Tel Aviv",
    description: "Compare neighborhoods for easy access to Carmel and Levinsky markets.",
    photo: {
      src: "/images/hotel-cards/tlv-levinski-market.webp",
      alt: "Market stalls at Levinsky Market in Tel Aviv",
    },
  },
  {
    to: "/travel-blog/where-to-stay-in-jerusalem/",
    cta: "Compare neighborhoods",
    title: "Where to stay in Jerusalem",
    description: "Find a convenient base for city walks and Mahane Yehuda visits.",
    photo: { src: jerusalemMamilla, alt: "Jerusalem's Mamilla neighborhood" },
  },
] as const;

/** Eilat and wider-south travel guides, with onward destinations described as separate trips. */
export const eilatTourLocalCards = [
  {
    to: "/attractions/eilat/",
    cta: "Explore Eilat",
    title: "Eilat attractions & Red Sea",
    description:
      "Plan the journey south, beaches, activities and a comfortable stay beside the Red Sea.",
    photo: {
      src: roadTrip,
      alt: "Car travelling through scenic desert scenery in southern Israel",
    },
  },
  {
    to: "/attractions/mitzpe-ramon-crater/",
    cta: "Explore the crater",
    title: "Mitzpe Ramon guide",
    description: "Plan a separate desert stop on a longer journey through the Negev.",
    photo: { src: ramonWide, alt: "Rock formations in Makhtesh Ramon" },
  },
  {
    to: "/tours/negev-desert-ramon-crater/",
    cta: "Compare crater tours",
    title: "Ramon Crater experiences",
    description: "Compare guided jeep and desert activities around Mitzpe Ramon.",
    photo: { src: ramonIbex, alt: "Nubian ibex in the Ramon Crater region" },
  },
  {
    to: "/attractions/masada/",
    cta: "Plan another desert day",
    title: "Masada visitor guide",
    description: "Discover an iconic desert heritage site on a separate Israel itinerary.",
    photo: { src: masadaRuins, alt: "Ancient archaeological remains at Masada" },
  },
  {
    to: "/attractions/dead-sea/",
    cta: "Explore the Dead Sea",
    title: "Dead Sea travel guide",
    description:
      "Consider a separate stop at the Dead Sea when travelling through southern Israel.",
    photo: { src: deadSeaLandscape, alt: "Dead Sea shoreline and surrounding desert" },
  },
  {
    to: "/travel-blog/israel-itinerary-10-days/",
    cta: "Plan a longer journey",
    title: "Ten-day Israel itinerary",
    description:
      "See how southern destinations can fit into a longer route with realistic driving time.",
    photo: {
      src: deadSeaRouteRoad,
      alt: "A desert road illustrating travel between Israel destinations",
    },
  },
] as const;

/** General planning guides use icon cards, not photographs, to distinguish them from local sights. */
export const jerusalemTourPlanningCards = [
  {
    to: travelGuidePaths.israel,
    title: "Getting around Israel",
    description: "Trains, buses, taxis and private travel options.",
    icon: "train",
  },
  {
    to: travelGuidePaths.esim,
    title: "eSIM & mobile data",
    description: "Compare mobile connectivity options for your trip.",
    icon: "smartphone",
  },
  {
    to: travelGuidePaths.bestTime,
    title: "Weather & seasons",
    description: "Plan for Israel's different climates and seasons.",
    icon: "cloud-sun",
  },
  {
    to: travelGuidePaths.calendar,
    title: "Holidays & events",
    description: "Check dates that can affect opening times and travel.",
    icon: "calendar-days",
  },
  {
    to: travelGuidePaths.food,
    title: "Food in Israel",
    description: "Discover local dishes, market favorites and flavors.",
    icon: "utensils",
  },
  {
    to: travelGuidePaths.travelTips,
    title: "Israel travel tips",
    description: "Practical advice for a smoother visit.",
    icon: "lightbulb",
  },
] as const;

type ReadingId =
  | "jerusalem"
  | "jaffa"
  | "telAviv"
  | "masada"
  | "deadSea"
  | "einGedi"
  | "bethlehem"
  | "baptism"
  | "nazareth"
  | "galilee"
  | "akko"
  | "haifa"
  | "caesarea"
  | "food"
  | "eilat"
  | "tips";
const reading: Record<ReadingId, ShoreReadingGuide> = {
  jerusalem: {
    title: "Jerusalem's Old City",
    description:
      "Get to know the quarters, holy sites and viewpoints. Plan time for walking, queues and the places that matter most to you.",
    to: "/attractions/old-city-jerusalem/",
    photo: {
      src: "/images/attractions/jerusalem-shopping.webp",
      alt: "Market shopping lanes in Jerusalem",
    },
  },
  jaffa: {
    title: "Explore Old Jaffa",
    description:
      "Discover the harbour, stone lanes and flea-market area. Add a little background to a guided walk through the old town.",
    to: "/attractions/jaffa/",
    photo: tourPhotos["jaffa-carmel-walk"]!,
  },
  telAviv: {
    title: "Getting around Tel Aviv",
    description:
      "Connect your hotel, meeting point and seafront plans. Decide where walking fits and when another form of transport helps.",
    to: travelGuidePaths.telAviv,
    photo: airport["tel-aviv"]!,
  },
  masada: {
    title: "Masada visitor guide",
    description:
      "Understand the fortress, cable-car access and desert setting. Plan admissions and realistic time on the plateau.",
    to: "/attractions/masada/",
    photo: migration["EXISTING:masada"],
  },
  deadSea: {
    title: "A day at the Dead Sea",
    description:
      "Compare designated beach areas and their facilities. Plan a comfortable stop beside the water and a realistic onward journey.",
    to: travelGuidePaths.deadSea,
    photo: airport["dead-sea"]!,
  },
  einGedi: {
    title: "Ein Gedi Nature Reserve",
    description:
      "Learn about the oasis and its walking routes. Check which trails are open before including a nature stop in your day.",
    to: "/attractions/ein-gedi/",
    photo: tourPhotos["masada-ein-gedi-dead-sea"]!,
  },
  bethlehem: {
    title: "Jerusalem to Bethlehem",
    description:
      "Get to know the Nativity Church and the practical journey. Understand the crossing arrangements to confirm before travelling.",
    to: travelGuidePaths.bethlehem,
    photo: { src: bethlehemMilkGrotto, alt: "The Milk Grotto in Bethlehem" },
  },
  baptism: {
    title: "Jordan River baptism sites",
    description:
      "Understand the difference between Yardenit and Qasr el-Yahud. Match the site on your itinerary to the experience you want.",
    to: travelGuidePaths.baptism,
    photo: migration["EXISTING:qasr"],
  },
  nazareth: {
    title: "Basilica of the Annunciation",
    description:
      "Discover Nazareth's major Christian landmark and its setting. Learn what to consider about access and time inside the church.",
    to: travelGuidePaths.annunciation,
    photo: migration["basilica-of-the-annunciation"],
  },
  galilee: {
    title: "Sea of Galilee highlights",
    description:
      "Explore the lakeside setting of Capernaum, Tabgha and Tiberias. Choose a manageable group of stops for your day in the north.",
    to: "/attractions/sea-of-galilee/",
    photo: migration["EXISTING:galilee"],
  },
  akko: {
    title: "Akko's Old City & harbour",
    description:
      "Discover Crusader history, market lanes and the fishing harbour. Plan your walking time and the sites worth booking ahead.",
    to: "/attractions/akko-acre/",
    photo: tourPhotos["north-coast-small-group"]!,
  },
  haifa: {
    title: "Haifa: gardens & viewpoints",
    description:
      "Get to know the Carmel slopes, German Colony and coastal setting. Distinguish a garden viewpoint from a visit inside the terraces.",
    to: "/attractions/haifa/",
    photo: airport["haifa"]!,
  },
  caesarea: {
    title: "Caesarea by the sea",
    description:
      "Explore the Roman harbour, theatre and coastal remains. Understand the site layout before choosing how long to spend there.",
    to: "/attractions/caesarea/",
    photo: airport["caesarea"]!,
  },
  food: {
    title: "What to eat in Israel",
    description:
      "Discover dishes, snacks and market favourites. Arrive at your tasting walk with a few flavours you would love to try.",
    to: travelGuidePaths.food,
    photo: migration["what-to-eat-in-israel"],
  },
  eilat: {
    title: "Eilat & the Red Sea",
    description:
      "Plan your stay around the waterfront, beaches and nearby desert. Leave time between activities to enjoy the southern coast.",
    to: "/attractions/eilat/",
    photo: airport["eilat"]!,
  },
  tips: {
    title: "Israel travel tips",
    description:
      "Prepare the everyday essentials for a smoother visit. Find practical advice for planning your days and moving between destinations.",
    to: travelGuidePaths.travelTips,
    photo: {
      src: "/images/attractions/ramon-crater.webp",
      alt: "Desert mountains and crater in southern Israel",
    },
  },
};

export type TourCategory = {
  id: TourCategoryId;
  title: string;
  shortTitle: string;
  description: string;
  intro: string;
  photo: GuidePhoto;
  match: { destinations?: TourPlaceId[]; tags?: TourTagId[] };
  paragraphs: string[];
  choices: { title: string; text: string }[];
  faqs: { q: string; a: string }[];
  reading: ReadingId[];
};

export const tourCategories: TourCategory[] = [
  {
    id: "jerusalem",
    title: "Jerusalem tours & day trips",
    shortTitle: "Jerusalem",
    description:
      "Compare Jerusalem tours by price, duration and departure city. Find Old City walks, private guides and day trips from Tel Aviv to Jerusalem and Bethlehem.",
    intro:
      "Discover Jerusalem's historic quarters, sacred landmarks and panoramic viewpoints. Choose a guided walking tour, a full-day experience or a private journey tailored to your interests.",
    photo: migration["EXISTING:jerusalem"],
    match: { destinations: ["jerusalem"] },
    paragraphs: [
      "Explore Jerusalem's Old City on foot, through historic stone streets, colourful markets and sacred landmarks. Tours starting in Jerusalem allow more time for sightseeing, while departures from Tel Aviv include travel to Jerusalem.",
      "For a first visit, I recommend dedicating a full day to Jerusalem. Jerusalem–Bethlehem itineraries involve more travel and crossing arrangements. Check the operator's current requirements. My private-driver service offers flexible transport along your chosen itinerary, with a licensed guide available by separate arrangement.",
    ],
    choices: [
      {
        title: "Jerusalem in a day",
        text: "Ideal for first-time visitors, combining panoramic viewpoints, a guided walk through the Old City and transport from your departure city.",
      },
      {
        title: "Jerusalem & Bethlehem",
        text: "Visit the historic and religious landmarks of Jerusalem and Bethlehem on the same day. Allow for less time in each place and confirm crossing requirements.",
      },
      {
        title: "Your own pace",
        text: "Choose a private guide for an in-depth visit, or arrange a private car and driver for a customized itinerary.",
      },
    ],
    faqs: [
      {
        q: "Does a Jerusalem tour always start in Jerusalem?",
        a: "You can join a Jerusalem tour departing from either Jerusalem or Tel Aviv. A tour from Tel Aviv includes travel to Jerusalem, while a Jerusalem departure starts locally.",
      },
      {
        q: "Will I visit every major holy site?",
        a: "Compare the landmarks and visit durations included in each tour. Religious events, opening arrangements and operating days can change the route.",
      },
      {
        q: "Is a walking tour suitable for everyone?",
        a: "Old City streets include uneven paving, slopes and steps. Tell the operator about mobility needs and ask about the actual walking route before choosing a tour.",
      },
      {
        q: "How much does a Jerusalem tour cost?",
        a: "The four-hour Old City walk starts at US$53 per person and the full-day trip from Tel Aviv at US$95 per person (as of December 2026). For a private tour, check whether the listed price covers your whole group.",
      },
      {
        q: "Is a half-day tour enough to see Jerusalem?",
        a: "Three to four hours is enough for a focused Old City walk. Allow a full day to add a viewpoint, museum or market and time for lunch.",
      },
      {
        q: "Can I take a Jerusalem tour on Shabbat?",
        a: "Some operators offer Saturday departures. Confirm the itinerary and return transport before booking, especially if you are staying in Tel Aviv.",
      },
      {
        q: "Should I book a private or group tour?",
        a: "Choose a group tour for a fixed itinerary and a simple per-person price. A private guide can adapt the pace, stops and time at each site to your group.",
      },
      {
        q: "Can I visit Jerusalem and Bethlehem in one day?",
        a: "Yes. Allow around ten hours for a combined tour. Check the pickup location, required documents and how much time the itinerary leaves for each city.",
      },
    ],
    reading: ["jerusalem", "bethlehem", "baptism", "tips"],
  },
  {
    id: "tel-aviv-jaffa",
    title: "Tel Aviv & Jaffa tours",
    shortTitle: "Tel Aviv & Jaffa",
    description:
      "Discover Tel Aviv and Old Jaffa through guided walks, street art, architecture and Carmel Market tastings. Compare duration, meeting points and inclusions.",
    intro:
      "Follow Jaffa's lanes down to the sea, explore Tel Aviv's creative neighborhoods or taste your way through the market. Most local experiences last a few hours.",
    photo: {
      src: telAvivTourHero,
      alt: "Panoramic view of Tel Aviv's Mediterranean coast and skyline",
    },
    match: { destinations: ["tel-aviv"] },
    paragraphs: [
      "I recommend exploring Tel Aviv and Jaffa through their distinctive neighborhoods: historic Jaffa, Neve Tzedek, the White City's architecture, Florentin's street art and Carmel Market's food stalls. Choose between guided walking tours, cycling tours and self-guided audio tours.",
      "Most guided walks start at a designated meeting point. Confirm where your tour ends and whether food, bicycle equipment or museum admission is included. I offer flexible private transport between your preferred stops. Professional guiding can be arranged separately.",
    ],
    choices: [
      {
        title: "Old Jaffa & city highlights",
        text: "Explore Jaffa's historic streets, the Mediterranean coastline and Tel Aviv's charming neighborhoods.",
      },
      {
        title: "Street art & local stories",
        text: "Explore colorful murals and local street art on a guided walk through the city. Ideal when you already know the city's main landmarks.",
      },
      {
        title: "Markets & tastings",
        text: "Discover local culinary traditions through market tastings, with food and dietary options varying by tour.",
      },
    ],
    faqs: [
      {
        q: "Are these guided walking tours or other experiences?",
        a: "Choose from guided walking tours, cycling tours and self-guided audio experiences. Each tour card gives the duration and format. Check the actual meeting point and mobility requirements on the booking page.",
      },
      {
        q: "Can I combine Jaffa with Carmel Market?",
        a: "Yes. Some longer guided walks connect Jaffa, Neve Tzedek and Carmel Market. For a shorter outing, choose a dedicated Jaffa walk or market tasting, and check whether the tour ends where it began.",
      },
      {
        q: "Are food tastings included on every tour?",
        a: "Tastings are included on dedicated food tours and other tours that list them. Check which tastings are included and whether the tour accommodates your dietary needs.",
      },
      {
        q: "Can I explore Tel Aviv & Jaffa with a private driver?",
        a: "Yes. I can plan a flexible transport itinerary with pickup and stops agreed in advance. I provide private transport and can arrange a licensed guide separately upon request.",
      },
      {
        q: "What should I know about weekends and the weather?",
        a: "Market stalls, museums and public transport can have different Friday, Saturday and holiday schedules. In hot weather, carry water and plan shade breaks. The historic lanes of Jaffa include slopes, steps and uneven paving.",
      },
      {
        q: "How much does a Tel Aviv tour cost?",
        a: "The self-guided White City audio walk starts at US$9.99 per person and the street art walk at US$65 per person (as of December 2026). Check the booking page for current prices.",
      },
      {
        q: "Can I visit Jaffa and Tel Aviv on the same tour?",
        a: "Yes. Several walking and cycling itineraries combine Old Jaffa with Tel Aviv neighborhoods. Compare the meeting point, route and duration before booking.",
      },
      {
        q: "Are Tel Aviv tours available on Shabbat?",
        a: "Some tours operate on Saturdays. Confirm the departure, market stops and return travel for your date.",
      },
    ],
    reading: ["jaffa", "telAviv", "food", "tips"],
  },
  {
    id: "masada-dead-sea",
    title: "Masada & Dead Sea tours",
    shortTitle: "Masada & the Dead Sea",
    description:
      "Compare Masada and Dead Sea tours from Jerusalem or Tel Aviv: guided day trips, sunrise hikes, Ein Gedi, beach visits and private transport.",
    intro:
      "Explore the ancient fortress of Masada and float in the Dead Sea on a day trip from Jerusalem or Tel Aviv. Compare classic guided tours, sunrise hikes, Ein Gedi combinations and relaxed beach days.",
    photo: migration["EXISTING:masada"],
    match: { destinations: ["masada", "dead-sea", "ein-gedi"] },
    paragraphs: [
      "Tours depart from Jerusalem and Tel Aviv. Classic tours usually pair a guided visit to Masada with time at a designated Dead Sea beach. Sunrise options begin very early and often involve the steep Snake Path hike, while Dead Sea-only trips leave more time for relaxing by the water.",
      "National-park and cable-car tickets, reserve admission, beach access, meals and guiding may be charged separately.",
      "Ein Gedi's walking routes have changed following flood damage, and some advertised itineraries may visit an alternative location. Check the Israel Nature and Parks Authority website for open trails and advance booking requirements. For a flexible private day, I can arrange transport from Jerusalem or Tel Aviv, with your stops and return time agreed in advance.",
    ],
    choices: [
      {
        title: "Masada and beach",
        text: "Combine fortress history and dramatic desert views with time at a designated Dead Sea bathing area.",
      },
      {
        title: "Sunrise and Ein Gedi",
        text: "Start early for a day of desert hiking, with a steep climb to Masada on some tours. Confirm reserve access and your fitness for the hike.",
      },
      {
        title: "Dead Sea beach day",
        text: "Enjoy a relaxing day at the Dead Sea or arrange a customized private trip.",
      },
    ],
    faqs: [
      {
        q: "Can I start a Masada and Dead Sea tour from Jerusalem or Tel Aviv?",
        a: "Yes. The catalog includes departures from both cities. Compare departure locations, journey times and sightseeing durations when choosing your tour.",
      },
      {
        q: "Is the Masada cable car included in the tour price?",
        a: "National-park admission and cable-car tickets are included in some tours and charged separately on others. On sunrise itineraries, the ascent may be a demanding hike on the Snake Path rather than a cable-car ride.",
      },
      {
        q: "Can I visit Ein Gedi on a combined day tour?",
        a: "Some tours advertise Ein Gedi, but floods have changed trail access and operators may substitute another location. Check current reserve information, advance-registration requirements and the operator's confirmed itinerary.",
      },
      {
        q: "Are there tours that visit only the Dead Sea?",
        a: "Yes. Dead Sea relaxation tours give you more time for floating in the water and relaxing on the beach. Confirm the designated beach, bathing facilities, admission fees and pickup location before booking.",
      },
      {
        q: "Can I arrange a private car and driver?",
        a: "Yes. I can arrange a private day trip with a driver from Jerusalem or Tel Aviv, tailored to your preferred route and stops. My private-driver service covers transport along your agreed itinerary, with guiding, admission fees and meals arranged separately.",
      },
      {
        q: "Which tour is easiest if I prefer less walking?",
        a: "Choose a classic guided tour using the cable car or a beach-only day. Ask about stairs, walking distances, beach access and how the operator accommodates mobility needs.",
      },
      {
        q: "How much free time will I have at the Dead Sea?",
        a: "Beach-only tours generally allow more time than routes adding Masada and Ein Gedi. Confirm the duration of the beach stop and whether changing facilities and showers are available.",
      },
      {
        q: "Should I book a shared tour or a private tour?",
        a: "A group tour is typically priced per traveler. A private guided tour offers more flexibility and may vary in price with group size. My own car-and-driver service covers transport, not a licensed guide.",
      },
    ],
    reading: ["masada", "deadSea", "einGedi", "tips"],
  },
  {
    id: "bethlehem-jericho",
    title: "Bethlehem, Jericho & Qasr al-Yahud tours",
    shortTitle: "Bethlehem, Jericho & Qasr al-Yahud",
    description:
      "Compare Bethlehem, Jericho and Qasr al-Yahud tours from Jerusalem and Tel Aviv, with routes, entry requirements and licensed guiding options.",
    intro:
      "Explore Bethlehem, the ancient city of Jericho and Qasr al-Yahud, the Jordan River baptismal site near Jericho. Compare Bethlehem-only visits with full-day tours that include Jericho and the baptismal site, departing from Jerusalem or Tel Aviv.",
    photo: migration["jerusalem-to-bethlehem"],
    match: { destinations: ["bethlehem", "jericho"] },
    paragraphs: [
      "Explore Bethlehem on a shorter guided tour, or combine Bethlehem, Jericho and the Jordan River in a full-day excursion. Short Bethlehem trips usually focus on the Church of the Nativity, Manger Square and Shepherds' Field. Longer day tours can add Jericho's archaeological and biblical sites and, on selected routes, a stop at Qasr al-Yahud on the lower Jordan River.",
      "If you wish to visit Qasr al-Yahud, select an itinerary that includes this Jordan River baptismal site. Arrange any baptism ceremony separately with the supplier. Visits to the Church of the Nativity and its grotto can be affected by services, restoration and queues.",
      "Bethlehem and parts of Jericho are in Palestinian Authority-administered areas, and entry rules, passport eligibility, checkpoints, local guide and vehicle arrangements depend on the visitor and itinerary. Some operators restrict participation by nationality. Confirm eligibility and permitted access directly with the operator for your travel date before paying.",
    ],
    choices: [
      {
        title: "Bethlehem highlights",
        text: "Visit the Church of the Nativity and other important Christian sites in Bethlehem.",
      },
      {
        title: "Bethlehem, Jericho and Qasr al-Yahud",
        text: "A full-day pilgrimage exploring Bethlehem's Christian landmarks, ancient Jericho and the Jordan River baptismal site.",
      },
      {
        title: "Group tours & private guides",
        text: "Compare group sizes, departure locations, transport, local guiding arrangements and included admission fees.",
      },
    ],
    faqs: [
      {
        q: "Do all tours on this page visit Bethlehem, Jericho and Qasr al-Yahud?",
        a: "Some focus on Bethlehem, while others combine it with Jericho and Qasr al-Yahud. Check which sites your chosen tour visits before booking.",
      },
      {
        q: "Which Jordan River baptismal site is relevant to these itineraries?",
        a: "Qasr al-Yahud, also written Kasr el-Yahud, is the baptismal site on the lower Jordan River near Jericho. Select a tour that includes a visit to this site.",
      },
      {
        q: "Can I depart from Jerusalem or Tel Aviv?",
        a: "Tours depart from Jerusalem or Tel Aviv, depending on the itinerary. Filter tours by departure city, then check the meeting point, whether hotel pickup is available and where the tour ends.",
      },
      {
        q: "Can every traveler enter Bethlehem and Jericho?",
        a: "No. Entry and transit depend on nationality, travel documents, current security measures and the route. Some booking products explicitly restrict Israeli passport holders. Confirm your circumstances with the operator and current official guidance before purchasing.",
      },
      {
        q: "Is baptism or entry to the Nativity Grotto guaranteed?",
        a: "Visits to Qasr al-Yahud may include sightseeing. Arrange a baptism ceremony separately if you wish to be baptized. Grotto entry depends on religious services, restoration work, queues and available time.",
      },
      {
        q: "Do tours use local guides or change vehicles at checkpoints?",
        a: "Sometimes. Bethlehem trips may involve locally licensed guides, a vehicle change or a checkpoint handover. The arrangements differ by operator, traveler eligibility and date. Ask the provider to confirm the complete pickup, guiding and return plan.",
      },
      {
        q: "What should I bring for a tour of Bethlehem and Jericho?",
        a: "Carry the travel documents specified by the operator, water, sun protection, comfortable shoes and clothing covering shoulders and knees for churches. Check current entry eligibility and government travel advice before departure.",
      },
      {
        q: "Can I visit Jericho and Qasr al-Yahud without visiting Bethlehem?",
        a: "Yes. Choose a Jericho and Jordan River itinerary that does not include Bethlehem, and check the specific stops and access rules.",
      },
      {
        q: "Should I choose a half-day or full-day tour?",
        a: "A half-day Bethlehem tour is suitable for the main church sites. A full day gives you time to add Jericho, Jerusalem or a Dead Sea stop. Leave extra time for crossing and church queues.",
      },
    ],
    reading: ["bethlehem", "baptism", "jerusalem", "tips"],
  },
  {
    id: "nazareth-galilee",
    title: "Nazareth & Sea of Galilee tours",
    shortTitle: "Nazareth & Sea of Galilee",
    description:
      "Compare Nazareth and Sea of Galilee tours from Tel Aviv and Jerusalem, including biblical sites, guided day trips and private Galilee routes.",
    intro:
      "Discover Nazareth's historic churches and the lakeside sites where the Gospel stories unfolded. Compare guided day trips from Jerusalem or Tel Aviv, a private tour with Haifa pickup and a shorter walk in Nazareth. You can also arrange private transport around the Galilee.",
    photo: migration["EXISTING:galilee"],
    match: { destinations: ["nazareth", "galilee"] },
    paragraphs: [
      "A typical full-day route connects Nazareth’s Basilica of the Annunciation with selected sites around the Sea of Galilee, such as Capernaum, Tabgha and the Mount of Beatitudes. Some routes pass Cana or Mount Tabor on the way to the lake.",
      "Travel from Jerusalem normally takes longer than from Tel Aviv. When booking a group tour, check the pickup location, guiding language, included admission fees, time at each site and return time. I offer private transport around the Galilee, with licensed guiding available by separate arrangement.",
      "Some Galilee tours also stop at Yardenit, the baptismal site on the Jordan River near the southern end of the lake. Arrange any baptism ceremony separately. Confirm religious-site opening hours, modest dress, site access and any ceremony requirements before booking.",
    ],
    choices: [
      {
        title: "Nazareth and lakeside churches",
        text: "Combine the Annunciation, Capernaum, Tabgha and selected viewpoints in one guided day.",
      },
      {
        title: "Galilee with a Jordan River visit",
        text: "Visit Yardenit, the Jordan River baptismal site near the southern end of the Sea of Galilee, on selected tours.",
      },
      {
        title: "Private tours & personal driver",
        text: "Book a private guided tour or arrange a private driver and choose your own stops.",
      },
    ],
    faqs: [
      {
        q: "Can I join a Nazareth and Sea of Galilee day tour from Jerusalem or Tel Aviv?",
        a: "Yes. Tours depart from both Jerusalem and Tel Aviv, with different pickup locations and journey times. Select the correct departure on the booking page and confirm the actual pickup point.",
      },
      {
        q: "Do all the tours visit Capernaum, Tabgha and the Mount of Beatitudes?",
        a: "Itineraries range from guided visits to panoramic stops and scenic drives past religious landmarks. Check the stops and ticket inclusions for the product and date you choose.",
      },
      {
        q: "Do Galilee tours include a Jordan River baptism?",
        a: "Some routes stop at Yardenit, near the southern end of the Sea of Galilee. Arrange a baptism ceremony separately with the provider.",
      },
      {
        q: "What is the difference between a private guided tour and a private driver?",
        a: "An externally listed private guided tour includes the guiding described in that product. My own private car-and-driver service provides transport and an itinerary agreed with you. Licensed guiding, admission fees and meals are separate.",
      },
      {
        q: "Can I see Nazareth and the Sea of Galilee in one day?",
        a: "Yes, although the schedule can be long, especially when starting in Jerusalem. Prioritise the sites most important to you and allow for travel, security or access changes and queues at churches.",
      },
      {
        q: "Are these the same as Haifa Port shore excursions?",
        a: "For cruise-terminal pickup and return around your ship’s schedule, choose dedicated shore excursions.",
      },
    ],
    reading: ["nazareth", "galilee", "baptism", "tips"],
  },
  {
    id: "northern-coast",
    title: "Caesarea, Haifa & Acre tours",
    shortTitle: "Caesarea, Haifa & Acre",
    description:
      "Compare Caesarea, Haifa and Acre day tours from Tel Aviv and Jerusalem, including group excursions, private guides and flexible transport.",
    intro:
      "Follow Israel’s Mediterranean coast from Roman Caesarea through Haifa’s hillside viewpoints to the historic harbour and markets of Akko (Acre). Compare guided day trips from Tel Aviv or Jerusalem, shorter activities in Haifa and Caesarea, or arrange a flexible day with your own driver.",
    photo: airport["caesarea"]!,
    match: { destinations: ["caesarea", "haifa", "akko"] },
    paragraphs: [
      "Explore three of Israel's most fascinating coastal destinations: Caesarea’s Roman theatre and archaeological harbour, Haifa’s Bahá’í Gardens setting and Akko’s UNESCO-listed Old City. Shared tours usually stop at a panoramic viewpoint overlooking the Bahá’í Gardens. Guided visits inside the terraces require separate arrangements. Allow time for Caesarea’s archaeological park and Akko’s underground attractions. Admission arrangements vary.",
      "Some itineraries also include Rosh Hanikra, near the Lebanese border. Access to the grottos and coastal border area can change. Confirm the route and alternatives with the operator.",
      "Day trips from Jerusalem generally involve longer travel times than departures from Tel Aviv. Compare group size, meeting point, included tickets, language and the available time in each city. I offer flexible private transport along the northern coast, with licensed guiding and admission tickets arranged separately.",
    ],
    choices: [
      {
        title: "Classic coast & archaeology",
        text: "A full-day guided excursion combining Caesarea's Roman ruins, Haifa's panoramic views and Akko's historic streets.",
      },
      {
        title: "Small group or private guide",
        text: "Choose a smaller group or a licensed private guide for more time at your preferred historical sites.",
      },
      {
        title: "Flexible driver-only day",
        text: "Arrange a private driver from Tel Aviv or Jerusalem and choose the coastal attractions you'd like to visit.",
      },
    ],
    faqs: [
      {
        q: "Can I depart from Jerusalem as well as Tel Aviv?",
        a: "Yes. The catalog lists options from both cities. Journeys from Jerusalem are normally longer. Select the correct departure and verify the meeting point, pickup arrangements and duration on the booking page.",
      },
      {
        q: "Do all tours visit Caesarea, Haifa and Akko?",
        a: "Tours vary in the time spent in each city, the attractions visited and the guided walks included. Check the listed stops and visit durations.",
      },
      {
        q: "Is entry to the Bahá’í Gardens included?",
        a: "Many tours stop at an outside viewpoint with a view of the terraces. Check official garden visiting rules and the operator's exact plans.",
      },
      {
        q: "Can I visit the Rosh Hanikra grottos on the same day?",
        a: "Some advertised coastal tours include Rosh Hanikra, but its access and operating arrangements near the northern border can change. Confirm current access to the grottos and an alternative plan before booking.",
      },
      {
        q: "Are entry tickets for Caesarea and Akko included?",
        a: "Inclusions vary. Some shared tours include national-park and Crusader-attraction tickets, while small-group and private options may charge separately. Compare the included admissions shown by each operator.",
      },
      {
        q: "How does a private driver differ from a private guided tour?",
        a: "Private guided tours include the guiding services described by the tour operator. My private driving service covers transport and agreed stops. A licensed guide, attraction tickets and meals are separate unless specifically included in the quote.",
      },
      {
        q: "Can I use these tours when arriving by cruise ship?",
        a: "Cruise passengers should choose excursions specifically arranged around their ship's arrival and departure times. Use the dedicated Haifa or Ashdod shore-excursion pages and confirm your ship's arrival, terminal and all-aboard time.",
      },
    ],
    reading: ["caesarea", "haifa", "akko", "tips"],
  },
  {
    id: "negev-ramon",
    title: "Negev Desert & Ramon Crater tours",
    shortTitle: "Negev & Ramon Crater",
    description:
      "Compare guided jeep safaris, desert hikes, geological tours, stargazing and rappelling at Makhtesh Ramon near Mitzpe Ramon in the Negev.",
    intro:
      "Discover the dramatic rock formations of Makhtesh Ramon, the vast erosion crater in Israel's Negev Desert. Compare short 4×4 safaris, geological explorations, stargazing, supervised cliff activities and longer desert heritage days from Mitzpe Ramon or selected central Israel cities.",
    photo: { src: ramonClouds, alt: "Wide view of Makhtesh Ramon beneath a cloudy sky" },
    match: { destinations: ["ramon-crater"] },
    paragraphs: [
      "Most tours depart from Mitzpe Ramon or offer local pickup. The booking platform may classify them under Sde Boker, even when the actual meeting point is in Mitzpe Ramon. Arrange your own transport to Mitzpe Ramon unless it is included in your tour.",
      "Short jeep and geology tours explore colorful rock formations, dry riverbeds and panoramic viewpoints. Longer excursions may include hiking, sunset stops or rappelling. Check the physical requirements, minimum age, accessibility, equipment, group size and duration of your chosen activity.",
      "The Negev is exposed to heat and flash-flood risks even when local weather looks clear. Check current Israel Nature and Parks Authority warnings, trail closures, weather forecasts and the operator's safety and cancellation guidance. Desert access and stargazing depend on weather and local conditions.",
    ],
    choices: [
      {
        title: "2-hour crater jeep safari",
        text: "Explore the crater's geological formations and spectacular viewpoints on a two-hour jeep tour.",
      },
      {
        title: "Hiking & adventure",
        text: "Choose a longer jeep tour, guided hike or supervised rappelling activity that suits your group's abilities.",
      },
      {
        title: "Sunset & desert skies",
        text: "Watch the sunset over the desert or enjoy guided stargazing on a clear night.",
      },
    ],
    faqs: [
      {
        q: "Do all these tours include transport from Tel Aviv or Jerusalem?",
        a: "Most start in Mitzpe Ramon, even when the platform labels the broader region Sde Boker. The private Negev day trip includes selected Tel Aviv or Jerusalem pickup. Confirm the actual departure option when booking.",
      },
      {
        q: "Is Ramon Crater an impact crater?",
        a: "Makhtesh Ramon is a vast natural depression shaped by geological processes and erosion over millions of years.",
      },
      {
        q: "Which activities are suitable for children or first-time visitors?",
        a: "Shorter guided jeep or geology outings may suit more visitors. Rappelling and longer hikes have different participation requirements. Check minimum ages, mobility and safety instructions with the provider.",
      },
      {
        q: "Can I combine stargazing and a jeep tour?",
        a: "Some operators combine sunset jeep tours with guided stargazing. Clear skies, timing and the exact activity depend on the booked option and weather.",
      },
      {
        q: "Can desert routes close without notice?",
        a: "Yes. Flash floods, extreme heat and other restrictions can affect trails and access. Check the official parks authority and your operator shortly before travelling.",
      },
      {
        q: "Are these the same as Masada and Dead Sea tours?",
        a: "No. This category focuses on Mitzpe Ramon and Makhtesh Ramon in the central Negev. Masada and Dead Sea day tours appear in their own category.",
      },
    ],
    reading: ["masada", "deadSea", "eilat", "tips"],
  },
  {
    id: "golan-heights",
    title: "Golan Heights tours",
    shortTitle: "Golan Heights",
    description:
      "Compare Golan Heights day trips, private Jeep and nature tours, and a two-day northern itinerary covering Mount Bental, Katzrin and Banias.",
    intro:
      "Explore the high plateau above the Sea of Galilee, from Mount Bental's expansive views to the ancient sites and scenic valleys of the Golan Heights. Compare group trips from Tel Aviv and Jerusalem, private guiding, nature reserve visits and a two-day northern Israel itinerary.",
    photo: {
      src: golanBentalView,
      alt: "View from Mount Bental across the Golan Heights",
      sourceUrl:
        "https://commons.wikimedia.org/wiki/File:131596_views_from_mount_bental_in_ramat_-_the_golan_heigh_PikiWiki_Israel.jpg",
      credit: "PikiWiki Israel · CC license and author details on Wikimedia Commons",
    },
    match: { destinations: ["golan"] },
    paragraphs: [
      "A typical Golan day trip visits Mount Bental, Katzrin or local archaeological sites and overlooks. Longer routes may offer time at Ein Keshatot, Tel Dan, Banias or Nimrod Fortress. Choose a tour that includes the sites you want to explore, and check whether admission fees are included.",
      "Allow a full day for guided excursions to the Golan Heights from Tel Aviv or Jerusalem. Private guided tours offer greater flexibility in pickup locations, sightseeing stops and time spent at each attraction, subject to current access restrictions.",
      "Parts of the Golan are close to military zones and the UN-monitored separation area. Current travel warnings, possible minefield areas, weather and temporary park or trail closures can change routes at short notice. Avoid unmarked tracks, heed all signs and check authoritative instructions and the operator's confirmed itinerary before booking.",
    ],
    choices: [
      {
        title: "Classic Golan day trip",
        text: "Visit Mount Bental and Katzrin on a shared guided trip from Tel Aviv or Jerusalem.",
      },
      {
        title: "Nature and archaeology",
        text: "Explore nature reserves and historic sites such as Banias, Nimrod Fortress and Ein Keshatot on selected tours.",
      },
      {
        title: "Private guiding & off-road",
        text: "Private guided tours offer greater flexibility. Confirm current access restrictions and safety requirements before booking.",
      },
    ],
    faqs: [
      {
        q: "Is this category limited to the Golan Heights?",
        a: "These tours focus on the Golan Heights, with some itineraries also visiting the Sea of Galilee or Tel Dan along the way.",
      },
      {
        q: "Can I depart from Jerusalem or Tel Aviv?",
        a: "Yes. Several tours list pickup from those cities, while others meet locally in northern Israel. Check each booking page for the actual departure and return plan.",
      },
      {
        q: "Are Mount Bental and Katzrin included on every tour?",
        a: "Mount Bental and Katzrin are popular stops, while private tours and jeep excursions also explore other parts of the Golan Heights. Read the detailed stop list.",
      },
      {
        q: "Can I visit Banias waterfalls or Nimrod Fortress?",
        a: "Only when the operator lists them and access is permitted. Some trips instead offer viewpoints, and admissions may be separate. Current park and security restrictions can change.",
      },
      {
        q: "Is it safe to leave marked routes?",
        a: "No. Some areas have unexploded ordnance or minefield hazards, and there are military restrictions near the border. Stay on approved roads and paths and follow official warnings and tour-operator instructions.",
      },
      {
        q: "Do these listings guarantee a tour is operating?",
        a: "Availability depends on the travel date. Verify the departure, sites, security restrictions and cancellation terms directly before paying.",
      },
    ],
    reading: ["galilee", "nazareth", "haifa", "tips"],
  },
  {
    id: "food-markets",
    title: "Food & market tours in Israel",
    shortTitle: "Food & markets",
    description:
      "Compare Jerusalem and Tel Aviv food tours, Mahane Yehuda and Levinsky Market tastings, Israeli home cooking, and private culinary walks.",
    intro:
      "Discover Israeli food through the markets, neighborhoods and people who make it. Compare tastings in Jerusalem’s Mahane Yehuda Market with culinary walks, market visits and a cooking workshop in Tel Aviv. A hosted Shabbat dinner offers another way to experience local traditions.",
    photo: migration["what-to-eat-in-israel"],
    match: { tags: ["food"] },
    paragraphs: [
      "Jerusalem's Mahane Yehuda tours concentrate on the stalls and food traditions of one bustling market. Tel Aviv options range from Levinsky and Carmel Market tastings to a longer Jaffa-to-Carmel walk and a hands-on cooking workshop.",
      "A guided market tour usually lasts two to three hours. Longer culinary tours combine food tastings with neighborhood history, architecture and guided walks. A private culinary guide offers flexibility, but check the exact itinerary and whether drinks or a full meal are included.",
      "Markets and independent stalls follow different Friday, Shabbat and holiday schedules. Tell the supplier about allergies, vegetarian options, kosher needs and any other restrictions before booking. Ask which food stops can offer suitable substitutions. Most listings start at a designated city meeting point.",
    ],
    choices: [
      {
        title: "Jerusalem market tastings",
        text: "Explore Mahane Yehuda Market, sample local delicacies and learn about Jerusalem's culinary traditions.",
      },
      {
        title: "Tel Aviv's food neighborhoods",
        text: "Explore Carmel or Levinsky markets, or combine Jaffa's streets with market tastings.",
      },
      {
        title: "Cooking workshops & private food tours",
        text: "Try a hands-on cooking class in a local home or arrange a private guide focused on your tastes.",
      },
    ],
    faqs: [
      {
        q: "Where do food tours start?",
        a: "Jerusalem food tours start at designated city meeting points, while Tel Aviv tours typically begin near the markets or in Jaffa. Hotel pickup is not generally included. Confirm the exact address and end point with the operator.",
      },
      {
        q: "Do market tastings count as a full meal?",
        a: "Some tours provide several substantial samples, while others combine small tastes with sightseeing. Check the inclusions, drinks and expected food quantities before booking.",
      },
      {
        q: "Are there vegetarian, vegan or kosher options?",
        a: "Some operators can adapt tastings, but no single dietary option is guaranteed across every stall. Ask about allergies, vegetarian or vegan needs, kosher certification and possible substitutions before purchasing.",
      },
      {
        q: "Which market should I choose: Mahane Yehuda, Carmel or Levinsky?",
        a: "Mahane Yehuda is in Jerusalem and combines an energetic produce market with varied local food traditions. In Tel Aviv, Carmel Market is known for its lively food stalls and fresh produce, while Levinsky Market is particularly popular for spices and specialty foods. Choose by where you are staying, the exact itinerary and the food that interests you.",
      },
      {
        q: "Are markets open on Friday or Saturday?",
        a: "Hours vary by city and stall. Many Jewish-operated stalls close before Shabbat and remain closed on Saturday, with changes around religious holidays. Check your tour's operating date and the actual stops with the operator.",
      },
      {
        q: "Is a cooking class the same as a tasting walk?",
        a: "A cooking workshop offers hands-on experience preparing local dishes and enjoying a meal together, depending on the program. Tasting walks focus on visiting stalls, sampling food and learning from a local guide.",
      },
    ],
    reading: ["food", "jerusalem", "jaffa", "telAviv"],
  },
  {
    id: "eilat-red-sea",
    title: "Eilat & Red Sea activities",
    shortTitle: "Eilat & the Red Sea",
    description:
      "Compare Eilat glass-bottom cruises, reef snorkeling, introductory scuba diving, Timna Park and Red Canyon jeep tours, night desert outings and mountain biking.",
    intro:
      "Enjoy Eilat's Red Sea setting on a glass-bottom cruise, guided snorkeling trip or introductory scuba dive. Explore the desert on Jeep outings to Timna Park, the Red Canyon and the Eilat Mountains, or choose an electric mountain bike ride.",
    photo: airport["eilat"]!,
    match: { destinations: ["eilat"] },
    paragraphs: [
      "Most experiences on this page start at local meeting points in Eilat. Arrange travel from Jerusalem or Tel Aviv separately. Boat trips and snorkeling excursions offer opportunities to explore the Red Sea's marine life. Jeep excursions explore the surrounding mountains and desert landscapes, with selected tours including guided hikes, scenic stops and refreshments.",
      "A glass-bottom boat cruise is a relaxing way to enjoy the Red Sea and its underwater scenery from the boat. For guided snorkelling, you should be comfortable swimming in the sea and use suitable equipment. Check how long you'll spend in the water, the swimming requirements, minimum age and what's included. The advertised duration may also include instruction and preparation.",
      "Timna Park and the Red Canyon offer opportunities to explore the desert beyond Eilat. Walking routes can involve steps or ladders, rough ground and exposure to heat. Confirm your hotel's pickup eligibility, physical requirements, site admissions, the planned route and weather-related cancellation terms directly with the supplier.",
    ],
    choices: [
      {
        title: "Glass-bottom boat cruises",
        text: "Enjoy coastal scenery and underwater viewing aboard a glass-bottom boat.",
      },
      {
        title: "Guided reef snorkeling",
        text: "Choose guided reef snorkeling and check swimming ability, equipment and actual time at sea.",
      },
      {
        title: "Desert & canyon adventures",
        text: "Explore Timna, the Red Canyon or the Eilat Mountains by jeep, with hiking requirements that vary by route.",
      },
    ],
    faqs: [
      {
        q: "Do activities include transport from Tel Aviv or Jerusalem?",
        a: "The activities listed here depart from Eilat. Arrange travel to Eilat and accommodation separately, then check whether your selected activity offers local hotel pickup.",
      },
      {
        q: "Do I need to swim for a glass-bottom boat cruise?",
        a: "No. Passengers remain on board for the advertised cruise. Confirm boarding access, trip duration and any accessibility requirements before booking.",
      },
      {
        q: "How long is the snorkeling session?",
        a: "The listed total duration can include check-in, instruction and equipment preparation. Ask how much time you'll spend snorkelling, what swimming skills are required and whether equipment is included in the price.",
      },
      {
        q: "Are Timna Park and the Red Canyon the same tour?",
        a: "Timna Park features geological formations and archaeological remains, while the Red Canyon offers hiking through narrow rock passages, with ladders along some routes. Choose a listing that explicitly names your preferred location.",
      },
      {
        q: "Are desert jeep tours suitable for children?",
        a: "Requirements vary by route and operator. Check ages, child seats, rough-road conditions, hiking or ladder sections and any medical restrictions. A jeep ride alone is different from a combined jeep-and-hike outing.",
      },
      {
        q: "Is the introductory scuba dive suitable for beginners?",
        a: "The introductory activity is designed for first-time divers with an instructor. Confirm age, swimming ability, equipment, medical screening and the actual dive duration before booking.",
      },
      {
        q: "Can wind, heat or weather cancel an activity?",
        a: "Yes. Sea conditions can affect cruises and snorkeling, while floods, heat and access restrictions can affect desert routes. Confirm official safety advice and the operator's cancellation or rescheduling policy close to your date.",
      },
    ],
    reading: ["eilat", "tips", "deadSea", "food"],
  },
];

export function getTourCategory(id: TourCategoryId) {
  return tourCategories.find((category) => category.id === id)!;
}
export function tourReadingGuides(id: TourCategoryId) {
  return getTourCategory(id).reading.map((key) => reading[key]);
}
// A scenic hub cover distinct from the ten destination covers, with local responsive variants.
export const toursHubHero = tourPhotos["ramon-twilight-stars"]!;
export const toursHubPrivatePhoto = tourPhotos["ramon-day-tel-aviv"]!;
export const toursHubRecommendedIds = [
  "jerusalem-old-city-walk",
  "masada-dead-sea-tel-aviv",
  "nazareth-galilee-tel-aviv",
  "coast-coach-tel-aviv",
  "tel-aviv-carmel-group",
  "ramon-jeep-adventure",
] as const;
export const toursHubGuides = [
  {
    ...reading.jerusalem,
    photo: {
      src: "/images/attractions/jerusalem.webp",
      alt: "The Old City of Jerusalem viewed across its hills",
    },
  },
  {
    ...reading.masada,
    photo: { src: "/images/tours/masada-ruins.webp", alt: "Ancient ruins at Masada" },
  },
  {
    ...reading.jaffa,
    photo: { src: "/images/attractions/tel-aviv-jaffa.webp", alt: "Boats in Jaffa's old harbour" },
  },
  {
    ...reading.galilee,
    photo: { src: "/images/attractions/sea-of-galilee.webp", alt: "View of the Sea of Galilee" },
  },
];
export const TOURS_UPDATED_DATE = "2026-11-26";
export const toursHubTitle = "Tours & day trips in Israel";
export const toursHubDescription =
  "Compare Israel tours and day trips by destination, departure city, price and reviews. Discover guided walks, private trips, food and outdoor activities.";
export const toursHubFaqs = [
  {
    q: "What's the difference between a guided tour and a private driver?",
    a: "Guided tours include the services of a guide as described in the itinerary. My private driver service provides transportation and agreed stops. Licensed guiding is a separate service to arrange if needed.",
  },
  {
    q: "Where do tours start, and is hotel pickup included?",
    a: "Some tours offer hotel pickup, while others depart from designated meeting points. Always check the departure city, meeting place and pickup inclusions before booking.",
  },
  {
    q: "How can I check tour prices and availability?",
    a: "Each tour's booking page provides available dates, prices, group sizes and included services. Starting prices are shown where available. Contact me for a private transport quote.",
  },
  {
    q: "Are there tours for cruise passengers?",
    a: "Yes. Visit the dedicated Haifa or Ashdod shore-excursion pages. Choose a tour that confirms cruise-port pickup and return arrangements compatible with your ship's schedule.",
  },
  {
    q: "What are the best day trips from Tel Aviv?",
    a: "Jerusalem, Masada and the Dead Sea, the northern coast and Nazareth and the Sea of Galilee are excellent full-day options. Choose a local Jaffa or market walk for a shorter outing.",
  },
  {
    q: "What are the best day trips from Jerusalem?",
    a: "Masada and the Dead Sea, Bethlehem and Jericho, or a guided day in the Galilee are options to compare. Leave time for the Old City itself.",
  },
  {
    q: "Are tours available on Shabbat?",
    a: "Some tours run on Fridays and Saturdays. Confirm your chosen departure, the sites on the itinerary and the arrangements for getting back to your accommodation.",
  },
  {
    q: "How much do guided tours in Israel cost?",
    a: "Compare the starting prices in the recommended tours above and the destination catalogs. Local walking tours generally cost less than full-day trips with transport. Private activities can charge per person or for the entire group.",
  },
  {
    q: "Are entrance fees included in the price?",
    a: "Inclusions vary by itinerary. Check admission tickets, cable cars, beach access, meals and pickup before comparing the total cost.",
  },
  {
    q: "Are private tours suitable for families?",
    a: "A private itinerary lets a family adjust the pace and stops. Tell the operator the children's ages and ask about child seats, walking distances and activity restrictions.",
  },
  {
    q: "How far in advance should I book?",
    a: "Reserve early when visiting during holidays, on a cruise schedule or when you need a private guide. Check the cancellation conditions and reconfirm your departure before travel.",
  },
  {
    q: "Are tours available in languages other than English?",
    a: "Many listings offer more than one language. Select your preferred language when checking availability, and confirm whether your specific departure is guided in that language.",
  },
];

export const tourPlanningGuides: ShoreReadingGuide[] = [
  {
    title: "Israel travel tips",
    description:
      "Prepare for a smoother visit, from everyday essentials to planning your days. Keep the practical details in hand before you set out.",
    to: travelGuidePaths.travelTips,
    photo: {
      src: "/images/attractions/ramon-crater.webp",
      alt: "Desert landscape at Ramon Crater in southern Israel",
    },
  },
  {
    title: "Best time to visit Israel",
    description:
      "Find a season that suits the trip you have in mind. Plan around the weather, daylight and the experiences you most want to enjoy.",
    to: travelGuidePaths.bestTime,
    photo: migration["best-time-to-visit-israel"],
  },
  {
    title: "Holidays & events",
    description:
      "Make the calendar part of your planning. Understand how holidays and local events can shape opening times, travel and the feel of your visit.",
    to: travelGuidePaths.calendar,
    photo: migration["calendar-of-events"],
  },
  {
    title: "Getting around Israel",
    description:
      "Connect your destinations with a transport plan that fits your pace. Compare the practical options for travelling between cities and attractions.",
    to: travelGuidePaths.israel,
    photo: { src: roadTrip, alt: "Illustration of a road trip through Israel's countryside" },
  },
  {
    title: "Choose an eSIM for Israel",
    description:
      "Stay connected for maps, messages and bookings. Compare mobile-data options and check what your phone needs before you arrive.",
    to: travelGuidePaths.esim,
    photo: { src: esim, alt: "A phone displaying an eSIM graphic", sourceUrl: "" },
  },
  {
    title: "Find the right place to stay",
    description:
      "Choose a base that works with your itinerary. Explore accommodation areas and styles, from a city break to a relaxing resort stay.",
    to: "/accommodation/",
    photo: { src: hotelRoom, alt: "Illustration of a welcoming hotel room" },
  },
];

/** Reuse the homepage's cruise illustration without implying a particular ship or operator. */
export const tourCruisePhoto: GuidePhoto = {
  src: cruiseShip,
  alt: "Illustration of a cruise ship moored beside a harbour quay, with passengers setting out on an excursion",
};

export const tourCruisePorts = [
  {
    id: "haifa",
    title: "From Haifa Port",
    to: "/shore-excursions/haifa/",
    description: "Discover Galilee's sacred sites, Akko's old harbour and the northern coast.",
    photo: airport["haifa"]!,
  },
  {
    id: "ashdod",
    title: "From Ashdod Port",
    to: "/shore-excursions/ashdod/",
    description:
      "Explore Jerusalem, the lively coast of Tel Aviv and Jaffa, or Masada and the Dead Sea.",
    photo: airport["ashdod"]!,
  },
] as const;
