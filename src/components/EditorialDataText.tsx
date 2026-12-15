import { primaryHeadingText } from "@/lib/primary-heading-case";
import { sectionHeadingText } from "@/lib/section-heading-case";
import { subsectionHeadingText } from "@/lib/subsection-heading-case";
import type { ReactNode } from "react";
import { EditorialPageText } from "@/components/EditorialPageText";
import { editorialDataOverrides } from "@/data/editorialDataOverrides";

/** Preserve the underlying data, markup and non-text values. No HTML is injected. */
export function EditorialDataText({
  value,
  primaryHeading = false,
  sectionHeading = false,
  subsectionHeading = false,
}: {
  value: ReactNode;
  primaryHeading?: boolean;
  sectionHeading?: boolean;
  subsectionHeading?: boolean;
}) {
  if (typeof value !== "string") return value;
  const entries = editorialDataOverrides
    .filter(([, original]) => original === value)
    .map(([page, , replacement]) => [page, replacement]);
  if (!entries.length) {
    if (primaryHeading) return primaryHeadingText(value);
    if (sectionHeading) return sectionHeadingText(value);
    return subsectionHeading ? subsectionHeadingText(value) : value;
  }
  return (
    <EditorialPageText
      original={value}
      overrides={Object.fromEntries(entries)}
      primaryHeading={primaryHeading}
      sectionHeading={sectionHeading}
      subsectionHeading={subsectionHeading}
    />
  );
}
