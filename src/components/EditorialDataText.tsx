import { primaryHeadingText } from "@/lib/primary-heading-case";
import type { ReactNode } from "react";
import { EditorialPageText } from "@/components/EditorialPageText";
import { editorialDataOverrides } from "@/data/editorialDataOverrides";

/** Preserve the underlying data, markup and non-text values. No HTML is injected. */
export function EditorialDataText({
  value,
  primaryHeading = false,
}: {
  value: ReactNode;
  primaryHeading?: boolean;
}) {
  if (typeof value !== "string") return value;
  const entries = editorialDataOverrides
    .filter(([, original]) => original === value)
    .map(([page, , replacement]) => [page, replacement]);
  if (!entries.length) return primaryHeading ? primaryHeadingText(value) : value;
  return (
    <EditorialPageText
      original={value}
      overrides={Object.fromEntries(entries)}
      primaryHeading={primaryHeading}
    />
  );
}
