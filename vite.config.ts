import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import tailwindcss from "@tailwindcss/vite";
import tsconfigPaths from "vite-tsconfig-paths";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import { nitro } from "nitro/vite";
import react from "@vitejs/plugin-react";
import { staticClientRpcOptimization } from "./scripts/static-client-rpc";
import { publicH2CasePlugin } from "./scripts/public-h2-case";
import { publicH3CasePlugin } from "./scripts/public-h3-case";
import { publicH4CasePlugin } from "./scripts/public-h4-case";
import { publicH5CasePlugin } from "./scripts/public-h5-case";

// Native TanStack prerender owns its client/server output during static builds.
// Ordinary SSR builds use Nitro's Node server; the two build modes stay separate.
export default defineConfig(({ command }) => ({
  plugins: [
    publicH2CasePlugin(),
    publicH3CasePlugin(),
    publicH4CasePlugin(),
    publicH5CasePlugin(),
    ...(process.env["HOSTINGER_STATIC_BUILD"] === "true" ? [staticClientRpcOptimization()] : []),
    tailwindcss(),
    tsconfigPaths({ projects: ["./tsconfig.json"] }),
    tanstackStart({
      ...(process.env["HOSTINGER_STATIC_BUILD"] === "true"
        ? {
            prerender: {
              enabled: true,
              autoSubfolderIndex: true,
              autoStaticPathsDiscovery: true,
              crawlLinks: true,
              // Maps are static HTML assets; PHP APIs are managed on the host.
              filter: ({ path }: { path: string }) =>
                !path.startsWith("/maps/") && !path.startsWith("/api/"),
              failOnError: true,
              concurrency: 5,
            },
          }
        : {}),
      // Preserve the custom SSR error handler and response security headers.
      server: { entry: "server" },
    }),
    ...(command === "build" && process.env["HOSTINGER_STATIC_BUILD"] !== "true"
      ? [nitro({ preset: "node-server" })]
      : []),
    react(),
    ...(process.env["HOSTINGER_STATIC_BUILD"] === "true"
      ? [
          {
            name: "static-route-preload-cache-version",
            // Vite rewrites dynamic preload lists after generating chunk hashes.
            // Include the policy in the hash so a changed list cannot reuse the old CDN URL.
            augmentChunkHash(chunk: { name: string }) {
              if (chunk.name === "index" || chunk.name.startsWith("index-")) {
                return "static-index-css-only-dynamic-preload-v1";
              }
              return undefined;
            },
          },
        ]
      : []),
  ],
  ...(process.env["HOSTINGER_STATIC_BUILD"] === "true"
    ? {
        build: {
          modulePreload: {
            resolveDependencies(
              _filename: string,
              deps: string[],
              { hostId, hostType }: { hostId: string; hostType: "html" | "js" },
            ) {
              const hostFile = hostId.split("/").at(-1) ?? "";
              // Keep actual dynamic imports, CSS dependencies and HTML preload hints.
              // Only omit redundant JS preload lists hosted in index chunks.
              return hostType === "js" && hostFile.startsWith("index-") && hostFile.endsWith(".js")
                ? deps.filter((dep) => dep.endsWith(".css"))
                : deps;
            },
          },
        },
      }
    : {}),
  css: { transformer: "lightningcss" },
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
    dedupe: ["react", "react-dom", "react/jsx-runtime", "react/jsx-dev-runtime"],
  },
  optimizeDeps: {
    include: [
      "react",
      "react-dom",
      "react-dom/client",
      "react/jsx-runtime",
      "react/jsx-dev-runtime",
    ],
    ignoreOutdatedRequests: true,
  },
  // Only VITE_ variables are exposed to the client (Vite's native default).
  server: {
    host: "::",
    port: 8080,
    watch: { awaitWriteFinish: { stabilityThreshold: 1000, pollInterval: 100 } },
  },
}));
