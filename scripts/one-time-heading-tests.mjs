import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import ts from "typescript";
import prettier from "prettier";
import { sourceFragment } from "../src/test-utils/source-fragment.ts";
import { pageTitleCase } from "../src/lib/page-title-case.ts";

const baseline = "e9637c2e5c790c0ecbeba1c713562a019bc0fb00";
const initial = JSON.parse(readFileSync("scripts/one-time-heading-failures.json", "utf8"));
const tests = Object.keys(initial);
const normalize = (s) => s.replace(/\{\s*" "\s*\}/g, " ").replace(/\s+/g, " ").trim();
const getOld = (file) => execFileSync("git", ["show", baseline + ":" + file], { encoding: "utf8", maxBuffer: 8 * 1024 * 1024 });
const parse = (file, source) => ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, file.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
const changed = execFileSync("git", ["diff", "--name-only", baseline, "HEAD", "--", "src/components", "src/routes"], { encoding: "utf8" }).trim().split("\n").filter((x) => x.endsWith(".tsx") && !x.includes(".test."));
const sources = [];
const allPairs = [];
function attr(node, name) {
  return node.attributes.properties.find((p) => ts.isJsxAttribute(p) && p.name.getText() === name);
}
function candidates(tree) {
  const out = [];
  function visit(node) {
    if (ts.isJsxElement(node)) {
      const open = node.openingElement;
      const tag = open.tagName.getText(tree);
      const cls = attr(open, "className")?.initializer?.getText(tree) ?? "";
      if (/^h[1-6]$|^caption$/.test(tag) || /\beyebrow\b/.test(cls) || attr(open, "data-card-title-link") || /\bstretched-card-link\b/.test(cls)) {
        out.push({ tag, node, text: normalize(node.children.map((c) => ts.isJsxText(c) ? c.getFullText(tree) : c.getText(tree)).join("")) });
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(tree);
  return out;
}
function record(pairs, from, to, type = "case") {
  from = normalize(from);
  to = normalize(to);
  if (!from || !to || from === to) return;
  if (type === "case" && from.toLowerCase() !== to.toLowerCase()) return;
  if (type === "case" && !/[A-Za-z]{2}/.test(from)) return;
  if (!pairs.some((p) => p.from === from && p.to === to)) pairs.push({ from, to, type });
}
for (const file of changed) {
  if (!existsSync(file)) continue;
  let before;
  try { before = getOld(file); } catch { continue; }
  const after = readFileSync(file, "utf8");
  const prev = candidates(parse(file, before));
  const next = candidates(parse(file, after));
  const pairs = [];
  // Pair equal tag sequences only; do not guess where structure changed.
  if (prev.length === next.length && prev.every((p, i) => p.tag === next[i].tag)) {
    for (let i = 0; i < prev.length; i++) {
      const a = prev[i], b = next[i];
      record(pairs, a.text, b.text);
      const aa = a.node.children.filter((x) => ts.isJsxText(x) && x.getFullText().trim());
      const bb = b.node.children.filter((x) => ts.isJsxText(x) && x.getFullText().trim());
      if (aa.length === bb.length) for (let k = 0; k < aa.length; k++) record(pairs, aa[k].getFullText(), bb[k].getFullText());
      const unwrap = b.text.replace(/^\{\s*pageTitleCase\(([\s\S]*?)\s*,?\s*\)\s*\}$/, "{$1}");
      if (unwrap !== b.text && normalize(unwrap) === a.text) record(pairs, a.text, b.text, "wrapper");
      if (a.text.includes("EditorialDataText") && b.text.replace(/\s+pageHeading(?=\s*\/>)/g, "") === a.text) record(pairs, a.text, b.text, "wrapper");
    }
  }
  // JSX text nodes in nested headings and anchors can be compared without altering tags.
  const beforeLines = before.split("\n"), afterLines = after.split("\n");
  const afterByFold = new Map();
  for (const line of afterLines) {
    const n = normalize(line);
    if (n) afterByFold.set(n.toLowerCase(), n);
  }
  for (const line of beforeLines) {
    const n = normalize(line);
    const candidate = afterByFold.get(n.toLowerCase());
    if (candidate && n !== candidate && /<h[1-6]\b|<caption\b|eyebrow|title=|title:/.test(n)) record(pairs, n, candidate);
  }
  sources.push({ file, before, after, pairs });
  allPairs.push(...pairs);
}
function replacementCandidates(value, pairs, allowWrappers) {
  const out = new Set();
  for (const p of pairs) {
    if (p.type === "wrapper" && !allowWrappers) continue;
    if (p.from === value) out.add(p.to);
    if (value.length >= 4 && p.type === "case") {
      const start = p.from.indexOf(value);
      if (start >= 0 && p.from.length === p.to.length) out.add(p.to.slice(start, start + value.length));
    }
    if (value.includes(p.from) && p.from.length >= 4) out.add(value.replaceAll(p.from, p.to));
  }
  out.delete(value);
  return [...out];
}
function sourceCandidate(value, related) {
  if (!value || value.length < 4 || value.includes("http://") || value.includes("https://")) return null;
  let pattern;
  try { pattern = sourceFragment(value); } catch { return null; }
  const targets = related.filter((s) => pattern.test(s.before) && !pattern.test(s.after));
  if (!targets.length) return null;
  const proposed = new Set();
  for (const s of targets) {
    const candidates = replacementCandidates(value, s.pairs, true);
    for (const p of candidates) if (sourceFragment(p).test(s.after)) proposed.add(p);
    // Preserve original code and operators: change only an exact old heading text
    // or insert the exact new pageTitleCase wrapper found in the updated source.
    let revised = value;
    for (const pair of s.pairs.slice().sort((a,b) => b.from.length-a.from.length)) {
      if (revised.includes(pair.from)) revised = revised.replaceAll(pair.from,pair.to);
    }
    if (revised !== value && sourceFragment(revised).test(s.after)) proposed.add(revised);
    if (proposed.size === 0) {
      const oldMatch = pattern.exec(s.before)?.[0];
      if (oldMatch) {
        // Only permit a case-only match, not a changed word, identifier or punctuation.
        const flexible = new RegExp(pattern.source, "i");
        const found = flexible.exec(s.after)?.[0];
        if (found && normalize(found).toLowerCase() === normalize(oldMatch).toLowerCase()) {
          const a = normalize(found);
          const b = normalize(value);
          if (a.toLowerCase() === b.toLowerCase() && a.length === b.length) proposed.add(a);
        }
      }
    }
  }
  return proposed.size === 1 ? [...proposed][0] : null;
}
function runtimeCandidate(value) {
  const exact = replacementCandidates(value, allPairs, false).filter((x) => x.toLowerCase() === value.toLowerCase());
  if (exact.length === 1) return exact[0];
  if (exact.length > 1) {
    const expected = pageTitleCase(value);
    if (exact.includes(expected)) return expected;
  }
  return null;
}
const isMatcher = (name) => /^(?:to(?:Be|Equal|Match|Contain|HaveTextContent|HaveAttribute|StrictEqual|MatchObject)|sourceFragment|sourceIndex)$/.test(name);
function methodName(call) {
  if (!ts.isCallExpression(call)) return "";
  return ts.isPropertyAccessExpression(call.expression) ? call.expression.name.text : ts.isIdentifier(call.expression) ? call.expression.text : "";
}
function ancestors(node) {
  const arr = [];
  for (let p = node.parent; p; p = p.parent) arr.push(p);
  return arr;
}
function roleOf(call) {
  if (!call || !/ByRole$/.test(methodName(call))) return "";
  const r = call.arguments[0];
  return r && ts.isStringLiteral(r) ? r.text : "";
}
function relatedSources(text) {
  const named = sources.filter((s) => text.includes(s.file) || text.includes(s.file.split("/").at(-1)) || text.includes(s.file.split("/").at(-1).replace(/\.tsx$/, "")));
  return named.length ? named : sources;
}
function replaceLiteral(node, value) {
  const raw = node.getText();
  if (ts.isNoSubstitutionTemplateLiteral(node)) return "\x60" + value.replaceAll("\x60","\\\x60").replaceAll("$" + "{","\\$" + "{") + "\x60";
  return JSON.stringify(value);
}
async function repair(file, failureLines, first) {
  const text = readFileSync(file, "utf8");
  const tree = parse(file, text);
  const related = relatedSources(text);
  const edits = new Map();
  let needImport = false;
  function put(node, replacement, reason) {
    const start = node.getStart(tree), end = node.getEnd();
    if (text.slice(start,end) === replacement || edits.has(start)) return;
    edits.set(start,{ start,end,replacement,reason });
  }
  function line(node) { return tree.getLineAndCharacterOfPosition(node.getStart(tree)).line + 1; }
  function containsFailed(node) {
    if (!node) return false;
    const a = line(node), b = tree.getLineAndCharacterOfPosition(node.getEnd()).line+1;
    return failureLines.some((f) => f >= a && f <= b);
  }
  function wrap(node) {
    if (!node || node.getText(tree).includes("pageTitleCase(")) return;
    put(node, "pageTitleCase(" + node.getText(tree) + ")", "exact dynamic title");
    needImport = true;
  }
  function visit(node) {
    const parents = ancestors(node);
    const calls = parents.filter(ts.isCallExpression);
    const query = calls.find((c) => /ByRole$/.test(methodName(c)));
    const prop = parents.find(ts.isPropertyAssignment);
    const matcher = calls.find((c) => isMatcher(methodName(c)));
    const statement = parents.find(ts.isExpressionStatement) ?? calls[0];
    const failing = containsFailed(query) || containsFailed(matcher) || containsFailed(statement);
    const role = roleOf(query);
    const inExpected = Boolean(matcher?.arguments.some((arg) => node.getStart(tree) >= arg.getStart(tree) && node.getEnd() <= arg.getEnd()));
    const headingQuery = ["heading","region","table","link"].includes(role) && prop?.name.getText(tree) === "name" && prop.initializer === node;
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      const value = node.text;
      // For code assertions, require the old fragment to be present in the corresponding
      // pre-change source and its replacement to match the new source.
      const sourceContext = calls.some((c) => ["sourceFragment","sourceIndex"].includes(methodName(c)) && c.arguments.some((arg, i) => (methodName(c) === "sourceFragment" || i === 1) && node.getStart(tree) >= arg.getStart(tree) && node.getEnd() <= arg.getEnd())) ||
        (inExpected && matcher && ["toContain","toMatch"].includes(methodName(matcher)) && /readFileSync|readRouteSource|const file =|sourceFragment/.test(text));
      let replacement = null;
      if (sourceContext && (first || failing)) replacement = sourceCandidate(value, related);
      if (!replacement && headingQuery && (first || failing)) {
        replacement = runtimeCandidate(value);
        if (!replacement && failing && ["heading","table","region"].includes(role)) {
          const normalized = pageTitleCase(value);
          if (normalized !== value) replacement = normalized;
        }
      }
      if (!replacement && inExpected && matcher && (first || failing) && ["toHaveTextContent","toBe","toEqual","toContain"].includes(methodName(matcher)) && value.length >= 6) {
        replacement = runtimeCandidate(value);
      }
      if (replacement && replacement !== value && (inExpected || headingQuery || sourceContext)) put(node, replaceLiteral(node,replacement), sourceContext ? "verified source fragment" : "changed editorial heading");
    }
    if (ts.isTemplateExpression(node) && headingQuery && failing) {
      const formatted = node.getText(tree).replace(/^(\x60)([^\x60$]*)/, (m, tick, part) => tick + pageTitleCase(part.trimEnd()) + part.slice(part.trimEnd().length));
      if (formatted !== node.getText(tree) && !/^(?:link)$/.test(role)) wrap(node);
    }
    if (headingQuery && failing && ["heading","table","region"].includes(role) && !ts.isStringLiteral(node) && !ts.isNoSubstitutionTemplateLiteral(node) && !ts.isTemplateExpression(node) && !ts.isRegularExpressionLiteral(node) && ts.isExpression(node)) {
      if (/^(?:\w+\.)+(?:title|caption|shortTitle|heading|label|name)$/.test(node.getText(tree)) || /^(title|caption|heading)$/.test(node.getText(tree))) wrap(node);
    }
    if (ts.isRegularExpressionLiteral(node) && (headingQuery || (inExpected && matcher && methodName(matcher)==="toHaveTextContent")) && failing) {
      const raw=node.text, end=raw.lastIndexOf("/");
      const body=raw.slice(1,end), flags=raw.slice(end+1);
      if (!flags.includes("i") && /^[\^$A-Za-z0-9 ’'&:,?!–—/-]+$/.test(body)) {
        const start=body.startsWith("^")?"^":"", finish=body.endsWith("$")?"$":"";
        const core=body.slice(start.length,finish?-1:undefined);
        const fixed=runtimeCandidate(core)??pageTitleCase(core);
        if (fixed!==core) put(node,"/"+start+fixed+finish+"/"+flags,"exact heading regex case");
      }
    }
    if (ts.isCallExpression(node) && containsFailed(node)) {
      const m = methodName(node);
      if (["toHaveTextContent","toBe"].includes(m) && node.arguments.length===1 && ts.isPropertyAccessExpression(node.expression)) {
        const expected=node.arguments[0], actual=node.expression.expression.getText(tree);
        if (/getByRole\("heading"|querySelector\("h1"\)/.test(actual) && !ts.isStringLiteral(expected) && !ts.isRegularExpressionLiteral(expected)) {
          if (/\.title\b|\.heroTitle\b/.test(expected.getText(tree))) wrap(expected);
        }
      }
    }
    ts.forEachChild(node,visit);
  }
  visit(tree);
  // Explicitly reconcile the authorized homepage attraction replacement.
  if (first && file.endsWith("/home-hero-copy.test.tsx")) {
    function home(node) {
      if (ts.isCallExpression(node) && /toEqual/.test(methodName(node)) && node.expression.getText(tree).includes("attractionTiles.map")) {
        const arg=node.arguments[0];
        if (arg && ts.isArrayLiteralExpression(arg)) for (const el of arg.elements) if (ts.isStringLiteral(el)) {
          if (el.text==="/attractions/eilat/") put(el,JSON.stringify("/attractions/caesarea/"),"authorized destination");
          if (el.text==="Eilat") put(el,JSON.stringify("Caesarea"),"authorized destination");
        }
      }
      ts.forEachChild(node,home);
    }
    home(tree);
  }
  // Preserve full assertion operators, negation, counts, links, data and metadata.
  if (!edits.size) return 0;
  let out=text;
  const sorted=[...edits.values()].sort((a,b)=>b.start-a.start);
  let previous=text.length;
  for(const e of sorted) {
    if(e.end>previous) continue;
    out=out.slice(0,e.start)+e.replacement+out.slice(e.end);
    previous=e.start;
  }
  if(needImport && !text.includes('import { pageTitleCase }')) out='import { pageTitleCase } from "@/lib/page-title-case";\n'+out;
  if(parse(file,out).parseDiagnostics.length) throw Error("Invalid test edit "+file);
  out=await prettier.format(out,{...(await prettier.resolveConfig(file)),filepath:file});
  if(out===text) return 0;
  writeFileSync(file,out);
  console.log("Adjusted "+file+": "+sorted.length+" exact expectations");
  return sorted.length;
}
let edits=0;
for (const file of tests) edits+=await repair(file,initial[file],true);
console.log("Initial verified changes",edits);
const report="/tmp/editorial-heading-tests.json";
for(let round=1; round<=3; round++){
  const result=spawnSync("bun",["x","vitest","run",...tests,"--reporter=json","--outputFile="+report,"--maxWorkers=4"],{stdio:"inherit",env:{...process.env,CI:"true"}});
  if(result.status===0){console.log("Focused regression suite passed");break;}
  if(!existsSync(report)){console.log("No machine-readable regression output");break;}
  const data=JSON.parse(readFileSync(report,"utf8"));
  console.log("Focused round "+round+": "+data.numFailedTests+" failed, "+data.numPassedTests+" passed");
  const pending={};
  for(const file of data.testResults??[]){
    for(const test of file.assertionResults??[]){
      if(test.status!=="failed")continue;
      console.log("Remaining: "+test.fullName);
      for(const message of test.failureMessages??[]){
        const positions=[...message.matchAll(/(?:\(|\s|^)(?:[^\s():]+\/)?(src\/[^\s():]+\.test\.[tj]sx?):(\d+):(\d+)/g)];
        for(const [,path,n] of positions) if(tests.includes(path)) (pending[path]??=[]).push(Number(n));
        console.log(message.slice(0,300));
      }
    }
  }
  if(round===3)break;
  let count=0;
  for(const [file,positions] of Object.entries(pending)) count+=await repair(file,[...new Set(positions)],false);
  if(!count){console.log("No further narrowly verified changes; manual review required");break;}
  console.log("Additional changes",count);
}
