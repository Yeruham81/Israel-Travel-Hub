import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { HeadingCaseH4 } from "@/components/HeadingCaseH4";
import { HeadingCaseH5 } from "@/components/HeadingCaseH5";
import { EditorialDataText } from "@/components/EditorialDataText";
import { fourthHeadingText } from "@/lib/fourth-heading-case";
import { fifthHeadingText } from "@/lib/fifth-heading-case";
import { transformPublicH4 } from "../../scripts/public-h4-case";
import { transformPublicH5 } from "../../scripts/public-h5-case";

describe("public H4 and H5 case boundaries", () => {
  it("changes only the text at its mapped level, preserving inline markup", () => {
    expect(
      renderToStaticMarkup(
        <HeadingCaseH4 id="test">
          <a href="/example/">Suggested highlights</a>
        </HeadingCaseH4>,
      ),
    ).toBe('<h4 id="test"><a href="/example/">Suggested Highlights</a></h4>');
    expect(
      renderToStaticMarkup(
        <HeadingCaseH5>
          <EditorialDataText value="Choose nature" />
        </HeadingCaseH5>,
      ),
    ).toBe("<h5>Choose Nature</h5>");
    expect(fourthHeadingText("Choose nature")).toBe("Choose nature");
    expect(fifthHeadingText("Suggested highlights")).toBe("Suggested highlights");
    expect(fourthHeadingText("Kayma by Isrotel Exclusive")).toBe("Kayma by Isrotel Exclusive");
    expect(fifthHeadingText("Florentin House by HOMY")).toBe("Florentin House by HOMY");
    expect(renderToStaticMarkup(<HeadingCaseH4 hidden>Suggested highlights</HeadingCaseH4>)).toBe(
      '<h4 hidden="">Suggested highlights</h4>',
    );
  });

  it("limits the AST transforms to the selected intrinsic headings", () => {
    const code =
      'const label = "<h4>Suggested highlights</h4>";\n' +
      'const view = <main><h3>{label}</h3><h4>{label}</h4><h5>{label}</h5>' +
      "<aside><h4>{label}</h4><h5>{label}</h5></aside><h6>{label}</h6></main>;";
    const h4 = transformPublicH4(code, "fixture.tsx");
    expect(h4).toBe(
      'import { HeadingCaseH4 } from "@/components/HeadingCaseH4";\n' +
        code.replace("<h4>{label}</h4>", "<HeadingCaseH4>{label}</HeadingCaseH4>"),
    );
    expect(transformPublicH5(h4!, "fixture.tsx")).toBe(
      'import { HeadingCaseH5 } from "@/components/HeadingCaseH5";\n' +
        h4!.replace("<h5>{label}</h5>", "<HeadingCaseH5>{label}</HeadingCaseH5>"),
    );
  });
});
