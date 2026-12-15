import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { HeadingCaseH3 } from "@/components/HeadingCaseH3";
import { EditorialDataText } from "@/components/EditorialDataText";
import { subsectionHeadingText } from "@/lib/subsection-heading-case";
import { transformPublicH3 } from "../../scripts/public-h3-case";

describe("public H3 case boundary", () => {
  it("preserves markup, links and attributes while recasing only mapped text", () => {
    expect(
      renderToStaticMarkup(
        <HeadingCaseH3 id="case-test">
          <a href="/airport-transfers/">Airport transfers</a>
        </HeadingCaseH3>,
      ),
    ).toBe('<h3 id="case-test"><a href="/airport-transfers/">Airport Transfers</a></h3>');
  });

  it("preserves unknown labels, original review titles, brands and hidden text", () => {
    expect(subsectionHeadingText("unknown heading")).toBe("unknown heading");
    expect(subsectionHeadingText("Strongest recommendation!")).toBe("Strongest recommendation!");
    expect(subsectionHeadingText("ibis Jerusalem City Center")).toBe("ibis Jerusalem City Center");
    expect(renderToStaticMarkup(<HeadingCaseH3 hidden>Airport transfers</HeadingCaseH3>)).toBe(
      '<h3 hidden="">Airport transfers</h3>',
    );
    expect(
      renderToStaticMarkup(
        <HeadingCaseH3>
          <EditorialDataText value="Travel checklist" />
        </HeadingCaseH3>,
      ),
    ).toBe("<h3>Travel Checklist</h3>");
  });

  it("capitalizes hyphenated compounds and phrasal verb particles", () => {
    expect(subsectionHeadingText("Private guiding & off-road")).toBe("Private Guiding & Off-Road");
    expect(subsectionHeadingText("Realistic drop-off points")).toBe("Realistic Drop-Off Points");
    expect(subsectionHeadingText("Where to get off Line 711 in Tel Aviv")).toBe(
      "Where to Get Off Line 711 in Tel Aviv",
    );
  });

  it("rewrites only eligible intrinsic H3 JSX tags", () => {
    const code =
      'const label = "<h3>Airport transfers</h3>";\n' +
      'const view = <main><h2>{label}</h2><h3 id="x">{label}</h3>' +
      "<aside><h3>{label}</h3></aside><h4>{label}</h4></main>;";
    const result = transformPublicH3(code, "fixture.tsx");
    expect(result).toBe(
      'import { HeadingCaseH3 } from "@/components/HeadingCaseH3";\n' +
        code.replace('<h3 id="x">{label}</h3>', '<HeadingCaseH3 id="x">{label}</HeadingCaseH3>'),
    );
  });
});
