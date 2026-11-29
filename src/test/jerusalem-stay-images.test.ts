import { describe, expect, it } from "vitest";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

type Variant = {
  width: number;
  height: number;
  bytes: number;
  psnr: number;
  ssim: number;
  path: string;
};

type Source = {
  source: string;
  sourceSha256: string;
  sourceWidth: number;
  sourceHeight: number;
  sourceBytes: number;
  variants: Variant[];
};

describe("Jerusalem stay image fidelity inventory", () => {
  it("preserves originals and verifies the generated derivative inventory", () => {
    const report = JSON.parse(readFileSync("docs/JERUSALEM_STAY_IMAGE_REPORT.json", "utf8")) as {
      sources: Source[];
    };
    const module = readFileSync("src/lib/jerusalem-stay-variants.ts", "utf8");
    expect(report.sources).toHaveLength(45);
    expect(report.sources.flatMap((source) => source.variants)).toHaveLength(138);
    for (const source of report.sources) {
      const original = readFileSync(source.source);
      expect(createHash("sha256").update(original).digest("hex")).toBe(source.sourceSha256);
      expect(original.length).toBe(source.sourceBytes);
      for (const variant of source.variants) {
        expect(variant.psnr).toBeGreaterThanOrEqual(32);
        expect(variant.ssim).toBeGreaterThanOrEqual(0.96);
        expect(variant.width).toBeLessThanOrEqual(source.sourceWidth);
        expect(variant.height).toBeLessThanOrEqual(source.sourceHeight);
        const data = readFileSync(variant.path);
        expect(data.length).toBe(variant.bytes);
        expect(data.length).toBeLessThan(original.length);
        expect(module).toContain(variant.path.replace(/^public/, ""));
        const digest = createHash("sha256").update(data).digest("hex").slice(0, 12);
        expect(variant.path).toContain("-" + digest + ".webp");
      }
    }
  });
});
