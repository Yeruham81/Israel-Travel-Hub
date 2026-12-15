import { configDefaults, defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import path from "node:path";
import { publicH2CasePlugin } from "./scripts/public-h2-case";
import { publicH3CasePlugin } from "./scripts/public-h3-case";
import { publicH4CasePlugin } from "./scripts/public-h4-case";
import { publicH5CasePlugin } from "./scripts/public-h5-case";

export default defineConfig({
  plugins: [
    publicH2CasePlugin(),
    publicH3CasePlugin(),
    publicH4CasePlugin(),
    publicH5CasePlugin(),
    react(),
  ],
  test: {
    environment: "jsdom",
    // Regression tests model the published site. Preview safety is tested explicitly.
    env: {
      VITE_CANONICAL_ORIGIN: "https://www.israel-taxi.com",
      VITE_INDEXABLE: "true",
    },
    globals: true,
    setupFiles: ["./src/test/setup.ts"],
    include: ["src/**/*.{test,spec}.{ts,tsx}"],
    exclude: [
      ...configDefaults.exclude,
      ...(process.env["CI_FUNCTIONAL_ONLY"] === "true"
        ? [
            "src/test/detailed-horizontal-card-layouts.test.ts",
            "src/test/editorial-related-mobile-grids.test.ts",
          ]
        : []),
    ],
  },
  resolve: {
    alias: { "@": path.resolve(__dirname, "./src") },
  },
});
