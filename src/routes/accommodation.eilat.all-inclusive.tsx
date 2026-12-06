import { createFileRoute } from "@tanstack/react-router";
import { HotelCategoryPage } from "@/components/HotelCategoryPage";
import { eilatCategoryGuides } from "@/data/eilatCategoryGuides";
import { eilatStayGuide } from "@/data/eilatStayGuide";

const guide = eilatCategoryGuides.find((g) => g.id === "all-inclusive")!;
export const Route = createFileRoute("/accommodation/eilat/all-inclusive")({
  head: async (ctx) => {
    const { routeHead } = await import("../route-heads/accommodation.eilat.all-inclusive.head");
    return Reflect.apply(routeHead, undefined, [ctx]);
  },
  component: () => <HotelCategoryPage guide={guide} destination={eilatStayGuide} />,
});
