// Tori Repo scan: every repo convention a script can check (references/conventions.md, ids in brackets there).
// usage: node scan.mjs [--json] [repo ...]   (default: .)   exit 1 when any error is found
// Evidence, not verdicts: confirm each flag in the file before it becomes a finding.
import { execFileSync } from "node:child_process";
import { existsSync, lstatSync, readFileSync, readdirSync, readlinkSync, realpathSync } from "node:fs";
import { basename, dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const TEMPLATE = readFileSync(join(HERE, "../assets/templates/AGENTS.root.md"), "utf8");
const SKIP = new Set(["node_modules", ".git", "target", "dist", "build", ".turbo", ".wrangler", ".svelte-kit", ".tanstack", ".output", "coverage", "output", "graphify-out", ".playwright-mcp", ".vscode", ".github", ".codacy"]);
const BUDGET = { root: 900, area: 1200, sub: 500, line: 400 };
const ALLOWED_MD = new Set(["AGENTS.md", "CLAUDE.md", "GEMINI.md", "README.md", "CHANGELOG.md", "LICENSE.md", "NOTICE.md", "THIRD_PARTY_NOTICES.md", "SECURITY.md", "CONTRIBUTING.md", "CODE_OF_CONDUCT.md"]);
const TEST_FILE = /\.(test|spec)\.[cm]?[jt]sx?$/;
const KINDS = new Set(["unit", "integration"]);
const FLOWS = new Set(["e2e", "evals", "fixtures", "support", "__snapshots__"]);
const LOOSE_HELPERS = new Set(["helpers", "utils", "setup"]);

// Severity of each finding id, shared by the report in tori-repo-review (never copy this table).
export const SEVERITY = {
  Blocker: ["pointer", "orphan-pointer", "root", "root-sections", "shared", "cross-link", "dev-docs", "dev-docs-link", "skills", "gates", "pnpm", "plans"],
  Major: ["stale-path", "budget", "area", "tests-beside-source", "tests-mirror", "stray-docs", "context-md", "context-cost", "principles", "lint-plugin", "wireframe-kit"],
  Minor: ["heading", "npm-prose"],
};
// A few ids split by case: a root over budget is Major but a long line is Minor; an npm lockfile is a Blocker but npm in scripts is Minor; gates/wireframe-kit warnings are Minor.
const severityOf = (id, msg, level) => ((id === "gates" || id === "wireframe-kit") && level === "warn" ? "Minor"
  : id === "budget" ? (/^\d+ words \(root/.test(msg) ? "Major" : "Minor")
  : id === "pnpm" ? (/lockfile/.test(msg) ? "Blocker" : "Minor")
  : Object.keys(SEVERITY).find((k) => SEVERITY[k].includes(id)) ?? "Minor");

const posix = (p) => p.split(sep).join("/");
const loose = (k) => k.toLowerCase().replace(/[-_]/g, ""); // add-task-input.test.tsx mirrors AddTaskInput.tsx

export function stripFences(text) {
  const out = [];
  let fence = null;
  for (const line of text.split("\n")) {
    const m = line.match(/^\s*(`{3,}|~{3,})/);
    if (!fence) {
      if (m) { fence = m[1]; out.push(""); continue; }
      out.push(line);
    } else {
      if (new RegExp(`^\\s*${fence[0]}{${fence.length},}\\s*$`).test(line)) fence = null;
      out.push("");
    }
  }
  return out.join("\n");
}

function parseSkillFrontmatter(text) {
  const errors = [];
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
  if (!m) return { fm: "", body: text, field: () => "", errors: ["missing or malformed YAML frontmatter (--- delimiters)"] };
  const fm = m[1], body = text.slice(m[0].length), seen = new Set();
  for (const line of fm.split(/\r?\n/)) {
    if (!line.trim() || /^\s/.test(line) || line.startsWith("#")) continue;
    const km = line.match(/^([a-zA-Z0-9_-]+):[ \t]*(.*)$/);
    if (!km) continue;
    const [, key, val] = km;
    if (seen.has(key)) errors.push(`duplicate frontmatter key "${key}"`);
    seen.add(key);
    const v = val.trim();
    if (!v || /^[>|][+-]?$/.test(v) || /^".*"$/.test(v) || /^'.*'$/.test(v) || /^(true|false|-?\d+(\.\d+)?)$/.test(v)) continue;
    if (/: /.test(v) || /^[[{*&!%@`]/.test(v)) errors.push(`frontmatter "${key}" has unquoted YAML syntax (${v.slice(0, 40)}): quote it or use >-`);
  }
  const field = (k) => {
    const f = fm.match(new RegExp(`^${k}:[ \\t]*(.*)\\r?\\n?((?:[ \\t]+.*\\r?\\n?)*)`, "m"));
    if (!f) return "";
    return /^[>|]/.test(f[1].trim()) ? f[2].replace(/\s+/g, " ").trim() : f[1].trim().replace(/^["']|["']$/g, "");
  };
  return { fm, body, field, errors };
}

function walkSkillMd(dir) {
  const out = [];
  for (const ent of readdirSync(dir, { withFileTypes: true })) {
    if (ent.name === "tests" || ent.name === "templates" || SKIP.has(ent.name)) continue;
    const p = join(dir, ent.name);
    if (ent.isDirectory()) out.push(...walkSkillMd(p));
    else if (ent.name.endsWith(".md")) out.push(p);
  }
  return out;
}

export function checkSkillDir(dir, name, knownSkills = []) {
  const file = join(dir, "SKILL.md");
  if (!existsSync(file)) return [existsSync(dir) && readdirSync(dir).some((d) => existsSync(join(dir, d, "SKILL.md")))
    ? "groups nested skills: no agent finds them; give each skill its own top-level folder (shared name prefix, e.g. tori-*)"
    : "no SKILL.md"];
  const text = readFileSync(file, "utf8");
  const { body, field, errors } = parseSkillFrontmatter(text);
  const out = [...errors], n = field("name"), desc = field("description"), when = field("when_to_use");
  if (n !== name) out.push(`name "${n}" must equal its folder "${name}"`);
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(n) || n.length > 64) out.push(`name "${n}": a-z, 0-9 and single hyphens, ≤ 64 chars`);
  if (!desc || desc.length > 1024) out.push(`description is ${desc.length} chars: 1–1024, and it alone must say when to use the skill`);
  // 3-switch manual-only parity
  const hasDisable = field("disable-model-invocation") === "true";
  const openaiPath = join(dir, "agents/openai.yaml");
  const hasOpenAi = existsSync(openaiPath) && /allow_implicit_invocation:\s*false/.test(readFileSync(openaiPath, "utf8"));
  const hasManualDesc = /\bmanual[- ]only\b|only when the user asks for\b/i.test(desc);
  const manualCount = [hasDisable, hasOpenAi, hasManualDesc].filter(Boolean).length;
  if (manualCount === 1 || manualCount === 2) out.push("manual-only skills must set all three switches (disable-model-invocation: true, agents/openai.yaml allow_implicit_invocation: false, and manual-only wording in description)");
  // Cross-harness skill refs
  const names = [...new Set([...knownSkills.map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")), "tori-[a-z0-9-]+"])].join("|");
  const refRe = new RegExp(`(?:^|[\\s(\`"'])([/$])(${names})(?![/\\w-])`, "g");
  for (const [label, chunk] of [["frontmatter description", desc], ["frontmatter when_to_use", when], ["SKILL.md", stripFences(body)]]) {
    for (const m of chunk.matchAll(refRe)) out.push(`${label} uses harness-specific skill syntax "${m[1]}${m[2]}": name skills bare (${m[2]})`);
  }
  for (const md of walkSkillMd(dir)) {
    if (md === file) continue;
    for (const m of stripFences(readFileSync(md, "utf8")).matchAll(refRe)) out.push(`${posix(relative(dir, md))} uses harness-specific skill syntax "${m[1]}${m[2]}": name skills bare (${m[2]})`);
  }
  // Guarded $ARGUMENTS
  for (const [i, line] of stripFences(body).split("\n").entries()) {
    if (line.includes("$ARGUMENTS") && !/user wrote|Claude Code/i.test(line)) out.push(`SKILL.md body line ${i + 1} uses bare $ARGUMENTS: phrase as "what the user wrote with the request" (Claude Code fallback)`);
  }
  return out;
}

function checkWireframeKit(root, has, read, files, add) {
  if (!has("developer-docs/design")) return;
  const designRoot = join(root, "developer-docs/design");
  const rootAllowed = new Set(["AGENTS.md", "CLAUDE.md", "README.md", "design-contract.md"]);
  const subjectAllowedDirs = new Set(["drafts", "final", "archive", "app-kit"]);
  const subjectAllowedFiles = new Set(["AGENTS.md", "CLAUDE.md", "README.md", "index.html"]);
  for (const ent of readdirSync(designRoot, { withFileTypes: true })) {
    const rel = `developer-docs/design/${ent.name}`;
    if (!ent.isDirectory()) {
      if (!rootAllowed.has(ent.name)) add("error", "wireframe-kit", rel, "design work must live under design/<subject>/{drafts,final,archive}/");
      continue;
    }
    for (const child of readdirSync(join(designRoot, ent.name), { withFileTypes: true })) {
      const childRel = `${rel}/${child.name}`;
      if (child.isDirectory() && !subjectAllowedDirs.has(child.name)) add("error", "wireframe-kit", childRel, "design work must live under design/<subject>/{drafts,final,archive}/");
      else if (!child.isDirectory() && !subjectAllowedFiles.has(child.name)) add("error", "wireframe-kit", childRel, "design work must live under design/<subject>/{drafts,final,archive}/");
    }
  }
  if (!has("developer-docs/design/wireframes")) return;
  if (!has("developer-docs/design/wireframes/app-kit")) {
    add("error", "wireframe-kit", "developer-docs/design/wireframes/", "missing app-kit/: wireframes must inherit from the real frontend via app-kit/");
    return;
  }
  const draftsDir = join(root, "developer-docs/design/wireframes/drafts");
  if (existsSync(draftsDir)) {
    for (const feat of readdirSync(draftsDir, { withFileTypes: true })) {
      if (!feat.isDirectory()) continue;
      for (const opt of readdirSync(join(draftsDir, feat.name), { withFileTypes: true })) {
        if (!opt.isDirectory()) continue;
        const optRel = `developer-docs/design/wireframes/drafts/${feat.name}/${opt.name}`;
        const htmlRel = `${optRel}/index.html`;
        if (!has(htmlRel) || !read(htmlRel).includes("app-kit/")) add("error", "wireframe-kit", optRel, "option folder must contain index.html loading from app-kit/");
      }
    }
  }
  const testFiles = files.filter((f) => !f.startsWith("developer-docs/") && (TEST_FILE.test(f) || /(^|\/)tests\//.test(f)));
  if (!testFiles.some((f) => read(f).includes("app-kit"))) add("warn", "wireframe-kit", "developer-docs/design/wireframes/app-kit/", "no test mentions app-kit: add the kit drift test so copied tokens and missing catalogue entries fail");
}

function checkGuardrails(root, has, read, add) {
  if (!has(".git") || !["package.json", "Cargo.toml", "pyproject.toml", "go.mod", "go.work"].some(has)) return;
  const hasWorkflow = has(".github/workflows") && readdirSync(join(root, ".github/workflows")).some((f) => /\.ya?ml$/.test(f));
  const hasCiOrHook = hasWorkflow || [".gitlab-ci.yml", ".circleci/config.yml", ".husky", ".githooks", "lefthook.yml", ".lefthook.yml", "lefthook.toml", ".pre-commit-config.yaml"].some(has);
  const hasClaudeHooks = [".claude/settings.json", ".claude/settings.local.json"].some((rel) => {
    if (!has(rel)) return false;
    try { return Object.keys(JSON.parse(read(rel))?.hooks ?? {}).length > 0; } catch { return false; }
  });
  if (!hasCiOrHook && !hasClaudeHooks) add("warn", "gates", ".", "no CI workflow or git/agent hook wired to run gates");
}
const sections = (text) => {
  const out = new Map();
  for (const part of text.split(/^(?=## )/m).slice(1)) {
    const nl = part.indexOf("\n");
    out.set(part.slice(3, nl).trim(), part.slice(nl + 1).replace(/[ \t]+$/gm, "").trim());
  }
  return out;
};
const SHARED = [...sections(TEMPLATE)].filter(([, body]) => !body.includes("{"));

export function scan(rootArg) {
  const root = resolve(rootArg);
  const findings = [];
  const add = (level, id, where, msg) => findings.push({ level, severity: severityOf(id, msg, level), id, where, msg });
  const git = (args, input) => {
    try { return execFileSync("git", ["-C", root, ...args], { input, encoding: "utf8", stdio: ["pipe", "pipe", "ignore"] }); }
    catch (e) { return e.stdout ?? ""; } // check-ignore exits 1 when nothing matches
  };
  const ignoredSet = (paths) => new Set(paths.length ? git(["check-ignore", "--stdin"], paths.join("\n")).split("\n").filter(Boolean) : []);

  // One walk: every file and folder, minus build output; .agents/.claude are recorded, not entered.
  const files = [], dirs = [], skillBases = new Set();
  const walk = (abs) => {
    for (const ent of readdirSync(abs, { withFileTypes: true })) {
      const p = join(abs, ent.name), rel = posix(relative(root, p));
      if (ent.name === ".agents" || ent.name === ".claude") { skillBases.add(posix(relative(root, abs)) || "."); continue; }
      if (SKIP.has(ent.name) || /(^|\/)assets\/templates$/.test(rel)) continue; // templates hold placeholders, not repo content
      if (ent.isDirectory()) { dirs.push(rel); walk(p); }
      else files.push(rel);
    }
  };
  walk(root);
  const has = (rel) => existsSync(join(root, rel));
  const read = (rel) => readFileSync(join(root, rel), "utf8");
  const frozen = (rel) => /(^|\/)archive\//.test(rel);
  const named = (n) => files.filter((f) => basename(f) === n && !frozen(f));
  const dirOf = (f) => posix(dirname(f));
  const agents = named("AGENTS.md");

  // [pointer] [orphan-pointer] [context-md]
  for (const a of agents) {
    const dir = dirOf(a), ptr = dir === "." ? "CLAUDE.md" : `${dir}/CLAUDE.md`;
    if (!has(ptr)) { add("error", "pointer", a, "no CLAUDE.md beside it (holding @AGENTS.md)"); continue; }
    const lines = read(ptr).split("\n").map((l) => l.trim()).filter(Boolean);
    if (!/^@(\.\/)?AGENTS\.md$/.test(lines[0] ?? "")) add("error", "pointer", ptr, `first line must be @AGENTS.md, got "${(lines[0] ?? "").slice(0, 60)}"`);
    const body = read(a);
    for (const l of lines.slice(1)) {
      if (!l.startsWith("@")) add("error", "pointer", ptr, `holds content, not only imports: "${l.slice(0, 60)}"`);
      else if (!body.includes(l.slice(1).replace(/^\.\//, ""))) add("error", "pointer", ptr, `imports ${l} but AGENTS.md never names it (other agents won't load it)`);
    }
  }
  for (const n of ["CLAUDE.md", "GEMINI.md"]) for (const c of named(n)) if (!has(dirOf(c) === "." ? "AGENTS.md" : `${dirOf(c)}/AGENTS.md`)) add("error", "orphan-pointer", c, "no AGENTS.md beside it: move its content into one, or delete it");
  for (const c of named("CONTEXT.md")) add("warn", "context-md", c, "a folder's contract is its AGENTS.md (auto-loaded); merge this into it");

  // [heading] [budget] [shared]
  const depth = (a) => {
    if (a.startsWith("developer-docs/")) return 1; // a file inside developer-docs/ counts as an area
    let n = 0;
    for (let d = dirOf(a); d !== "."; d = posix(dirname(d))) if (has(`${d}/AGENTS.md`)) n++;
    return n; // 0 = root, 1 = area, 2+ = sub-folder
  };
  for (const a of agents) {
    const text = read(a), d = a === "AGENTS.md" ? 0 : depth(a);
    if (!/^# .+ — .+/.test(text.trimStart())) add("warn", "heading", a, "first line should be `# <path> — <its job>`");
    const words = text.split(/\s+/).filter(Boolean).length, kind = d === 0 ? "root" : d === 1 ? "area" : "sub";
    if (words > BUDGET[kind]) add("warn", "budget", a, `${words} words (${kind} ≤ ${BUDGET[kind]}): split downward or move facts into code`);
    const long = text.split("\n").map((l, i) => [i + 1, l.length]).filter(([, n]) => n > BUDGET.line);
    if (long.length) add("warn", "budget", a, `${long.length} line(s) over ${BUDGET.line} chars, longest ${Math.max(...long.map(([, n]) => n))} at line ${long.sort((x, y) => y[1] - x[1])[0][0]}: one rule per line`);
  }
  if (has("AGENTS.md")) {
    const mine = sections(read("AGENTS.md"));
    for (const [head, body] of SHARED) {
      if (!mine.has(head)) { add("error", "shared", "AGENTS.md", `missing shared section "## ${head}" (copy it from the tori-repo template)`); continue; }
      const a = mine.get(head).split("\n"), b = body.split("\n");
      const i = b.findIndex((l, k) => l !== a[k]);
      if (i >= 0 || a.length !== b.length) add("error", "shared", "AGENTS.md", `"## ${head}" differs from the template at its line ${i >= 0 ? i + 1 : b.length + 1}: "${(a[i >= 0 ? i : b.length] ?? "").slice(0, 70)}"`);
    }
    // [root-sections] the placeholder sections too; [principles] at most five
    for (const head of sections(TEMPLATE).keys()) if (!mine.has(head) && !SHARED.some(([h]) => h === head)) add("error", "root-sections", "AGENTS.md", `missing section "## ${head}" (copy its heading from the tori-repo template)`);
    const principles = (mine.get("Principles") ?? "").split("\n").filter((l) => /^\s*(-|\*|\d+\.)\s/.test(l)).length;
    if (principles > 5) add("warn", "principles", "AGENTS.md", `${principles} principles (≤ 5): the rest are gotchas, or belong in the manifesto`);
  } else add("error", "root", ".", "no root AGENTS.md");

  // [context-cost] a cold agent reads the file and every ancestor: ceil(chars/4) tokens, ≤ 8,000
  const tokens = (a) => Math.ceil(read(a).length / 4);
  for (const a of agents) {
    let sum = 0;
    for (const f of agents) if (f === a || dirOf(a) === dirOf(f) || dirOf(a).startsWith(dirOf(f) === "." ? "" : `${dirOf(f)}/`)) sum += tokens(f);
    if (sum > 8000) add("warn", "context-cost", a, `~${sum} tokens with its ancestors (≤ 8,000): split downward or move facts into code`);
  }

  // [cross-link]
  for (const a of agents) if (/\]\([^)]*README\.md/i.test(read(a))) add("error", "cross-link", a, "links a README; agents never read READMEs");
  for (const r of named("README.md")) if (/\]\([^)]*AGENTS\.md/.test(read(r))) add("error", "cross-link", r, "links an AGENTS.md; humans don't read those");

  // [dev-docs] [dev-docs-link] [stray-docs]
  if (!has("developer-docs")) add("error", "dev-docs", ".", "no developer-docs/");
  else {
    if (!ignoredSet(["developer-docs/"]).size) add("error", "dev-docs", "developer-docs/", "not git-ignored: it must never be committed");
    for (const req of ["AGENTS.md", "MANIFESTO.md", "updates", "archive"]) if (!has(`developer-docs/${req}`)) add("error", "dev-docs", `developer-docs/${req}`, "missing");
    for (const t of files.filter((f) => f.startsWith("developer-docs/") && basename(f) === "TEMPLATE.md" && !frozen(f))) add("warn", "dev-docs", t, "blank starters live in developer-docs/_templates/");
  }
  if (has("docs")) add(ignoredSet(["docs/"]).size ? "error" : "warn", "stray-docs", "docs/", "docs live only in developer-docs/");
  const committedMd = git(["ls-files", "*.md"]).split("\n").filter((f) => f && !f.startsWith("developer-docs/"));
  for (const f of committedMd) if (/\]\([^)]*developer-docs\//.test(readFileSync(join(root, f), "utf8"))) add("error", "dev-docs-link", f, "links into developer-docs/; name the path in backticks instead");
  const areaRoots = new Set(agents.map(dirOf));
  const strays = files.filter((f) => f.endsWith(".md") && !f.startsWith("developer-docs/") && !ALLOWED_MD.has(basename(f)) && (areaRoots.has(dirOf(f)) || /(^|\/)docs\//.test(f)));
  const straysIgnored = ignoredSet(strays);
  for (const f of strays) if (!straysIgnored.has(f)) add("warn", "stray-docs", f, "a doc outside developer-docs/");

  // [npm-prose] pnpm only, in prose too
  for (const f of files) if (/(^|\/)(AGENTS|README)\.md$/.test(f) || (f.startsWith("developer-docs/") && f.endsWith(".md"))) {
    if (!frozen(f) && /\b(npm|npx) /.test(read(f))) add("warn", "npm-prose", f, "names npm/npx: write pnpm add, pnpm exec or pnpm dlx");
  }

  // [plans] updates/ and archive/ hold well-formed plans (SKILL.md and updates/AGENTS.md rules)
  const ver = (s) => s.split(".").map(Number), newer = (a, b) => { for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] > b[i]; return false; };
  const shipped = files.filter((f) => /^developer-docs\/archive\/\d+\.\d+\.\d+\/\d+\.\d+\.\d+\.md$/.test(f));
  const front = (f) => Object.fromEntries([...(read(f).match(/^---\n([\s\S]*?)\n---/)?.[1] ?? "").matchAll(/^(\w+):[ \t]*([^#\n]*?)[ \t]*(#.*)?$/gm)].map((m) => [m[1], m[2]]));
  for (const f of shipped) if (!/^shipped \d{4}-\d{2}-\d{2}$/.test(front(f).status ?? "")) add("error", "plans", f, "archived plan must have `status: shipped YYYY-MM-DD`");
  const highest = shipped.map((f) => ver(basename(f, ".md"))).reduce((m, v) => (newer(v, m) ? v : m), [0, 0, 0]);
  for (const f of files.filter((f) => /^developer-docs\/updates\/[^/]+\.md$/.test(f) && !["AGENTS.md", "CLAUDE.md"].includes(basename(f)))) {
    const name = basename(f), fm = front(f);
    if (!/^\d+\.\d+\.\d+\.md$/.test(name)) add("error", "plans", f, "a plan is named X.Y.Z.md");
    else if (!newer(ver(name.slice(0, -3)), highest)) add("error", "plans", f, "version must be above every archived version");
    if (!["planned", "in progress"].includes(fm.status)) add("error", "plans", f, `status "${fm.status ?? ""}" must be planned or in progress (shipped plans move to archive/)`);
    if (!["patch", "minor", "major"].includes(fm.type)) add("error", "plans", f, `type "${fm.type ?? ""}" must be patch, minor or major`);
  }

  // [lint-plugin] a JS repo's conventions live in one oxlint plugin
  if (has("package.json") && !has(`tools/oxlint-${basename(root).toLowerCase()}.mjs`)) add("warn", "lint-plugin", "tools/", `no tools/oxlint-${basename(root).toLowerCase()}.mjs: the repo's code conventions belong in one lint plugin`);

  // [stale-path]
  const known = new Set();
  for (const p of [...files, ...dirs]) for (const q of [p, p.replace(/\.[^./]+$/, "")]) { const s = q.split("/"); for (let i = 0; i < s.length; i++) known.add(s.slice(i).join("/")); }
  const EXT = /\.(ts|tsx|js|mjs|cjs|svelte|rs|md|json|jsonc|css|toml|ya?ml|py|sh|html|sql|txt|lock)$/;
  for (const a of agents) {
    const missing = new Set();
    for (const [, raw] of stripFences(read(a)).matchAll(/`([^`\n]+)`/g)) {
      const p = raw.replace(/(:\d+(-\d+)?|#L\d+.*)$/, "").replace(/\/$/, "");
      if (!p || /[\s*<>{}$|,…[\]=]/.test(p) || /^[@#/-]|:\/\/|\b(X\.Y\.Z|NN)\b|^(text|application|image|audio|video)\//.test(p)) continue;
      if (!(p.includes("/") || EXT.test(p)) || /^\.\w+$/.test(p) || !p.split("/").every((s) => /^[\w.@-]+$/.test(s))) continue;
      if (existsSync(resolve(root, dirOf(a), p)) || existsSync(resolve(root, p)) || known.has(p.replace(/^(\.\.?\/)+/, ""))) continue;
      missing.add(p);
    }
    for (const p of missing) add("warn", "stale-path", a, `\`${p}\` matches no file or folder`);
  }

  // [area] workspace packages from pnpm, npm/yarn/bun, Cargo and Go workspaces
  const globs = [];
  if (has("pnpm-workspace.yaml")) {
    const block = read("pnpm-workspace.yaml").split(/^packages:\s*$/m)[1]?.split(/^\S/m)[0] ?? "";
    for (const [, g] of block.matchAll(/^\s*-\s*["']?([^"'#\s]+)["']?/gm)) globs.push(g);
  }
  if (has("package.json")) {
    let ws = null; try { ws = JSON.parse(read("package.json")).workspaces; } catch {}
    globs.push(...(Array.isArray(ws) ? ws : ws?.packages ?? []));
  }
  if (has("Cargo.toml")) {
    const m = read("Cargo.toml").match(/^\[workspace\][^[]*?members\s*=\s*\[([^\]]*)\]/ms);
    if (m) for (const [, g] of m[1].matchAll(/["']([^"']+)["']/g)) globs.push(g);
  }
  if (has("go.work")) for (const [, g] of read("go.work").matchAll(/^\s*(?:use\s+)?(\.\/?[^\s()]*)\s*$/gm)) globs.push(g);
  const subdirs = (d) => (has(d) ? readdirSync(join(root, d), { withFileTypes: true }).filter((e) => e.isDirectory() && !e.name.startsWith(".") && !SKIP.has(e.name)).map((e) => `${d}/${e.name}`) : []);
  const workspace = [...new Set(globs.filter((g) => !g.startsWith("!")).map((g) => g.replace(/^\.\/?/, "").replace(/\/$/, "")).filter(Boolean)
    .flatMap((g) => (/\/\*{1,2}$/.test(g) ? subdirs(g.replace(/\/\*{1,2}$/, "")) : [g])))].sort();
  for (const p of workspace) if (!has(`${p}/AGENTS.md`) && (dirname(p) === "." || !has(`${posix(dirname(p))}/AGENTS.md`))) add("warn", "area", p, "workspace package with no AGENTS.md (itself or its group folder)");

  // [tests-beside-source] [tests-mirror]
  const code = files.filter((f) => !f.startsWith("developer-docs/"));
  for (const f of code) if (TEST_FILE.test(f) && !/(^|\/)tests\//.test(f)) add("warn", "tests-beside-source", f, "tests live in the area's tests/, mirroring the source");
  const byArea = new Map();
  for (const f of code) {
    const m = f.match(/^(?:(.*)\/)?tests\/(.*)$/);
    if (!m) continue;
    const area = m[1] ?? ".", segs = m[2].split("/");
    if (FLOWS.has(segs[0])) continue;
    if (LOOSE_HELPERS.has(segs[0])) { byArea.set(`${area}|helpers|${segs[0]}`, true); continue; }
    if (KINDS.has(segs[0])) segs.shift();
    const isRust = f.endsWith(".rs") && segs.length === 1;
    if (!TEST_FILE.test(f) && !isRust) continue;
    const stem = segs.join("/").replace(/\.(test|spec)\.[^/]+$/, "").replace(/\.rs$/, "");
    if (!byArea.has(area)) byArea.set(area, []);
    byArea.get(area).push({ f, stem: stem.split("/").filter((s) => s !== "src" && s !== "app").join("/") });
  }
  for (const [area, list] of byArea) {
    if (list === true) { const [a, , h] = area.split("|"); add("warn", "tests-mirror", `${a === "." ? "" : a + "/"}tests/${h}/`, "shared helpers live in tests/support/"); continue; }
    const base = area === "." ? "" : `${area}/`, keys = new Set();
    for (const p of [...code, ...dirs]) {
      if (!p.startsWith(base) || /(^|\/)tests(\/|$)/.test(p.slice(base.length))) continue;
      const k = p.slice(base.length).split("/").filter((s) => s !== "src" && s !== "app").join("/");
      for (const v of [k, k.replace(/\.[^./]+$/, ""), k.replace(/(\/|^)([^./]+)\..*$/, "$1$2")]) keys.add(loose(v));
    }
    const off = list.filter(({ stem }) => !keys.has(loose(stem)));
    if (off.length) add("warn", "tests-mirror", `${base}tests/`, `${off.length} of ${list.length} test files don't mirror a source path, e.g. ${off.slice(0, 3).map(({ f }) => f.slice(base.length)).join(", ")}`);
  }

  // [gates] every repo: a linter, a formatter and a duplicate gate at ≤ 0.7%, wired into lint
  const json = (rel) => { try { return JSON.parse(read(rel)); } catch { return null; } };
  const jscpd = has(".jscpd.json") ? json(".jscpd.json") : null;
  if (!jscpd) add("error", "gates", ".jscpd.json", "no readable duplicate gate config (jscpd, threshold ≤ 0.7)");
  else if (!(typeof jscpd.threshold === "number" && jscpd.threshold <= 0.7)) add("error", "gates", ".jscpd.json", `threshold is ${jscpd.threshold ?? "unset"}: it must be ≤ 0.7 and is only ever lowered`);
  if (has("package.json")) {
    const deps = files.filter((f) => basename(f) === "package.json").map(read).join("\n");
    const lint = json("package.json")?.scripts?.lint ?? "";
    if (!deps.includes('"oxlint"')) add("error", "gates", "package.json", "no oxlint dependency: every repo has a linter");
    if (!deps.includes('"oxfmt"')) add("error", "gates", "package.json", "no oxfmt dependency: every repo has a formatter");
    if (!/\bjscpd\b/.test(lint)) add("error", "gates", "package.json", "scripts.lint doesn't run jscpd");
    if (!/--check\b|format:check/.test(lint)) add("error", "gates", "package.json", "scripts.lint doesn't run the format check");
  }
  // [pnpm] JS repos use pnpm, never npm
  for (const f of files.filter((f) => basename(f) === "package-lock.json")) add("error", "pnpm", f, "npm lockfile: run `pnpm import`, then delete it");
  for (const f of files.filter((f) => basename(f) === "package.json")) {
    const bad = Object.entries(json(f)?.scripts ?? {}).filter(([, cmd]) => /(^|[\s;&|(])(npm|npx)\s/.test(cmd)).map(([k]) => k);
    if (bad.length) add("warn", "pnpm", f, `scripts call npm/npx (${bad.join(", ")}): use pnpm / pnpm exec / pnpm dlx`);
  }
  if (has("pyproject.toml") && !/^\[tool\.ruff/m.test(read("pyproject.toml")) && !has("ruff.toml")) add("error", "gates", "pyproject.toml", "no ruff config: every repo has a linter and formatter");
  // [gates] no god functions: complexity ≤ 10, params ≤ 7, both set to error
  const lintCfg = [".oxlintrc.json", ".oxlintrc.jsonc"].find(has);
  if (has("package.json") && !lintCfg) add("error", "gates", ".oxlintrc.json", "no oxlint config at the root");
  else if (has("package.json")) for (const [name, limit] of [["complexity", 10], ["max-depth", 3], ["max-params", 7]]) {
    const rule = Object.entries(json(lintCfg)?.rules ?? {}).find(([k]) => k === name || k === `eslint/${name}`)?.[1];
    const [level, opt] = Array.isArray(rule) ? rule : [rule];
    const max = typeof opt === "number" ? opt : opt?.max;
    if (!["error", 2].includes(level) || !(max <= limit)) add("error", "gates", lintCfg, `rules["eslint/${name}"] must be ["error", { "max": ≤ ${limit} }], got ${JSON.stringify(rule ?? "unset")}`);
  }
  for (const py of ["pyproject.toml", "ruff.toml"].filter(has)) {
    const t = read(py), m = t.match(/max-complexity\s*=\s*(\d+)/);
    if (/ruff/.test(py + t) && (!/C901|"C9"|"C"/.test(t) || !m || +m[1] > 10)) add("error", "gates", py, "ruff must select C901 with max-complexity ≤ 10");
    const a = t.match(/max-args\s*=\s*(\d+)/); // ruff's default with PLR0913 is 5, within the limit
    if (/ruff/.test(py + t) && (!/PLR0913|"PLR"|"PL"/.test(t) || (a && +a[1] > 7))) add("error", "gates", py, "ruff must select PLR0913 with max-args ≤ 7");
  }

  // [gates] Rust and Go: complexity ≤ 10, arguments ≤ 7
  if (files.some((f) => basename(f) === "Cargo.toml")) {
    const t = files.filter((f) => basename(f) === "clippy.toml").map(read).join("\n");
    const c = t.match(/cognitive-complexity-threshold\s*=\s*(\d+)/), a = t.match(/too-many-arguments-threshold\s*=\s*(\d+)/);
    if (!c || +c[1] > 10 || !a || +a[1] > 7) add("error", "gates", "clippy.toml", "needs cognitive-complexity-threshold ≤ 10 and too-many-arguments-threshold ≤ 7");
  }
  if (has("go.mod") || has("go.work")) {
    const cfg = [".golangci.yml", ".golangci.yaml", ".golangci.toml"].find(has);
    if (!cfg || !/gocyclo/.test(read(cfg)) || !/argument-limit/.test(read(cfg))) add("error", "gates", cfg ?? ".golangci.yml", "needs golangci-lint with gocyclo (min-complexity 10) and revive argument-limit 7");
  }
  checkGuardrails(root, has, read, add);
  checkWireframeKit(root, has, read, files, add);

  // [skills]
  // Agent Skills standard: every agent scans only the direct children of .agents/skills/
  const pluginRoot = (target) => existsSync(join(target, "../../.claude-plugin/plugin.json"));
  for (const base of skillBases) {
    const B = base === "." ? "" : `${base}/`, agentsDir = `${B}.agents/skills`, claudeDir = `${B}.claude/skills`;
    if (base !== ".") {
      if (has(agentsDir)) add("error", "skills", agentsDir, "skills must live at root .agents/skills/ (Antigravity, Gemini CLI and Codex don't scan nested skill folders from root)");
      if (has(claudeDir)) add("error", "skills", claudeDir, "skills must live at root .claude/skills/ (symlinked from root .agents/skills/)");
      continue;
    }
    const list = (d) => (has(d) ? readdirSync(join(root, d)) : []);
    const wholeFolder = has(claudeDir) && lstatSync(join(root, claudeDir)).isSymbolicLink();
    const links = [], skillNames = list(agentsDir);
    for (const name of skillNames) {
      const p = `${agentsDir}/${name}`, abs = join(root, p), isLink = lstatSync(abs).isSymbolicLink();
      const target = isLink ? resolve(dirname(abs), readlinkSync(abs)) : abs;
      if (isLink && !target.startsWith(root + sep)) {
        links.push(p);
        if (has(`${claudeDir}/${name}`) && pluginRoot(target)) add("error", "skills", wholeFolder ? claudeDir : `${claudeDir}/${name}`, wholeFolder ? `links the whole ${agentsDir}, so plugin skill ${name} loads twice; link each skill instead` : "plugin skill also listed for Claude: it loads twice; delete this entry");
      } else if (!has(`${claudeDir}/${name}`)) add("error", "skills", p, `no ${claudeDir}/${name} symlink`);
      for (const msg of checkSkillDir(target, name, skillNames)) add("error", "skills", p, msg);
    }
    const ign = ignoredSet(links);
    for (const p of links) if (!ign.has(p)) add("error", "skills", p, "symlink leaves the repo but is not git-ignored (broken on every other machine)");
    if (wholeFolder) continue;
    for (const name of list(claudeDir)) {
      const p = `${claudeDir}/${name}`, abs = join(root, p);
      if (!lstatSync(abs).isSymbolicLink()) { add("error", "skills", p, `a copy, not a symlink to ../../.agents/skills/${name}`); continue; }
      const want = join(root, agentsDir, name);
      if (!existsSync(want)) add("error", "skills", p, `no ${agentsDir}/${name} to point at`);
      else if (resolve(dirname(abs), readlinkSync(abs)) !== want && !pluginRoot(realpathSync(abs))) add("warn", "skills", p, `points elsewhere than ../../.agents/skills/${name}`);
    }
  }
  const waterfall = agents.filter((a) => !a.startsWith("developer-docs/")).map(dirOf).sort();
  return { root, findings, waterfall, workspace };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), asJson = args.includes("--json");
  const roots = args.filter((a) => !a.startsWith("--")), results = (roots.length ? roots : ["."]).map(scan);
  const errors = results.reduce((n, r) => n + r.findings.filter((f) => f.level === "error").length, 0);
  if (asJson) console.log(JSON.stringify(results, null, 2));
  else for (const { root, findings, waterfall, workspace } of results) {
    const e = findings.filter((f) => f.level === "error").length;
    console.log(`\n== ${basename(root)}  (${root})`);
    console.log(`waterfall (${waterfall.length} AGENTS.md): ${waterfall.join(", ") || "none"}`);
    console.log(`workspace (${workspace.length} packages): ${workspace.join(", ") || "none: single-app repo, areas are its stack folders"}`);
    for (const f of findings.sort((a, b) => (a.level === b.level ? a.id.localeCompare(b.id) : a.level === "error" ? -1 : 1)))
      console.log(`${f.level === "error" ? "ERROR" : "warn "}  ${f.severity.padEnd(7)} ${f.id.padEnd(15)} ${f.where}: ${f.msg}`);
    console.log(`-- ${basename(root)}: ${e} error(s), ${findings.length - e} warning(s)`);
  }
  process.exit(errors ? 1 : 0);
}
