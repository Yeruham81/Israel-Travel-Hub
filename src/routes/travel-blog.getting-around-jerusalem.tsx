import { createFileRoute } from "@tanstack/react-router";
import { TravelGuidePage } from "@/components/TravelGuide";

export const Route = createFileRoute("/travel-blog/getting-around-jerusalem")({
  head: async (ctx) => {
    const { routeHead } = await import("../route-heads/travel-blog.getting-around-jerusalem.head");
    return Reflect.apply(routeHead, undefined, [ctx]);
  },
  component: () => <TravelGuidePage id="jerusalemTransport" />,
});
