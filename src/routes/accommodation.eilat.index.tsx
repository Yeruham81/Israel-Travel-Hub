import { createFileRoute } from "@tanstack/react-router";
import { HotelDestinationPage } from "@/components/HotelDestinationPage";
import { eilatStayGuide } from "@/data/eilatStayGuide";

export const Route = createFileRoute("/accommodation/eilat/")({
  head: async (ctx) => {
    const { routeHead } = await import("../route-heads/accommodation.eilat.index.head");
    return Reflect.apply(routeHead, undefined, [ctx]);
  },
  component: () => <HotelDestinationPage guide={eilatStayGuide} />,
});
