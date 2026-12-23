import { carRentalHero } from "@/data/carRentalGuide";
import telAvivTourHero from "@/assets/home/hero-tel-aviv-large.webp";
import deadSeaHero from "@/assets/dead-sea/landscape.webp";

import { guideDirectory } from "@/data/travelGuides";
import { toursHubHero } from "@/data/tours";
import { attractionGuides } from "@/data/attractionGuides";
import { attractionIds, attractionPath } from "@/data/attractionGuideTypes";
import { oldCityJerusalemSite } from "@/data/oldCityJerusalemSite";
import { jaffaSite } from "@/data/jaffaSite";
import { yardenitSite } from "@/data/yardenitSite";
import { qasrElYahudSite } from "@/data/qasrElYahudSite";
import { magdalaSite } from "@/data/magdalaSite";
import { masadaSite } from "@/data/masadaSite";
import { caesareaSite } from "@/data/caesareaSite";
import { eilatSite } from "@/data/eilatSite";
import jerusalemMuseumsHero from "@/assets/guides/museums-in-jerusalem.jpg";
import { telAvivAttractionsHero } from "@/data/telAvivAttractionsGuide";
import { attractionHeroRegistry } from "@/data/attractionHeroRegistry";

export type GuideHeroPhoto = { src: string; alt: string };
const normalized = (value: string) => value.replace(/\/+$/, "") + "/";

/**
 * The primary image of the linked destination is authoritative on every guide card.
 * Do not select a section image or alternate crop at rendering time.
 * Resolve collisions by giving the destination page its own distinct hero.
 */
export function guideHeroPhotoForPath(to: string): GuideHeroPhoto | undefined {
  const path = normalized(to);
  if (path === "/tours/") return toursHubHero;
  if (path === "/car-rental/") return carRentalHero;
  if (attractionHeroRegistry[path]) return attractionHeroRegistry[path];
  if (path === "/attractions/old-city-jerusalem/") return oldCityJerusalemSite.hero;
  if (path === "/tours/tel-aviv-jaffa/")
    return {
      src: telAvivTourHero,
      alt: "Panoramic view of Tel Aviv's Mediterranean coast and skyline",
    };
  if (path === "/attractions/jaffa/") return jaffaSite.hero;
  if (path === "/attractions/yardenit/") return yardenitSite.hero;
  if (path === "/attractions/qasr-el-yahud/") return qasrElYahudSite.hero;
  if (path === "/attractions/magdala/") return magdalaSite.hero;
  if (path === "/attractions/masada/") return masadaSite.hero;
  if (path === "/attractions/caesarea/") return caesareaSite.hero;
  if (path === "/attractions/eilat/") return eilatSite.hero;
  if (path === "/attractions/dead-sea/")
    return { src: deadSeaHero, alt: "Dead Sea shoreline and desert scenery" };
  if (path === "/attractions/sea-of-galilee/")
    return {
      src: "/images/attractions/sea-of-galilee.webp",
      alt: "Sea of Galilee and surrounding hills",
    };
  if (path === "/travel-blog/museums-in-jerusalem/")
    return {
      src: jerusalemMuseumsHero,
      alt: "Rockefeller Archaeological Museum courtyard in Jerusalem",
    };
  if (path === "/travel-blog/attractions-in-tel-aviv/") return telAvivAttractionsHero;
  const guide = guideDirectory.find((entry) => normalized(String(entry.to)) === path);
  if (guide?.photo) return guide.photo;
  const attractionId = attractionIds.find((id) => normalized(attractionPath(id)) === path);
  return attractionId ? (attractionGuides[attractionId].image ?? undefined) : undefined;
}

/** Every path supported by the canonical resolver, including non-directory overrides. */
export const guideHeroPaths = [
  ...new Set([
    ...guideDirectory.map((entry) => String(entry.to)),
    ...attractionIds.map(attractionPath),
    ...Object.keys(attractionHeroRegistry),
    "/attractions/caesarea/",
    "/attractions/dead-sea/",
    "/attractions/eilat/",
    "/attractions/jaffa/",
    "/attractions/magdala/",
    "/attractions/masada/",
    "/attractions/old-city-jerusalem/",
    "/attractions/qasr-el-yahud/",
    "/attractions/sea-of-galilee/",
    "/attractions/yardenit/",
    "/car-rental/",
    "/tours/",
    "/tours/tel-aviv-jaffa/",
    "/travel-blog/attractions-in-tel-aviv/",
    "/travel-blog/museums-in-jerusalem/",
  ]),
];
