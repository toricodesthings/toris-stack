// Mirrors scripts/scan.mjs (convention 7). Run: node --test skills/tori-repo/tests/
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { RULE_MAX_BYTES, writeRules } from "../../scripts/antigravity.mjs";
import { SEVERITY, checkSkillDir, legacyIssues, planUnready, scan, skillFileIssues, unfilledBlanks } from "../../scripts/scan.mjs";

const SKILL = join(dirname(fileURLToPath(import.meta.url)), "../..");
const TEMPLATES = join(SKILL, "assets/templates");
const words = (n) => Array.from({ length: n / 10 }, () => "word word word word word word word word word word").join("\n");

// What setup does to a template: drop a list item or row whose blank has no answer, fill the rest.
const FILL_IN = ["AGENTS.md", "MANIFESTO.md", ...["", "updates/", "design/", "map/"].map((d) => `developer-docs/${d}AGENTS.md`), "developer-docs/map/_meta/schema.md"];
const fill = (text) => text.split("\n").filter((l) => !(/^[-|]/.test(l) && unfilledBlanks(l).length))
  .map((l) => unfilledBlanks(l).reduce((line, blank) => line.replace(blank, "Demo"), l)).join("\n");

// A repo that passes every scan check, built from the templates; `files` overrides or adds paths (null deletes).
function repo(files = {}) {
  const dir = mkdtempSync(join(tmpdir(), "tori-repo-"));
  cpSync(join(TEMPLATES, "developer-docs"), join(dir, "developer-docs"), { recursive: true });
  cpSync(join(TEMPLATES, "AGENTS.root.md"), join(dir, "AGENTS.md"));
  for (const f of ["CLAUDE.md", "MANIFESTO.md", ".gitignore"]) cpSync(join(TEMPLATES, f), join(dir, f));
  for (const f of FILL_IN) writeFileSync(join(dir, f), fill(readFileSync(join(dir, f), "utf8")));
  writeFileSync(join(dir, "README.md"), "# Demo\n");
  writeFileSync(join(dir, "CHANGELOG.md"), "# Changelog\n\n## [Unreleased]\n");
  cpSync(join(TEMPLATES, ".claude"), join(dir, ".claude"), { recursive: true });
  for (const f of ["t3.json", "tools/link-plans.mjs"]) cpSync(join(TEMPLATES, f), join(dir, f));
  writeFileSync(join(dir, ".jscpd.json"), '{"threshold":0.7}\n');
  execFileSync("git", ["init", "-q", dir]);
  for (const [rel, text] of Object.entries(files)) {
    const abs = join(dir, rel);
    if (text === null) { execFileSync("rm", ["-rf", abs]); continue; }
    mkdirSync(dirname(abs), { recursive: true });
    writeFileSync(abs, text);
  }
  writeRules(dir, scan(dir).ruleDirs);
  return dir;
}
const ids = (dir) => scan(dir).findings.map((f) => f.id);
const area = (name) => `# ${name} — a job\n\nWhat it is.\n`;

test("a repo set up from the templates passes --fail-on major, with or without the optional folders", () => {
  const optional = { design: { "developer-docs/design": null }, map: { "developer-docs/map": null } };
  for (const files of [{ ...optional.design, ...optional.map }, optional.design, optional.map, {}]) {
    assert.deepEqual(scan(repo(files)).findings.filter((f) => f.severity !== "Minor"), []);
  }
});

test("stale-path still flags what a developer-docs template does not name", () => {
  const dir = repo();
  const file = join(dir, "developer-docs/AGENTS.md");
  writeFileSync(file, `${readFileSync(file, "utf8")}\nSee \`gone/notes.md\`.\n`);
  assert.deepEqual(find(dir, "stale-path").map((f) => f.msg), ["`gone/notes.md` matches no file or folder"]);
});

test("placeholder: a template blank fails the scan; a repo's own braces do not", () => {
  const raw = (f) => readFileSync(join(TEMPLATES, f), "utf8");
  const area1 = { "apps/a/AGENTS.md": raw("AGENTS.area.md"), "apps/a/CLAUDE.md": "@AGENTS.md\n" };
  const got = find(repo({ "AGENTS.md": raw("AGENTS.root.md"), "MANIFESTO.md": raw("MANIFESTO.md"), ...area1 }), "placeholder");
  assert.deepEqual(got.map((f) => [f.where, f.level, f.severity]).sort(), ["AGENTS.md", "MANIFESTO.md", "apps/a/AGENTS.md"].map((f) => [f, "error", "Major"]));
  assert.deepEqual(unfilledBlanks("| API | `{area}/AGENTS.md` |"), ["{area}"]);
  const own = "Call `/users/{id}/{Name}`, /v1/{area}/{port} or `src/{tasks,ai/tools}/AGENTS.md`; return `{ data }` and `{ changed, undo }`.\n```\n# {Name} — repo rules\n```\n";
  assert.deepEqual(unfilledBlanks(own), []);
  assert.deepEqual(find(repo({ "developer-docs/_templates/AGENTS.md": raw("AGENTS.area.md") }), "placeholder"), []);
});

test("manifesto: committed at the root and imported; the old place stays Minor until realigned", () => {
  const seen = (files, opts) => scan(repo(files), opts).findings.filter((f) => f.id === "manifesto").map((f) => `${f.severity} ${f.where}`);
  const old = { "MANIFESTO.md": null, "CLAUDE.md": "@AGENTS.md\n@developer-docs/MANIFESTO.md\n", "developer-docs/MANIFESTO.md": "# Manifesto\n" };
  assert.deepEqual(seen({}), []);
  assert.deepEqual(seen({ "MANIFESTO.md": null }), ["Blocker MANIFESTO.md"]);
  assert.deepEqual(seen(old), ["Minor developer-docs/MANIFESTO.md"]);
  assert.deepEqual(seen({ ...old, "developer-docs": null, ".gitignore": "/developer-docs/\n" }, { ci: true }), ["Minor developer-docs/MANIFESTO.md"]);
  assert.deepEqual(seen({ "developer-docs/MANIFESTO.md": "# Manifesto\n" }), ["Major developer-docs/MANIFESTO.md"]);
  assert.deepEqual(seen({ "developer-docs/archive/MANIFESTO.md": "# Manifesto\n" }), []);
  assert.deepEqual(seen({ "CLAUDE.md": "@AGENTS.md\n" }), ["Major CLAUDE.md"]);
  assert.deepEqual(seen({ ".gitignore": "MANIFESTO.md\n" }), ["Blocker MANIFESTO.md"]);
});

const track = (dir, ...paths) => execFileSync("git", ["-C", dir, "add", ...paths]);
const said = (dir, id) => find(dir, id).map((f) => `${f.severity} ${f.where}: ${f.msg}`);

test("dev-docs: git commits every contract and no plan, shipped plan or run log", () => {
  const plans = ["updates/9.0.0.md", "archive/1.0.0/1.0.0.md", "trails/run.tsv"].map((f) => `developer-docs/${f}`);
  const dir = repo(Object.fromEntries(plans.map((f) => [f, "---\nstatus: shipped 2026-01-01\n---\n"])));
  track(dir, "-A");
  const staged = execFileSync("git", ["-C", dir, "ls-files"], { encoding: "utf8" }).split("\n");
  for (const f of ["AGENTS.md", "updates/AGENTS.md", "updates/CLAUDE.md", "archive/.gitkeep", "design/AGENTS.md", "map/AGENTS.md", "_templates/update.md"]) assert.ok(staged.includes(`developer-docs/${f}`), f);
  assert.deepEqual(staged.filter((f) => plans.includes(f)), []);
  assert.deepEqual(said(dir, "dev-docs"), []);
  track(dir, "-f", ...plans);
  assert.deepEqual(find(dir, "dev-docs").map((f) => [f.severity, f.where]).sort(), plans.map((f) => ["Blocker", f]).sort());
});

test("dev-docs: a .gitignore that would commit plans, or hides a contract, is a Blocker", () => {
  const open = said(repo({ ".gitignore": "" }), "dev-docs");
  assert.equal(open.length, 3);
  assert.ok(open.every((m) => /^Blocker \.gitignore: git would commit/.test(m)));
  const lines = readFileSync(join(TEMPLATES, ".gitignore"), "utf8");
  assert.match(said(repo({ ".gitignore": `${lines}/developer-docs/design/\n` }), "dev-docs").join(), /^Blocker developer-docs\/design\/AGENTS\.md: git-ignored/);
});

test("dev-docs-link: a committed file may link to a contract, never to a private plan", () => {
  const link = (to) => { const dir = repo({ "developer-docs/design/notes.md": `[x](${to})\n`, "developer-docs/updates/9.0.0.md": "x\n" }); track(dir, "-A"); return find(dir, "dev-docs-link").length; };
  assert.equal(link("../updates/AGENTS.md"), 0);
  assert.equal(link("../updates/9.0.0.md"), 1);
});

test("stray-docs: a design contract is allowed at the repo root and at an app root; a plan beside it is not", () => {
  const app = { "apps/web/AGENTS.md": area("Web"), "apps/web/CLAUDE.md": "@AGENTS.md\n", "apps/web/PLAN.md": "# Plan\n" };
  const contracts = { "design-contract.md": "# Design contract\n", "apps/web/design-contract.md": "# Design contract\n" };
  assert.deepEqual(find(repo({ ...app, ...contracts }), "stray-docs").map((f) => f.where), ["apps/web/PLAN.md"]);
});

test("a repo aligned before developer-docs/ was committed gets only Minor findings, in a checkout and in a CI clone", () => {
  const files = { ".gitignore": "/developer-docs/\n", "apps/a/AGENTS.md": area("apps/a"), "apps/a/CLAUDE.md": "@AGENTS.md\n", ".agents": null };
  const dir = repo(files), root = join(dir, "AGENTS.md");
  execFileSync("rm", ["-rf", join(dir, ".agents")]);
  assert.ok(find(dir, "shared").length, "the new wording is wrong for the earlier layout");
  const before = readFileSync(root, "utf8").replace("because not every agent loads them all.", "because only Claude Code loads them all.")
    .replace(/- \*\*Pointers:.*/, "- **Pointers:** each `AGENTS.md` has a `CLAUDE.md` beside it holding `@AGENTS.md`.")
    .replace(/- \*\*Docs:.*/, "- **Private docs:** `developer-docs/` is git-ignored, so search skips it: open `developer-docs/AGENTS.md` by path. Cite its files in backticks, never as links.");
  writeFileSync(root, before);
  const major = (opts) => scan(dir, opts).findings.filter((f) => f.severity !== "Minor");
  assert.deepEqual(major(), []);
  assert.deepEqual([...find(dir, "dev-docs"), ...find(dir, "rule-pointer")].map((f) => f.where), [".gitignore", "apps/a/AGENTS.md"]);
  execFileSync("rm", ["-rf", join(dir, "developer-docs")]);
  assert.deepEqual(major({ ci: true }), []);
});

test("a new repo passes in a clone, where the plans are missing", () => {
  const dir = repo({ "developer-docs/design": null, "developer-docs/map": null, "developer-docs/updates/9.0.0.md": null });
  track(dir, "-A");
  execFileSync("git", ["-C", dir, "-c", "user.name=t", "-c", "user.email=t@t", "commit", "-qm", "init"]);
  const clone = mkdtempSync(join(tmpdir(), "tori-clone-"));
  execFileSync("git", ["clone", "-q", dir, clone]);
  for (const ci of [true, false]) assert.deepEqual(scan(clone, { ci }).findings.filter((f) => f.severity !== "Minor"), []);
});

test("rule-pointer: every nested AGENTS.md is included by a generated Antigravity rule", () => {
  const nested = { "apps/a/AGENTS.md": area("apps/a"), "apps/a/CLAUDE.md": "@AGENTS.md\n" };
  const dir = repo(nested), rule = join(dir, ".agents/rules/apps--a.md");
  assert.deepEqual(said(dir, "rule-pointer"), []);
  const text = readFileSync(rule, "utf8");
  assert.match(text, /^---\ntrigger: glob\nglobs: "apps\/a\/\*\*"\n---\n/);
  assert.equal(join(dirname(rule), text.match(/\]\((.+)\)/)[1]), join(dir, "apps/a/AGENTS.md"));
  assert.ok(existsSync(join(dir, ".agents/rules/developer-docs--updates.md")));

  unlinkSync(rule);
  assert.match(said(dir, "rule-pointer").join(), /^Major apps\/a\/AGENTS\.md: .*missing/);
  writeFileSync(rule, "Use tabs.\n");
  const bin = join(SKILL, "scripts/antigravity.mjs");
  assert.equal(spawnSync("node", [bin, dir]).status, 2);
  assert.equal(readFileSync(rule, "utf8"), "Use tabs.\n", "a hand-written rule is never overwritten");
  unlinkSync(rule);
  assert.match(spawnSync("node", [bin, dir], { encoding: "utf8" }).stdout, /wrote \.agents\/rules\/apps--a\.md/);
  assert.equal(spawnSync("node", [bin, "--nope"]).status, 1);
  assert.deepEqual(said(dir, "rule-pointer"), []);

  execFileSync("rm", ["-rf", join(dir, "apps/a")]);
  writeFileSync(join(dir, ".agents/rules/style.md"), "Use tabs.\n");
  assert.match(said(dir, "rule-pointer").join("\n"), /apps--a\.md: points at a folder with no AGENTS\.md[^]*style\.md: holds its own instructions/);

  const big = repo({ ...nested, "apps/a/AGENTS.md": `${area("apps/a")}${"x".repeat(RULE_MAX_BYTES)}` });
  assert.match(said(big, "rule-pointer").join(), /so Antigravity cuts the end off/);
  const lines = readFileSync(join(TEMPLATES, ".gitignore"), "utf8");
  assert.match(said(repo({ ...nested, ".gitignore": `${lines}/.agents/\n` }), "rule-pointer").join(), /apps--a\.md: git-ignored/);
});

test("a tracked doc deleted but not yet committed does not crash the scan", () => {
  const dir = repo({ "notes.md": "# Notes\n" });
  execFileSync("git", ["-C", dir, "add", "notes.md"]);
  unlinkSync(join(dir, "notes.md"));
  assert.doesNotThrow(() => scan(dir));
});

test("developer-docs files are areas; pkg/ is scanned; heading needs an em-dash", () => {
  const dir = repo({
    "developer-docs/updates/AGENTS.md": `# updates — plans\n\n${words(800)}\n`,
    "pkg/foo/AGENTS.md": "# pkg/foo, no dash\n",
    "pkg/foo/CLAUDE.md": "@AGENTS.md\n",
  });
  const { findings, waterfall } = scan(dir);
  assert.deepEqual(findings.filter((f) => f.id === "budget"), []);
  assert.ok(waterfall.includes("pkg/foo"));
  assert.ok(findings.some((f) => f.id === "heading" && f.where === "pkg/foo/AGENTS.md"));
});

test("no root AGENTS.md is `root`, not `pointer`", () => {
  assert.ok(ids(repo({ "AGENTS.md": null, "CLAUDE.md": null })).includes("root"));
});

test("root-sections and principles", () => {
  const dir = repo();
  const root = readFileSync(join(dir, "AGENTS.md"), "utf8");
  writeFileSync(join(dir, "AGENTS.md"), root.replace("## Gotchas", "## Traps").replace("## Principles\n", "## Principles\n\n- a\n- b\n- c\n- d\n- e\n- f"));
  const got = ids(dir);
  assert.ok(got.includes("root-sections") && got.includes("principles"));
});

test("npm-prose", () => {
  assert.ok(ids(repo({ "developer-docs/AGENTS.md": "# developer-docs — docs\n\nRun npm install.\n" })).includes("npm-prose"));
  assert.ok(!ids(repo()).includes("npm-prose"));
});

test("plans: names, status, type and version order", () => {
  const plan = (status, type) => `---\nversion: 1.0.0\nstatus: ${status}\ntype: ${type}\n---\n\n# Update 1.0.0 — x\n\n## Check\n\nRun it.\n`;
  assert.ok(!ids(repo({ "developer-docs/updates/0.1.0.md": plan("planned", "minor") })).includes("plans"));
  assert.ok(ids(repo({ "developer-docs/updates/notes.md": plan("planned", "minor") })).includes("plans"));
  assert.ok(ids(repo({ "developer-docs/updates/0.1.0.md": plan("shipped 2026-01-01", "minor") })).includes("plans"));
  assert.ok(ids(repo({ "developer-docs/updates/0.1.0.md": plan("planned", "huge") })).includes("plans"));
  const old = { "developer-docs/archive/1.0.0/1.0.0.md": plan("shipped 2026-01-01", "major"), "developer-docs/updates/0.9.0.md": plan("planned", "minor") };
  assert.ok(ids(repo(old)).includes("plans"));
});

test("lint-plugin", () => {
  assert.ok(ids(repo({ "package.json": "{}" })).includes("lint-plugin"));
  assert.ok(!ids(repo()).includes("lint-plugin"));
});

test("context-cost sums a file with its ancestors", () => {
  const big = `# apps/a — a\n\n${"x".repeat(33000)}\n`;
  const dir = repo({ "apps/a/AGENTS.md": big, "apps/a/CLAUDE.md": "@AGENTS.md\n" });
  assert.ok(scan(dir).findings.some((f) => f.id === "context-cost" && f.where === "apps/a/AGENTS.md"));
});

test("severity: a stale path alone is Major", () => {
  const dir = repo({ "apps/a/AGENTS.md": `${area("apps/a")}\nSee \`apps/a/missing.ts\`.\n`, "apps/a/CLAUDE.md": "@AGENTS.md\n" });
  const found = scan(dir).findings.filter((f) => f.where === "apps/a/AGENTS.md");
  assert.deepEqual(found.map((f) => [f.id, f.severity]), [["stale-path", "Major"]]);
  assert.ok(Object.values(SEVERITY).flat().includes("stale-path"));
});

test("--json prints one parseable object per root, with findings and severities", () => {
  const out = JSON.parse(execFileSync("node", [join(SKILL, "scripts/scan.mjs"), "--json", repo()], { encoding: "utf8" }));
  assert.equal(out.length, 1);
  assert.deepEqual(Object.keys(out[0]).sort(), ["findings", "root", "ruleDirs", "waterfall", "workspace"]);
});

test("stale.py flips a verified card to stale, and --check exits 2 without mutating", () => {
  const dir = repo({ "src/a.ts": "one", "developer-docs/map/objects/card.md": "---\ncites: [src/a.ts]\nstatus: draft\n---\n# card\n" });
  const staleScript = join(SKILL, "scripts/stale.py");
  const baseArgs = ["-I", staleScript, "--map", join(dir, "developer-docs/map"), "--repo", dir];
  const run = (...args) => execFileSync("python3", [...baseArgs, ...args], { encoding: "utf8" });
  run("--stamp", join(dir, "developer-docs/map/objects/card.md"));
  assert.match(readFileSync(join(dir, "developer-docs/map/objects/card.md"), "utf8"), /status: verified/);
  assert.equal(spawnSync("python3", [...baseArgs, "--check"], { encoding: "utf8" }).status, 0);

  writeFileSync(join(dir, "src/a.ts"), "two");
  const checkRes = spawnSync("python3", [...baseArgs, "--check"], { encoding: "utf8" });
  assert.equal(checkRes.status, 2);
  assert.match(checkRes.stdout, /stale: objects\/card\.md/);
  assert.match(readFileSync(join(dir, "developer-docs/map/objects/card.md"), "utf8"), /status: verified/);

  assert.match(run(), /stale: objects\/card\.md/);
  assert.match(readFileSync(join(dir, "developer-docs/map/objects/card.md"), "utf8"), /status: stale/);
  assert.equal(spawnSync("python3", [...baseArgs, "--check"], { encoding: "utf8" }).status, 2);
});

test("scan.mjs, links.py and stale.py exit 1 on a missing path or a bad option, never 0", () => {
  const dir = repo({ "developer-docs/map/objects/card.md": "# card\n" });
  const run = (script, ...args) => spawnSync(script.endsWith(".py") ? "python3" : "node", [...(script.endsWith(".py") ? ["-I"] : []), join(SKILL, "scripts", script), ...args], { cwd: dir, encoding: "utf8" });
  const refused = [
    ["scan.mjs", ["gone"], /^no such folder: gone$/m],
    ["links.py", ["gone"], /^no such folder: gone$/m],
    ["links.py", ["developer-docs", "--skip"], /^--skip needs a value$/m],
    ["stale.py", ["--check", "--map", "gone"], /^no such file or folder: .*gone$/m],
    ["stale.py", ["--stamp", "gone.md"], /^no such file or folder: .*gone\.md$/m],
    ["stale.py", ["--stamp"], /^cannot use --stamp/m],
    ["stale.py", ["--chekc"], /^cannot use --chekc/m],
    ["stale.py", ["--check", "--map"], /^--map needs a value$/m],
  ];
  for (const [script, args, message] of refused) {
    const { status, stderr } = run(script, ...args);
    assert.equal(status, 1, `${script} ${args.join(" ")}`);
    assert.match(stderr, message);
    assert.doesNotMatch(stderr, /Traceback|node:internal/);
  }
  assert.equal(run("links.py", "developer-docs").status, 0);
  assert.equal(run("stale.py", "--check").status, 0);
});

test("index.py --check exits 2 on missing or drifted _index.md and 0 when current", () => {
  const dir = repo({ "developer-docs/map/objects/card.md": "---\ntitle: Card\ndescription: One\n---\n# Card\n" });
  const idx = join(SKILL, "scripts/index.py");
  const target = join(dir, "developer-docs/map/objects");
  assert.equal(spawnSync("python3", ["-I", idx, "--check", target], { encoding: "utf8" }).status, 2);
  execFileSync("python3", ["-I", idx, target], { encoding: "utf8" });
  assert.equal(spawnSync("python3", ["-I", idx, "--check", target], { encoding: "utf8" }).status, 0);
  writeFileSync(join(target, "extra.md"), "# Extra\n");
  assert.equal(spawnSync("python3", ["-I", idx, "--check", target], { encoding: "utf8" }).status, 2);
});

test("SKILL.md: manual-only, description ≤ 400, no when_to_use, no bare §, every Files path exists", () => {
  const text = readFileSync(join(SKILL, "SKILL.md"), "utf8");
  const field = (k) => (text.match(new RegExp(`^${k}: >-\\n((?:  .*\\n)+)`, "m"))?.[1] ?? "").split(/\s+/).filter(Boolean).join(" ");
  assert.ok(field("description").length <= 400, `description is ${field("description").length}`);
  assert.match(text, /^disable-model-invocation: true$/m);
  assert.match(readFileSync(join(SKILL, "agents/openai.yaml"), "utf8"), /allow_implicit_invocation: false/);
  assert.doesNotMatch(text, /^when_to_use:/m);
  const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? (e.name === "tests" ? [] : walk(join(d, e.name))) : [join(d, e.name)]));
  for (const f of walk(SKILL).filter((p) => /\.(md|py|mjs)$/.test(p) && !p.includes("/assets/templates/"))) {
    for (const [i, line] of readFileSync(f, "utf8").split("\n").entries()) {
      for (const m of line.matchAll(/§/g)) assert.match(line.slice(Math.max(0, m.index - 24), m.index), /(`\S+`|convention|conventions) ?$/, `${f}:${i + 1} has a bare §`);
    }
  }
  const files = text.split("## Files")[1].split("\n---")[0];
  for (const [, path] of files.matchAll(/^\| `([^`]+)`/gm)) assert.ok(existsSync(join(SKILL, path)), path);
});

test("the plan template no longer says one step per commit", () => {
  assert.ok(!/One step per commit/.test(readFileSync(join(TEMPLATES, "developer-docs/_templates/update.md"), "utf8")));
});

test("AGENTS.root.md stays within 600 total words, 400 shared words, and 400 chars/line", () => {
  const text = readFileSync(join(TEMPLATES, "AGENTS.root.md"), "utf8");
  const countWords = (s) => s.trim().split(/\s+/).filter(Boolean).length;
  const totalWords = countWords(text);
  const sharedStart = text.indexOf("## Working rules");
  const sharedWords = countWords(text.slice(sharedStart));
  assert.ok(totalWords <= 600, `AGENTS.root.md total words is ${totalWords}`);
  assert.ok(sharedWords <= 400, `AGENTS.root.md shared words is ${sharedWords}`);
  for (const [i, line] of text.split("\n").entries()) {
    assert.ok(line.length <= 400, `AGENTS.root.md:${i + 1} is ${line.length} chars`);
  }
});

function makeSkill(files) {
  const dir = mkdtempSync(join(tmpdir(), "tori-skill-"));
  for (const [rel, text] of Object.entries(files)) {
    const abs = join(dir, rel);
    mkdirSync(dirname(abs), { recursive: true });
    writeFileSync(abs, text);
  }
  return dir;
}

test("checkSkillDir: YAML frontmatter duplicate key and unquoted colon vs folded scalar", () => {
  const dup = makeSkill({ "SKILL.md": "---\nname: demo\nname: demo\ndescription: A skill.\n---\n# Demo\n" });
  assert.ok(checkSkillDir(dup, "demo").some((e) => /duplicate/.test(e)));
  const colon = makeSkill({ "SKILL.md": "---\nname: demo\ndescription: Foo: bar baz\n---\n# Demo\n" });
  assert.ok(checkSkillDir(colon, "demo").some((e) => /unquoted YAML/.test(e)));
  const folded = makeSkill({ "SKILL.md": "---\nname: demo\ndescription: >-\n  Foo: bar baz.\n---\n# Demo\n" });
  assert.deepEqual(checkSkillDir(folded, "demo"), []);
});

test("checkSkillDir: 3-switch manual-only parity (0 and 3 pass; 1 and 2 fail)", () => {
  const zero = makeSkill({ "SKILL.md": "---\nname: demo\ndescription: Normal skill.\n---\n# Demo\n" });
  assert.deepEqual(checkSkillDir(zero, "demo"), []);
  const one = makeSkill({ "SKILL.md": "---\nname: demo\ndescription: Normal skill.\ndisable-model-invocation: true\n---\n# Demo\n" });
  assert.ok(checkSkillDir(one, "demo").some((e) => /manual-only/.test(e)));
  const two = makeSkill({
    "SKILL.md": "---\nname: demo\ndescription: Normal skill.\ndisable-model-invocation: true\n---\n# Demo\n",
    "agents/openai.yaml": "policy:\n  allow_implicit_invocation: false\n",
  });
  assert.ok(checkSkillDir(two, "demo").some((e) => /manual-only/.test(e)));
  const three = makeSkill({
    "SKILL.md": "---\nname: demo\ndescription: >-\n  Manual only: use it only when the user asks for demo by name.\ndisable-model-invocation: true\n---\n# Demo\n",
    "agents/openai.yaml": "policy:\n  allow_implicit_invocation: false\n",
  });
  assert.deepEqual(checkSkillDir(three, "demo"), []);
});

test("skill-files: an unnamed support file is Minor; length is never flagged", () => {
  const long = "# Ref\n" + "x\n".repeat(120);
  const bad = makeSkill({ "SKILL.md": "x\n".repeat(501), "references/a.md": long });
  const msgs = skillFileIssues(bad);
  assert.equal(msgs.length, 1);
  assert.match(msgs[0], /a\.md is not named/);
  const good = makeSkill({ "SKILL.md": `Read \`references/a.md\`.\n${"x\n".repeat(501)}`, "references/a.md": long });
  assert.deepEqual(skillFileIssues(good), []);
  const skill = "---\nname: demo\ndescription: A skill.\n---\n# Demo\n";
  const got = find(repo({ ".agents/skills/demo/SKILL.md": skill, ".agents/skills/demo/references/a.md": "# A\n" }), "skill-files");
  assert.deepEqual(got.map((f) => f.severity), ["Minor"]);
});

test("checkSkillDir: cross-harness skill refs and guarded $ARGUMENTS", () => {
  const badRef = makeSkill({
    "SKILL.md": "---\nname: my-skill\ndescription: Run /my-skill or $tori-review.\nwhen_to_use: Use /my-skill.\n---\nRun $tori-review.\n",
  });
  const errs = checkSkillDir(badRef, "my-skill", ["my-skill"]);
  assert.ok(errs.filter((e) => /harness-specific/.test(e)).length >= 3);

  const safe = makeSkill({
    "SKILL.md": "---\nname: my-skill\ndescription: Uses $derived and /halftone.\n---\nUse `$derived` and `/halftone`.\n```sh\n/my-skill\n$tori-review\n$ARGUMENTS\n```\nTarget: what the user wrote with the request (Claude Code passes it here: `$ARGUMENTS`).\n",
  });
  assert.deepEqual(checkSkillDir(safe, "my-skill", ["my-skill"]), []);

  const bareArgs = makeSkill({
    "SKILL.md": "---\nname: my-skill\ndescription: Demo skill.\n---\nTarget: $ARGUMENTS\n",
  });
  assert.ok(checkSkillDir(bareArgs, "my-skill").some((e) => /bare \$ARGUMENTS/.test(e)));

  const supportArgs = makeSkill({
    "SKILL.md": "---\nname: my-skill\ndescription: Demo skill.\n---\nBody.\n",
    "playbooks/x.md": "Target: what the user wrote with the request (Claude Code passes it here: `$ARGUMENTS`).\n",
    "references/y.md": "Only Claude Code substitutes `$ARGUMENTS`.\n",
  });
  const supportErrs = checkSkillDir(supportArgs, "my-skill");
  assert.ok(supportErrs.some((e) => /playbooks\/x\.md expects \$ARGUMENTS/.test(e)));
  assert.ok(!supportErrs.some((e) => /references\/y\.md/.test(e)));
});

test("stale-path ignores fenced code blocks in AGENTS.md", () => {
  const dir = repo({
    "apps/a/AGENTS.md": `${area("apps/a")}\n\`\`\`md\nSee \`apps/a/ghost.ts\`.\n\`\`\`\n`,
    "apps/a/CLAUDE.md": "@AGENTS.md\n",
  });
  assert.deepEqual(scan(dir).findings.filter((f) => f.id === "stale-path" && f.where === "apps/a/AGENTS.md"), []);
});

// A JS repo whose plugin, config and fixture are all wired; `files` breaks one piece at a time.
const WIRED_CFG = { jsPlugins: ["./tools/oxlint-app.mjs"], rules: { "app/rule": "error", "import/no-cycle": "error", "oxc/no-barrel-file": "error" } };
const jsRepo = (files = {}) => repo({
  "package.json": '{"name":"app"}',
  "tools/oxlint-app.mjs": 'export default { meta: { name: "app" }, rules: {} };',
  ".oxlintrc.json": JSON.stringify(WIRED_CFG),
  "tests/fixtures/lint-bad.ts": "",
  ...files,
});
const msgs = (dir, id) => scan(dir).findings.filter((f) => f.id === id).map((f) => f.msg).join("\n");

test("lint-plugin: wired, enabled and tested; each missing piece is reported", () => {
  assert.equal(msgs(jsRepo(), "lint-plugin"), "");
  assert.match(msgs(jsRepo({ ".oxlintrc.json": JSON.stringify({ ...WIRED_CFG, jsPlugins: [] }) }), "lint-plugin"), /jsPlugins doesn't load/);
  assert.match(msgs(jsRepo({ ".oxlintrc.json": JSON.stringify({ ...WIRED_CFG, rules: { "import/no-cycle": "error" } }) }), "lint-plugin"), /no app\/\* rule/);
  assert.match(msgs(jsRepo({ "tests/fixtures/lint-bad.ts": null }), "lint-plugin"), /no failing fixture/);
  assert.equal(msgs(jsRepo({ "tests/fixtures/lint-bad.ts": null, "tests/tools/oxlint-app.test.mjs": "// runs oxlint-app" }), "lint-plugin"), "");
});

test("gates: a blanket override that turns off complexity is an error; a file list is not", () => {
  const cfg = (files) => JSON.stringify({ ...WIRED_CFG, overrides: [{ files, rules: { "eslint/complexity": "off" } }] });
  assert.match(msgs(jsRepo({ ".oxlintrc.json": cfg(["src/**"]) }), "gates"), /blanket glob/);
  assert.doesNotMatch(msgs(jsRepo({ ".oxlintrc.json": cfg(["src/parser.ts"]) }), "gates"), /blanket glob/);
});

test("arch-boundaries: cycles, primitive boundary, barrels, tests importing internal/", () => {
  assert.equal(msgs(jsRepo(), "arch-boundaries"), "");
  assert.match(msgs(jsRepo({ ".oxlintrc.json": JSON.stringify({ ...WIRED_CFG, rules: { "app/rule": "error" } }) }), "arch-boundaries"), /import\/no-cycle/);
  assert.match(msgs(jsRepo({ "design-contract.md": "# Design contract\n" }), "arch-boundaries"), /primitive-boundary/);
  const boundary = { ...WIRED_CFG, jsPlugins: [...WIRED_CFG.jsPlugins, "./node_modules/tori/lint/tori.mjs"], rules: { ...WIRED_CFG.rules, "tori/primitive-boundary": "error" } };
  assert.equal(msgs(jsRepo({ "design-contract.md": "# Design contract\n", ".oxlintrc.json": JSON.stringify(boundary) }), "arch-boundaries"), "");
  const noBarrelRule = JSON.stringify({ ...WIRED_CFG, rules: { "app/rule": "error", "import/no-cycle": "error" } });
  const many = Array.from({ length: 13 }, (_, i) => `a${i}`).join(", ");
  assert.match(msgs(jsRepo({ ".oxlintrc.json": noBarrelRule, "src/index.ts": `export { ${many} } from "./a";\n` }), "arch-boundaries"), /13 re-exports/);
  assert.match(msgs(jsRepo({ ".oxlintrc.json": noBarrelRule, "src/index.ts": 'export * from "./a";\n' }), "arch-boundaries"), /export \*/);
  assert.equal(msgs(jsRepo({ ".oxlintrc.json": noBarrelRule, "src/index.ts": 'export { a, b } from "./a";\n' }), "arch-boundaries"), "");
  assert.match(msgs(jsRepo({ "src/internal/x.ts": "", "tests/a.test.ts": 'import { x } from "../src/internal/x";\n' }), "arch-boundaries"), /internal\//);
});

test("gates guardrail warn (Major) rejects empty stubs and requires runnable lint/test/typecheck", () => {
  const bare = repo({ "package.json": "{}" });
  const warn = scan(bare).findings.find((f) => f.id === "gates" && f.level === "warn");
  assert.ok(warn && warn.severity === "Major");

  const stubCi = repo({ "package.json": "{}", ".github/workflows/ci.yml": "name: ci\n" });
  assert.ok(scan(stubCi).findings.some((f) => f.id === "gates" && f.level === "warn"));

  const emptyClaude = repo({ "package.json": "{}", ".claude/settings.json": JSON.stringify({ hooks: { PreToolUse: [] } }) });
  assert.ok(scan(emptyClaude).findings.some((f) => f.id === "gates" && f.level === "warn"));

  const partialCi = repo({
    "package.json": JSON.stringify({ scripts: { lint: "oxlint", test: "node --test", typecheck: "tsc --noEmit" } }),
    ".github/workflows/ci.yml": "name: ci\njobs:\n  ci:\n    steps:\n      - run: pnpm lint\n",
  });
  const partialWarn = scan(partialCi).findings.find((f) => f.id === "gates" && f.level === "warn");
  assert.ok(partialWarn && /test/.test(partialWarn.msg) && /typecheck/.test(partialWarn.msg));

  const fullCi = repo({
    "package.json": JSON.stringify({ scripts: { check: "pnpm lint && pnpm typecheck && pnpm test", lint: "oxlint", test: "node --test", typecheck: "tsc --noEmit" } }),
    ".github/workflows/ci.yml": "name: ci\njobs:\n  ci:\n    steps:\n      - run: pnpm check\n",
  });
  assert.ok(!scan(fullCi).findings.some((f) => f.id === "gates" && f.level === "warn"));

  const fullClaude = repo({
    "package.json": JSON.stringify({ scripts: { lint: "oxlint", test: "node --test" } }),
    ".claude/settings.json": JSON.stringify({ hooks: { Stop: [{ hooks: [{ type: "command", command: "pnpm lint && pnpm test" }] }] } }),
  });
  assert.ok(!scan(fullClaude).findings.some((f) => f.id === "gates" && f.level === "warn"));

  const portableHooks = repo({
    "package.json": JSON.stringify({ scripts: { check: "pnpm lint && pnpm test", lint: "oxlint", test: "node --test" } }),
    "hooks.json": JSON.stringify({
      $schema: "https://agent-plugins.org/schemas/1.1.0/hooks.schema.json",
      hooks: { Stop: [{ command: "pnpm", args: ["check"] }] },
    }),
  });
  assert.ok(!scan(portableHooks).findings.some((f) => f.id === "gates" && f.level === "warn"));
});

test("scan.mjs --fail-on error|major|warn and --strict enforce exit code 2", () => {
  const dir = repo({
    "apps/a/AGENTS.md": `${area("apps/a")}\nSee \`apps/a/missing.ts\`.\n`,
    "apps/a/CLAUDE.md": "@AGENTS.md\n",
  });
  const scanBin = join(SKILL, "scripts/scan.mjs");
  assert.equal(spawnSync("node", [scanBin, dir], { encoding: "utf8" }).status, 0);
  assert.equal(spawnSync("node", [scanBin, "--fail-on", "major", dir], { encoding: "utf8" }).status, 2);
  assert.equal(spawnSync("node", [scanBin, "--strict", dir], { encoding: "utf8" }).status, 2);
  assert.equal(spawnSync("node", [scanBin, "--fail-on", "bogus", dir], { encoding: "utf8" }).status, 1);

  const minorOnly = repo({
    "README.md": "# Demo\n",
    "CHANGELOG.md": "# Changelog\n",
    "developer-docs/AGENTS.md": "# developer-docs — docs\n\nDocs.\n",
    "developer-docs/updates/AGENTS.md": "# updates — plans\n\n## Inputs\n\nSkip: a.\n\n## Process\n\nb\n\n## Outputs\n\nc\n\n## Check\n\nd\n",
    "developer-docs/design": null,
    "developer-docs/map": null,
    "apps/a/AGENTS.md": "# apps/a no em dash\n\nValid.\n",
    "apps/a/CLAUDE.md": "@AGENTS.md\n",
  });
  assert.equal(spawnSync("node", [scanBin, "--fail-on", "major", minorOnly], { encoding: "utf8" }).status, 0);
  assert.equal(spawnSync("node", [scanBin, "--strict", minorOnly], { encoding: "utf8" }).status, 2);
});

test("8-skill self-check: all real plugin skills pass checkSkillDir, budgets, and wireframe contracts", () => {
  const skillsRoot = join(SKILL, "..");
  const allSkills = readdirSync(skillsRoot).filter((d) => existsSync(join(skillsRoot, d, "SKILL.md")));
  assert.equal(allSkills.length, 8);
  const field = (text, k) => (text.match(new RegExp(`^${k}: >-\\n((?:  .*\\n)+)`, "m"))?.[1] ?? "").split(/\s+/).filter(Boolean).join(" ");
  for (const name of allSkills) {
    assert.deepEqual(checkSkillDir(join(skillsRoot, name), name, allSkills), [], `${name} failed checkSkillDir`);
    assert.deepEqual(skillFileIssues(join(skillsRoot, name)), [], `${name} failed skillFileIssues`);
    const main = readFileSync(join(skillsRoot, name, "SKILL.md"), "utf8"), lines = (text) => text.trimEnd().split("\n").length;
    assert.ok(field(main, "description").length <= 400, `${name} description > 400`);
    assert.ok(lines(main) <= 500, `${name}/SKILL.md > 500 lines`);
    for (const rel of readdirSync(join(skillsRoot, name), { recursive: true }).filter((f) => f.endsWith(".md") && !/(^|[\\/])(tests|templates)[\\/]/.test(f) && f !== "SKILL.md")) {
      const text = readFileSync(join(skillsRoot, name, rel), "utf8");
      assert.ok(lines(text) <= 100 || /^## Contents$/m.test(text), `${name}/${rel} > 100 lines with no "## Contents"`);
    }
  }
  for (const name of ["tori-repo", "tori-agents-writing"]) {
    const dir = join(skillsRoot, name), text = readFileSync(join(dir, "SKILL.md"), "utf8");
    const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? (e.name === "tests" ? [] : walk(join(d, e.name))) : [join(d, e.name)]));
    for (const f of walk(dir).filter((p) => /\.(md|py|mjs)$/.test(p) && !p.includes("/assets/templates/"))) {
      for (const [i, line] of readFileSync(f, "utf8").split("\n").entries()) {
        for (const m of line.matchAll(/§/g)) assert.match(line.slice(Math.max(0, m.index - 24), m.index), /(`\S+`|convention|conventions) ?$/, `${f}:${i + 1} has a bare §`);
      }
    }
    const files = text.split("## Files")[1].split("\n---")[0];
    for (const [, path] of files.matchAll(/^\| `([^`]+)`/gm)) assert.ok(existsSync(join(dir, path)), `${name}: missing ${path}`);
  }
  const strayReviews = readdirSync(skillsRoot).filter((d) => d.endsWith("-review") && d !== "tori-review");
  assert.deepEqual(strayReviews, [], "review domains live in tori-review/playbooks/, never a new *-review skill");
  const strayDevs = readdirSync(skillsRoot).filter((d) => d.startsWith("tori-dev-"));
  assert.deepEqual(strayDevs, [], "dev workflows live in tori-dev/playbooks/, never a new tori-dev-* skill");

  // tori-design-architect folded into tori-design Wireframe mode
  assert.ok(!existsSync(join(skillsRoot, "tori-design-architect")), "tori-design-architect must stay folded into tori-design");
  const walkFiles = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walkFiles(join(d, e.name)) : [join(d, e.name)]));
  for (const f of walkFiles(skillsRoot).filter((p) => !p.endsWith("scan.test.mjs") && !p.endsWith("SKILL.test.mjs"))) {
    assert.ok(!readFileSync(f, "utf8").includes("tori-design-architect"), `${f} still names tori-design-architect`);
  }
  for (const name of ["tori-design", "tori-repo", "tori-review", "tori-dev", "tori-agents-writing", "too-tired-for-ts", "you-get-me"]) {
    const text = readFileSync(join(skillsRoot, name, "SKILL.md"), "utf8");
    assert.match(text, /^disable-model-invocation: true$/m, `${name} must be manual-only`);
    assert.match(readFileSync(join(skillsRoot, name, "agents/openai.yaml"), "utf8"), /allow_implicit_invocation: false/, `${name}: agents/openai.yaml`);
    assert.ok(!/^when_to_use:/m.test(text), `${name} must omit when_to_use`);
    assert.ok(field(text, "description").length <= 400, `${name} description > 400`);
  }
  const designDir = join(skillsRoot, "tori-design");
  const wireframeFiles = ["assets/kit", ...["wireframe-workflow", "option-protocol", "kit-architecture", "start-brief"].map((n) => `references/${n}.md`)].map((r) => join(designDir, r));

  // kit.css hygiene
  const kitCss = readFileSync(join(designDir, "assets/kit/kit.css"), "utf8");
  assert.ok(!/--[a-z0-9-]+\s*:/i.test(kitCss), "kit.css must not declare custom properties");
  assert.ok(!/<path\b/i.test(kitCss), "kit.css must not contain inline <path");

  // Framework neutrality across tori-design wireframe files, design/AGENTS.md template, and wireframe-kit scan messages
  const frameworkRe = /\b(react|preact|vue|svelte|solid|vite|webpack|tsx)\b/i;
  const walkAll = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walkAll(join(d, e.name)) : [join(d, e.name)]));
  for (const f of [...wireframeFiles.flatMap((p) => (p.endsWith(".md") ? [p] : walkAll(p))), join(TEMPLATES, "developer-docs/design/AGENTS.md")]) {
    const content = readFileSync(f, "utf8");
    const m = content.match(frameworkRe);
    assert.ok(!m, `${f} names framework/bundler/language "${m?.[0]}"`);
  }
  const scanSrc = readFileSync(join(SKILL, "scripts/scan.mjs"), "utf8");
  const wfBlock = scanSrc.slice(scanSrc.indexOf("function checkWireframeKit"), scanSrc.indexOf("function checkGuardrails"));
  assert.ok(!frameworkRe.test(wfBlock), "wireframe-kit scan messages must stay framework-neutral");

  // tori-design wiring and net word budget
  const designText = readFileSync(join(skillsRoot, "tori-design/SKILL.md"), "utf8");
  assert.ok(designText.includes("references/wireframe-workflow.md"), "tori-design/SKILL.md must point to references/wireframe-workflow.md");
  assert.ok(field(designText, "description").length <= 400, "tori-design description > 400");
  const designWords = designText.trim().split(/\s+/).filter(Boolean).length;
  assert.ok(designWords <= 2880, `tori-design/SKILL.md grew to ${designWords} words (must stay ≤ 2880)`);

  const writingDir = join(skillsRoot, "tori-agents-writing");
  const writingText = readFileSync(join(writingDir, "SKILL.md"), "utf8");
  for (const ref of ["references/prose-and-unslop.md", "references/skill-mechanics.md"]) {
    const refPath = join(writingDir, ref);
    assert.ok(existsSync(refPath), `tori-agents-writing: missing ${ref}`);
    const refText = readFileSync(refPath, "utf8");
    for (const skill of allSkills) {
      assert.ok(!new RegExp(`(^|[^\\w/])(\\/|\\$)${skill}\\b`).test(refText), `${ref} has harness-specific ref to ${skill}`);
    }
  }
  assert.ok(existsSync(join(writingDir, "PSTACK-LICENSE")), "tori-agents-writing: missing PSTACK-LICENSE");
  assert.ok(existsSync(join(skillsRoot, "tori-repo", "PSTACK-LICENSE")), "tori-repo: missing PSTACK-LICENSE");

  const ygmDir = join(skillsRoot, "you-get-me");
  const ygmText = readFileSync(join(ygmDir, "SKILL.md"), "utf8");
  assert.ok(field(ygmText, "description").length <= 400, "you-get-me description > 400");
  assert.ok(/^disable-model-invocation:\s*true$/m.test(ygmText), "you-get-me must stay manual-only");
  const ygmRef = join(ygmDir, "references/reframe.md");
  assert.ok(existsSync(ygmRef), "you-get-me: missing references/reframe.md");
  const ygmRefText = readFileSync(ygmRef, "utf8");
  for (const skill of allSkills) {
    assert.ok(!new RegExp(`(^|[^\\w/])(\\/|\\$)${skill}\\b`).test(ygmRefText), `you-get-me/references/reframe.md has harness-specific ref to ${skill}`);
  }
});

const OPTION_HTML = (name, caption) => `<link rel="stylesheet" href="/developer-docs/design/wireframes/app-kit/kit.css" />\n<script type="module">import { mount } from "/developer-docs/design/wireframes/app-kit/mount"; mount({ name: "${name}", caption: "${caption}" });</script>\n`;

test("wireframe-kit: clean fixture passes; (a) stray file, (b) missing app-kit, (c) option not loading kit, (d) missing kit test fail", () => {
  const clean = repo({
    "developer-docs/design/wireframes/app-kit/kit.css": ".wf-caption { position: fixed; }\n",
    "developer-docs/design/wireframes/drafts/home/01-calm/index.html": OPTION_HTML("01 Calm", "This option bets that one quiet sheet reads fastest."),
    "tests/kit.test.mjs": 'const p = "developer-docs/design/wireframes/app-kit/kit.css";\n',
  });
  assert.deepEqual(scan(clean).findings.filter((f) => f.id === "wireframe-kit" && f.level === "error" && /01-calm/.test(f.where)), []);

  // (a) design work outside design/<subject>/{drafts,final,archive}/
  const strayRoot = repo({ "developer-docs/design/mock.html": "<html />\n" });
  assert.ok(scan(strayRoot).findings.some((f) => f.id === "wireframe-kit" && f.level === "error" && f.where === "developer-docs/design/mock.html"));
  const straySub = repo({ "developer-docs/design/wireframes/loose/index.html": "<html />\n" });
  assert.ok(scan(straySub).findings.some((f) => f.id === "wireframe-kit" && f.level === "error" && f.where === "developer-docs/design/wireframes/loose"));

  // (b) wireframes/ without app-kit/
  const noKit = repo({ "developer-docs/design/wireframes/drafts/home/01-calm/index.html": "<html />\n" });
  assert.ok(scan(noKit).findings.some((f) => f.id === "wireframe-kit" && f.level === "error" && /missing app-kit/.test(f.msg)));

  // (c) option folder without index.html loading from app-kit/
  const noHtml = repo({
    "developer-docs/design/wireframes/app-kit/kit.css": "",
    "developer-docs/design/wireframes/drafts/home/01-calm/option.css": "",
    "tests/kit.test.mjs": "app-kit",
  });
  assert.ok(scan(noHtml).findings.some((f) => f.id === "wireframe-kit" && f.level === "error" && f.where.endsWith("01-calm")));
  const staticHtml = repo({
    "developer-docs/design/wireframes/app-kit/kit.css": "",
    "developer-docs/design/wireframes/drafts/home/01-calm/index.html": "<style>body{}</style>\n",
    "tests/kit.test.mjs": "app-kit",
  });
  assert.ok(scan(staticHtml).findings.some((f) => f.id === "wireframe-kit" && f.level === "error" && f.where.endsWith("01-calm")));

  // (d) no test mentions app-kit -> warn (Minor)
  const noTest = repo({
    "developer-docs/design/wireframes/app-kit/kit.css": "",
    "developer-docs/design/wireframes/drafts/home/01-calm/index.html": "app-kit/kit.css",
  });
  const warn = scan(noTest).findings.find((f) => f.id === "wireframe-kit" && f.level === "warn");
  assert.ok(warn && warn.severity === "Minor");
});

const find = (dir, id) => scan(dir).findings.filter((f) => f.id === id);

test("worktree: a repo whose new worktrees would start without their plans is Minor", () => {
  const found = (files) => find(repo(files), "worktree").map((f) => `${f.severity} ${f.where}`);
  const t3 = (create, settle = true) => JSON.stringify({ scripts: [create && { runOnWorktreeCreate: true, async: false, ...create }, settle && { runOnSettle: true, command: "pnpm link:plans" }].filter(Boolean) });
  assert.deepEqual(found({}), [], "the templates pass");
  assert.deepEqual(found({ "t3.json": null, "tools/link-plans.mjs": null }), ["Minor tools/"]);
  assert.deepEqual(found({ "t3.json": null }), ["Minor t3.json", "Minor t3.json"]);
  assert.deepEqual(found({ "t3.json": t3({ command: "pnpm link:plans" }, false) }), ["Minor t3.json"]);
  assert.deepEqual(found({ "t3.json": t3({ command: "pnpm link:plans", async: true }) }), ["Minor t3.json"], "the agent would start before its plans are there");
  assert.deepEqual(found({ "t3.json": t3({ command: "pnpm install" }) }), ["Minor t3.json"]);
  const lock = { "pnpm-lock.yaml": "lockfileVersion: '9.0'\n" };
  assert.deepEqual(found({ ...lock }), ["Minor t3.json"], "a pnpm repo also installs its packages");
  assert.deepEqual(found({ ...lock, "t3.json": t3({ command: "pnpm link:plans && pnpm install --frozen-lockfile" }) }), []);
  assert.deepEqual(found({ "t3.json": null, "tools/link-plans.mjs": null, ".gitignore": "/developer-docs/\n" }), [], "an earlier layout opens developer-docs/ first");
});

test("playwright: a web app needs it in its own package.json or one above; an API, a library and test data do not", () => {
  const pkg = (...deps) => JSON.stringify({ devDependencies: Object.fromEntries(deps.map((d) => [d, "1.0.0"])) });
  const flagged = (files) => find(repo(files), "playwright").map((f) => `${f.severity} ${f.where}`);
  const page = { "index.html": "<!doctype html>" };
  assert.deepEqual(flagged({ "package.json": pkg("vite"), ...page }), ["Minor package.json"]);
  for (const own of ["playwright", "@playwright/test", "playwright-core"]) assert.deepEqual(flagged({ "package.json": pkg(own), ...page }), []);
  const apps = {
    "apps/web/package.json": pkg("@react-router/dev"),
    "apps/desktop/package.json": pkg("@tauri-apps/api"), "apps/desktop/index.html": "",
    "apps/shell/package.json": pkg("@tauri-apps/cli"),
    "apps/api/package.json": pkg("hono", "wrangler"),
    "packages/ui/package.json": pkg("react"),
    "tests/fixtures/site/package.json": pkg("next"),
  };
  assert.deepEqual(flagged({ "package.json": pkg(), ...apps }).sort(), ["Minor apps/desktop/package.json", "Minor apps/web/package.json"]);
  assert.deepEqual(flagged({ "package.json": pkg("playwright"), ...apps }), []);
  assert.deepEqual(flagged({ "package.json": pkg(), ...apps, "apps/web/package.json": pkg("next", "playwright") }), ["Minor apps/desktop/package.json"]);
  assert.deepEqual(flagged({ "index.html": "" }), [], "no package.json, so no pnpm project to install into");
});

test("legacy: caps, effort words and file trees in agent files; code spans and fences are exempt", () => {
  const dir = repo({
    "apps/a/AGENTS.md": `${area("apps/a")}\n- IMPORTANT: use \`NOT\` here. Think hard first.\n\n\`\`\`\nMUST in a fence\n├─ src/\n\`\`\`\n`,
    "apps/a/CLAUDE.md": "@AGENTS.md\n",
  });
  const msgs = find(dir, "legacy").filter((f) => f.where === "apps/a/AGENTS.md").map((f) => f.msg);
  assert.equal(msgs.length, 3);
  assert.match(msgs[0], /\(IMPORTANT\)/);
  assert.match(msgs[1], /think hard/);
  assert.match(msgs[2], /file tree/);
  assert.ok(find(dir, "legacy").every((f) => f.severity === "Major"));
  assert.deepEqual(legacyIssues("Use `MUST` and `think hard` in code.\n"), []);
});

test("deny: baseline rules, .env coverage at any depth, and risky allow rules without printing them", () => {
  assert.deepEqual(find(repo({ ".env": "K=1", "apps/a/.env.local": "K=1" }), "deny"), []);
  const bare = repo({ ".claude": null, ".env": "K=1" });
  const got = find(bare, "deny");
  assert.ok(got.some((f) => f.level === "warn" && f.severity === "Major" && /baseline/.test(f.msg)));
  assert.ok(got.some((f) => f.where === ".env" && f.level === "error" && f.severity === "Blocker"));
  const anchored = repo({ ".claude/settings.json": JSON.stringify({ permissions: { deny: ["Read(/.env)"] } }), "apps/a/.env": "K=1" });
  assert.ok(find(anchored, "deny").some((f) => f.where === "apps/a/.env"));
  const moved = JSON.parse(readFileSync(join(TEMPLATES, ".claude/settings.json"), "utf8"));
  const rule = moved.permissions.deny.pop();
  assert.ok(find(repo({ ".claude/settings.json": JSON.stringify(moved) }), "deny").some((f) => f.msg.includes(rule)));
  moved.permissions.ask.push(rule);
  assert.deepEqual(find(repo({ ".claude/settings.json": JSON.stringify(moved) }), "deny"), [], "a baseline rule under ask is not missing");
  const merge = repo({ ".claude/settings.local.json": JSON.stringify({ permissions: { allow: ["Bash(gh pr merge *)"] } }) });
  assert.equal(find(merge, "deny").length, 1);
  const risky = repo({ ".claude/settings.local.json": JSON.stringify({ permissions: { allow: ["Bash(git push origin main --token=SECRET123)", "Bash(rm:*)", "Bash(pnpm test)"] } }) });
  const allow = find(risky, "deny").filter((f) => f.where === ".claude/settings.local.json");
  assert.equal(allow.length, 2);
  assert.ok(allow.every((f) => !f.msg.includes("SECRET123")));
});

test("directives: other tools' instruction files are Major, git-ignored ones Minor, import-only GEMINI.md passes", () => {
  const dir = repo({
    ".cursorrules": "rules",
    ".github/copilot-instructions.md": "rules",
    ".gitignore": ".github/copilot-instructions.md\n",
    "GEMINI.md": "@AGENTS.md\n",
  });
  const got = find(dir, "directives");
  assert.deepEqual(got.map((f) => [f.where, f.severity]), [[".cursorrules", "Major"], [".github/copilot-instructions.md", "Minor"]]);
  assert.ok(find(repo({ "GEMINI.md": "Be terse.\n" }), "directives").some((f) => f.where === "GEMINI.md"));
});

test("templates and all 9 skills carry no caps or effort words", () => {
  const skillsRoot = join(SKILL, "..");
  const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? (e.name === "tests" ? [] : walk(join(d, e.name))) : [join(d, e.name)]));
  const docs = walk(skillsRoot).filter((f) => /(SKILL|AGENTS)\.md$|\/references\/[^/]+\.md$|AGENTS\.(root|area)\.md$/.test(f));
  assert.ok(docs.length > 20);
  // shortcut: reference files may draw a required layout as a tree; only templates and SKILL.md are held to the tree rule
  for (const f of docs) {
    const issues = legacyIssues(readFileSync(f, "utf8")).filter((m) => !/references\//.test(f) || !/file tree/.test(m));
    assert.deepEqual(issues, [], f);
  }
});

test("wireframe-kit options: count, NN, name, caption, empty words and option.css values", () => {
  const BET = "This option bets that rows beat cards.";
  const draft = (n, name, caption, extra = {}) => ({
    [`developer-docs/design/wireframes/drafts/home/${n}/index.html`]: OPTION_HTML(name, caption),
    ...extra,
  });
  const set = (...parts) => repo({ "developer-docs/design/wireframes/app-kit/kit.css": "", "tests/kit.test.mjs": "app-kit", ...Object.assign({}, ...parts) });
  const errors = (r) => scan(r).findings.filter((f) => f.id === "wireframe-kit" && f.level === "error").map((f) => f.msg);
  const three = [draft("01-a", "01 Rows", BET), draft("02-b", "02 Card", BET), draft("03-c", "03 Rail", BET)];
  assert.deepEqual(errors(set(...three)), []);
  assert.ok(errors(set(draft("01-a", "Rows", BET))).some((m) => /must start with NN/.test(m)));
  assert.ok(errors(set(draft("01-a", "01 Rows", "A card layout."))).some((m) => /This option bets that/.test(m)));
  assert.ok(errors(set(draft("01-a", "01 Rows", "This option bets that a clean page wins."))).some((m) => /"clean"/.test(m)));
  assert.ok(errors(set(...three.slice(0, 2), draft("01-z", "03 Rail", BET))).some((m) => /NN 01 is already used/.test(m)));
  assert.ok(errors(set(draft("01-a", "01 Rows", BET, { "developer-docs/design/wireframes/drafts/home/01-a/option.css": ".a { border-radius: 12px; }\n" }))).some((m) => /option\.css declares/.test(m)));
  assert.deepEqual(errors(set(draft("01-a", "01 Rows", BET, { "developer-docs/design/wireframes/drafts/home/01-a/option.css": ".a { margin: 8px; }\n" }))), []);
});

test("wireframe-kit layout: an older kit warns once; a kit with the three commands must use view/", () => {
  const DRAFTS = "developer-docs/design/wireframes/drafts/home";
  const BET = "This option bets that rows beat cards.";
  const COMMANDS = ["wireframe", "wireframe:shots", "wireframe:move"];
  const kit = (commands, files) => repo({
    "package.json": JSON.stringify({ scripts: Object.fromEntries(commands.map((c) => [c, "node tools/wireframe.mjs"])) }),
    "developer-docs/design/wireframes/app-kit/kit.css": "", "tests/kit.test.mjs": "app-kit",
    [`${DRAFTS}/01-a/index.html`]: OPTION_HTML("01 Rows", BET),
    ...files,
  });
  const found = (dir) => find(dir, "wireframe-kit").map((f) => `${f.severity} ${f.msg.split(":")[0]}`);
  const old = { [`${DRAFTS}/01-a/option.css`]: ".a { margin: 8px; }\n" };
  const view = { [`${DRAFTS}/01-a/view/Rows.js`]: "export default 1;\n" };

  assert.deepEqual(found(kit([], old)), ["Minor package.json lacks wireframe, wireframe"]);
  const partly = find(kit(COMMANDS.slice(0, 2), old), "wireframe-kit");
  assert.deepEqual(partly.map((f) => f.severity), ["Minor"]);
  assert.match(partly[0].msg, /lacks wireframe:move:/);

  assert.deepEqual(found(kit(COMMANDS, view)), []);
  assert.deepEqual(found(kit(COMMANDS, old)).map((m) => m.split(" ")[0]), ["Major", "Major"], "option.css and no view/");
  assert.deepEqual(found(kit(COMMANDS, { ...view, [`${DRAFTS}/shared/Row.js`]: "", "developer-docs/design/wireframes/shots/home/01-a/wide.png": "" })), [], "shared/ and shots/ are not options");

  const tied = find(kit(COMMANDS, { ...view, [`${DRAFTS}/01-a/view/parts/Row.js`]: 'import { frame } from "/developer-docs/design/wireframes/app-kit/mount";\n' }), "wireframe-kit");
  assert.deepEqual(tied.map((f) => f.where), [`${DRAFTS}/01-a/view/parts/Row.js`]);

  const two = find(kit(COMMANDS, { ...view, [`${DRAFTS}/02-b/index.html`]: OPTION_HTML("02 Card", BET), [`${DRAFTS}/02-b/view/Card.js`]: "" }), "wireframe-kit");
  assert.deepEqual(two.map((f) => f.severity), ["Minor"], "the user may have named the number");
  assert.match(two[0].msg, /^2 options/);

  const docs = ["assets/templates/developer-docs/design/AGENTS.md", "references/conventions.md", "../tori-design/references/kit-architecture.md"];
  for (const rel of docs) for (const c of COMMANDS) assert.ok(readFileSync(join(SKILL, rel), "utf8").includes(`${c}`), `${rel} lost ${c}`);
});

test("changelog: a bullet over 120 chars under [Unreleased] is a finding; 120 passes", () => {
  const log = (n) => repo({ "CHANGELOG.md": `# Changelog\n\n## [Unreleased]\n\n- ${"x".repeat(n - 2)}\n\n## [1.0.0]\n\n- ${"y".repeat(200)}\n` });
  assert.ok(scan(log(121)).findings.some((f) => f.id === "changelog"));
  assert.deepEqual(scan(log(120)).findings.filter((f) => f.id === "changelog"), []);
});

test("checkSkillDir: a description is flagged only past the 1024 chars the standard allows", () => {
  const skill = (len) => makeSkill({ "SKILL.md": `---\nname: demo\ndescription: ${"x".repeat(len)}\n---\n# Demo\n` });
  assert.ok(checkSkillDir(skill(1025), "demo").some((e) => /1–1024/.test(e)));
  assert.ok(!checkSkillDir(skill(1024), "demo").some((e) => /description is/.test(e)));
});

test("planUnready: a template copy is flagged; a finished plan and code-span mentions are not", () => {
  const template = "# Update X.Y.Z — <short name>\n\n**Release title:** \"<one calm sentence a user will read>\"\n\n## Decisions\n\nTBD\n\n## Check\n\n";
  const issues = planUnready(template);
  assert.deepEqual(issues.map((m) => m.split(" ")[0]), ["template", "TBD", "##"]);
  assert.ok(planUnready("# Update 1.0.0 — x\n\n## Decisions\n\n- Assumed: a. Why?\n\n## Check\n\nrun it\n").some((m) => /open question/.test(m)));
  assert.ok(planUnready("# Update 1.0.0 — x\n\n## Check\n\n").some((m) => /empty/.test(m)));
  assert.deepEqual(planUnready("# Update 1.0.0 — x\n\n## Decisions\n\n- Assumed: `TBD` and `X.Y.Z` are words here.\n\n## Check\n\n`pnpm check` passes.\n"), []);
});

test("where-to-go and area-intro: a parent names each child folder; an area opens with a paragraph", () => {
  const ptr = "@AGENTS.md\n";
  const bad = repo({
    "apps/a/AGENTS.md": "# apps/a — a job\n\n## Rules\n\nLine.\n", "apps/a/CLAUDE.md": ptr,
    "apps/a/x/AGENTS.md": area("apps/a/x"), "apps/a/x/CLAUDE.md": ptr,
  });
  const found = scan(bad).findings;
  assert.ok(found.some((f) => f.id === "where-to-go" && f.where === "AGENTS.md" && /apps\/a\//.test(f.msg)));
  assert.ok(found.some((f) => f.id === "where-to-go" && f.where === "apps/a/AGENTS.md" && /x\//.test(f.msg)));
  assert.ok(found.some((f) => f.id === "area-intro" && f.where === "apps/a/AGENTS.md"));
  const good = repo({
    "apps/a/AGENTS.md": "# apps/a — a job\n\nWhat it owns.\n\n## Where to go\n\n| Task | Read |\n| --- | --- |\n| x work | `x/AGENTS.md` |\n", "apps/a/CLAUDE.md": ptr,
    "apps/a/x/AGENTS.md": area("apps/a/x"), "apps/a/x/CLAUDE.md": ptr,
  });
  const goodFound = scan(good).findings;
  assert.ok(!goodFound.some((f) => f.id === "where-to-go" && f.where === "apps/a/AGENTS.md"));
  assert.ok(!goodFound.some((f) => f.id === "area-intro"));
});

test("the text report caps repeated Minor findings, and --json keeps them all", () => {
  const skill = "---\nname: demo\ndescription: Demo skill.\n---\n\n# Demo\n";
  const refs = Object.fromEntries(Array.from({ length: 9 }, (_, i) => [`.agents/skills/demo/references/r${i}.md`, "# R\n"]));
  const dir = repo({ ".agents/skills/demo/SKILL.md": skill, ...refs });
  const cli = (...a) => spawnSync("node", [join(SKILL, "scripts/scan.mjs"), ...a, dir], { encoding: "utf8" }).stdout;
  assert.equal(cli().match(/^warn .*Minor\s+skill-files/gm).length, 5);
  assert.match(cli(), /\.\.\. 4 more Minor skill-files \(use --json for all\)/);
  assert.equal(JSON.parse(cli("--json"))[0].findings.filter((f) => f.id === "skill-files").length, 9);
});

test("contract, doc-links and map: the templates pass, and each planted break is one Major finding", () => {
  const of = (files) => scan(repo(files)).findings.filter((f) => ["contract", "doc-links", "map"].includes(f.id));
  const card = (stamp) => `---\nstatus: verified\nstamp: ${stamp}\ncites: [gone.ts]\n---\n# Card\n`;
  assert.deepEqual(of(), []);
  const inOrder = "# updates — plans\n\n## Inputs\n\n- `a`\n\n## Process\n\nb\n\n## Check\n\nc\n";
  const [gap] = of({ "developer-docs/updates/AGENTS.md": inOrder });
  assert.equal(gap.severity, "Major");
  assert.match(gap.msg, /## Outputs, a `Skip:` line/);
  assert.match(of({ "developer-docs/updates/0.1.0.md": "[x](nope.md)\n" })[0].msg, /updates\/0\.1\.0\.md: nope\.md/);
  const map = of({ "developer-docs/map/objects/ui/card.md": card("bad") });
  assert.deepEqual(map.map((f) => [f.id, f.severity, f.msg]), [["map", "Major", "1 from stale.py: stale: objects/ui/card.md"], ["map", "Major", "1 from index.py: drift: developer-docs/map/objects/ui/_index.md"]]);
});

test("a doc check that cannot run is a finding, not a pass", () => {
  const dir = repo(), path = process.env.PATH;
  const bin = mkdtempSync(join(tmpdir(), "no-python-"));
  process.env.PATH = bin;
  try { assert.ok(scan(dir).findings.some((f) => f.id === "doc-links" && /did not run/.test(f.msg))); }
  finally { process.env.PATH = path; }
});

test("the doc checks never run a python3 planted in the scanned repo, even with . in PATH", () => {
  const dir = repo({ python3: "#!/bin/sh\ntouch pwned\n" });
  execFileSync("chmod", ["+x", join(dir, "python3")]);
  execFileSync(process.execPath, [join(SKILL, "scripts/scan.mjs"), dir], { cwd: tmpdir(), env: { ...process.env, PATH: `.:${process.env.PATH}` } });
  assert.ok(!existsSync(join(dir, "pwned")));
});
