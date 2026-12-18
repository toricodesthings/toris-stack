// Mirrors SKILL.md (router contract). Run: node --test skills/tori-dev/tests/
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { checkSkillDir, legacyIssues, stripFences } from "../../tori-repo/scripts/scan.mjs";

const SKILL = join(dirname(fileURLToPath(import.meta.url)), "..");
const ALL_SKILLS = readdirSync(join(SKILL, "..")).filter((d) => existsSync(join(SKILL, "..", d, "SKILL.md")));
const text = readFileSync(join(SKILL, "SKILL.md"), "utf8");
const description = text.match(/^description: >-\n((?:[ \t]+.*\n)+)/m)[1].replace(/\s+/g, " ").trim();
const section = (n) => text.split(new RegExp(`^## ${n}\\. .*$`, "m"))[1].split("\n## ")[0];
const mdIn = (dir) => readdirSync(join(SKILL, dir)).filter((f) => f.endsWith(".md")).map((f) => `${dir}/${f}`);
const read = (rel) => readFileSync(join(SKILL, rel), "utf8");

test("SKILL.md is a manual-only router within budget", () => {
  assert.deepEqual(checkSkillDir(SKILL, "tori-dev", ALL_SKILLS), []);
  assert.match(text, /^disable-model-invocation: true$/m);
  assert.match(read("agents/openai.yaml"), /allow_implicit_invocation: false/);
  assert.ok(description.startsWith("Manual only: use it only when the user asks for tori-dev by name."));
  assert.ok(description.length <= 400, `description is ${description.length} chars`);
  assert.ok(text.split("\n").length <= 150, "SKILL.md > 150 lines");
  assert.match(text, /Read <tori-dev>\/references\/worker-brief\.md before anything else\./);
});

test("SKILL.md reads manual-only siblings by path, and nothing names tori-design-architect", () => {
  for (const p of ["../tori-design/SKILL.md", "../tori-repo/SKILL.md", "../tori-agents-writing/SKILL.md"]) assert.ok(text.includes(p), `SKILL.md must name ${p}`);
  const walk = (d) => readdirSync(join(SKILL, d), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]));
  for (const rel of walk(".").filter((f) => !f.startsWith("tests"))) assert.ok(!read(rel).includes("tori-design-architect"), `${rel} names tori-design-architect`);
});

test("Playbook Directory rows match playbooks/*.md one to one, and each playbook ends in a Reply line", () => {
  const rows = [...section(2).matchAll(/^\| \[`([a-z-]+)`\]\(\.\/(playbooks\/[^)]+)\)/gm)];
  assert.equal(rows.length, 10);
  assert.deepEqual(rows.map((r) => r[2]).sort(), mdIn("playbooks").sort());
  for (const [, name, path] of rows) {
    assert.equal(path, `playbooks/${name}.md`);
    const last = read(path).trim().split("\n").at(-1);
    assert.ok(last.startsWith("**Reply:**"), `${path} does not end in a **Reply:** line`);
  }
});

test("Principles Index holds exactly 24 entries and every local principle heading", () => {
  const index = section(3);
  const entries = [...index.matchAll(/\*\*([^*]+)\*\*/g)].map((m) => m[1]);
  assert.equal(entries.length, 24);
  const headings = mdIn("principles").flatMap((f) => [...read(f).matchAll(/^### (.+)$/gm)].map((m) => m[1]));
  assert.equal(headings.length, 20);
  for (const h of headings) assert.ok(entries.includes(h), `${h} missing from the Principles Index`);
});

test("every local link in SKILL.md and the playbooks resolves", () => {
  for (const rel of ["SKILL.md", ...mdIn("playbooks")]) {
    for (const [, target] of stripFences(read(rel)).matchAll(/\]\(([^)#\s]+)[^)]*\)/g)) {
      if (/^[a-z]+:/.test(target)) continue;
      assert.ok(existsSync(join(SKILL, dirname(rel), target)), `${rel}: broken link ${target}`);
    }
  }
});

test("support files carry no frontmatter, no prefixed skill names and no legacy habits; files exist", () => {
  for (const rel of [...mdIn("playbooks"), ...mdIn("principles"), ...mdIn("references")]) {
    const body = read(rel);
    assert.ok(!body.startsWith("---"), `${rel} has frontmatter`);
    assert.ok(!/(^|[\s(`"'])[/$]tori-[a-z-]+/m.test(stripFences(body)), `${rel} uses /tori-* or $tori-*`);
    assert.deepEqual(legacyIssues(body), [], rel);
  }
  for (const rel of ["references/worker-brief.md", "references/blast-radius.md", "references/benchmark-checklist.md", "scripts/trail.mjs", "scripts/check-harness.mjs", "PONYTAIL-LICENSE"]) {
    assert.ok(existsSync(join(SKILL, rel)), `${rel} missing`);
  }
  assert.ok(read("references/worker-brief.md").trim().split("\n").length <= 35, "worker-brief.md > 35 lines");
});
