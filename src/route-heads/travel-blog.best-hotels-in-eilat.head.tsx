import { eilatStayGuide, eilatEditorialPhoto } from "@/data/eilatStayGuide";
import { hotelEditorialMeta } from "@/lib/hotel-editorial-meta";

export const routeHead = () =>
  hotelEditorialMeta(eilatStayGuide, "eilat", eilatEditorialPhoto.src);
