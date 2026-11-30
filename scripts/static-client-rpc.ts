import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { normalizePath, type Plugin } from "vite";

const VERSION = "1.170.34";
const ORIGINAL_SHA256 = "48c0e6df6ddb4bf27f97b00ef51dbc98e336242c3ffdd4623730f05ab104a520";
const OPTIMIZED_SHA256 = "2d197cc07f51c501d829584488569595142a660c117b11f1e712275d82662ea7";
const HYDRATION_MODULE =
  "/node_modules/@tanstack/start-client-core/dist/esm/client/hydrateStart.js";

function sha256(source: string): string {
  return createHash("sha256").update(source).digest("hex");
}

/** Exact audited edit, restricted to the locked framework version and source bytes. */
export function optimizeStaticClientHydration(source: string, version: string): string {
  if (version !== VERSION || sha256(source) !== ORIGINAL_SHA256) {
    throw new Error(
      "Unexpected Start client version or source; re-audit the static RPC optimization.",
    );
  }
  const optimized = source
    .replace(
      /^[ \t]*import\s*\{\s*ServerFunctionSerializationAdapter\s*\}\s*from\s*["']\.\/ServerFunctionSerializationAdapter(?:\.js)?["'];?[ \t]*\r?\n/m,
      "",
    )
    .replace(
      /^[ \t]*serializationAdapters\.push\(ServerFunctionSerializationAdapter\);?[ \t]*\r?\n/m,
      "",
    );
  if (sha256(optimized) !== OPTIMIZED_SHA256) {
    throw new Error("Unexpected optimized Start client source; refusing to build.");
  }
  return optimized;
}

export function assertNoStaticRpcCallers(directory: string): void {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      assertNoStaticRpcCallers(path);
    } else if (
      entry.isFile() &&
      /\.(?:ts|tsx|js|mjs)$/.test(entry.name) &&
      !/\.test\./.test(entry.name) &&
      entry.name !== "routeTree.gen.ts" &&
      /\b(?:createServerFn|useServerFn|createClientRpc)\b/.test(readFileSync(path, "utf8"))
    ) {
      throw new Error(
        "Static RPC optimization requires re-audit: server-function caller in " + path,
      );
    }
  }
}

/**
 * Browser-only equivalent of the successful Stage 5d3e.5f.3b audit.
 * Never edit node_modules on disk or change the server adapter, CSRF or hydration.
 */
export function staticClientRpcOptimization(): Plugin {
  let applied = false;
  return {
    name: "static-client-rpc-optimization",
    enforce: "pre",
    apply: "build",
    applyToEnvironment(environment) {
      return environment.name === "client";
    },
    buildStart() {
      applied = false;
      assertNoStaticRpcCallers(resolve("src"));
    },
    load(id) {
      if (!normalizePath(id).endsWith(HYDRATION_MODULE)) {
        return undefined;
      }
      const info = JSON.parse(readFileSync(resolve(dirname(id), "../../../package.json"), "utf8"));
      const source = optimizeStaticClientHydration(readFileSync(id, "utf8"), info.version);
      applied = true;
      return source;
    },
    generateBundle(_options, bundle) {
      if (!applied) {
        this.error("Static RPC optimization did not encounter the expected hydration module.");
      }
      const remaining = new Set<string>();
      for (const chunk of Object.values(bundle)) {
        if (chunk.type !== "chunk") continue;
        for (const [id, module] of Object.entries(chunk.modules)) {
          if (
            module.renderedLength > 0 &&
            /\/(?:client-rpc\/|client\/ServerFunctionSerializationAdapter|node_modules\/seroval(?:-plugins)?\/|ssr\/serializer\/seroval-plugins\.js)/.test(
              normalizePath(id),
            )
          ) {
            remaining.add(id);
          }
        }
      }
      if (remaining.size > 0) {
        this.error("Unexpected client RPC/Seroval modules: " + [...remaining].join(", "));
      }
      console.log("STATIC_CLIENT_RPC_VERIFIED: browser adapter, RPC and Seroval modules absent.");
    },
  };
}
