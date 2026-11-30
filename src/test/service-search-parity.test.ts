import { expect, it } from "vitest";
import { shoreDestinations, tourProducts } from "@/data/registry";
import { privateTourIds, shoreSearchIds } from "@/data/generated/service-search-index";
import { parsePrivateDriverSearch as originalPrivate } from "@/lib/private-driver-search";
import { parseShoreServiceSearch as originalShore } from "@/lib/shore-services";
import { parsePrivateDriverSearch, parseShoreServiceSearch } from "@/lib/service-search";

it("keeps the generated service search indexes equivalent to canonical validators", () => {
  const invalid = [undefined, null, "", "invalid", 0, 42, true, {}, [], ["haifa"]];
  const tours = [
    ...new Set([...tourProducts.map((tour) => tour.id), ...privateTourIds]),
    ...invalid,
  ];
  const ports = ["haifa", "ashdod", ...invalid];
  const transfers = ["airport", "city", ...invalid];
  for (const tour of tours) {
    for (const port of ports) {
      for (const transfer of transfers) {
        const raw = { tour, port, transfer };
        expect(parsePrivateDriverSearch(raw)).toEqual(originalPrivate(raw));
      }
    }
  }
  const destinations = [
    ...new Set([...shoreDestinations.map((item) => item.id), ...shoreSearchIds]),
    ...invalid,
  ];
  for (const destination of destinations) {
    const raw = { destination };
    expect(parseShoreServiceSearch(raw)).toEqual(originalShore(raw));
  }
});
