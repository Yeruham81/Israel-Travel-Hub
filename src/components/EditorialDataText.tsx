import { primaryHeadingText } from "@/lib/primary-heading-case";
import { sectionHeadingText } from "@/lib/section-heading-case";
import { subsectionHeadingText } from "@/lib/subsection-heading-case";
import { fourthHeadingText } from "@/lib/fourth-heading-case";
import { fifthHeadingText } from "@/lib/fifth-heading-case";
import type { ReactNode } from "react";
import { EditorialPageText } from "@/components/EditorialPageText";
import { editorialDataOverrides } from "@/data/editorialDataOverrides";

/** Preserve the underlying data, markup and non-text values. No HTML is injected. */
export function EditorialDataText({
  value,
  primaryHeading = false,
  sectionHeading = false,
  subsectionHeading = false,
  fourthHeading = false,
  fifthHeading = false,
}: {
  value: ReactNode;
  primaryHeading?: boolean;
  sectionHeading?: boolean;
  subsectionHeading?: boolean;
  fourthHeading?: boolean;
  fifthHeading?: boolean;
}) {
  if (typeof value !== "string") return value;
  const entries = editorialDataOverrides
    .filter(([, original]) => original === value)
    .map(([page, , replacement]) => [page, replacement]);
  if (!entries.length) {
    if (primaryHeading) return primaryHeadingText(value);
    if (sectionHeading) return sectionHeadingText(value);
    if (subsectionHeading) return subsectionHeadingText(value);
    if (fourthHeading) return fourthHeadingText(value);
    return fifthHeading ? fifthHeadingText(value) : value;
  }
  return (
    <EditorialPageText
      original={value}
      overrides={Object.fromEntries(entries)}
      primaryHeading={primaryHeading}
      sectionHeading={sectionHeading}
      subsectionHeading={subsectionHeading}
      fourthHeading={fourthHeading}
      fifthHeading={fifthHeading}
    />
  );
}
