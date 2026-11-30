import type { ShoreDestinationId, ShorePortId } from "@/data/registry";
import { privateTourIds, shoreSearchIds } from "@/data/generated/service-search-index";

export type PortTransferSearch = { port?: ShorePortId; transfer?: "airport" | "city" };
export function parsePortTransferSearch(search: Record<string, unknown>): PortTransferSearch {
  const port =
    search["port"] === "haifa" || search["port"] === "ashdod" ? search["port"] : undefined;
  const transfer =
    search["transfer"] === "airport" || search["transfer"] === "city"
      ? search["transfer"]
      : undefined;
  return port && transfer ? { port, transfer } : {};
}

export type ShoreServiceSearch = { destination?: ShoreDestinationId };
export function parseShoreServiceSearch(search: Record<string, unknown>): ShoreServiceSearch {
  const destination = shoreSearchIds.find((id) => id === search["destination"]);
  return destination ? { destination } : {};
}

export type PrivateDriverSearch = PortTransferSearch & { tour?: string };
export function parsePrivateDriverSearch(raw: Record<string, unknown>): PrivateDriverSearch {
  const portTransfer = parsePortTransferSearch(raw);
  if (portTransfer.port) return portTransfer;
  const tour = privateTourIds.find((id) => id === raw["tour"]);
  return tour ? { tour } : {};
}
