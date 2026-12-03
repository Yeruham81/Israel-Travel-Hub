/** Read-only validation of the canonical airport transfer fare amounts. */
export const routeIds = [
  "tel-aviv",
  "jerusalem",
  "haifa",
  "dead-sea",
  "raanana",
  "herzliya",
  "netanya",
  "ashdod",
  "caesarea",
  "nazareth",
  "eilat",
];

export function readFares(source) {
  const data = JSON.parse(source);
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new Error("Invalid airport fare registry.");
  }
  const keys = [...source.matchAll(/"([^"\\]+)"\s*:/g)].map((match) => match[1]);
  if (
    keys.length !== routeIds.length ||
    new Set(keys).size !== keys.length ||
    Object.keys(data).length !== routeIds.length ||
    routeIds.some((id) => !Object.hasOwn(data, id))
  ) {
    throw new Error("Invalid or duplicate airport fare registry route.");
  }
  for (const id of routeIds) {
    if (!Number.isInteger(data[id]) || data[id] < 100 || data[id] > 15000) {
      throw new Error("Invalid airport fare registry amount.");
    }
  }
  return new Map(routeIds.map((id) => [id, data[id]]));
}
