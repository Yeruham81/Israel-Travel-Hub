import type { ISODate } from "@/data/registry";

export function formatCheckDate(d: ISODate) {
  return new Date(d + "T12:00:00Z").toLocaleDateString("en-GB", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}
