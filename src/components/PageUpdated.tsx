import { formatCheckDate } from "@/data/check-date";
import { getContentDates } from "@/lib/content-dates";

const exactDate = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

function EditorialDate({
  date,
  field,
  fullDate,
}: {
  date: string;
  field: "published" | "updated" | "reviewed";
  fullDate: boolean;
}) {
  const precise = exactDate.format(new Date(date + "T12:00:00Z"));
  return (
    <time dateTime={date} data-content-date={field} title={precise}>
      {fullDate ? precise : formatCheckDate(date)}
    </time>
  );
}

/** Display all three independent page-level dates from the canonical registry. */
export function PageUpdated({ path, fullDate = false }: { path: string; fullDate?: boolean }) {
  const dates = getContentDates(path);
  if (!dates) return null;
  return (
    <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
      <p data-content-updated>
        Updated <EditorialDate date={dates.updatedAt} field="updated" fullDate={fullDate} />
      </p>
      <p>
        Published <EditorialDate date={dates.publishedAt} field="published" fullDate={fullDate} />
      </p>
      <p>
        Last reviewed{" "}
        {dates.lastReviewedAt ? (
          <EditorialDate date={dates.lastReviewedAt} field="reviewed" fullDate={fullDate} />
        ) : (
          <span data-content-review-unknown="true">Not recorded</span>
        )}
      </p>
    </div>
  );
}
