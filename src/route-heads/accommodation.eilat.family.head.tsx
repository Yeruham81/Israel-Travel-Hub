import { eilatCategoryGuides } from "@/data/eilatCategoryGuides";
import { eilatStayGuide } from "@/data/eilatStayGuide";
import { hotelSubguideMeta } from "@/lib/landing-schema";

const guide = eilatCategoryGuides.find((g) => g.id === "family")!;
export const routeHead = () =>
  hotelSubguideMeta(guide, eilatStayGuide, guide.shortTitle, guide.photo.src);
