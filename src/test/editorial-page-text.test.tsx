import { act, cleanup, render, screen } from "@testing-library/react";
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { afterEach, expect, it } from "vitest";
import { EditorialPageText } from "@/components/EditorialPageText";

afterEach(cleanup);

const original = "Original editorial text";
const overrides = { "/accommodation/eilat/": "Changed editorial text" };

it("retains original text when rendered without a router", () => {
  const { container } = render(<EditorialPageText original={original} overrides={overrides} />);
  expect(container.textContent).toBe(original);
  expect(container.children).toHaveLength(0);
});

it("selects the exact page and reacts to navigation without changing markup", async () => {
  const root = createRootRoute({
    component: () => <EditorialPageText original={original} overrides={overrides} />,
  });
  const routeA = createRoute({ getParentRoute: () => root, path: "/accommodation/eilat" });
  const routeB = createRoute({ getParentRoute: () => root, path: "/accommodation/haifa" });
  const router = createRouter({
    routeTree: root.addChildren([routeA, routeB]),
    history: createMemoryHistory({ initialEntries: ["/accommodation/eilat/"] }),
    trailingSlash: "always",
  });
  await router.load();
  const { container } = render(<RouterProvider router={router} />);
  expect(await screen.findByText("Changed editorial text")).toBeTruthy();
  expect(container.children).toHaveLength(0);
  await act(async () => {
    await router.navigate({ to: "/accommodation/haifa/" });
  });
  expect(await screen.findByText(original)).toBeTruthy();
  expect(container.children).toHaveLength(0);
});
