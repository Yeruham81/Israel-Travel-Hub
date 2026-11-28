/** Check repeated entity declarations without confusing partial nodes with conflicts. */
function stable(value) {
  if (Array.isArray(value)) return value.map(stable);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([key, child]) => [key, stable(child)]),
    );
  }
  return value;
}

const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const unorderedFields = new Set(["@type", "sameAs", "knowsAbout"]);

function compareValue(previous, incoming, field, conflict) {
  if (isObject(previous) && isObject(incoming)) {
    return mergeFields(previous, incoming, field, conflict);
  }
  const normalize = (value) => {
    const result = stable(value);
    if (Array.isArray(result) && unorderedFields.has(field)) {
      return result.map((item) => JSON.stringify(item)).sort();
    }
    return result;
  };
  if (JSON.stringify(normalize(previous)) !== JSON.stringify(normalize(incoming))) {
    conflict(field);
  }
  return previous;
}

function mergeFields(previous, incoming, prefix, conflict) {
  const merged = { ...previous };
  for (const [key, value] of Object.entries(incoming)) {
    if (key === "@context") continue;
    const field = prefix ? prefix + "." + key : key;
    if (Object.hasOwn(merged, key)) {
      merged[key] = compareValue(merged[key], value, field, conflict);
    } else {
      merged[key] = value;
    }
  }
  return merged;
}

/** Record every typed local entity and every local ID reference in the rendered export. */
export function createSchemaIdentityAudit(origin, paths) {
  const definitions = new Map();
  const references = new Map();
  const issues = new Set();
  const types = (node) => [node["@type"]].flat().filter(Boolean);

  function visit(node, route) {
    if (node["@id"] === undefined) return;
    const id = node["@id"];
    let url;
    try {
      url = new URL(id);
    } catch {
      issues.add(route + ": invalid @id " + String(id));
      return;
    }
    if (url.origin !== origin) return;
    if (!paths.has(url.pathname)) issues.add(route + ": entity URL missing from sitemap " + id);
    if (!types(node).length) {
      if (!references.has(id)) references.set(id, new Set());
      references.get(id).add(route);
      return;
    }
    const previous = definitions.get(id);
    if (!previous) {
      definitions.set(id, { value: node, route });
      return;
    }
    previous.value = mergeFields(previous.value, node, "", (field) => {
      issues.add(
        route + ": conflicting entity " + id + " field " + field + " (" + previous.route + ")",
      );
    });
  }

  function finish() {
    for (const [id, routes] of references) {
      if (definitions.has(id)) continue;
      for (const route of routes) issues.add(route + ": unresolved local @id " + id);
    }
    return [...issues].sort();
  }

  return {
    visit,
    finish,
    entityCount: () => definitions.size,
    referenceCount: () => references.size,
  };
}
