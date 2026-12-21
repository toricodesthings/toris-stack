// Unslop lint: the mechanical half of the unslop pass in references/prose-and-unslop.md (section 4, Unslop Editing Pass).
// usage: node unslop.mjs [file or dir ...] [--fail-on none|any] [--json out.json]   (default: .)
// Exit codes: 0 clean, 1 usage error, 2 findings matched --fail-on (default: any).
// Evidence, not verdicts: a banned word quoted on purpose is fine; rewrite the rest.
import { readdirSync, readFileSync, realpathSync, statSync, writeFileSync } from "node:fs";
import { basename, extname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const REFERENCE = fileURLToPath(new URL("../references/prose-and-unslop.md", import.meta.url));
const SKIP_DIRS = new Set(["node_modules", ".git", "dist", "build", "coverage", "archive"]);

// The banned lexicon: every `term` in the Banned column of the section 4 tables.
export function parseLexicon(md = readFileSync(REFERENCE, "utf8")) {
  const section = md.split(/^## 4\./m)[1]?.split(/^## /m)[0] ?? "";
  const out = [];
  for (const line of section.split("\n")) {
    const cells = line.split("|").slice(1, -1).map((c) => c.trim());
    if (cells.length !== 3 || /^-+$/.test(cells[0]) || cells[0] === "Category") continue;
    for (const [, term] of cells[1].matchAll(/`([^`]+)`/g)) out.push({ category: cells[0], term, target: cells[2].replace(/`/g, "") });
  }
  return out;
}

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
// A word boundary only where the term starts or ends with a word character: `(s)` and `etc.` end in punctuation.
const termRe = (term) => new RegExp(`${/^\w/.test(term) ? "(?<![\\w-])" : ""}${escape(term)}${/\w$/.test(term) ? "(?![\\w-])" : ""}`, "i");

// Prose only: no frontmatter, fences, inline code or link targets. Line numbers are kept.
export function proseLines(text) {
  const lines = text.split("\n");
  let fence = null;
  const front = lines[0] === "---" ? lines.indexOf("---", 1) : -1;
  return lines.map((line, i) => {
    if (i <= front) return "";
    const f = line.match(/^\s*(`{3,}|~{3,})/);
    if (f) { fence = fence ? (f[1][0] === fence[0] ? null : fence) : f[1]; return ""; }
    if (fence) return "";
    // A digit stands in for inline code: code-span ranges stay unspaced, and it matches no banned term.
    return line.replace(/`[^`]*`/g, "0").replace(/\]\([^)]*\)/g, "]").replace(/<!--.*?-->/g, "");
  });
}

const PUNCTUATION = [
  ["Curly quotes", /[“”‘’]/, "straight quotes"],
  ["Decorative emoji", /(?![©®™‼⁉\u2190-\u21ff])\p{Extended_Pictographic}/u, "delete it"], // arrows are notation
  ["Em-dash", /—/, "a period or comma", (line) => /^#\s/.test(line)], // `# <path> — <job>` headings are the Tori form
  ["En-dash join", /\p{L}\s+–\s+\p{L}/u, "a period or comma"], // unspaced ranges (1–2, 1A–B) and code ranges are fine
];

// One H1, and no heading level skipped on the way down.
function headingFindings(lines) {
  const out = [];
  let prev = 0, h1 = 0;
  lines.forEach((line, i) => {
    const level = line.match(/^(#{1,6})\s+\S/)?.[1].length;
    if (!level) return;
    if (level === 1 && ++h1 > 1) out.push({ line: i + 1, category: "Headings", match: line.slice(0, 40), target: "one H1 per doc" });
    if (level > prev + 1) out.push({ line: i + 1, category: "Headings", match: line.slice(0, 40), target: `no skipped level: H${prev} to H${level}` });
    prev = level;
  });
  if (prev > 0 && h1 === 0) out.push({ line: 1, category: "Headings", match: "(no H1)", target: "one H1 per doc" });
  return out;
}

export function lint(text, lexicon = parseLexicon()) {
  const findings = headingFindings(proseLines(text));
  const checks = lexicon.map(({ category, term, target }) => [category, termRe(term), target]);
  proseLines(text).forEach((line, i) => {
    for (const [category, re, target, exempt] of [...checks, ...PUNCTUATION]) {
      const m = re.exec(line);
      if (m && !exempt?.(line)) findings.push({ line: i + 1, category, match: m[0], target });
    }
  });
  return findings;
}

function walk(p, out) {
  const st = statSync(p, { throwIfNoEntry: false });
  if (!st) throw new Error(`no such file or folder: ${p}`);
  if (st.isDirectory()) {
    for (const name of readdirSync(p)) if (!SKIP_DIRS.has(name)) walk(join(p, name), out);
  } else if (extname(p) === ".md" && p !== REFERENCE) out.push(p);
  return out;
}

// Returns { failOn, jsonOut, roots } or an error message.
function parseArgs(args) {
  const valueOf = (flag) => { const at = args.indexOf(flag); return at >= 0 ? args[at + 1] ?? "" : null; };
  const failOn = valueOf("--fail-on") ?? "any";
  const jsonOut = valueOf("--json");
  if (!["none", "any"].includes(failOn)) return `--fail-on must be none or any, got "${failOn}"`;
  if (jsonOut !== null && !jsonOut.endsWith(".json")) return `--json needs an output path ending in .json, got "${jsonOut}"`;
  const bad = args.find((a) => a.startsWith("--") && !["--fail-on", "--json"].includes(a));
  if (bad) return `unknown option ${bad}`;
  const skip = new Set(["--fail-on", "--json"].flatMap((f) => (args.includes(f) ? [args.indexOf(f) + 1] : [])));
  const roots = args.filter((a, i) => !a.startsWith("--") && !skip.has(i));
  return { failOn, jsonOut, roots: roots.length ? roots : ["."] };
}

function main(args) {
  const opt = parseArgs(args);
  if (typeof opt === "string") return usage(opt);
  let files;
  try { files = opt.roots.flatMap((r) => walk(r, [])); } catch (e) { return usage(e.message); }
  const lexicon = parseLexicon();
  const all = files.flatMap((f) => lint(readFileSync(f, "utf8"), lexicon).map((x) => ({ file: relative(process.cwd(), f), ...x })));
  for (const f of all) console.log(`${f.file}:${f.line}  ${f.category}: "${f.match}" -> ${f.target}`);
  console.log(`unslop · ${files.length} files · ${all.length} findings · lexicon ${lexicon.length} terms from ${basename(REFERENCE)}`);
  if (opt.jsonOut) writeFileSync(opt.jsonOut, JSON.stringify(all, null, 2));
  return opt.failOn === "any" && all.length ? 2 : 0;
}

function usage(message) {
  console.error(`${message}\nusage: node unslop.mjs [file or dir ...] [--fail-on none|any] [--json out.json]`);
  return 1;
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) process.exit(main(process.argv.slice(2)));
