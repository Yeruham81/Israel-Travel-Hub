import { createFileRoute } from "@tanstack/react-router";
import { TravelGuidePage } from "@/components/TravelGuide";

export const Route = createFileRoute("/travel-blog/tel-aviv-to-the-dead-sea")({
  head: async (ctx) => {
    const { routeHead } = await import("../route-heads/travel-blog.tel-aviv-to-the-dead-sea.head");
    return Reflect.apply(routeHead, undefined, [ctx]);
  },
  component: () => <TravelGuidePage id="telAvivDeadSea" />,
});
