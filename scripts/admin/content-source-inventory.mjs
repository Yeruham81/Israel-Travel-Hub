import { readFileSync, existsSync, statSync } from "node:fs";
import path from "node:path";
import ts from "typescript";
import { collectSitemapRoutes } from "../generate-sitemap.mjs";

// Discovery only: this inventory is not a write allowlist.
export async function buildContentSourceInventory(root = process.cwd()) {
  const routes = await collectSitemapRoutes(path.join(root, "src/routes"));
  const dates = JSON.parse(readFileSync(path.join(root, "src/data/content-dates.json"), "utf8"));
  const routePaths = new Set(routes.map((route) => route.path));
  if (
    Object.keys(dates).length !== routes.length ||
    Object.keys(dates).some((key) => !routePaths.has(key))
  ) {
    throw new Error("Content source inventory does not match canonical content dates");
  }

  const relative = (file) => path.relative(root, file).split(path.sep).join("/");
  const cache = new Map();

  function resolveLocal(file, specifier) {
    let base;
    if (specifier.startsWith("@/")) {
      base = path.join(root, "src", specifier.slice(2));
    } else if (specifier.startsWith(".")) {
      base = path.resolve(path.dirname(file), specifier);
    } else {
      return null;
    }
    for (const suffix of ["", ".ts", ".tsx", ".json", "/index.ts", "/index.tsx"]) {
      const candidate = base + suffix;
      const name = relative(candidate);
      if (
        !/^(src\/|admin-app\/private\/src\/airport-fares\.json$)/.test(name) ||
        !/\.(tsx?|json)$/.test(name) ||
        !existsSync(candidate) ||
        !statSync(candidate).isFile()
      ) {
        continue;
      }
      return candidate;
    }
    return null;
  }

  function imports(file) {
    if (cache.has(file)) return cache.get(file);
    const dependencies = new Set();
    const name = relative(file);
    if (!name.endsWith(".json") && !name.startsWith("src/data/generated/")) {
      const source = ts.createSourceFile(
        file,
        readFileSync(file, "utf8"),
        ts.ScriptTarget.Latest,
        true,
      );
      function visit(node) {
        let specifier;
        if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
          if (!node.importClause?.isTypeOnly && !node.isTypeOnly) {
            specifier = node.moduleSpecifier;
          }
        } else if (
          ts.isCallExpression(node) &&
          node.expression.kind === ts.SyntaxKind.ImportKeyword
        ) {
          specifier = node.arguments[0];
        }
        if (specifier && ts.isStringLiteralLike(specifier)) {
          const target = resolveLocal(file, specifier.text);
          if (target) dependencies.add(target);
        }
        ts.forEachChild(node, visit);
      }
      visit(source);
    }
    const result = [...dependencies];
    cache.set(file, result);
    return result;
  }

  function closure(start) {
    const seen = new Set();
    const queue = [start];
    while (queue.length) {
      const file = queue.pop();
      if (seen.has(file)) continue;
      seen.add(file);
      queue.push(...imports(file));
    }
    return [...seen].map(relative).sort();
  }

  function kind(file) {
    if (file.startsWith("src/data/generated/")) return "generated";
    if (file === "src/data/content-dates.json") return "date-registry";
    if (file === "admin-app/private/src/airport-fares.json") return "fare-registry";
    if (file.startsWith("src/routes/")) return "route";
    if (file.startsWith("src/route-heads/")) return "metadata";
    if (file.startsWith("src/components/")) return "component";
    if (file.startsWith("src/data/")) return "data";
    return "dependency";
  }

  const pages = routes.map((route) => ({
    path: route.path,
    route: relative(route.file),
    files: closure(route.file),
  }));
  const consumers = new Map();
  for (const page of pages) {
    for (const file of page.files) {
      if (!consumers.has(file)) consumers.set(file, []);
      consumers.get(file).push(page.path);
    }
  }
  return {
    version: 1,
    pages,
    files: Object.fromEntries(
      [...consumers]
        .sort(([a], [b]) => a.localeCompare(b, "en"))
        .map(([file, paths]) => [
          file,
          {
            kind: kind(file),
            shared: paths.length > 1,
            pages: paths,
          },
        ]),
    ),
  };
}

if (process.argv[1] && path.basename(process.argv[1]) === "content-source-inventory.mjs") {
  const inventory = await buildContentSourceInventory();
  console.log(JSON.stringify(inventory, null, 2));
}
