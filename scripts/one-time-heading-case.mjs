import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import ts from "typescript";
import prettier from "prettier";

const minor = new Set("a an the and but or nor for as at by from in into of on onto per to via vs with".split(" "));
const wordPattern = /&(?:#x?[0-9a-f]+|[a-z][a-z0-9]*);|[\p{L}\p{N}]+(?:[’'][\p{L}\p{N}]+)*/giu;
function formatSource(text) {
  const words = [...text.matchAll(wordPattern)].filter((m) => !m[0].startsWith("&"));
  return text.replace(wordPattern, (word, offset) => {
    if (word.startsWith("&")) return word;
    const index = words.findIndex((m) => m.index === offset);
    const previous = words[index - 1];
    const separator = previous ? text.slice(previous.index + previous[0].length, offset) : "";
    const boundary = index === 0 || index === words.length - 1 || /[:!?–—]/.test(separator);
    if (word === "I" || /[A-Z]/.test(word.slice(1))) return word;
    if (!boundary && minor.has(word.toLowerCase())) return word.toLowerCase();
    return word.charAt(0).toUpperCase() + word.slice(1);
  });
}

const files = execFileSync("git", ["ls-files", "-z", "src/components", "src/routes"], { encoding: "utf8" })
  .split("\0")
  .filter((file) => /^src\/(?:components|routes)\/[^/]+\.tsx$/.test(file))
  .filter((file) => !/(?:\.test\.|\.spec\.|__root\.tsx|Analytics\.tsx|ConsentIframe\.tsx|Form\.tsx|QuoteFormIntro\.tsx|QuoteSubmissionControls\.tsx|ContentSharePanel\.tsx|MobileNavigationSheet\.tsx|BookingWidgetFrame\.tsx|PrivacyInformationLink\.tsx|CurrencyRates\.tsx)/.test(file));

const exactExceptions = new Set([
  "No tours match your selection",
  "No hotels match your selection",
  "Page not found",
  "Unable to load this page",
]);
const marker = (index) => "ZZEDITORIALPLACEHOLDER" + index + "ZZ";
const originalCase = (before, after) => before.toLowerCase() === after.toLowerCase();
function attr(open, name) {
  return open.attributes.properties.find((p) => ts.isJsxAttribute(p) && p.name.getText() === name);
}
function kind(node) {
  if (!ts.isJsxElement(node)) return "";
  const open = node.openingElement;
  const name = open.tagName.getText();
  if (/^h[2-6]$/.test(name)) return "heading";
  if (name === "caption") return "table-title";
  const cls = attr(open, "className")?.initializer?.getText() ?? "";
  if (/^(p|span|div)$/.test(name) && /\beyebrow\b/.test(cls)) return "eyebrow";
  if (attr(open, "data-card-title-link") || (/(?:^|\s|"|')stretched-card-link(?:\s|"|'|$)/.test(cls))) return "card";
  return "";
}
function inFaq(node) {
  for (let p = node.parent; p; p = p.parent) {
    if (ts.isJsxElement(p)) {
      const open = p.openingElement;
      const id = attr(open, "id")?.initializer?.getText() ?? "";
      if (/^["']faq(?:[-\w]*)?["']$/i.test(id)) return true;
      if (/faq/i.test(open.tagName.getText())) return true;
    }
    if ((ts.isFunctionDeclaration(p) || ts.isVariableDeclaration(p)) && p.name && /faq/i.test(p.name.getText())) return true;
  }
  return false;
}
function isQuestionExpression(expression) {
  return /(?:^|[.\w])(?:question|questions|q)(?:\b|$)/i.test(expression);
}
function eligibleExpression(expression, category) {
  if (isQuestionExpression(expression) || /\bpageTitleCase\s*\(/.test(expression)) return false;
  // Preserve official hotel/product/provider names; editorial card and section titles are eligible.
  if (/^(?:hotel\.name|tour\.title|offer\.title|provider\.name|destination)$/.test(expression)) return false;
  if (/^[A-Z][A-Z0-9_]*$/.test(expression)) return true;
  if (/^(?:title|caption|eyebrow|label|heading)$/.test(expression)) return true;
  if (/^[\w.]+\.(?:title|heading|caption|label|shortTitle|journeyTitle|areasTitle|style|tagline|region|bestFor)$/.test(expression)) return true;
  if (category === "eyebrow" && /^\w+(?:\.\w+)+$/.test(expression)) return true;
  // Template literals and conditional titles can be formatted without changing the expression.
  if (/^\x60[\s\S]*\x60$/.test(expression)) return true;
  if (/\?/.test(expression) && /["']/.test(expression) && !/[<>]/.test(expression)) return true;
  return false;
}
let total = 0;
const report = [];
for (const file of files) {
  const source = readFileSync(file, "utf8");
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  if (tree.parseDiagnostics.length) throw Error("Existing parse error: " + file);
  const edits = [];
  let needsImport = false;
  function edit(start, end, replacement, category) {
    if (source.slice(start, end) === replacement) return;
    edits.push({ start, end, replacement, category });
  }
  function process(node, category) {
    const children = node.children;
    const meaningful = children.filter((child) => !(ts.isJsxText(child) && !child.getText(tree).trim()));
    const renderedText = meaningful.map((child) => child.getText(tree)).join(" ").trim();
    if (!renderedText || exactExceptions.has(renderedText)) return;
    if (inFaq(node) && (renderedText.includes("?") || isQuestionExpression(renderedText))) return;
    if (category === "table-title" && renderedText.endsWith(".")) return;
    if (meaningful.length === 1 && ts.isJsxSelfClosingElement(meaningful[0]) && meaningful[0].tagName.getText() === "EditorialDataText") {
      const child = meaningful[0];
      if (!attr(child, "pageHeading")) edit(child.getEnd() - 2, child.getEnd() - 2, " pageHeading", category);
      return;
    }
    if (meaningful.length === 1 && ts.isJsxExpression(meaningful[0])) {
      const expression = meaningful[0].expression;
      if (!expression) return;
      const raw = expression.getText(tree);
      if (eligibleExpression(raw, category)) {
        edit(expression.getStart(tree), expression.getEnd(), "pageTitleCase(" + raw + ")", category);
        needsImport = true;
      }
      return;
    }
    // A nested link carrying a heading is handled separately; do not flatten JSX markup.
    if (meaningful.length === 1 && ts.isJsxElement(meaningful[0]) && /^(?:Link|a|SiteLink|span)$/.test(meaningful[0].openingElement.tagName.getText())) {
      if (!kind(meaningful[0])) process(meaningful[0], category);
      return;
    }
    // Change only raw JSX text. Keep every expression and child element as an opaque token,
    // so articles and prepositions keep the correct position within mixed text.
    const placeholders = [];
    const pieces = children.map((child) => {
      if (ts.isJsxText(child)) return source.slice(child.getFullStart(), child.getEnd());
      const token = marker(placeholders.length);
      placeholders.push(token);
      return token;
    });
    const combined = pieces.join("");
    const formatted = formatSource(combined);
    if (!originalCase(combined, formatted)) throw Error("Non-case mutation in " + file);
    const parts = formatted.split(/ZZEDITORIALPLACEHOLDER\d+ZZ/);
    if (parts.length !== placeholders.length + 1) return;
    let partIndex = 0;
    for (const child of children) {
      if (!ts.isJsxText(child)) {
        partIndex++;
        continue;
      }
      // Adjacent JSX text nodes never occur in a parsed JSX child list.
      edit(child.getFullStart(), child.getEnd(), parts[partIndex], category);
    }
  }
  function visit(node) {
    const category = kind(node);
    if (category) process(node, category);
    ts.forEachChild(node, visit);
  }
  visit(tree);
  if (!edits.length) continue;
  const sorted = edits.sort((a, b) => b.start - a.start);
  let output = source;
  let last = source.length;
  for (const e of sorted) {
    if (e.end > last) throw Error("Overlapping heading edits: " + file);
    output = output.slice(0, e.start) + e.replacement + output.slice(e.end);
    last = e.start;
  }
  if (needsImport && !source.includes('import { pageTitleCase }')) {
    output = 'import { pageTitleCase } from "@/lib/page-title-case";\n' + output;
  }
  const parsed = ts.createSourceFile(file, output, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  if (parsed.parseDiagnostics.length) throw Error("Heading migration produced invalid JSX: " + file);
  const options = await prettier.resolveConfig(file);
  output = await prettier.format(output, { ...options, filepath: file });
  writeFileSync(file, output);
  total += edits.length;
  report.push({ file, edits: edits.length, categories: [...new Set(edits.map((e) => e.category))] });
}
console.log(JSON.stringify({ scanned: files.length, changed: report.length, edits: total, files: report }, null, 2));
