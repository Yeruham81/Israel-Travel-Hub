import { eilatStayGuide } from "@/data/eilatStayGuide";
import { hotelEditorialMeta } from "@/lib/hotel-editorial-meta";

export const routeHead = () =>
  hotelEditorialMeta(eilatStayGuide, "eilat", eilatStayGuide.photo.src);
