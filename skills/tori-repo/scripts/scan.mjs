// Tori Repo scan: every repo convention a script can check (references/conventions.md, ids in brackets there).
// usage: node scan.mjs [--json] [--strict | --fail-on error|major|warn] [repo ...]   (default: .)
// Exit codes: 0 clean, 1 usage error, 2 findings matched --fail-on (default: error).
// Evidence, not verdicts: confirm each flag in the file before it becomes a finding.
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, lstatSync, readFileSync, readdirSync, readlinkSync, realpathSync } from "node:fs";
import { basename, dirname, extname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { HOOK_CONFIG, formatCommand, globRe, loadHookConfig } from "./hook-config.mjs";
import { RULES_DIR, RULE_MAX_BYTES, isPointer, ruleFor } from "./antigravity.mjs";
import { DIRECTION_WORDS } from "../../tori-design/scripts/lexicon.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const TEMPLATE = readFileSync(join(HERE, "../assets/templates/AGENTS.root.md"), "utf8");
const SKIP = new Set(["node_modules", ".git", "target", "dist", "build", ".turbo", ".wrangler", ".svelte-kit", ".tanstack", ".output", "coverage", "output", "graphify-out", ".playwright-mcp", ".vscode", ".github", ".codacy"]);
const BUDGET = { root: 900, area: 1200, sub: 500, line: 400 };
const ALLOWED_MD = new Set(["AGENTS.md", "CLAUDE.md", "GEMINI.md", "README.md", "CHANGELOG.md", "LICENSE.md", "NOTICE.md", "THIRD_PARTY_NOTICES.md", "SECURITY.md", "CONTRIBUTING.md", "CODE_OF_CONDUCT.md", "design-contract.md"]);
const TEST_FILE = /\.(test|spec)\.[cm]?[jt]sx?$/;
const KINDS = new Set(["unit", "integration"]);
const FLOWS = new Set(["e2e", "evals", "fixtures", "support", "__snapshots__"]);
const LOOSE_HELPERS = new Set(["helpers", "utils", "setup"]);

// Severity of each finding id, shared by the report in tori-review/playbooks/repo.md (never copy this table).
export const SEVERITY = {
  Blocker: ["pointer", "orphan-pointer", "root", "root-sections", "shared", "cross-link", "dev-docs", "dev-docs-link", "skills", "gates", "pnpm", "plans", "manifesto"],
  Major: ["changelog", "stale-path", "budget", "area", "tests-beside-source", "tests-mirror", "stray-docs", "context-md", "context-cost", "principles", "lint-plugin", "arch-boundaries", "wireframe-kit", "deny", "legacy", "directives", "contract", "doc-links", "map", "placeholder", "rule-pointer"],
  Minor: ["heading", "npm-prose", "where-to-go", "area-intro", "skill-files", "hook-config", "playwright", "worktree"],
};
// A few ids split by case: a root over budget is Major but a long line is Minor; an npm lockfile is a Blocker but npm in scripts is Minor; gates warnings and a broken hook config are Major, wireframe-kit warnings are Minor;
// a manifesto still in developer-docs/ is Minor, so repos aligned before the move keep passing until they are realigned;
// an unprotected .env is a Blocker (secret leaks into the transcript); a git-ignored directive file is Minor (local only).
const severityOf = (id, msg, level) => (id === "wireframe-kit" && level === "warn" ? "Minor"
  : id === "deny" && /\.env/.test(msg) ? "Blocker"
  : id === "directives" && /git-ignored/.test(msg) ? "Minor"
  : id === "gates" && level === "warn" ? "Major"
  : id === "hook-config" && /^broken/.test(msg) ? "Major"
  : id === "manifesto" && level === "warn" ? (/^still in/.test(msg) ? "Minor" : "Major")
  : id === "budget" ? (/^\d+ words \(root/.test(msg) ? "Major" : "Minor")
  : id === "pnpm" ? (/lockfile/.test(msg) ? "Blocker" : "Minor")
  : Object.keys(SEVERITY).find((k) => SEVERITY[k].includes(id)) ?? "Minor");


// [lint-plugin] a JS repo's conventions live in one oxlint plugin that is wired, enabled and tested
const lintConfig = (has, read) => {
  const f = [".oxlintrc.json", ".oxlintrc.jsonc"].find(has);
  try { return f ? JSON.parse(read(f)) : null; } catch { return null; }
};
const enabled = (cfg, ...names) => Object.entries(cfg?.rules ?? {}).some(([k, v]) => names.includes(k) && ![0, "off"].includes([v].flat()[0]));
function checkLintPlugin(root, has, read, files, add) {
  if (!has("package.json")) return;
  const slug = basename(root).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  let pkgSlug = "";
  try { pkgSlug = (JSON.parse(read("package.json"))?.name ?? "").replace(/^@[^/]+\//, "").toLowerCase(); } catch {}
  const candidates = [...new Set([basename(root).toLowerCase(), slug, pkgSlug].filter(Boolean))].map((s) => `tools/oxlint-${s}.mjs`);
  const plugin = candidates.find(has);
  if (!plugin) return add("warn", "lint-plugin", "tools/", `no ${candidates[0]}: the repo's code conventions belong in one lint plugin`);
  const cfg = lintConfig(has, read);
  const name = basename(plugin, ".mjs");
  if (!(cfg?.jsPlugins ?? []).some((p) => (typeof p === "string" ? p : p?.specifier ?? "").endsWith(`${name}.mjs`))) add("warn", "lint-plugin", ".oxlintrc.json", `jsPlugins doesn't load ${plugin}`);
  const ns = read(plugin).match(/\bname:\s*["']([^"']+)["']/)?.[1] ?? name.slice("oxlint-".length);
  if (!Object.entries(cfg?.rules ?? {}).some(([k, v]) => k.startsWith(`${ns}/`) && ![0, "off"].includes([v].flat()[0]))) add("warn", "lint-plugin", ".oxlintrc.json", `no ${ns}/* rule is enabled`);
  const tested = files.some((f) => /(^|\/)tests\/fixtures\/lint-bad\.[^/]+$/.test(f)) || files.some((f) => TEST_FILE.test(f) && read(f).includes(name));
  if (!tested) add("warn", "lint-plugin", plugin, "no failing fixture (tests/fixtures/lint-bad.*) or test naming the plugin: a rule never seen failing may never fire");
}

// [arch-boundaries] module boundaries enforced by lint: no cycles, primitives behind one door, no giant barrels, tests off internals
const BARREL_MAX = 12; // matches oxc/no-barrel-file threshold in the starter template
function checkArchitectureBoundaries(has, read, files, dirs, add) {
  if (!has("package.json")) return;
  const cfg = lintConfig(has, read);
  const where = has(".oxlintrc.jsonc") ? ".oxlintrc.jsonc" : ".oxlintrc.json";
  if (cfg && !enabled(cfg, "import/no-cycle") && !files.some((f) => /(^|\/)\.dependency-cruiser\.[^/]+$/.test(f) && /no-circular/.test(read(f)))) add("warn", "arch-boundaries", where, "import/no-cycle is not enabled (or a dependency-cruiser no-circular rule)");
  const ui = files.some((f) => basename(f) === "design-contract.md" && has(`${posix(dirname(f))}/package.json`)) || dirs.some((d) => basename(d) === "primitives");
  const boundary = (cfg?.jsPlugins ?? []).some((p) => String(p?.specifier ?? p).endsWith("tori.mjs")) && enabled(cfg, "tori/primitive-boundary");
  const restricted = Object.entries(cfg?.rules ?? {}).some(([k, v]) => /^(eslint\/)?no-restricted-imports$/.test(k) && ["error", 2].includes([v].flat()[0]));
  if (ui && !boundary && !restricted) add("warn", "arch-boundaries", where, "a UI repo with primitives wires neither tori/primitive-boundary nor no-restricted-imports at error");
  if (!enabled(cfg, "oxc/no-barrel-file")) {
    for (const f of files.filter((f) => /(^|\/)(src|packages|apps)\/(.*\/)?index\.(ts|tsx|js|mjs)$/.test(f))) {
      const text = read(f);
      const named = [...text.matchAll(/export\s*(?:type\s*)?\{([^}]*)\}\s*from/g)].reduce((n, m) => n + m[1].split(",").filter((x) => x.trim()).length, 0);
      if (/export\s*\*\s*(as\s+\w+\s*)?from/.test(text) || named > BARREL_MAX) add("warn", "arch-boundaries", f, `barrel file (${/export\s*\*/.test(text) ? "export *" : `${named} re-exports`}): import from the module, or enable oxc/no-barrel-file`);
    }
  }
  if (dirs.some((d) => basename(d) === "internal")) {
    for (const f of files.filter((f) => /(^|\/)tests\//.test(f) && TEST_FILE.test(f))) {
      if (/(?:from|import|require)\s*\(?\s*["'][^"']*\/internal\//.test(read(f))) add("warn", "arch-boundaries", f, "a test imports an internal/ module: test through the public interface");
    }
  }
}
const BLANKET = new Set(["*", "**", "**/*", "src/**", "apps/**"]);
const GOD_RULES = new Set(["complexity", "max-depth", "max-params"]);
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

// [legacy] instruction habits written for older models (Claude Code best practices, "What you can stop doing").
const CAPS = /\b(?:IMPORTANT|CRITICAL|MUST|NEVER|ALWAYS|ONLY|NOT|DON'T|REQUIRED|MANDATORY)\b/g;
const EFFORT = /\b(?:think (?:hard|harder|deeply|carefully|step[- ]by[- ]step)|ultrathink|be (?:very )?thorough|take a deep breath)\b/gi;
export function legacyIssues(text) {
  const prose = stripFences(text).replace(/`[^`\n]*`/g, "");
  const caps = [...new Set(prose.match(CAPS) ?? [])], effort = [...new Set((prose.match(EFFORT) ?? []).map((s) => s.toLowerCase()))];
  const out = [];
  if (caps.length) out.push(`all-caps emphasis (${caps.join(", ")}): write the rule in plain case with its reason; caps make models over-apply it`);
  if (effort.length) out.push(`effort words ("${effort.join('", "')}"): the effort setting controls this; delete them`);
  if (/[├└]─/.test(text)) out.push("file tree: the agent reads the folders itself and a copied tree goes stale; delete it");
  return out;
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
  const hasDisable = field("disable-model-invocation") === "true";
  if (!desc || desc.length > 1024) out.push(`description is ${desc.length} chars: the Agent Skills standard allows 1–1024, and it alone must say when to use the skill`);
  // 3-switch manual-only parity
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
    const support = stripFences(readFileSync(md, "utf8"));
    for (const m of support.matchAll(refRe)) out.push(`${posix(relative(dir, md))} uses harness-specific skill syntax "${m[1]}${m[2]}": name skills bare (${m[2]})`);
    const expectsArgs = support.split("\n").some((l) => l.includes("$ARGUMENTS") && (/passes (it|them) here/i.test(l) || l.replace(/`[^`]*`/g, "").includes("$ARGUMENTS")));
    if (expectsArgs) out.push(`${posix(relative(dir, md))} expects $ARGUMENTS: only SKILL.md receives it; name the target the kickoff or SKILL.md passes`);
  }
  // Guarded $ARGUMENTS
  for (const [i, line] of stripFences(body).split("\n").entries()) {
    if (line.includes("$ARGUMENTS") && !/user wrote|Claude Code/i.test(line)) out.push(`SKILL.md body line ${i + 1} uses bare $ARGUMENTS: phrase as "what the user wrote with the request" (Claude Code fallback)`);
  }
  return out;
}

// [skill-files] progressive disclosure: SKILL.md names every support file.
export function skillFileIssues(dir) {
  const main = readFileSync(join(dir, "SKILL.md"), "utf8"), out = [];
  for (const md of walkSkillMd(dir)) {
    const rel = posix(relative(dir, md));
    if (rel === "SKILL.md") continue;
    if (!main.includes(rel)) out.push(`${rel} is not named in SKILL.md: agents skim or miss a file they reach only through another file`);
  }
  return out;
}

// What keeps a plan from being buildable cold: template leftovers, TBD, an open question, an empty Check.
export function planUnready(text) {
  const body = stripFences(text).replace(/`[^`\n]*`/g, "");
  const out = [];
  if (/^# .*\bX\.Y\.Z\b/m.test(body) || /<short name>|<one calm sentence/.test(body)) out.push("template placeholder left in (X.Y.Z, <short name>, <one calm sentence>)");
  if (/\b(TBD|TODO)\b/.test(body)) out.push("TBD or TODO left in");
  const parts = sections(body);
  if ((parts.get("Decisions") ?? "").split("\n").some((l) => l.trimEnd().endsWith("?"))) out.push("an open question under ## Decisions: choose and record it as `Assumed: …`");
  if (!(parts.get("Check") ?? "").trim()) out.push("## Check is empty");
  return out;
}

const OPTION_CSS_SHARED = /border-radius\s*:|(?:transition|animation)[\w-]*\s*:[^;]*\b\d*\.?\d+m?s\b|z-index\s*:\s*-?\d/;
const DIRECTION_RE = new RegExp(`\\b(${DIRECTION_WORDS.join("|")})\\b`, "i");

const KIT_IMPORT = /["'`][^"'`\n]*app-kit\//;
const WIREFRAME_COMMANDS = ["wireframe", "wireframe:shots", "wireframe:move"];

// A kit counts as movable once the root package.json has all three commands. Older kits only warn.
function missingWireframeCommands(has, read) {
  let scripts;
  try { scripts = JSON.parse(has("package.json") ? read("package.json") : "{}")?.scripts ?? {}; } catch { scripts = {}; }
  return WIREFRAME_COMMANDS.filter((name) => !scripts[name]);
}

function checkMovable(root, optRel, has, read, add) {
  if (has(`${optRel}/option.css`)) add("error", "wireframe-kit", `${optRel}/option.css`, "wireframe:move can't carry an option.css: put each style in the component it belongs to");
  const view = `${optRel}/view`;
  if (!has(view)) { add("error", "wireframe-kit", optRel, "no view/: keep everything the app will ship there, so wireframe:move can move it"); return; }
  for (const ent of readdirSync(join(root, view), { recursive: true, withFileTypes: true })) {
    const rel = posix(relative(root, join(ent.parentPath, ent.name)));
    if (ent.isFile() && KIT_IMPORT.test(read(rel))) add("error", "wireframe-kit", rel, "view/ imports from app-kit/, which the app never ships: keep kit code in index.html or beside it");
  }
}

// One feature's drafts: 3 options by default, each a well-formed mount() with a unique NN.
function checkOptionSet(feat, options, wellFormed, usedNumbers, has, read, add) {
  if (![1, 3].includes(options.length)) add("warn", "wireframe-kit", feat, `${options.length} options: 3 is the default and 1 is left after the merge; any other number only when the user named it`);
  for (const opt of wellFormed) {
    const optRel = `${feat}/${opt}`;
    const nn = opt.match(/^(\d{2})-/)?.[1];
    if (nn && usedNumbers.get(nn) && usedNumbers.get(nn) !== opt) add("error", "wireframe-kit", optRel, `NN ${nn} is already used by ${usedNumbers.get(nn)}`);
    if (nn) usedNumbers.set(nn, opt);
    const call = read(`${optRel}/index.html`).match(/mount\(\s*\{([\s\S]*?)\}\s*\)/)?.[1];
    if (call === undefined) { add("error", "wireframe-kit", optRel, "index.html must call mount({ name, caption })"); continue; }
    const field = (key) => call.match(new RegExp(`${key}\\s*:\\s*(["'\`])(.*?)\\1`))?.[2] ?? "";
    const [name, caption] = [field("name"), field("caption")];
    if (!/^\d{2} \S/.test(name)) add("error", "wireframe-kit", optRel, `name "${name}" must start with NN and a space, like "01 Grouped rows"`);
    if (!caption.startsWith("This option bets that")) add("error", "wireframe-kit", optRel, 'caption must start with "This option bets that"');
    const banned = `${name} ${caption}`.match(DIRECTION_RE)?.[1];
    if (banned) add("error", "wireframe-kit", optRel, `"${banned}" is an empty Five-Line Direction word: say what the option bets on`);
    if (has(`${optRel}/option.css`) && OPTION_CSS_SHARED.test(read(`${optRel}/option.css`))) add("error", "wireframe-kit", `${optRel}/option.css`, "option.css declares a radius, duration or z-index: those live in the app's tokens");
  }
}

function checkWireframeKit(root, has, read, files, add) {
  if (!has("developer-docs/design")) return;
  const designRoot = join(root, "developer-docs/design");
  const rootAllowed = new Set(["AGENTS.md", "CLAUDE.md", "README.md", "design-contract.md"]);
  const subjectAllowedDirs = new Set(["drafts", "final", "archive", "app-kit", "shots"]);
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
  const missing = missingWireframeCommands(has, read);
  if (missing.length) add("warn", "wireframe-kit", "developer-docs/design/wireframes/app-kit/", `package.json lacks ${missing.join(", ")}: agents retype approved options until the kit can move them (tori-design kit-architecture.md, Migration Recipe)`);
  const draftsDir = join(root, "developer-docs/design/wireframes/drafts");
  if (existsSync(draftsDir)) {
    for (const feat of readdirSync(draftsDir, { withFileTypes: true })) {
      if (!feat.isDirectory()) continue;
      const featRel = `developer-docs/design/wireframes/drafts/${feat.name}`;
      const options = readdirSync(join(draftsDir, feat.name), { withFileTypes: true }).filter((o) => o.isDirectory() && o.name !== "shared").map((o) => o.name);
      const usedNumbers = new Map();
      const archived = join(root, `developer-docs/design/wireframes/archive/${feat.name}`);
      if (existsSync(archived)) for (const a of readdirSync(archived)) { const n = a.match(/^(\d{2})-/)?.[1]; if (n) usedNumbers.set(n, a); }
      const wellFormed = [];
      for (const opt of options) {
        const htmlRel = `${featRel}/${opt}/index.html`;
        if (!has(htmlRel) || !read(htmlRel).includes("app-kit/")) add("error", "wireframe-kit", `${featRel}/${opt}`, "option folder must contain index.html loading from app-kit/");
        else wellFormed.push(opt);
        if (!missing.length) checkMovable(root, `${featRel}/${opt}`, has, read, add);
      }
      checkOptionSet(featRel, options, wellFormed, usedNumbers, has, read, add);
    }
  }
  const testFiles = files.filter((f) => !f.startsWith("developer-docs/") && (TEST_FILE.test(f) || /(^|\/)tests\//.test(f)));
  if (!testFiles.some((f) => read(f).includes("app-kit"))) add("warn", "wireframe-kit", "developer-docs/design/wireframes/app-kit/", "no test mentions app-kit: add the kit drift test so copied tokens and missing catalogue entries fail");
}

function yamlCommands(text) {
  const cmds = [], lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(/^(\s*)(?:-\s+)?(?:run|script|command):\s*(.*)$/);
    if (!m) continue;
    const val = m[2].trim();
    if (val && !/^[>|][-+]?$/.test(val)) { cmds.push(val); continue; }
    const base = m[1].length;
    while (i + 1 < lines.length && (!lines[i + 1].trim() || (lines[i + 1].match(/^(\s*)/)[1].length > base))) {
      const next = lines[++i].trim();
      if (next && !next.startsWith("#")) cmds.push(next);
    }
  }
  return cmds;
}

function hookCommandsFromJson(text) {
  const out = [];
  const walk = (v) => {
    if (!v || typeof v !== "object") return;
    if (Array.isArray(v)) { v.forEach(walk); return; }
    if (typeof v.command === "string" && v.command.trim()) {
      const parts = [v.command.trim(), ...(Array.isArray(v.args) ? v.args.filter((a) => typeof a === "string") : [])];
      out.push(parts.join(" "));
    }
    for (const val of Object.values(v)) walk(val);
  };
  try { walk(JSON.parse(text)?.hooks); } catch {}
  return out;
}

function collectGuardrailCommands(root, has, read) {
  const cmds = [];
  if (has(".github/workflows")) {
    for (const f of readdirSync(join(root, ".github/workflows")).filter((n) => /\.ya?ml$/.test(n))) {
      cmds.push(...yamlCommands(read(`.github/workflows/${f}`)));
    }
  }
  for (const rel of [".gitlab-ci.yml", ".circleci/config.yml", "lefthook.yml", ".lefthook.yml", "lefthook.toml", ".pre-commit-config.yaml"]) {
    if (has(rel)) cmds.push(...yamlCommands(read(rel)));
  }
  for (const dir of [".husky", ".githooks"]) {
    if (!has(dir)) continue;
    for (const ent of readdirSync(join(root, dir), { withFileTypes: true })) {
      if (ent.isDirectory() || ent.name.startsWith("_") || ent.name.startsWith(".")) continue;
      const lines = read(`${dir}/${ent.name}`).split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith("#"));
      cmds.push(...lines);
    }
  }
  for (const rel of [".claude/settings.json", ".claude/settings.local.json", "hooks/hooks.json", "hooks.json"]) {
    if (has(rel)) cmds.push(...hookCommandsFromJson(read(rel)));
  }
  if (has("package.json")) {
    let scripts = {};
    try { scripts = JSON.parse(read("package.json"))?.scripts ?? {}; } catch {}
    for (const c of cmds.slice()) {
      for (const [, name] of c.matchAll(/\bpnpm\s+(?:run\s+)?([a-zA-Z0-9:_-]+)/g)) {
        if (typeof scripts[name] === "string") cmds.push(scripts[name]);
      }
    }
  }
  return cmds;
}

function checkGuardrails(root, has, read, add) {
  if (!has(".git") || !["package.json", "Cargo.toml", "pyproject.toml", "go.mod", "go.work", HOOK_CONFIG].some(has)) return;
  const cmds = collectGuardrailCommands(root, has, read);
  if (!cmds.length) {
    add("warn", "gates", ".", "no CI workflow or git/agent hook wired with runnable gate commands");
    return;
  }
  const corpus = cmds.join("\n");
  const missing = [];
  if (has("package.json")) {
    let scripts = {};
    try { scripts = JSON.parse(read("package.json"))?.scripts ?? {}; } catch {}
    if (!/\b(lint|oxlint|eslint)\b/.test(corpus)) missing.push("lint");
    if (!/\b(test|vitest|jest|playwright)\b/.test(corpus)) missing.push("test");
    if ((scripts.typecheck || has("tsconfig.json")) && !/\b(typecheck|tsc|svelte-check|vue-tsc)\b/.test(corpus)) missing.push("typecheck");
  }
  if (has("Cargo.toml")) {
    if (!/\bclippy\b/.test(corpus)) missing.push("cargo clippy");
    if (!/\bcargo\s+test\b/.test(corpus)) missing.push("cargo test");
  }
  if (has("pyproject.toml")) {
    if (!/\bruff\b/.test(corpus)) missing.push("ruff");
    if (!/\b(pytest|unittest)\b/.test(corpus)) missing.push("pytest");
  }
  if (has("go.mod") || has("go.work")) {
    if (!/\b(golangci-lint|go\s+vet)\b/.test(corpus)) missing.push("golangci-lint");
    if (!/\bgo\s+test\b/.test(corpus)) missing.push("go test");
  }
  if (missing.length) add("warn", "gates", ".", `CI/hooks wired but do not run: ${missing.join(", ")}`);
}

// [hook-config] the repo declares its formatters and push checks, so the plugin hooks need no list of languages
function checkHookConfig(root, has, git, add) {
  if (!has(".git")) return;
  const config = loadHookConfig(root);
  if (!config) return add("warn", "hook-config", HOOK_CONFIG, "missing: the plugin hooks format nothing and check no push here; declare each language's formatter and the push commands");
  if (config.error) return add("warn", "hook-config", HOOK_CONFIG, `broken, so every push is blocked: ${config.error}`);
  const undecided = new Map();
  for (const line of git(["ls-files", "--eol"]).split("\n")) {
    const [info, rel] = line.split("\t");
    const ext = rel && !info.startsWith("i/-text") ? extname(rel) : "";
    if (ext && formatCommand(config, rel) === undefined) undecided.set(ext, (undecided.get(ext) ?? 0) + 1);
  }
  const list = [...undecided].sort((a, b) => b[1] - a[1]).map(([ext, n]) => `${ext} (${n})`).join(", ");
  if (list) add("warn", "hook-config", HOOK_CONFIG, `no "format" entry covers ${list}: name the language's formatter, or null to leave the files alone`);
}

// [playwright] a package that serves a page can run a browser script: Node finds the dependency in its own folder or any above it
const PAGE_FRAMEWORK = /^(next|nuxt|astro|gatsby|vike|vitepress|@sveltejs\/kit|@react-router\/dev|@remix-run\/dev|@tanstack\/(react|solid)-start|@solidjs\/start|@docusaurus\/core)$/;
const PLAYWRIGHT = ["playwright", "@playwright/test", "playwright-core"];
const NOT_AN_APP = /(^|\/)(tests?|fixtures|evals|examples?|templates|developer-docs|archive)\//;
function checkPlaywright(has, read, files, ignoredSet, add) {
  const manifests = files.filter((f) => basename(f) === "package.json" && !NOT_AN_APP.test(f));
  const ignored = ignoredSet(manifests);
  const deps = (f) => { try { const p = JSON.parse(read(f)); return Object.keys({ ...p.dependencies, ...p.devDependencies }); } catch { return []; } };
  const reaches = (dir) => {
    const own = posix(join(dir, "package.json"));
    return (has(own) && deps(own).some((d) => PLAYWRIGHT.includes(d))) || (dir !== "." && reaches(posix(dirname(dir))));
  };
  for (const f of manifests.filter((f) => !ignored.has(f))) {
    const dir = posix(dirname(f));
    const page = deps(f).find((d) => PAGE_FRAMEWORK.test(d)) ?? ["", "src/", "public/"].map((d) => `${d}index.html`).find((p) => has(posix(join(dir, p))));
    if (page && !reaches(dir)) add("warn", "playwright", f, `a web app (${page}) without Playwright, so no browser script runs here: install it with tori-repo scripts/playwright.mjs`);
  }
}

// [worktree] plans are git-ignored, so a new worktree has none until t3.json links them to the main checkout
function checkWorktrees(has, read, add) {
  if (!has("developer-docs/updates")) return;
  const report = (where, msg) => add("warn", "worktree", where, `${msg} (tori-repo convention 6)`);
  if (!has("tools/link-plans.mjs")) return report("tools/", "no link-plans.mjs, so a new worktree starts without the git-ignored plans: copy it and t3.json from the tori-repo template");
  let scripts = [];
  try { scripts = JSON.parse(read("t3.json")).scripts ?? []; } catch {}
  const command = (role) => scripts.find((s) => s?.[role])?.command ?? "";
  const links = (role) => /link[-:]plans/.test(command(role));
  if (!links("runOnWorktreeCreate") || !scripts.some((s) => s?.runOnWorktreeCreate && s.async === false)) report("t3.json", "no runOnWorktreeCreate action with async false links the plans before the agent starts");
  if (!links("runOnSettle")) report("t3.json", "no runOnSettle action links the plans, so one written in a worktree is lost with it");
  if (has("pnpm-lock.yaml") && links("runOnWorktreeCreate") && !/\bpnpm (i|install)\b/.test(command("runOnWorktreeCreate"))) report("t3.json", "a new worktree gets no packages: add `&& pnpm install --frozen-lockfile` to the create action");
}

// [deny] what can't be undone is a deny rule in .claude/settings.json, not a sentence (template: assets/templates/.claude/settings.json)
export const DENY_BASELINE = JSON.parse(readFileSync(join(HERE, "../assets/templates/.claude/settings.json"), "utf8")).permissions.deny;
const RISKY_ALLOW = /^(?:\*|git (?:push|reset|checkout|clean|restore|stash|rebase)\b|rm\b|gh pr merge\b|\S+ (?:publish|deploy|release)\b)/;
// gitignore semantics: a pattern with no inner slash matches the name at any depth; otherwise it matches from the project root.
export const readRuleCovers = (rule, rel) => {
  const p = rule.match(/^Read\((.+)\)$/)?.[1]?.replace(/^\.\//, "");
  if (!p || /^(\/\/|~)/.test(p)) return false;
  const anchored = p.startsWith("/") || p.replace(/^\//, "").includes("/");
  return globRe(p.replace(/^\//, "")).test(anchored ? rel : basename(rel));
};
function checkDeny(has, read, files, add) {
  const perms = (rel) => { try { return JSON.parse(read(rel))?.permissions ?? {}; } catch { return {}; } };
  const rules = has(".claude/settings.json") ? perms(".claude/settings.json") : {};
  const deny = rules.deny ?? [], ask = rules.ask ?? [];
  const missing = DENY_BASELINE.filter((r) => r.startsWith("Bash(") && !deny.includes(r) && !ask.includes(r));
  if (missing.length) add("warn", "deny", ".claude/settings.json", `${missing.length} baseline deny rule(s) missing, e.g. ${missing.slice(0, 3).join(", ")}: copy them from the tori-repo template`);
  for (const env of files.filter((f) => /^\.env(\..+)?$/.test(basename(f)))) {
    if (!deny.some((r) => readRuleCovers(r, env))) add("error", "deny", env, "no Read deny rule covers this .env file: one read puts its secrets in the transcript");
  }
  // Print only the command's leading words: a saved allow rule can hold a token.
  for (const rel of [".claude/settings.json", ".claude/settings.local.json"].filter(has)) {
    for (const rule of perms(rel).allow ?? []) {
      const cmd = rule === "Bash" ? "*" : rule.match(/^Bash\((.*)\)$/)?.[1]?.replace(/:\*$/, " *").trim();
      if (cmd && RISKY_ALLOW.test(cmd)) add("warn", "deny", rel, `allow rule for "${cmd.split(/\s+/).slice(0, 2).join(" ")} …" runs without a prompt and skips auto mode's classifier: remove it (review with /permissions)`);
    }
  }
}

// [directives] agent instructions outside the AGENTS.md waterfall split the truth; a GEMINI.md may hold only @-imports.
const DIRECTIVES = [".cursorrules", ".cursor/rules", ".windsurfrules", ".clinerules", ".github/copilot-instructions.md", ".github/instructions", ".claude/rules", "CLAUDE.local.md"];
function checkDirectives(root, has, read, files, ignoredSet, add) {
  const found = DIRECTIVES.filter(has).flatMap((d) => (lstatSync(join(root, d)).isDirectory()
    ? readdirSync(join(root, d), { recursive: true }).map((f) => `${d}/${posix(String(f))}`).filter((f) => !lstatSync(join(root, f)).isDirectory())
    : [d]));
  for (const g of files.filter((f) => basename(f) === "GEMINI.md")) if (read(g).split("\n").some((l) => l.trim() && !l.trim().startsWith("@"))) found.push(g);
  const ignored = ignoredSet(found);
  for (const f of found) add("warn", "directives", f, `agent instructions outside the AGENTS.md waterfall${ignored.has(f) ? " (git-ignored, but its tool still loads it)" : ""}: move live rules into the nearest AGENTS.md, then delete it`);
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

// Every backticked token in an AGENTS.md that reads as a file or folder path.
const PATH_EXT = /\.(ts|tsx|js|mjs|cjs|svelte|rs|md|json|jsonc|css|toml|ya?ml|py|sh|html|sql|txt|lock)$/;
function* namedPaths(text) {
  for (const [, raw] of stripFences(text).matchAll(/`([^`\n]+)`/g)) {
    const p = raw.replace(/(:\d+(-\d+)?|#L\d+.*)$/, "").replace(/\/$/, "");
    if (!p || /[\s*<>{}$|,…[\]=]/.test(p) || /^[@#/-]|:\/\/|\b(X\.Y\.Z|NN)\b|^(text|application|image|audio|video)\//.test(p)) continue;
    if (!(p.includes("/") || PATH_EXT.test(p)) || /^\.\w+$/.test(p) || !p.split("/").every((s) => /^[\w.@-]+$/.test(s))) continue;
    yield p;
  }
}

// The templates a repo fills in place; _templates/ holds starters that keep their blanks.
const TEMPLATE_DIR = join(HERE, "../assets/templates");
const FILLED = new Map(readdirSync(TEMPLATE_DIR, { recursive: true }).map((f) => posix(String(f)))
  .filter((f) => f.endsWith(".md") && !f.includes("_templates/"))
  .map((f) => [f, readFileSync(join(TEMPLATE_DIR, f), "utf8")]));
const TEMPLATE_PATHS = new Map([...FILLED].filter(([f]) => f.startsWith("developer-docs/")).map(([f, text]) => [f, new Set(namedPaths(text))]));

// [placeholder] A blank with a space in it is unmistakable. A one-word blank such as {area} also needs its template neighbours, so a route's {area} never matches.
const BLANKS = new Map([...FILLED.values()].flatMap((text) => text.split("\n")).flatMap((line) =>
  [...line.matchAll(/\{[^{},][^{}]*\}/g)].filter(([b]) => !/^\{\w+(,\w+)+\}$/.test(b))
    .map((m) => [/\s/.test(m[0]) ? m[0] : line.slice(Math.max(0, m.index - 3), m.index + m[0].length + 3), m[0]])));
export const unfilledBlanks = (text) => {
  const prose = stripFences(text);
  return [...new Set([...BLANKS].filter(([shape]) => prose.includes(shape)).map(([, blank]) => blank))];
};
function checkPlaceholders(has, read, agents, add) {
  const files = [...agents.filter((a) => !a.includes("_templates/")), "MANIFESTO.md", "developer-docs/map/_meta/schema.md"].filter(has);
  for (const f of files) {
    const left = unfilledBlanks(read(f));
    if (left.length) add("error", "placeholder", f, `${left.length} template blank(s) unfilled, e.g. ${left[0].slice(0, 60)}: fill each one, or delete its line when nothing fits`);
  }
}

// [manifesto] the vision is committed at the root and loaded; repos aligned before that keep it in developer-docs/ until they are realigned
const OLD_MANIFESTO = "developer-docs/MANIFESTO.md";
function checkManifesto(has, read, ignoredSet, add) {
  const names = (f, text) => has(f) && read(f).includes(text);
  if (!has("MANIFESTO.md")) {
    // A clone has no developer-docs/, so the root files say which layout the repo uses.
    if (has(OLD_MANIFESTO) || ["AGENTS.md", "CLAUDE.md"].some((f) => names(f, OLD_MANIFESTO))) add("warn", "manifesto", OLD_MANIFESTO, "still in developer-docs/: move the vision to a committed root MANIFESTO.md (tori-repo convention 10; the move can publish it)");
    else add("error", "manifesto", "MANIFESTO.md", "missing: the root MANIFESTO.md holds the app's core vision");
    return;
  }
  if (ignoredSet(["MANIFESTO.md"]).size) add("error", "manifesto", "MANIFESTO.md", "git-ignored: commit it, or a clone and a cloud agent never see it");
  if (!has("CLAUDE.md") || !/^@(\.\/)?MANIFESTO\.md\s*$/m.test(read("CLAUDE.md"))) add("warn", "manifesto", "CLAUDE.md", "does not import @MANIFESTO.md, so Claude Code never loads the vision");
  if (has(OLD_MANIFESTO)) add("warn", "manifesto", OLD_MANIFESTO, "a second manifesto beside the root one: keep it only as developer-docs/archive/MANIFESTO.md");
}

// Repos aligned before developer-docs/ was committed ignore all of it. Until they are realigned their root keeps the earlier wording.
const EARLIER_WORDING = [
  ["because not every agent loads them all.", "because only Claude Code loads them all."],
  ["- **Pointers:** each `AGENTS.md` has a `CLAUDE.md` holding `@AGENTS.md`; below the root, also a `.agents/rules/` file.", "- **Pointers:** each `AGENTS.md` has a `CLAUDE.md` beside it holding `@AGENTS.md`."],
  ["- **Docs:** `developer-docs/` is committed except plans and logs (`updates/`, `archive/`, `trails/`): open by path, never link.", "- **Private docs:** `developer-docs/` is git-ignored, so search skips it: open `developer-docs/AGENTS.md` by path. Cite its files in backticks, never as links."],
];
const earlier = (body) => EARLIER_WORDING.reduce((text, [now, before]) => text.replace(now, () => before), body);

// [dev-docs] [dev-docs-link] developer-docs/ is committed; plans, shipped plans and run logs never are
const isPrivateDoc = (rel) => /^developer-docs\/(updates\/(?!(AGENTS|CLAUDE)\.md$)|archive\/(?!\.gitkeep$)|trails\/)/.test(rel);
const PRIVATE_PROBES = ["developer-docs/updates/0.0.0.md", "developer-docs/archive/0.0.0/0.0.0.md", "developer-docs/trails/0.0.0.tsv"];
function checkDocPrivacy({ earlierLayout, files, tracked, read, ignoredSet, add }) {
  for (const f of tracked.filter(isPrivateDoc)) add("error", "dev-docs", f, "a private plan or run log is tracked by git: git rm --cached it, and tell the user if it was already pushed");
  if (earlierLayout) {
    add("warn", "dev-docs", ".gitignore", "all of developer-docs/ is git-ignored, so a clone or a worktree has no contracts: ignore only plans and run logs (tori-repo convention 10; it can publish private text)", "Minor");
    for (const f of tracked.filter((f) => f.endsWith(".md") && !f.startsWith("developer-docs/"))) if (/\]\((?!.*assets\/templates\/developer-docs\/)[^)]*developer-docs\//.test(read(f))) add("error", "dev-docs-link", f, "links into developer-docs/; name the path in backticks instead");
    return;
  }
  const ignored = ignoredSet(PRIVATE_PROBES);
  for (const p of PRIVATE_PROBES) if (!ignored.has(p)) add("error", "dev-docs", ".gitignore", `git would commit ${dirname(p).replace(/\/0\.0\.0$/, "")}/: copy the lines from the tori-repo .gitignore template`);
  for (const f of ignoredSet(files.filter((f) => f.startsWith("developer-docs/") && f.endsWith(".md") && !isPrivateDoc(f)))) add("error", "dev-docs", f, "git-ignored, so a clone never gets it: only plans and run logs stay private");
  for (const f of tracked.filter((f) => f.endsWith(".md"))) {
    const target = [...stripFences(read(f)).matchAll(/\]\(([^)#\s]+)/g)].map(([, t]) => posix(join(dirname(f), t))).find(isPrivateDoc);
    if (target) add("error", "dev-docs-link", f, `links to ${target}, which git ignores: name the path in backticks instead`);
  }
}

// [rule-pointer] Antigravity loads a nested AGENTS.md only through a glob rule that includes it
function checkRulePointers({ earlierLayout, root, ruleDirs, has, read, ignoredSet, add }) {
  const report = (where, msg) => add("warn", "rule-pointer", where, msg, earlierLayout ? "Minor" : "Major");
  const rules = ruleDirs.map((dir) => ({ ...ruleFor(dir), agents: `${dir}/AGENTS.md` }));
  const ignored = ignoredSet(rules.map((r) => r.path));
  for (const { path, text, agents } of rules) {
    if (!has(path) || read(path) !== text) report(agents, `Antigravity never loads it from the root: ${path} is ${has(path) ? "out of date" : "missing"}, run tori-repo scripts/antigravity.mjs`);
    else if (Buffer.byteLength(text + read(agents)) > RULE_MAX_BYTES) report(agents, `over ${RULE_MAX_BYTES} bytes with its rule, so Antigravity cuts the end off: split it downward`);
    if (ignored.has(path)) report(path, "git-ignored, so a clone never gets it");
  }
  const known = new Set(rules.map((r) => r.path));
  for (const path of has(RULES_DIR) ? readdirSync(join(root, RULES_DIR)).filter((f) => f.endsWith(".md")).map((f) => `${RULES_DIR}/${f}`) : []) {
    if (!known.has(path)) report(path, isPointer(read(path)) ? "points at a folder with no AGENTS.md: delete it" : "holds its own instructions: move them into the nearest AGENTS.md, then delete it");
  }
}

// [contract] a workflow folder's AGENTS.md is its ICM contract; links.py resolves paths only under a real "## Inputs"
const CONTRACT = ["Inputs", "Process", "Outputs", "Check"];
function checkContracts(has, read, add) {
  for (const dir of ["updates", "design", "map"].map((d) => `developer-docs/${d}`).filter(has)) {
    const file = `${dir}/AGENTS.md`;
    if (!has(file)) { add("warn", "contract", dir, "no AGENTS.md: a workflow folder states its contract in one"); continue; }
    const mine = sections(stripFences(read(file)));
    const missing = CONTRACT.filter((h) => !mine.get(h)).map((h) => `## ${h}`);
    if (mine.get("Inputs") && !/^\W*Skip:/m.test(mine.get("Inputs"))) missing.push("a `Skip:` line under ## Inputs");
    if (missing.length) add("warn", "contract", file, `missing or empty: ${missing.join(", ")} (copy the shape from the tori-repo template)`);
  }
}

// [doc-links] [map] the Python checks run here, so no caller can forget one; a check that cannot run is a finding, never a pass
function checkDocScripts(root, has, files, add) {
  if (!has("developer-docs")) return;
  const run = (id, script, args, lineRe) => {
    const r = spawnSync("python3", ["-I", join(HERE, script), ...args], { cwd: HERE, encoding: "utf8" }); // never the scanned repo: it could plant a python3
    if (r.status === 0) return;
    const hits = (r.stdout ?? "").replaceAll(`${posix(root)}/`, "").split("\n").filter((l) => lineRe.test(l));
    if (hits.length) add("warn", id, "developer-docs", `${hits.length} from ${script}: ${hits.slice(0, 5).join("; ")}${hits.length > 5 ? "; … (run it for all)" : ""}`);
    if (!hits.length) add("warn", id, "developer-docs", `${script} did not run: ${r.error?.message ?? (r.stderr ?? "").trim().split("\n").pop()}`);
  };
  run("doc-links", "links.py", [join(root, "developer-docs"), "--skip", "archive"], /^.+\.md: /);
  if (!has("developer-docs/map")) return;
  run("map", "stale.py", ["--check", "--map", join(root, "developer-docs/map"), "--repo", root], /^stale: /);
  const shelves = new Set(files.filter((f) => /^developer-docs\/map\/(objects|processes)\/(.*\/)?[^_/][^/]*\.md$/.test(f)).map((f) => posix(dirname(f))));
  if (shelves.size) run("map", "index.py", ["--check", ...[...shelves].map((d) => join(root, d))], /^drift: /);
}

export function scan(rootArg, { ci = process.env.CI === "true" } = {}) {
  const root = resolve(rootArg);
  const findings = [];
  const add = (level, id, where, msg, severity = severityOf(id, msg, level)) => findings.push({ level, severity, id, where, msg });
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
  const earlierLayout = ignoredSet(["developer-docs/AGENTS.md"]).size > 0;
  const ruleDirs = agents.map(dirOf).filter((d) => d !== "." && !d.includes("_templates") && !(earlierLayout && d.startsWith("developer-docs")));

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
    // [where-to-go] a parent names each child's folder; [area-intro] an area opens with a paragraph before its first ##
    const where = sections(text).get("Where to go") ?? "";
    for (const child of agents) {
      const [from, to] = [dirOf(a), dirOf(child)];
      const under = (x, y) => y !== x && (x === "." ? y !== "." : y.startsWith(`${x}/`));
      if (!under(from, to) || agents.some((o) => under(from, dirOf(o)) && under(dirOf(o), to))) continue;
      const rel = from === "." ? to : to.slice(from.length + 1);
      if (!where.includes(rel)) add("warn", "where-to-go", a, `"Where to go" does not name its child folder ${rel}/`);
    }
    if (d >= 1 && !text.split(/^## /m)[0].split("\n").slice(1).some((l) => l.trim() && !l.startsWith("#"))) add("warn", "area-intro", a, "an area opens with one paragraph before its first ##: what it owns, what it never does, and why");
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
      const a = mine.get(head).split("\n"), b = (earlierLayout ? earlier(body) : body).split("\n");
      const i = b.findIndex((l, k) => l !== a[k]);
      if (i >= 0 || a.length !== b.length) add("error", "shared", "AGENTS.md", `"## ${head}" differs from the template at its line ${i >= 0 ? i + 1 : b.length + 1}: "${(a[i >= 0 ? i : b.length] ?? "").slice(0, 70)}"`);
    }
    // [root-sections] the placeholder sections too; [principles] at most five
    for (const head of sections(TEMPLATE).keys()) if (!mine.has(head) && !SHARED.some(([h]) => h === head)) add("error", "root-sections", "AGENTS.md", `missing section "## ${head}" (copy its heading from the tori-repo template)`);
    const principles = (mine.get("Principles") ?? "").split("\n").filter((l) => /^\s*(-|\*|\d+\.)\s/.test(l)).length;
    if (principles > 5) add("warn", "principles", "AGENTS.md", `${principles} principles (≤ 5): the rest are gotchas, or area rules`);
  } else add("error", "root", ".", "no root AGENTS.md");

  // [legacy] every instruction file a cold agent loads
  for (const f of [...agents, ...named("CLAUDE.md")]) for (const msg of legacyIssues(read(f))) add("warn", "legacy", f, msg);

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
  const ciNoDevDocs = ci && earlierLayout && !has("developer-docs");
  const tracked = git(["ls-files"]).split("\n").filter((f) => f && has(f));
  if (has("developer-docs") || earlierLayout) checkDocPrivacy({ earlierLayout, files, tracked, read, ignoredSet, add });
  if (!has("developer-docs")) {
    if (!ciNoDevDocs) add("error", "dev-docs", ".", "no developer-docs/");
  } else {
    for (const req of ["AGENTS.md", "updates", "archive"]) if (!has(`developer-docs/${req}`)) add("error", "dev-docs", `developer-docs/${req}`, "missing");
    for (const t of files.filter((f) => f.startsWith("developer-docs/") && basename(f) === "TEMPLATE.md" && !frozen(f))) add("warn", "dev-docs", t, "blank starters live in developer-docs/_templates/");
  }
  if (has("docs")) add(ignoredSet(["docs/"]).size ? "error" : "warn", "stray-docs", "docs/", "docs live only in developer-docs/");
  const areaRoots = new Set(agents.map(dirOf));
  const strays = files.filter((f) => f.endsWith(".md") && f !== "MANIFESTO.md" && !f.startsWith("developer-docs/") && !ALLOWED_MD.has(basename(f)) && (areaRoots.has(dirOf(f)) || /(^|\/)docs\//.test(f)));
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
    for (const issue of planUnready(read(f))) add("error", "plans", f, issue);
  }

  // [changelog] each bullet under [Unreleased] is one short line (root AGENTS.md)
  if (has("CHANGELOG.md")) {
    const unreleased = read("CHANGELOG.md").split(/^## /m).find((s) => s.startsWith("[Unreleased]")) ?? "";
    for (const line of unreleased.split("\n")) if (line.startsWith("- ") && line.length > 120) add("error", "changelog", "CHANGELOG.md", `a bullet is ${line.length} chars (≤ 120): "${line.slice(0, 50)}…"`);
  }

  checkLintPlugin(root, has, read, files, add);
  checkPlaywright(has, read, files, ignoredSet, add);
  if (!earlierLayout) checkWorktrees(has, read, add);

  // [stale-path]
  const known = new Set();
  for (const p of [...files, ...dirs]) for (const q of [p, p.replace(/\.[^./]+$/, "")]) { const s = q.split("/"); for (let i = 0; i < s.length; i++) known.add(s.slice(i).join("/")); }
  for (const a of agents) {
    const missing = new Set();
    for (const p of namedPaths(read(a))) {
      // A path the developer-docs templates name may be optional (design/, map/); their own checks cover the required ones.
      if ((ciNoDevDocs && p.startsWith("developer-docs/")) || TEMPLATE_PATHS.get(a)?.has(p)) continue;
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
  for (const o of (lintCfg && json(lintCfg)?.overrides) || []) {
    const blanket = (o.files ?? []).filter((g) => BLANKET.has(g));
    const off = Object.entries(o.rules ?? {}).filter(([k, v]) => GOD_RULES.has(k.replace(/^eslint\//, "")) && ["off", 0].includes([v].flat()[0])).map(([k]) => k);
    if (blanket.length && off.length) add("error", "gates", lintCfg, `override turns off ${off.join(", ")} for ${blanket.join(", ")}: list the files, never a blanket glob`);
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
  checkHookConfig(root, has, git, add);
  checkArchitectureBoundaries(has, read, files, dirs, add);
  checkDeny(has, read, files, add);
  checkDirectives(root, has, read, files, ignoredSet, add);
  checkWireframeKit(root, has, read, files, add);
  checkContracts(has, read, add);
  checkRulePointers({ earlierLayout, root, ruleDirs, has, read, ignoredSet, add });
  checkManifesto(has, read, ignoredSet, add);
  checkPlaceholders(has, read, agents, add);
  checkDocScripts(root, has, files, add);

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
      if (isLink || !has(`${p}/SKILL.md`)) continue;
      for (const msg of legacyIssues(read(`${p}/SKILL.md`))) add("warn", "legacy", `${p}/SKILL.md`, msg);
      for (const msg of skillFileIssues(abs)) add("warn", "skill-files", p, msg);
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
  const waterfall = agents.map(dirOf).sort();
  return { root, findings, waterfall, workspace, ruleDirs };
}

const MAX_MINOR = 5; // printed per check; Blockers and Majors always print in full
if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), asJson = args.includes("--json"), ciMode = args.includes("--ci") || process.env.CI === "true";
  const failIdx = args.indexOf("--fail-on");
  const failOn = args.includes("--strict") ? "warn" : (failIdx >= 0 ? args[failIdx + 1] ?? "" : "error");
  if (!["error", "major", "warn"].includes(failOn)) {
    console.error(`--fail-on must be error, major or warn, got "${failOn}"`);
    process.exit(1);
  }
  const unknown = args.find((a) => a.startsWith("--") && !["--json", "--ci", "--strict", "--fail-on"].includes(a));
  if (unknown) {
    console.error(`unknown flag ${unknown}\nusage: node scan.mjs [--json] [--strict | --fail-on error|major|warn] [repo ...]`);
    process.exit(1);
  }
  const flagValues = new Set(failIdx >= 0 ? [failIdx + 1] : []);
  const roots = args.filter((a, i) => !a.startsWith("--") && !flagValues.has(i)), absent = roots.find((r) => !existsSync(r));
  if (absent !== undefined) {
    console.error(`no such folder: ${absent}`);
    process.exit(1);
  }
  const results = (roots.length ? roots : ["."]).map((r) => scan(r, { ci: ciMode }));
  const fails = (f) => (failOn === "warn" ? true : failOn === "major" ? f.level === "error" || f.severity === "Blocker" || f.severity === "Major" : f.level === "error");
  const failedCount = results.reduce((n, r) => n + r.findings.filter(fails).length, 0);
  if (asJson) console.log(JSON.stringify(results, null, 2));
  else for (const { root, findings, waterfall, workspace } of results) {
    const e = findings.filter((f) => f.level === "error").length;
    console.log(`\n== ${basename(root)}  (${root})`);
    console.log(`waterfall (${waterfall.length} AGENTS.md): ${waterfall.join(", ") || "none"}`);
    console.log(`workspace (${workspace.length} packages): ${workspace.join(", ") || "none: single-app repo, areas are its stack folders"}`);
    const minor = new Map();
    for (const f of findings.sort((a, b) => (a.level === b.level ? a.id.localeCompare(b.id) : a.level === "error" ? -1 : 1))) {
      if (f.severity === "Minor") minor.set(f.id, (minor.get(f.id) ?? 0) + 1);
      if (minor.get(f.id) > MAX_MINOR && f.severity === "Minor") continue;
      console.log(`${f.level === "error" ? "ERROR" : "warn "}  ${f.severity.padEnd(7)} ${f.id.padEnd(15)} ${f.where}: ${f.msg}`);
    }
    for (const [id, n] of minor) if (n > MAX_MINOR) console.log(`... ${n - MAX_MINOR} more Minor ${id} (use --json for all)`);
    console.log(`-- ${basename(root)}: ${e} error(s), ${findings.length - e} warning(s)`);
  }
  process.exit(failedCount ? 2 : 0);
}
