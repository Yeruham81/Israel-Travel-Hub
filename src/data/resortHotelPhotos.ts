/**
 * Unique, local photo per listed Haifa, Tiberias, Dead Sea and Eilat property.
 * Files in /images/hotel-cards/ are reused from the publisher's connected
 * image library. Their presence is not proof that they show the named hotel:
 * use accurate area descriptions rather than identifying unverified hotel buildings.
 * Never link to a private Google Drive image in public HTML.
 */
import type { HotelIllustration } from "@/data/telAvivHotelPhotos";
import haifaPanorama from "@/assets/haifa/panorama.webp";
import galileeWaterView from "@/assets/home/hero-galilee-medium.webp";
import galileeHillsideView from "@/assets/attractions-hub/region-sea-of-galilee-480.webp";
import deadSeaLandscape from "@/assets/dead-sea/landscape.webp";
import deadSeaSunbedsPhoto from "@/assets/dead-sea/sunbeds.webp";
import deadSeaSaltShore from "@/assets/guides/dead-sea-excursions/dead-sea-salt-shore.webp";
import deadSeaSaltIsland from "@/assets/guides/dead-sea-salt-island.webp";
import eilatReef from "@/assets/eilat/coral-reef.webp";
import timnaPark from "@/assets/home/timna-park-feature-optimized.webp";

const library = (filename: string, alt: string): HotelIllustration => ({
  src: `/images/hotel-cards/${filename}`,
  alt,
  label: "Illustrative accommodation / area photograph",
  credit: "Photo from the publisher's image library",
});

const local = (src: string, alt: string): HotelIllustration => ({
  src,
  alt,
  label: "Illustrative destination photograph",
  credit: "Photo from the publisher's destination image collection",
});

export const resortHotelPhotos: Record<string, HotelIllustration> = {
  "haifa-botanica": library(
    "haifa-botanica.webp",
    "Illustrative accommodation photograph for a Haifa hotel",
  ),
  "haifa-dan-carmel": library("haifa-dan-carmel.jpg", "Illustrative hotel view in Haifa"),
  "haifa-schumacher": library(
    "haifa-schumacher.webp",
    "Illustrative heritage-style hotel view in Haifa",
  ),
  "haifa-colony": library(
    "haifa-colony.webp",
    "Illustrative hotel view near the German Colony in Haifa",
  ),
  "haifa-crowne-plaza": library("haifa-crowne-plaza.jpg", "Illustrative Haifa hotel image"),
  "haifa-leonardo-plaza": library(
    "haifa-leonardo-plaza.jpg",
    "Illustrative hotel view near the Haifa waterfront",
  ),
  // The Golden Crown image in the old photo library is also used under a
  // Tiberias filename: use a separate Haifa city panorama rather than
  // displaying the same room photograph for two unrelated properties.
  "haifa-golden-crown": local(
    haifaPanorama,
    "Haifa city panorama, illustrative of the hotel location",
  ),
  "haifa-nof": library("haifa-nof.webp", "Illustrative Haifa hotel view"),
  "haifa-port-inn": library(
    "haifa-port-inn.webp",
    "Illustrative accommodation photograph in Haifa",
  ),
  "haifa-loui-talpiot": library(
    "haifa-loui-talpiot.webp",
    "Illustrative small-hotel photograph in Haifa",
  ),

  "tib-u-boutique": library(
    "tib-u-boutique.webp",
    "Illustrative guest room photograph for a Tiberias stay",
  ),
  "tib-galei-kinneret": library(
    "tib-galei-kinneret.webp",
    "Illustrative Tiberias hotel photograph",
  ),
  "tib-scots": library("tib-scots.webp", "Historic hotel building in Tiberias"),
  "tib-gai-beach": library(
    "tib-gai-beach.webp",
    "Illustrative family hotel near the Sea of Galilee",
  ),
  "tib-leonardo-club": library("tib-leonardo-club.webp", "Illustrative Tiberias hotel image"),
  "tib-caesar": library("tib-caesar.webp", "Illustrative hotel image in central Tiberias"),
  "tib-sofia": local(
    galileeHillsideView,
    "Sea of Galilee and surrounding hills seen from an overlook above the shore",
  ),
  "tib-emily": library("tib-emily.webp", "Illustrative hotel room in Tiberias"),
  "tib-tiberia": local(
    galileeWaterView,
    "Sea of Galilee and Tiberias hills from across the lake, illustrating the hotel location",
  ),
  "tib-hostel": library("tib-hostel.webp", "Illustrative hostel interior in Tiberias"),

  "ds-kayma": library("ds-kayma.jpg", "Illustrative hotel and resort image near the Dead Sea"),
  "ds-herods": library("ds-herods.jpg", "Illustrative resort setting on the Dead Sea"),
  "ds-milos": library("ds-milos.jpg", "Illustrative spa hotel image at the Dead Sea"),
  "ds-nevo": library("ds-nevo.jpg", "Illustrative swimming pool and resort scene at the Dead Sea"),
  "ds-oasis": local(
    deadSeaSunbedsPhoto,
    "Sun loungers on a serviced Dead Sea beach beside the resort district",
  ),
  "ds-leonardo-club": local(
    deadSeaSaltShore,
    "Shallow Dead Sea shore and resort buildings beneath the desert cliffs",
  ),
  "ds-vert": local(deadSeaLandscape, "Aerial landscape of the southern Dead Sea hotel district"),
  "ds-noga": local(
    deadSeaSaltIsland,
    "Salt formations and resort hotels in the distance on the Dead Sea shore",
  ),
  "ds-leonardo-plaza": local(
    "/images/attractions/dead-sea.webp",
    "Dead Sea landscape near the southern hotels",
  ),
  "ds-ein-gedi": library("ds-ein-gedi.jpg", "Nature reserve scenery near Ein Gedi accommodation"),
  "ds-hi-ein-gedi": library("ds-hi-ein-gedi.jpg", "Illustrative hostel accommodation at Ein Gedi"),

  "dan-eilat": local(
    "/images/eilat-stays/north-beach.webp",
    "Eilat's North Beach, coastal hotels and swimmers",
  ),
  "royal-beach-eilat": local(
    "/images/attractions/eilat-at-dusk.webp",
    "Eilat marina and waterfront hotels at dusk",
  ),
  "herods-palace-eilat": local(
    "/images/eilat-stays/marina-overview.webp",
    "Eilat marina and resort district seen from above",
  ),
  "herods-vitalis-eilat": local(
    "/images/attractions/eilat-mountains-tour.webp",
    "Eilat and the Red Sea seen from the surrounding mountains",
  ),
  "queen-of-sheba-eilat": local(
    "/images/eilat-stays/marina-daylight.webp",
    "Boats in Eilat marina with hotels and mountains beyond",
  ),
  "king-solomon-eilat": local(
    "/images/attractions/eilat-water-sports.webp",
    "Boats on the lagoon in Eilat's northern hotel district",
  ),
  "royal-garden-eilat": {
    src: "/images/attractions/eilat-botanical-garden.webp",
    alt: "Green gardens and desert plants in Eilat",
    label: "Eilat destination photograph",
    credit: "Tiia Monto · CC BY-SA 3.0; cropped, resized and converted to WebP",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Eilat_Botanical_garden_12.jpg",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0/",
  },
  "leonardo-club-eilat": local(
    "/images/attractions/eilat.webp",
    "Shaded beach and swimming in the Red Sea at Eilat",
  ),
  "lagoona-eilat": {
    src: "/images/attractions/eilat-glass-bottom-boat.webp",
    alt: "Sightseeing boat on the Red Sea at Eilat",
    label: "Eilat destination photograph",
    credit: "Yonatan Dodin · CC BY 4.0; cropped, resized and converted to WebP",
    sourceUrl:
      "https://commons.wikimedia.org/wiki/File:Glass-bottom_boat,_Israel_Yam_7,_Eilat_(2023).jpg",
    licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
  },
  "u-coral-beach-club-eilat": local(
    "/images/attractions/eilat-coral-beach.webp",
    "Turquoise water and mountains along Eilat's southern coast",
  ),
  "herbert-samuel-reef-eilat": local(
    "/images/attractions/eilat-snorkeling-coral.webp",
    "Colorful marine life in the Red Sea",
  ),
  "yam-suf-eilat": local(eilatReef, "Coral formations beneath the Red Sea at Eilat"),
  "orchid-eilat": local(
    "/images/attractions/eilat-underwater-observatory.webp",
    "Underwater Observatory and mountains on Eilat's southern coast",
  ),
  "sahara-hotel-eilat": {
    src: "/images/attractions/eilat-birdwatching-park.webp",
    alt: "Wooden footbridge and ponds at the Eilat birdwatching park",
    label: "Eilat destination photograph",
    credit:
      "Israel Zeller / Zeller Zalmanson, PikiWiki Israel · CC BY 2.5; cropped, resized and converted to WebP",
    sourceUrl:
      "https://commons.wikimedia.org/wiki/File:PikiWiki_Israel_85046_eilat_bird_park.jpg",
    licenseUrl: "https://creativecommons.org/licenses/by/2.5/",
  },
  "abraham-eilat": local(timnaPark, "Sandstone formations in Timna Park near Eilat"),
};

export function resortHotelPhoto(id: string): HotelIllustration {
  const photo = resortHotelPhotos[id];
  if (!photo) throw new Error(`No unique resort hotel image configured for ${id}`);
  return photo;
}
