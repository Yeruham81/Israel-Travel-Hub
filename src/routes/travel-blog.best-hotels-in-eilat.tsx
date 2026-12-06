import { createFileRoute } from "@tanstack/react-router";
import { EilatHotelEditorialGuide } from "@/components/EilatHotelEditorialGuide";

export const Route = createFileRoute("/travel-blog/best-hotels-in-eilat")({
  head: async (ctx) => {
    const { routeHead } = await import("../route-heads/travel-blog.best-hotels-in-eilat.head");
    return Reflect.apply(routeHead, undefined, [ctx]);
  },
  component: EilatHotelEditorialGuide,
});
