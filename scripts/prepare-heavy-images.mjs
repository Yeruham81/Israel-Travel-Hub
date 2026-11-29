import fs from "node:fs";
import path from "node:path";
import ts from "typescript";
import prettier from "prettier";

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(dir, entry.name);
    return entry.isDirectory() ? walk(file) : [file];
  });
}

const changed = [];
for (const file of [...walk("src/components"), ...walk("src/routes")].sort()) {
  if (!file.endsWith(".tsx") || /\.(test|spec)\.tsx$/.test(file)) continue;
  if (file === "src/components/HeavyResponsiveImage.tsx") continue;
  const source = fs.readFileSync(file, "utf8");
  const ast = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const edits = [];
  const imports = new Set();
  function visit(node) {
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      const name = node.tagName.getText(ast);
      const attrs = node.attributes.properties;
      const has = (key) =>
        attrs.some((attr) => ts.isJsxAttribute(attr) && attr.name.getText(ast) === key);
      let replacement;
      if (name === "img" && (has("src") || attrs.some(ts.isJsxSpreadAttribute)) && has("alt")) {
        replacement = "HeavyResponsiveImage";
      } else if (name === "source" && has("srcSet")) {
        replacement = "HeavyPictureSource";
      }
      if (replacement) {
        imports.add(replacement);
        edits.push([node.tagName.getStart(ast), node.tagName.getEnd(), replacement]);
        if (ts.isJsxOpeningElement(node) && ts.isJsxElement(node.parent)) {
          const closing = node.parent.closingElement.tagName;
          edits.push([closing.getStart(ast), closing.getEnd(), replacement]);
        }
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(ast);
  if (!edits.length) continue;
  let result = source;
  for (const [start, end, replacement] of edits.sort((a, b) => b[0] - a[0])) {
    result = result.slice(0, start) + replacement + result.slice(end);
  }
  result =
    "import { " +
    [...imports].sort().join(", ") +
    ' } from "@/components/HeavyResponsiveImage";\n' +
    result;
  const config = await prettier.resolveConfig(file);
  fs.writeFileSync(file, await prettier.format(result, { ...config, filepath: file }));
  changed.push(file);
}
if (!changed.length) throw Error("No image component call sites prepared");
console.log("Prepared image delivery in", changed.length, "files");
