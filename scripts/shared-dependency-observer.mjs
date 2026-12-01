// Read-only build observer, injected only in a disposable CI checkout.
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
export function sharedDependencyObserver() {
  return {
    name: "audit-shared-dependency-observer",
    apply: "build",
    enforce: "post",
    applyToEnvironment(env) {
      return env.name === "client";
    },
    generateBundle(_options, bundle) {
      const cwd = process.cwd().replaceAll("\\", "/") + "/";
      const normalize = (id) => id.replaceAll("\\", "/").replaceAll(cwd, "");
      const graph = {};
      for (const id of this.getModuleIds()) {
        const info = this.getModuleInfo(id);
        if (!info) continue;
        graph[normalize(id)] = {
          static: info.importedIds.map(normalize),
          dynamic: info.dynamicallyImportedIds.map(normalize),
          included: info.isIncluded,
        };
      }
      const chunks = {};
      for (const [name, chunk] of Object.entries(bundle)) {
        if (chunk.type !== "chunk") continue;
        chunks[name] = {
          entry: chunk.isEntry,
          facade: chunk.facadeModuleId && normalize(chunk.facadeModuleId),
          imports: chunk.imports,
          dynamicImports: chunk.dynamicImports,
          modules: Object.fromEntries(
            Object.entries(chunk.modules).map(([id, m]) => [
              normalize(id),
              {
                renderedLength: m.renderedLength,
                originalLength: m.originalLength,
                renderedExports: m.renderedExports,
                removedExports: m.removedExports,
              },
            ]),
          ),
        };
      }
      mkdirSync(resolve("shared-dependency-report"), { recursive: true });
      writeFileSync(
        resolve("shared-dependency-report/client-graph.json"),
        JSON.stringify({ graph, chunks }, null, 2),
      );
      console.log(
        "SHARED_DEPENDENCY_GRAPH",
        JSON.stringify({ modules: Object.keys(graph).length, chunks: Object.keys(chunks).length }),
      );
    },
  };
}
