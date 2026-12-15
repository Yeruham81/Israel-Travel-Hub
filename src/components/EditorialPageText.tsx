import { primaryHeadingText } from "@/lib/primary-heading-case";
import { sectionHeadingText } from "@/lib/section-heading-case";
import { subsectionHeadingText } from "@/lib/subsection-heading-case";
import { useRouter, useRouterState } from "@tanstack/react-router";

type EditorialPageTextProps = {
  original: string;
  overrides: Record<string, string>;
  primaryHeading?: boolean;
  sectionHeading?: boolean;
  subsectionHeading?: boolean;
};

function RoutedEditorialPageText({
  original,
  overrides,
  primaryHeading = false,
  sectionHeading = false,
  subsectionHeading = false,
}: EditorialPageTextProps) {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const canonical = pathname === "/" ? "/" : pathname.replace(/\/+$/, "") + "/";
  const value = Object.hasOwn(overrides, canonical) ? (overrides[canonical] ?? original) : original;
  if (primaryHeading) return primaryHeadingText(value);
  if (sectionHeading) return sectionHeadingText(value);
  return subsectionHeading ? subsectionHeadingText(value) : value;
}

/** Plain text only. Outside a router there is no verified page, so retain the source text. */
export function EditorialPageText(props: EditorialPageTextProps) {
  const router = useRouter({ warn: false });
  if (router) return <RoutedEditorialPageText {...props} />;
  if (props.primaryHeading) return primaryHeadingText(props.original);
  if (props.sectionHeading) return sectionHeadingText(props.original);
  return props.subsectionHeading ? subsectionHeadingText(props.original) : props.original;
}
