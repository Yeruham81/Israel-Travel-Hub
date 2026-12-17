import { createFileRoute } from "@tanstack/react-router";
import { TravelGuidePage } from "@/components/TravelGuide";

export const Route = createFileRoute("/travel-blog/getting-around-haifa")({
  head: async (ctx) => {
    const { routeHead } = await import("../route-heads/travel-blog.getting-around-haifa.head");
    return Reflect.apply(routeHead, undefined, [ctx]);
  },
  component: () => <TravelGuidePage id="haifaTransport" />,
});
