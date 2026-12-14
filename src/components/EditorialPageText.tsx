import { primaryHeadingText } from "@/lib/primary-heading-case";
import { useRouter, useRouterState } from "@tanstack/react-router";

type EditorialPageTextProps = {
  original: string;
  overrides: Record<string, string>;
  primaryHeading?: boolean;
};

function RoutedEditorialPageText({
  original,
  overrides,
  primaryHeading = false,
}: EditorialPageTextProps) {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const canonical = pathname === "/" ? "/" : pathname.replace(/\/+$/, "") + "/";
  const value = Object.hasOwn(overrides, canonical) ? (overrides[canonical] ?? original) : original;
  return primaryHeading ? primaryHeadingText(value) : value;
}

/** Plain text only. Outside a router there is no verified page, so retain the source text. */
export function EditorialPageText(props: EditorialPageTextProps) {
  const router = useRouter({ warn: false });
  if (router) return <RoutedEditorialPageText {...props} />;
  return props.primaryHeading ? primaryHeadingText(props.original) : props.original;
}
