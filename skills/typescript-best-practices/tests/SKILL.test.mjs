// Mirrors SKILL.md (model-invoked skill contract). Run: node --test skills/typescript-best-practices/tests/
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { checkSkillDir, legacyIssues, stripFences } from "../../tori-repo/scripts/scan.mjs";

const SKILL = join(dirname(fileURLToPath(import.meta.url)), "..");
const ALL_SKILLS = readdirSync(join(SKILL, "..")).filter((d) => existsSync(join(SKILL, "..", d, "SKILL.md")));
const read = (rel) => readFileSync(join(SKILL, rel), "utf8");
const text = read("SKILL.md");
const patterns = read("references/patterns.md");
const description = text.match(/^description: >-\n((?:[ \t]+.*\n)+)/m)[1].replace(/\s+/g, " ").trim();

test("SKILL.md is a model-invoked skill scoped to .ts and .tsx within budget", () => {
  assert.deepEqual(checkSkillDir(SKILL, "typescript-best-practices", ALL_SKILLS), []);
  assert.doesNotMatch(text, /^disable-model-invocation:/m);
  assert.ok(description.length <= 400, `description is ${description.length} chars`);
  assert.match(text, /^paths:\n {2}- "\*\*\/\*\.ts"\n {2}- "\*\*\/\*\.tsx"$/m);
  assert.ok(text.split("\n").length <= 80, "SKILL.md > 80 lines");
});

test("references/patterns.md holds the state-modeling sections with no frontmatter or legacy habits", () => {
  assert.ok(!patterns.startsWith("---"), "patterns.md has frontmatter");
  assert.deepEqual(legacyIssues(patterns), []);
  for (const h of ["## Discriminated unions", "## Explicit state transitions", "## Exhaustiveness"]) assert.ok(patterns.includes(`\n${h}\n`), `${h} missing`);
});

test("every local link resolves and no file uses harness-specific skill syntax", () => {
  for (const rel of ["SKILL.md", "references/patterns.md"]) {
    const body = stripFences(read(rel));
    for (const [, href] of body.matchAll(/\]\((\.{1,2}\/[^)#]+)\)/g)) assert.ok(existsSync(join(SKILL, dirname(rel), href)), `${rel} links missing ${href}`);
    assert.ok(!/(^|[\s(`"'])[/$]tori-[a-z-]+/m.test(body), `${rel} uses /tori-* or $tori-*`);
  }
});
