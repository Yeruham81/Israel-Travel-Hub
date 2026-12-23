import { createFileRoute } from "@tanstack/react-router";
import { TravelGuidePage } from "@/components/TravelGuide";

export const Route = createFileRoute("/travel-blog/day-trips-from-tel-aviv")({
  head: async (ctx) => {
    const { routeHead } = await import("../route-heads/travel-blog.day-trips-from-tel-aviv.head");
    return Reflect.apply(routeHead, undefined, [ctx]);
  },
  component: () => <TravelGuidePage id="telAvivDayTrips" />,
});
