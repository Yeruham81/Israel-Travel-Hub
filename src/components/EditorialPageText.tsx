import { useRouter, useRouterState } from "@tanstack/react-router";

type EditorialPageTextProps = {
  original: string;
  overrides: Record<string, string>;
};

function RoutedEditorialPageText({ original, overrides }: EditorialPageTextProps) {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const canonical = pathname === "/" ? "/" : pathname.replace(/\/+$/, "") + "/";
  return Object.hasOwn(overrides, canonical) ? overrides[canonical] : original;
}

/** Plain text only. Outside a router there is no verified page, so retain the source text. */
export function EditorialPageText(props: EditorialPageTextProps) {
  const router = useRouter({ warn: false });
  return router ? <RoutedEditorialPageText {...props} /> : props.original;
}
