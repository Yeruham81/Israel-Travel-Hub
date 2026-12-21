import { createFileRoute } from "@tanstack/react-router";
import { TravelGuidePage } from "@/components/TravelGuide";

export const Route = createFileRoute("/travel-blog/tel-aviv-to-jerusalem")({
  head: async (ctx) => {
    const { routeHead } = await import("../route-heads/travel-blog.tel-aviv-to-jerusalem.head");
    return Reflect.apply(routeHead, undefined, [ctx]);
  },
  component: () => <TravelGuidePage id="telAvivJerusalem" />,
});
