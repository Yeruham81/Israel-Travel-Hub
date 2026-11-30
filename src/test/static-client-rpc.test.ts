import { createHash } from "node:crypto";
import { readFileSync, mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  assertNoStaticRpcCallers,
  optimizeStaticClientHydration,
} from "../../scripts/static-client-rpc";

describe("static client RPC optimization", () => {
  const path = "node_modules/@tanstack/start-client-core/dist/esm/client/hydrateStart.js";
  const source = readFileSync(path, "utf8");
  const version = JSON.parse(
    readFileSync("node_modules/@tanstack/start-client-core/package.json", "utf8"),
  ).version;

  it("reproduces the audited edit without modifying the installed dependency", () => {
    const result = optimizeStaticClientHydration(source, version);
    expect(createHash("sha256").update(result).digest("hex")).toBe(
      "2d197cc07f51c501d829584488569595142a660c117b11f1e712275d82662ea7",
    );
    expect(result).not.toContain("ServerFunctionSerializationAdapter");
    expect(result).toContain("await hydrate(router)");
    expect(readFileSync(path, "utf8")).toBe(source);
  });

  it("refuses changed versions or source bytes", () => {
    expect(() => optimizeStaticClientHydration(source, "0.0.0")).toThrow(/re-audit/);
    expect(() => optimizeStaticClientHydration(source + "\n", version)).toThrow(/re-audit/);
  });

  it("fails closed when application server-function callers are introduced", () => {
    const directory = mkdtempSync(join(tmpdir(), "static-rpc-test-"));
    try {
      writeFileSync(join(directory, "route.ts"), "export const value = 1;");
      expect(() => assertNoStaticRpcCallers(directory)).not.toThrow();
      writeFileSync(join(directory, "route.ts"), "const fn = createServerFn();");
      expect(() => assertNoStaticRpcCallers(directory)).toThrow(/server-function caller/);
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });
});
