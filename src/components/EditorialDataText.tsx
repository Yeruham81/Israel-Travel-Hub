import { pageTitleCase } from "@/lib/page-title-case";
import type { ReactNode } from "react";
import { EditorialPageText } from "@/components/EditorialPageText";
import { editorialDataOverrides } from "@/data/editorialDataOverrides";

/** Preserve the underlying data, markup and non-text values. No HTML is injected. */
export function EditorialDataText({
  value,
  pageHeading = false,
}: {
  value: ReactNode;
  pageHeading?: boolean;
}) {
  if (typeof value !== "string") return value;
  const entries = editorialDataOverrides
    .filter(([, original]) => original === value)
    .map(([page, , replacement]) => [page, replacement]);
  const format = (text: string) => (pageHeading ? pageTitleCase(text) : text);
  if (!entries.length) return format(value);
  return (
    <EditorialPageText
      original={format(value)}
      overrides={Object.fromEntries(
        entries.map(([page, replacement]) => [page, format(replacement!)]),
      )}
    />
  );
}
