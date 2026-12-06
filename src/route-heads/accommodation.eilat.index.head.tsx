import { eilatStayGuide } from "@/data/eilatStayGuide";
import { hotelGuideMeta } from "@/lib/landing-schema";

export const routeHead = () =>
  hotelGuideMeta(eilatStayGuide, eilatStayGuide.name, eilatStayGuide.photo.src);
