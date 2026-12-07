import { formatCheckDate } from "@/data/check-date";
import { getContentDates } from "@/lib/content-dates";

/** One editorial update date per canonical page, independent of source records. */
export function PageUpdated({ path }: { path: string }) {
  const dates = getContentDates(path);
  if (!dates) return null;
  return (
    <p className="mt-4 text-xs text-muted-foreground" data-content-updated>
      Updated <time dateTime={dates.updatedAt}>{formatCheckDate(dates.updatedAt)}</time>
    </p>
  );
}
