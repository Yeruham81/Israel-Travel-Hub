import fs from "node:fs";
import path from "node:path";
import ts from "typescript";
import prettier from "prettier";

// Traverse only component imports reachable from the travel blog routes.
// Preserve every image attribute; never transform an art-directed picture.
const seen = new Set();
const changed = [];
const roots = fs
  .readdirSync("src/routes")
  .filter((file) => /^travel-blog\..+\.tsx$/.test(file))
  .map((file) => path.join("src/routes", file));

function resolveComponent(file, spec) {
  const base = spec.startsWith("@/")
    ? path.join("src", spec.slice(2))
    : spec.startsWith(".")
      ? path.resolve(path.dirname(file), spec)
      : null;
  if (!base) return null;
  const relative = path.relative(process.cwd(), path.resolve(base));
  if (!relative.startsWith("src/components/")) return null;
  return [relative, relative + ".tsx", relative + ".ts", path.join(relative, "index.tsx")].find(
    (candidate) => fs.existsSync(candidate) && fs.statSync(candidate).isFile(),
  );
}

async function visit(file) {
  if (seen.has(file)) return;
  seen.add(file);
  const source = fs.readFileSync(file, "utf8");
  const ast = ts.createSourceFile(
    file,
    source,
    ts.ScriptTarget.Latest,
    true,
    file.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );
  const dependencies = new Set();
  const edits = [];
  function collect(node) {
    if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) {
      const resolved = resolveComponent(file, node.moduleSpecifier.text);
      if (resolved) dependencies.add(resolved);
    }
    if (
      (ts.isJsxSelfClosingElement(node) || ts.isJsxOpeningElement(node)) &&
      node.tagName.getText(ast) === "img"
    ) {
      const attributes = node.attributes.properties;
      const hasSrc = attributes.some(
        (item) => ts.isJsxAttribute(item) && item.name.getText(ast) === "src",
      );
      const hasSpread = attributes.some(ts.isJsxSpreadAttribute);
      let inPicture = false;
      for (let parent = node.parent; parent; parent = parent.parent) {
        if (ts.isJsxElement(parent) && parent.openingElement.tagName.getText(ast) === "picture") {
          inPicture = true;
          break;
        }
      }
      if (hasSrc && !hasSpread && !inPicture) {
        edits.push([node.tagName.getStart(ast), node.tagName.getEnd()]);
        if (ts.isJsxOpeningElement(node) && ts.isJsxElement(node.parent)) {
          const closing = node.parent.closingElement.tagName;
          edits.push([closing.getStart(ast), closing.getEnd()]);
        }
      }
    }
    ts.forEachChild(node, collect);
  }
  collect(ast);
  if (edits.length) {
    let result = source;
    for (const [start, end] of edits.sort((a, b) => b[0] - a[0])) {
      result = result.slice(0, start) + "GuideResponsiveImage" + result.slice(end);
    }
    result = 'import { GuideResponsiveImage } from "@/components/GuideResponsiveImage";\n' + result;
    const config = await prettier.resolveConfig(file);
    fs.writeFileSync(file, await prettier.format(result, { ...config, filepath: file }));
    changed.push(file);
  }
  for (const dependency of dependencies) {
    if (dependency !== "src/components/GuideResponsiveImage.tsx") await visit(dependency);
  }
}

for (const file of roots.sort()) await visit(file);
if (roots.length !== 43 || changed.length === 0) {
  throw Error("Unexpected guide route coverage: " + roots.length + ", changed: " + changed.length);
}
console.log("Guide route roots:", roots.length, "reachable modules:", seen.size);
console.log("Responsive image component files:", changed.length, changed.sort());
