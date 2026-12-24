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

test("a risky fix gets one short review for missed cases, never a second proof", () => {
  const fix = read("playbooks/fix.md");
  assert.match(fix, /\*\*Came back\*\* or \*\*Boundary\*\* holds, add `--break`/);
  const kickoff = fix.split("\n").find((line) => line.startsWith("   > "));
  for (const part of ["<tori-dev>/references/worker-brief.md", "rerun neither", "<the BREAKS lines>", "live: not checked", "Aim for 4 turns", "drop none"]) assert.ok(kickoff.includes(part), `the kickoff lost "${part}"`);
  assert.match(fix, /Any `not run` on a risk the worker believes is real: `INCONCLUSIVE`/);
  assert.match(read("playbooks/proof.md"), /and changes code the first reviewer never saw/);
});

test("the lead builds an approved plan itself, and workers only check, search or explore", () => {
  const workers = section(5);
  assert.match(workers, /\*\*You build\.\*\* An approved plan, /);
  assert.match(workers, /\*\*Workers check, search or explore\.\*\*/);
  assert.match(read("playbooks/implement.md"), /You build it yourself; no worker does\./);
  for (const body of [text, read("playbooks/implement.md")]) assert.doesNotMatch(body, /hand units to|worker owns|UI workers/);
  const contract = readFileSync(join(SKILL, "../tori-repo/assets/templates/developer-docs/updates/AGENTS.md"), "utf8");
  assert.match(contract, /never hands the build to a subagent/);
});

test("the lead fixes a reviewer's findings itself, and reruns the check instead of the review", () => {
  assert.match(section(5), /\*\*You fix what they find\.\*\*/);
  assert.doesNotMatch(section(5), /follow-ups/);
  const closing = read("playbooks/proof.md").split(/^5\. /m)[1].split(/^6\. /m)[0];
  assert.match(closing, /fixes each finding itself.*no worker is started to fix/);
  assert.match(closing, /another reviewer only when a fix meets a trigger in \[`fix\.md`\]/);
  assert.match(closing, /never waves a finding away\. It is dismissed only by real output that disproves it.*Anything else stays open, and the verdict stays `NOT VERIFIED`/);
  assert.match(read("playbooks/implement.md"), /Fix its findings yourself/);
  assert.match(read("../tori-review/SKILL.md"), /this session does the fixing itself, never through a subagent/);
  assert.match(read("../tori-repo/assets/templates/developer-docs/updates/AGENTS.md"), /the builder fixes them itself/);
});

test("a bare version routes by the plan's steps, and every route opens a real file", () => {
  assert.match(section(1), /`implement 3\.1\.0`[^\n]*`developer-docs\/updates\/X\.Y\.Z\.md`[^\n]*never from the short prompt/);
  assert.match(section(2), /opens the plan too, and the next one opens everything \[`implement`\]/);
  const implement = read("playbooks/implement.md");
  const first = implement.split(/^1\. /m)[1].split(/^2\. /m)[0];
  assert.match(first, /^\*\*Route every step before the first edit\.\*\*/);
  const routes = Object.fromEntries([...first.matchAll(/^ {3}\| \*\*(\w+):\*\* [^|]+ \| ([^|]+) \|/gm)].map((m) => [m[1], m[2]]));
  assert.deepEqual(Object.keys(routes), ["UI", "TypeScript", "Bug", "Structure", "Speed", "Repo", "Writing"]);
  assert.match(routes.UI, /<tori-design>\/SKILL\.md/);
  for (const [name, target] of Object.entries(routes)) {
    const path = target.match(/<(tori-[\w-]+)>\/SKILL\.md|\]\(\.\/([\w-]+\.md)\)|the `([\w-]+)` skill/);
    assert.ok(path, `${name} names nothing to read`);
    const file = path[2] ? `playbooks/${path[2]}` : `../${path[1] ?? path[3]}/SKILL.md`;
    assert.ok(existsSync(join(SKILL, file)), `${name} points at missing ${file}`);
  }
  assert.match(read("playbooks/plan.md"), /its routes, from the table in \[`implement\.md`\]/);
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
