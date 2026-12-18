// Mirrors SKILL.md (router contract). Run: node --test skills/tori-review/tests/
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { checkSkillDir, stripFences } from "../../tori-repo/scripts/scan.mjs";

const SKILL = join(dirname(fileURLToPath(import.meta.url)), "..");
const text = readFileSync(join(SKILL, "SKILL.md"), "utf8");
const description = text.match(/^description: >-\n((?:[ \t]+.*\n)+)/m)[1].replace(/\s+/g, " ").trim();

test("SKILL.md is a manual-only router within budget that dispatches fresh-context reviewers", () => {
  assert.deepEqual(checkSkillDir(SKILL, "tori-review"), []);
  assert.match(text, /^disable-model-invocation: true$/m);
  assert.ok(description.startsWith("Manual only: use it only when the user asks for tori-review by name."));
  assert.ok(description.length <= 400, `description is ${description.length} chars`);
  assert.ok(text.split("\n").length <= 150, "SKILL.md > 150 lines");
  assert.match(text, /Read <tori-review>\/references\/reviewer-brief\.md and <tori-review>\/playbooks\/<domain>\.md before anything else\./);
  assert.match(text, /fresh-context subagent/);
  assert.ok(existsSync(join(SKILL, "references/reviewer-brief.md")));
});

test("Review Directory rows match playbooks/*.md one to one, and every linked file exists", () => {
  const section = text.split("## 2. Review Directory")[1].split("\n## ")[0];
  const rows = [...section.matchAll(/^\| `([a-z-]+)` \| \[`(playbooks\/[^`]+)`\]\([^)]+\) \| \[`(references\/[^`]+)`\]/gm)];
  const listed = rows.map((r) => r[2]).sort();
  const files = readdirSync(join(SKILL, "playbooks")).filter((f) => f.endsWith(".md")).map((f) => `playbooks/${f}`).sort();
  assert.deepEqual(listed, files);
  for (const [, domain, playbook, ref] of rows) {
    assert.equal(playbook, `playbooks/${domain}.md`);
    assert.ok(existsSync(join(SKILL, ref)), `${ref} missing`);
  }
});

test("playbooks carry no frontmatter and no harness-specific skill syntax", () => {
  for (const f of readdirSync(join(SKILL, "playbooks"))) {
    const body = readFileSync(join(SKILL, "playbooks", f), "utf8");
    assert.ok(!body.startsWith("---"), `${f} has frontmatter`);
    if (f === "comments.md") assert.match(body, /contract and type contract[\s\S]*`KILL`[\s\S]*`CONTRACT-ENCODE`/);
    if (f === "state.md") for (const t of ["state-scan.mjs", "`MODEL-EXPLICIT`", "`EXHAUSTIVE-CHECK`", "typescript-best-practices/references/patterns.md"]) assert.ok(body.includes(t), `state.md must name ${t}`);
    assert.ok(!/(^|[\s(`"'])[/$]tori-[a-z-]+/m.test(stripFences(body)), `${f} uses /tori-* or $tori-*`);
  }
});
