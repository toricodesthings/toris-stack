// Validates a project-local verify-<app>/SKILL.md harness.
// usage: node check-harness.mjs <path-to-verify-SKILL.md>
// Exit codes: 0 clean, 1 usage error or missing file, 2 one "file: rule" line per failure.
import { existsSync, readdirSync, readFileSync, realpathSync, statSync } from "node:fs";
import { basename, dirname, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const SECTIONS = ["Launch", "Doctor", "Drive", "Evidence", "Cleanup"];
const NEEDS_FENCE = new Set(["Launch", "Doctor", "Cleanup"]);
const UI_ONLY_EXT = new Set([".tsx", ".jsx", ".svelte", ".vue", ".astro", ".html", ".css", ".scss", ".pcss"]);
const SKIP_DIRS = new Set(["node_modules", ".git", "dist", "build", "coverage", ".venv", "venv", ".next", ".svelte-kit", ".output", "vendor", "target", "developer-docs"]);
const MEASURE_GATE = /measure\.mjs[^\n]*--fail-on\s+hl\b/;
const PLACEHOLDER = /\bTODO\b|\bTBD\b|<command>|<app>/;

function frontmatterField(fm, key) {
  const m = fm.match(new RegExp(`^${key}:[ \\t]*(.*)\\n?((?:[ \\t]+.*\\n?)*)`, "m"));
  if (!m) return "";
  const inline = /^[>|][+-]?$/.test(m[1].trim()) ? "" : m[1];
  return `${inline} ${m[2]}`.replace(/\s+/g, " ").trim().replace(/^(["'])(.*)\1$/, "$2");
}

// H2 sections with their bodies; headings inside code fences do not count.
export function sections(body) {
  const out = [];
  let fence = false;
  for (const line of body.split("\n")) {
    if (/^\s*(```|~~~)/.test(line)) fence = !fence;
    const h2 = !fence && line.match(/^## (.+?)\s*$/);
    if (h2) out.push({ name: h2[1], text: "" });
    else if (out.length) out.at(-1).text += `${line}\n`;
  }
  return out;
}

const hasFence = (text) => [...text.matchAll(/^\s*(```|~~~)[^\n]*\n([\s\S]*?)^\s*\1/gm)].some((m) => m[2].trim());
const hasOrderedList = (text) => /^\s*\d+\.\s+\S/m.test(text);

// One sentence names the evidence and keeping it, with no negation.
const keepsEvidence = (text) => text.split(/[.\n]/).some((s) => /evidence/i.test(s) && /\b(keep|keeps|kept)\b/i.test(s) && !/\b(never|not|no|don't|delete|remove)\b/i.test(s));

function sectionIssues(found) {
  const out = [];
  for (const { name, text } of found) {
    if (NEEDS_FENCE.has(name) && !hasFence(text)) out.push(`${name} needs a non-empty fenced code block`);
    if (!NEEDS_FENCE.has(name) && !hasFence(text) && !hasOrderedList(text)) out.push(`${name} needs a non-empty fenced code block or an ordered list`);
    if (name === "Cleanup" && !keepsEvidence(text)) out.push("Cleanup must state that captured evidence is kept");
  }
  return out;
}

// A repo has a UI when it holds a design contract or any UI-only file outside build and dependency folders.
export function isUiRepo(root) {
  if (existsSync(join(root, "design-contract.md"))) return true;
  return readdirSync(root, { withFileTypes: true }).some((e) =>
    e.isDirectory() ? !SKIP_DIRS.has(e.name) && isUiRepo(join(root, e.name)) : UI_ONLY_EXT.has(extname(e.name)),
  );
}

function repoRootOf(file) {
  for (let dir = dirname(resolve(file)); ; dir = dirname(dir)) {
    if (existsSync(join(dir, ".git"))) return dir;
    if (dirname(dir) === dir) return null;
  }
}

function frontmatterIssues(fm, folderName) {
  const out = [];
  const name = frontmatterField(fm, "name"), description = frontmatterField(fm, "description");
  if (name !== folderName) out.push(`name "${name}" must equal its folder "${folderName}"`);
  if (!name.startsWith("verify-")) out.push(`name "${name}" must start with verify-`);
  if (description.length < 1 || description.length > 400) out.push(`description is ${description.length} chars: 1 to 400`);
  return out;
}

export function checkHarness(markdown, folderName, uiRepo = false) {
  const fm = markdown.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
  if (!fm) return ["missing frontmatter"];
  const out = frontmatterIssues(fm[1], folderName);
  const found = sections(markdown.slice(fm[0].length)).filter((s) => SECTIONS.includes(s.name));
  if (found.map((s) => s.name).join() !== SECTIONS.join()) out.push(`H2 sections must be ${SECTIONS.join(", ")}, in that order`);
  if (PLACEHOLDER.test(markdown)) out.push("placeholder token left in (TODO, TBD, <command>, <app>)");
  if (uiRepo && !MEASURE_GATE.test(markdown)) out.push("UI repo: the harness must run measure.mjs with --fail-on hl");
  return [...out, ...sectionIssues(found)];
}

export function main(argv) {
  const [file, extra] = argv;
  if (!file || extra || !existsSync(file) || !statSync(file).isFile()) {
    console.error(`${file ? `${file} not found` : "missing path"}\nusage: node check-harness.mjs <path-to-verify-SKILL.md>`);
    return 1;
  }
  const root = repoRootOf(file);
  const issues = checkHarness(readFileSync(file, "utf8"), basename(dirname(resolve(file))), root ? isUiRepo(root) : false);
  for (const issue of issues) console.error(`${file}: ${issue}`);
  return issues.length ? 2 : 0;
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) process.exit(main(process.argv.slice(2)));
