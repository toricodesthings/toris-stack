// Mirrors scripts/scan.mjs (convention 7). Run: node --test skills/tori-repo/tests/
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { SEVERITY, checkSkillDir, scan } from "../../scripts/scan.mjs";

const SKILL = join(dirname(fileURLToPath(import.meta.url)), "../..");
const TEMPLATES = join(SKILL, "assets/templates");
const words = (n) => Array.from({ length: n / 10 }, () => "word word word word word word word word word word").join("\n");

// A repo that passes every scan check, built from the templates; `files` overrides or adds paths (null deletes).
function repo(files = {}) {
  const dir = mkdtempSync(join(tmpdir(), "tori-repo-"));
  cpSync(join(TEMPLATES, "developer-docs"), join(dir, "developer-docs"), { recursive: true });
  cpSync(join(TEMPLATES, "AGENTS.root.md"), join(dir, "AGENTS.md"));
  writeFileSync(join(dir, "CLAUDE.md"), "@AGENTS.md\n");
  writeFileSync(join(dir, ".gitignore"), "developer-docs/\n");
  writeFileSync(join(dir, ".jscpd.json"), '{"threshold":0.7}\n');
  execFileSync("git", ["init", "-q", dir]);
  for (const [rel, text] of Object.entries(files)) {
    const abs = join(dir, rel);
    if (text === null) { execFileSync("rm", ["-rf", abs]); continue; }
    mkdirSync(dirname(abs), { recursive: true });
    writeFileSync(abs, text);
  }
  return dir;
}
const ids = (dir) => scan(dir).findings.map((f) => f.id);
const area = (name) => `# ${name} — a job\n\nWhat it is.\n`;

test("templates scaffold: a repo built from the templates has no error", () => {
  const errors = scan(repo()).findings.filter((f) => f.level === "error");
  assert.deepEqual(errors, []);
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
  writeFileSync(join(dir, "AGENTS.md"), root.replace("## Gotchas", "## Traps").replace("- {At most five repo-wide non-negotiables absent from the manifesto.}", "- a\n- b\n- c\n- d\n- e\n- f"));
  const got = ids(dir);
  assert.ok(got.includes("root-sections") && got.includes("principles"));
});

test("npm-prose", () => {
  assert.ok(ids(repo({ "developer-docs/AGENTS.md": "# developer-docs — docs\n\nRun npm install.\n" })).includes("npm-prose"));
  assert.ok(!ids(repo()).includes("npm-prose"));
});

test("plans: names, status, type and version order", () => {
  const plan = (status, type) => `---\nversion: 1.0.0\nstatus: ${status}\ntype: ${type}\n---\n`;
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
  assert.deepEqual(Object.keys(out[0]).sort(), ["findings", "root", "waterfall", "workspace"]);
});

test("stale.py flips a verified card to stale after a cited file changes", () => {
  const dir = repo({ "src/a.ts": "one", "developer-docs/map/objects/card.md": "---\ncites: [src/a.ts]\nstatus: draft\n---\n# card\n" });
  const run = (...args) => execFileSync("python3", ["-I", join(SKILL, "scripts/stale.py"), "--map", join(dir, "developer-docs/map"), "--repo", dir, ...args], { encoding: "utf8" });
  run("--stamp", join(dir, "developer-docs/map/objects/card.md"));
  assert.match(readFileSync(join(dir, "developer-docs/map/objects/card.md"), "utf8"), /status: verified/);
  writeFileSync(join(dir, "src/a.ts"), "two");
  assert.match(run(), /stale: objects\/card\.md/);
});

test("SKILL.md: description ≤ 400, when_to_use ≤ 500, no bare §, every Files path exists", () => {
  const text = readFileSync(join(SKILL, "SKILL.md"), "utf8");
  const field = (k) => (text.match(new RegExp(`^${k}: >-\\n((?:  .*\\n)+)`, "m"))?.[1] ?? "").split(/\s+/).filter(Boolean).join(" ");
  assert.ok(field("description").length <= 400, `description is ${field("description").length}`);
  assert.ok(field("when_to_use").length <= 500);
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

test("AGENTS.root.md stays within 600 total words, 460 shared words, and 400 chars/line", () => {
  const text = readFileSync(join(TEMPLATES, "AGENTS.root.md"), "utf8");
  const countWords = (s) => s.trim().split(/\s+/).filter(Boolean).length;
  const totalWords = countWords(text);
  const sharedStart = text.indexOf("## Before planning, coding or fixing");
  const sharedWords = countWords(text.slice(sharedStart));
  assert.ok(totalWords <= 600, `AGENTS.root.md total words is ${totalWords}`);
  assert.ok(sharedWords <= 460, `AGENTS.root.md shared words is ${sharedWords}`);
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

test("checkSkillDir: cross-harness skill refs and guarded $ARGUMENTS", () => {
  const badRef = makeSkill({
    "SKILL.md": "---\nname: my-skill\ndescription: Run /my-skill or $tori-repo-review.\nwhen_to_use: Use /my-skill.\n---\nRun $tori-repo-review.\n",
  });
  const errs = checkSkillDir(badRef, "my-skill", ["my-skill"]);
  assert.ok(errs.filter((e) => /harness-specific/.test(e)).length >= 3);

  const safe = makeSkill({
    "SKILL.md": "---\nname: my-skill\ndescription: Uses $derived and /halftone.\n---\nUse `$derived` and `/halftone`.\n```sh\n/my-skill\n$tori-repo-review\n$ARGUMENTS\n```\nTarget: what the user wrote with the request (Claude Code passes it here: `$ARGUMENTS`).\n",
  });
  assert.deepEqual(checkSkillDir(safe, "my-skill", ["my-skill"]), []);

  const bareArgs = makeSkill({
    "SKILL.md": "---\nname: my-skill\ndescription: Demo skill.\n---\nTarget: $ARGUMENTS\n",
  });
  assert.ok(checkSkillDir(bareArgs, "my-skill").some((e) => /bare \$ARGUMENTS/.test(e)));
});

test("stale-path ignores fenced code blocks in AGENTS.md", () => {
  const dir = repo({
    "apps/a/AGENTS.md": `${area("apps/a")}\n\`\`\`md\nSee \`apps/a/ghost.ts\`.\n\`\`\`\n`,
    "apps/a/CLAUDE.md": "@AGENTS.md\n",
  });
  assert.deepEqual(scan(dir).findings.filter((f) => f.id === "stale-path" && f.where === "apps/a/AGENTS.md"), []);
});

test("gates guardrail warn (Minor) fires without CI/hooks and clears when wired", () => {
  const bare = repo({ "package.json": "{}" });
  const warn = scan(bare).findings.find((f) => f.id === "gates" && f.level === "warn");
  assert.ok(warn && warn.severity === "Minor");

  const withCi = repo({ "package.json": "{}", ".github/workflows/ci.yml": "name: ci\n" });
  assert.ok(!scan(withCi).findings.some((f) => f.id === "gates" && f.level === "warn"));

  const emptyClaude = repo({ "package.json": "{}", ".claude/settings.json": "{}" });
  assert.ok(scan(emptyClaude).findings.some((f) => f.id === "gates" && f.level === "warn"));

  const withClaude = repo({ "package.json": "{}", ".claude/settings.json": JSON.stringify({ hooks: { PreToolUse: [] } }) });
  assert.ok(!scan(withClaude).findings.some((f) => f.id === "gates" && f.level === "warn"));
});

test("8-skill self-check: all real plugin skills pass checkSkillDir, budgets, and architect contracts", () => {
  const skillsRoot = join(SKILL, "..");
  const allSkills = ["tori-design", "tori-design-architect", "tori-design-review", "tori-repo", "tori-repo-review", "tori-agents-writing", "too-tired-for-ts", "you-get-me"];
  for (const name of allSkills) {
    assert.deepEqual(checkSkillDir(join(skillsRoot, name), name, allSkills), [], `${name} failed checkSkillDir`);
  }
  const field = (text, k) => (text.match(new RegExp(`^${k}: >-\\n((?:  .*\\n)+)`, "m"))?.[1] ?? "").split(/\s+/).filter(Boolean).join(" ");
  for (const name of ["tori-repo", "tori-agents-writing"]) {
    const dir = join(skillsRoot, name), text = readFileSync(join(dir, "SKILL.md"), "utf8");
    assert.ok(field(text, "description").length <= 400, `${name} description > 400`);
    assert.ok(field(text, "when_to_use").length <= 500, `${name} when_to_use > 500`);
    const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? (e.name === "tests" ? [] : walk(join(d, e.name))) : [join(d, e.name)]));
    for (const f of walk(dir).filter((p) => /\.(md|py|mjs)$/.test(p) && !p.includes("/assets/templates/"))) {
      for (const [i, line] of readFileSync(f, "utf8").split("\n").entries()) {
        for (const m of line.matchAll(/§/g)) assert.match(line.slice(Math.max(0, m.index - 24), m.index), /(`\S+`|convention|conventions) ?$/, `${f}:${i + 1} has a bare §`);
      }
    }
    const files = text.split("## Files")[1].split("\n---")[0];
    for (const [, path] of files.matchAll(/^\| `([^`]+)`/gm)) assert.ok(existsSync(join(dir, path)), `${name}: missing ${path}`);
  }
  const reviewText = readFileSync(join(skillsRoot, "tori-repo-review/SKILL.md"), "utf8");
  assert.ok(field(reviewText, "description").length <= 400, "tori-repo-review description > 400");

  // tori-design-architect checks
  const archDir = join(skillsRoot, "tori-design-architect");
  const archText = readFileSync(join(archDir, "SKILL.md"), "utf8");
  assert.ok(field(archText, "description").length <= 400, "tori-design-architect description > 400");
  assert.ok(field(archText, "when_to_use").length <= 500, "tori-design-architect when_to_use > 500");
  assert.ok(archText.split("\n").length <= 250, "tori-design-architect SKILL.md > 250 lines");
  assert.ok(!/^disable-model-invocation:/m.test(archText), "tori-design-architect must remain model-invoked");
  for (const [, ref] of archText.matchAll(/`(references\/[^`]+\.md)`/g)) {
    assert.ok(existsSync(join(archDir, ref)), `tori-design-architect: missing ${ref}`);
  }
  // Binding contract: names tori-design, design-contract.md, scan.mjs, Five-Line Direction, §5, and lists tori-design first in Inputs
  for (const token of ["tori-design", "design-contract.md", "scan.mjs", "Five-Line Direction", "§5"]) {
    assert.ok(archText.includes(token), `tori-design-architect SKILL.md missing binding token "${token}"`);
  }
  const inputsSection = archText.split("## Inputs")[1]?.split("\n---")[0] ?? "";
  assert.match(inputsSection, /1\.\s+\*\*`tori-design`/, "tori-design-architect Inputs must list tori-design first");

  // kit.css hygiene
  const kitCss = readFileSync(join(archDir, "assets/kit/kit.css"), "utf8");
  assert.ok(!/--[a-z0-9-]+\s*:/i.test(kitCss), "kit.css must not declare custom properties");
  assert.ok(!/<path\b/i.test(kitCss), "kit.css must not contain inline <path");

  // Framework neutrality across tori-design-architect, design/AGENTS.md template, and wireframe-kit scan messages
  const frameworkRe = /\b(react|preact|vue|svelte|solid|vite|webpack|tsx)\b/i;
  const walkAll = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walkAll(join(d, e.name)) : [join(d, e.name)]));
  for (const f of [...walkAll(archDir), join(TEMPLATES, "developer-docs/design/AGENTS.md")]) {
    const content = readFileSync(f, "utf8");
    const m = content.match(frameworkRe);
    assert.ok(!m, `${f} names framework/bundler/language "${m?.[0]}"`);
  }
  const scanSrc = readFileSync(join(SKILL, "scripts/scan.mjs"), "utf8");
  const wfBlock = scanSrc.slice(scanSrc.indexOf("function checkWireframeKit"), scanSrc.indexOf("function checkGuardrails"));
  assert.ok(!frameworkRe.test(wfBlock), "wireframe-kit scan messages must stay framework-neutral");

  // tori-design wiring and net word budget
  const designText = readFileSync(join(skillsRoot, "tori-design/SKILL.md"), "utf8");
  assert.ok(designText.includes("tori-design-architect"), "tori-design/SKILL.md must point to tori-design-architect");
  assert.ok(field(designText, "description").length <= 1024, "tori-design description > 1024");
  const designWords = designText.trim().split(/\s+/).filter(Boolean).length;
  assert.ok(designWords <= 2880, `tori-design/SKILL.md grew to ${designWords} words (must stay ≤ 2880)`);

  const writingDir = join(skillsRoot, "tori-agents-writing");
  const writingText = readFileSync(join(writingDir, "SKILL.md"), "utf8");
  assert.ok(!/^disable-model-invocation:/m.test(writingText), "tori-agents-writing must remain model-invoked");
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
});

test("wireframe-kit: clean fixture passes; (a) stray file, (b) missing app-kit, (c) option not loading kit, (d) missing kit test fail", () => {
  const clean = repo({
    "developer-docs/design/wireframes/app-kit/kit.css": ".wf-caption { position: fixed; }\n",
    "developer-docs/design/wireframes/drafts/home/01-calm/index.html": '<link rel="stylesheet" href="/developer-docs/design/wireframes/app-kit/kit.css" />\n',
    "tests/kit.test.mjs": 'const p = "developer-docs/design/wireframes/app-kit/kit.css";\n',
  });
  assert.deepEqual(scan(clean).findings.filter((f) => f.id === "wireframe-kit"), []);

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
