// Mirrors SKILL.md (router contract). Run: node --test skills/tori-dev/tests/
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { legacyIssues } from "../../tori-repo/scripts/scan.mjs";

const SKILL = join(dirname(fileURLToPath(import.meta.url)), "..");
const text = readFileSync(join(SKILL, "SKILL.md"), "utf8");
const section = (n) => text.split(new RegExp(`^## ${n}\\. .*$`, "m"))[1].split("\n## ")[0];
const mdIn = (dir) => readdirSync(join(SKILL, dir)).filter((f) => f.endsWith(".md")).map((f) => `${dir}/${f}`);
const read = (rel) => readFileSync(join(SKILL, rel), "utf8");

test("SKILL.md is a manual-only router within budget", () => {
  assert.match(text, /^disable-model-invocation: true$/m);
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
  assert.equal(rows.length, 15);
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
  const headings = mdIn("principles").flatMap((f) => [...read(f).matchAll(/^## (.+)$/gm)].map((m) => m[1]));
  assert.equal(headings.length, 20);
  for (const h of headings) assert.ok(entries.includes(h), `${h} missing from the Principles Index`);
});

test("a bug fix is proven by script, and only four triggers start a fresh worker", () => {
  const fix = read("playbooks/fix.md");
  assert.ok(existsSync(join(SKILL, "scripts/prove.mjs")));
  assert.match(fix, /set -o pipefail; node <tori-dev>\/scripts\/prove\.mjs --fix .* --expect .* -- .* && git commit/);
  const triggers = fix.split(/^5\. /m)[1].split(/^6\. /m)[0];
  assert.deepEqual([...triggers.matchAll(/^ {3}- \*\*(.+?):\*\*/gm)].map((m) => m[1]), ["Asked", "Came back", "Boundary", "Not provable"]);
});

test("a speedup is measured once, and proof work stays in one checkout with a time limit", () => {
  assert.match(read("playbooks/perf.md"), /Nobody measures it again/);
  assert.match(read("references/benchmark-checklist.md"), /^\| over 60 s \| 1 \|/m);
  const brief = read("references/worker-brief.md");
  assert.match(brief, /no second copy, worktree or install/);
  assert.match(brief, /After 10 minutes start nothing new/);
});

test("support files carry no frontmatter and no legacy habits; files exist", () => {
  for (const rel of [...mdIn("playbooks"), ...mdIn("principles"), ...mdIn("references")]) {
    const body = read(rel);
    assert.ok(!body.startsWith("---"), `${rel} has frontmatter`);
    assert.deepEqual(legacyIssues(body), [], rel);
  }
  for (const rel of ["references/worker-brief.md", "references/benchmark-checklist.md", "scripts/trail.mjs", "scripts/check-harness.mjs", "PONYTAIL-LICENSE"]) {
    assert.ok(existsSync(join(SKILL, rel)), `${rel} missing`);
  }
  for (const rel of ["playbooks/interrogate.md", "references/blast-radius.md"]) assert.ok(!existsSync(join(SKILL, rel)), `${rel} moved to tori-review`);
  const proof = read("playbooks/proof.md");
  for (const t of ["<tori-review>/playbooks/qa.md", "<tori-review>/references/blast-radius.md", "<tori-review>/references/code-checklist.md"]) assert.ok(proof.includes(t), `proof.md must name ${t}`);
  assert.ok(text.includes("../tori-review/SKILL.md"), "SKILL.md must name ../tori-review/SKILL.md");
  assert.ok(read("references/worker-brief.md").trim().split("\n").length <= 35, "worker-brief.md > 35 lines");
});
