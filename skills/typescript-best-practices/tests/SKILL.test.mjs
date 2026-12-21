// Mirrors SKILL.md (model-invoked skill contract). Run: node --test skills/typescript-best-practices/tests/
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { legacyIssues } from "../../tori-repo/scripts/scan.mjs";

const SKILL = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel) => readFileSync(join(SKILL, rel), "utf8");
const text = read("SKILL.md");
const patterns = read("references/patterns.md");

test("SKILL.md is a model-invoked skill scoped to .ts and .tsx within budget", () => {
  assert.doesNotMatch(text, /^disable-model-invocation:/m);
  assert.match(text, /^paths:\n {2}- "\*\*\/\*\.ts"\n {2}- "\*\*\/\*\.tsx"$/m);
  assert.ok(text.split("\n").length <= 80, "SKILL.md > 80 lines");
});

test("references/patterns.md holds the state-modeling sections with no frontmatter or legacy habits", () => {
  assert.ok(!patterns.startsWith("---"), "patterns.md has frontmatter");
  assert.deepEqual(legacyIssues(patterns), []);
  for (const h of ["## Discriminated unions", "## Explicit state transitions", "## Exhaustiveness"]) assert.ok(patterns.includes(`\n${h}\n`), `${h} missing`);
});

test("every lint rule SKILL.md names is enabled as an error in the tori-repo oxlint template", () => {
  const template = JSON.parse(readFileSync(join(SKILL, "../tori-repo/assets/templates/oxlintrc.json"), "utf8"));
  const named = [...text.matchAll(/Lint: `((?:typescript|eslint)\/[\w-]+)`/g)].map((m) => m[1]);
  assert.ok(named.length >= 4, `only ${named.length} lint rules named`);
  for (const rule of named) {
    const level = [template.rules[rule]].flat()[0];
    assert.equal(level, "error", `${rule} is not enabled as an error in the template`);
  }
});
