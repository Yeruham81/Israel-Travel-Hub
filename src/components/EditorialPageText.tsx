import { primaryHeadingText } from "@/lib/primary-heading-case";
import { sectionHeadingText } from "@/lib/section-heading-case";
import { useRouter, useRouterState } from "@tanstack/react-router";

type EditorialPageTextProps = {
  original: string;
  overrides: Record<string, string>;
  primaryHeading?: boolean;
  sectionHeading?: boolean;
};

function RoutedEditorialPageText({
  original,
  overrides,
  primaryHeading = false,
  sectionHeading = false,
}: EditorialPageTextProps) {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const canonical = pathname === "/" ? "/" : pathname.replace(/\/+$/, "") + "/";
  const value = Object.hasOwn(overrides, canonical) ? (overrides[canonical] ?? original) : original;
  if (primaryHeading) return primaryHeadingText(value);
  return sectionHeading ? sectionHeadingText(value) : value;
}

/** Plain text only. Outside a router there is no verified page, so retain the source text. */
export function EditorialPageText(props: EditorialPageTextProps) {
  const router = useRouter({ warn: false });
  if (router) return <RoutedEditorialPageText {...props} />;
  if (props.primaryHeading) return primaryHeadingText(props.original);
  return props.sectionHeading ? sectionHeadingText(props.original) : props.original;
}
