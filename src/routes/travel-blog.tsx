import { createFileRoute, Outlet } from "@tanstack/react-router";
import GuideImageProvider from "@/components/GuideImageProvider";

// Layout only: the index route owns the canonical /travel-blog/ document.
// Load the registry with this route, not by suspending the root outlet.
export const Route = createFileRoute("/travel-blog")({
  component: TravelBlogLayout,
});

function TravelBlogLayout() {
  return (
    <GuideImageProvider>
      <Outlet />
    </GuideImageProvider>
  );
}
