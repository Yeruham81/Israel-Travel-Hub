import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { HeadingCaseH2 } from "@/components/HeadingCaseH2";
import { EditorialDataText } from "@/components/EditorialDataText";
import { sectionHeadingText } from "@/lib/section-heading-case";
import { transformPublicH2 } from "../../scripts/public-h2-case";

describe("public H2 case boundary", () => {
  it("preserves inline DOM and changes only mapped heading text", () => {
    const contents = (
      <>
        {"Compare "}
        {4}
        {" Dead Sea "}
        <a href="/accommodation/dead-sea/family/" className="unchanged">
          family hotels
        </a>
      </>
    );
    const original = renderToStaticMarkup(<h2 id="case-test">{contents}</h2>);
    const actual = renderToStaticMarkup(<HeadingCaseH2 id="case-test">{contents}</HeadingCaseH2>);
    expect(actual).toBe(original.replace("family hotels", "Family Hotels"));
  });

  it("preserves editorial overrides and ignores unknown or hidden headings", () => {
    expect(
      renderToStaticMarkup(
        <HeadingCaseH2>
          <EditorialDataText value="Before you book" />
        </HeadingCaseH2>,
      ),
    ).toBe("<h2>Before You Book</h2>");
    expect(renderToStaticMarkup(<HeadingCaseH2>unknown heading</HeadingCaseH2>)).toBe(
      "<h2>unknown heading</h2>",
    );
    expect(renderToStaticMarkup(<HeadingCaseH2 hidden>Before you book</HeadingCaseH2>)).toBe(
      '<h2 hidden="">Before you book</h2>',
    );
  });

  it("preserves special spellings and significant letters", () => {
    expect(sectionHeadingText("Before you go: Area A, entry rules and checkpoints")).toBe(
      "Before You Go: Area A, Entry Rules and Checkpoints",
    );
    expect(sectionHeadingText("Compare prepaid eSIM data plans")).toBe(
      "Compare Prepaid eSIM Data Plans",
    );
    expect(sectionHeadingText("Qasr el-Yahud at a glance")).toBe("Qasr el-Yahud at a Glance");
    expect(sectionHeadingText("How to walk the Via Dolorosa")).toBe("How to Walk the Via Dolorosa");
  });

  it("rewrites JSX H2 tags, never literals, other tags or excluded subtrees", () => {
    const code =
      'const label = "<h2>Before you book</h2>";\n' +
      'const view = <main><h1>{label}</h1><h2 id="x">{label}</h2>' +
      "<aside><h2>{label}</h2></aside><h3>{label}</h3></main>;";
    const result = transformPublicH2(code, "fixture.tsx");
    expect(result).toBe(
      'import { HeadingCaseH2 } from "@/components/HeadingCaseH2";\n' +
        code.replace('<h2 id="x">{label}</h2>', '<HeadingCaseH2 id="x">{label}</HeadingCaseH2>'),
    );
  });
});
