import { useRouterState } from "@tanstack/react-router";

type EditorialPageTextProps = {
  original: string;
  overrides: Record<string, string>;
};

/** Plain text only, selected by the same router pathname during SSR and navigation. */
export function EditorialPageText({ original, overrides }: EditorialPageTextProps) {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const canonical = pathname === "/" ? "/" : pathname.replace(/\/+$/, "") + "/";
  return Object.hasOwn(overrides, canonical) ? overrides[canonical] : original;
}
