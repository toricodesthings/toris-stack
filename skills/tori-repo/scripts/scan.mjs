// Tori Repo scan: every repo convention a script can check (references/conventions.md, ids in brackets there).
// usage: node scan.mjs [repo ...]   (default: .)   exit 1 when any error is found
// Evidence, not verdicts: confirm each flag in the file before it becomes a finding.
import { execFileSync } from "node:child_process";
import { existsSync, lstatSync, readFileSync, readdirSync, readlinkSync, realpathSync } from "node:fs";
import { basename, dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const TEMPLATE = readFileSync(join(HERE, "../assets/templates/AGENTS.root.md"), "utf8");
const SKIP = new Set(["node_modules", ".git", "target", "dist", "build", ".turbo", ".wrangler", ".svelte-kit", ".tanstack", ".output", "coverage", "output", "graphify-out", ".playwright-mcp", ".vscode", ".github", ".codacy", "pkg"]);
const BUDGET = { root: 900, area: 1200, sub: 500, line: 400 };
const ALLOWED_MD = new Set(["AGENTS.md", "CLAUDE.md", "GEMINI.md", "README.md", "CHANGELOG.md", "LICENSE.md", "NOTICE.md", "THIRD_PARTY_NOTICES.md", "SECURITY.md", "CONTRIBUTING.md", "CODE_OF_CONDUCT.md"]);
const TEST_FILE = /\.(test|spec)\.[cm]?[jt]sx?$/;
const KINDS = new Set(["unit", "integration"]);
const FLOWS = new Set(["e2e", "evals", "fixtures", "support", "__snapshots__"]);
const LOOSE_HELPERS = new Set(["helpers", "utils", "setup"]);

const posix = (p) => p.split(sep).join("/");
const loose = (k) => k.toLowerCase().replace(/[-_]/g, ""); // add-task-input.test.tsx mirrors AddTaskInput.tsx
const sections = (text) => {
  const out = new Map();
  for (const part of text.split(/^(?=## )/m).slice(1)) {
    const nl = part.indexOf("\n");
    out.set(part.slice(3, nl).trim(), part.slice(nl + 1).replace(/[ \t]+$/gm, "").trim());
  }
  return out;
};
const SHARED = [...sections(TEMPLATE)].filter(([, body]) => !body.includes("{"));

function scan(rootArg) {
  const root = resolve(rootArg);
  const findings = [];
  const add = (level, id, where, msg) => findings.push({ level, id, where, msg });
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
      if (SKIP.has(ent.name)) continue;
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
    let n = 0;
    for (let d = dirOf(a); d !== "."; d = posix(dirname(d))) if (has(`${d}/AGENTS.md`)) n++;
    return n; // 0 = root, 1 = area, 2+ = sub-folder
  };
  for (const a of agents) {
    const text = read(a), d = a === "AGENTS.md" ? 0 : depth(a);
    if (!/^# /.test(text.trimStart())) add("warn", "heading", a, "first line should be `# <path> — <its job>`");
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
  } else add("error", "pointer", ".", "no root AGENTS.md");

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

  // [stale-path]
  const known = new Set();
  for (const p of [...files, ...dirs]) for (const q of [p, p.replace(/\.[^./]+$/, "")]) { const s = q.split("/"); for (let i = 0; i < s.length; i++) known.add(s.slice(i).join("/")); }
  const EXT = /\.(ts|tsx|js|mjs|cjs|svelte|rs|md|json|jsonc|css|toml|ya?ml|py|sh|html|sql|txt|lock)$/;
  for (const a of agents) {
    const missing = new Set();
    for (const [, raw] of read(a).matchAll(/`([^`\n]+)`/g)) {
      const p = raw.replace(/(:\d+(-\d+)?|#L\d+.*)$/, "").replace(/\/$/, "");
      if (!p || /[\s*<>{}$|,…[\]=]/.test(p) || /^[@#/-]|:\/\/|\b(X\.Y\.Z|NN)\b|^(text|application|image|audio|video)\//.test(p)) continue;
      if (!(p.includes("/") || EXT.test(p)) || /^\.\w+$/.test(p) || !p.split("/").every((s) => /^[\w.@-]+$/.test(s))) continue;
      if (existsSync(resolve(root, dirOf(a), p)) || existsSync(resolve(root, p)) || known.has(p.replace(/^(\.\.?\/)+/, ""))) continue;
      missing.add(p);
    }
    for (const p of missing) add("warn", "stale-path", a, `\`${p}\` matches no file or folder`);
  }

  // [area]
  if (has("pnpm-workspace.yaml")) {
    const block = read("pnpm-workspace.yaml").split(/^packages:\s*$/m)[1]?.split(/^\S/m)[0] ?? "";
    for (const [, glob] of block.matchAll(/^\s*-\s*["']?([^"'#\s]+)["']?/gm)) {
      const pkgs = glob.endsWith("/*") ? (has(glob.slice(0, -2)) ? readdirSync(join(root, glob.slice(0, -2)), { withFileTypes: true }).filter((e) => e.isDirectory() && !e.name.startsWith(".")).map((e) => `${glob.slice(0, -2)}/${e.name}`) : []) : [glob];
      for (const p of pkgs) if (!has(`${p}/AGENTS.md`) && (dirname(p) === "." || !has(`${posix(dirname(p))}/AGENTS.md`))) add("warn", "area", p, "workspace package with no AGENTS.md (itself or its group folder)");
    }
  }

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
  if (has("pyproject.toml") && !/^\[tool\.ruff/m.test(read("pyproject.toml")) && !has("ruff.toml")) add("error", "gates", "pyproject.toml", "no ruff config: every repo has a linter and formatter");
  // [gates] no god functions: complexity ≤ 10, params ≤ 7, both set to error
  const lintCfg = [".oxlintrc.json", ".oxlintrc.jsonc"].find(has);
  if (has("package.json") && !lintCfg) add("error", "gates", ".oxlintrc.json", "no oxlint config at the root");
  else if (has("package.json")) for (const [name, limit] of [["complexity", 10], ["max-params", 7]]) {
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

  // [skills]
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
    const links = [];
    for (const name of list(agentsDir)) {
      const p = `${agentsDir}/${name}`, abs = join(root, p), isLink = lstatSync(abs).isSymbolicLink();
      const target = isLink ? resolve(dirname(abs), readlinkSync(abs)) : abs;
      if (isLink && !target.startsWith(root + sep)) {
        links.push(p);
        if (has(`${claudeDir}/${name}`) && pluginRoot(target)) add("error", "skills", wholeFolder ? claudeDir : `${claudeDir}/${name}`, wholeFolder ? `links the whole ${agentsDir}, so plugin skill ${name} loads twice; link each skill instead` : "plugin skill also listed for Claude: it loads twice; delete this entry");
      } else if (!has(`${claudeDir}/${name}`)) add("error", "skills", p, `no ${claudeDir}/${name} symlink`);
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
  return { root, findings };
}

const roots = process.argv.slice(2).filter((a) => !a.startsWith("--"));
let errors = 0;
for (const r of roots.length ? roots : ["."]) {
  const { root, findings } = scan(r);
  const e = findings.filter((f) => f.level === "error").length;
  errors += e;
  console.log(`\n== ${basename(root)}  (${root})`);
  for (const f of findings.sort((a, b) => (a.level === b.level ? a.id.localeCompare(b.id) : a.level === "error" ? -1 : 1)))
    console.log(`${f.level === "error" ? "ERROR" : "warn "}  ${f.id.padEnd(19)} ${f.where}: ${f.msg}`);
  console.log(`-- ${basename(root)}: ${e} error(s), ${findings.length - e} warning(s)`);
}
process.exit(errors ? 1 : 0);
