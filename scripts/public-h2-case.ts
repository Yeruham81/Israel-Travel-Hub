import ts from "typescript";
import { normalizePath, type Plugin } from "vite";

const component = "HeadingCaseH2";
const excludedTags = new Set(["nav", "aside", "footer", "dialog"]);

function excludedElement(node: ts.JsxOpeningLikeElement, source: ts.SourceFile): boolean {
  if (excludedTags.has(node.tagName.getText(source))) return true;
  return node.attributes.properties.some((attribute) => {
    if (!ts.isJsxAttribute(attribute)) return false;
    const name = attribute.name.getText(source);
    if (name === "hidden" || name === "inert") return true;
    const value = attribute.initializer?.getText(source) ?? "";
    if (name === "aria-hidden") return value !== '"false"' && value !== "{false}";
    if (name === "role") return /dialog/.test(value);
    return name === "className" && /\bsr-only\b/.test(value);
  });
}

/** AST-only transform of intrinsic H2 tags; never search and replace textual data. */
export function transformPublicH2(code: string, filename: string): string | undefined {
  const source = ts.createSourceFile(
    filename,
    code,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  const edits: { start: number; end: number }[] = [];
  function visit(node: ts.Node, excluded = false) {
    if (ts.isJsxElement(node)) {
      const opening = node.openingElement;
      const blocked = excluded || excludedElement(opening, source);
      if (!blocked && opening.tagName.getText(source) === "h2") {
        for (const tag of [opening.tagName, node.closingElement.tagName]) {
          edits.push({ start: tag.getStart(source), end: tag.getEnd() });
        }
      }
      for (const child of node.children) visit(child, blocked);
      return;
    }
    if (ts.isJsxSelfClosingElement(node)) {
      if (!excluded && !excludedElement(node, source) && node.tagName.getText(source) === "h2") {
        edits.push({ start: node.tagName.getStart(source), end: node.tagName.getEnd() });
      }
      return;
    }
    ts.forEachChild(node, (child) => visit(child, excluded));
  }
  visit(source);
  if (!edits.length) return undefined;
  if (new RegExp("\\b" + component + "\\b").test(code)) {
    throw Error("H2 transform identifier collision: " + filename);
  }
  let output = code;
  for (const edit of edits.sort((a, b) => b.start - a.start)) {
    output = output.slice(0, edit.start) + component + output.slice(edit.end);
  }
  return 'import { HeadingCaseH2 } from "@/components/HeadingCaseH2";\n' + output;
}

export function publicH2CasePlugin(): Plugin {
  return {
    name: "public-h2-case",
    enforce: "pre",
    transform(code, id) {
      const filename = normalizePath(id.split("?")[0] ?? "");
      if (
        !/\/src\/(?:components|routes)\/.*\.tsx$/.test(filename) ||
        /\/src\/components\/ui\//.test(filename) ||
        /\/(?:HeadingCaseH2|Layout|__root)\.tsx$/.test(filename) ||
        /\.(?:test|spec)\.tsx$/.test(filename)
      ) {
        return null;
      }
      const transformed = transformPublicH2(code, filename);
      return transformed === undefined ? null : { code: transformed, map: null };
    },
  };
}
