import { createFileRoute } from "@tanstack/react-router";
import { TourCategoryPage } from "@/components/TourCategoryPage";
import { parseTourSearch } from "@/lib/tour-search";

export const Route = createFileRoute("/tours/masada-dead-sea")({
  validateSearch: parseTourSearch,
  head: async (ctx) => {
    const { routeHead } = await import("../route-heads/tours.masada-dead-sea.head");
    return Reflect.apply(routeHead, undefined, [ctx]);
  },
  component: CategoryRoute,
});

function CategoryRoute() {
  const filters = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <TourCategoryPage
      id="masada-dead-sea"
      filters={filters}
      onChange={(search, replace) => {
        void navigate({
          search: parseTourSearch(search),
          resetScroll: false,
          replace: Boolean(replace),
        });
      }}
    />
  );
}
