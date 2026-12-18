// Mirrors SKILL.md (front-door contract and Mode & Scope Gate). Run: node --test skills/tori-design/tests/SKILL.test.mjs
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
const description = text.match(/^description: >-\n((?:[ \t]+.*\n)+)/m)[1].replace(/\s+/g, " ").trim();
const WIREFRAME_REFS = ["wireframe-workflow", "option-protocol", "kit-architecture", "start-brief"].map((n) => `references/${n}.md`);
const KIT = ["assets/kit/kit.css", "assets/kit/option.html"];

test("SKILL.md is a manual-only front door within budget", () => {
  assert.deepEqual(checkSkillDir(SKILL, "tori-design", ALL_SKILLS), []);
  assert.match(text, /^disable-model-invocation: true$/m);
  assert.match(read("agents/openai.yaml"), /allow_implicit_invocation: false/);
  assert.ok(description.startsWith("Manual only: use it only when the user asks for tori-design by name."));
  assert.ok(description.length <= 400, `description is ${description.length} chars`);
  assert.doesNotMatch(text, /^when_to_use:/m);
  assert.match(text, /^argument-hint: /m);
  assert.match(text, /\$ARGUMENTS/);
  const words = text.split(/\s+/).filter(Boolean).length;
  assert.ok(words <= 2880, `SKILL.md is ${words} words`);
});

test("Mode & Scope Gate comes first and excludes reviews, fixes and refinements before Wireframe", () => {
  const gateAt = text.indexOf("## Mode & Scope Gate");
  assert.ok(gateAt !== -1 && gateAt < text.indexOf("## 0. Step 0"), "gate must precede ## 0. Step 0");
  const gate = text.slice(gateAt, text.indexOf("## 0. Step 0"));
  const row = (name) => gate.split("\n").find((l) => l.includes(`**${name}`)) ?? "";
  const [review, minor, refine, wire] = ["Review", "Minor fix", "Refinement", "Wireframe"].map(row);
  for (const [name, r] of Object.entries({ review, minor, refine, wire })) assert.ok(r, `${name} row missing`);
  assert.ok(gate.indexOf(review) < gate.indexOf(minor) && gate.indexOf(minor) < gate.indexOf(refine) && gate.indexOf(refine) < gate.indexOf(wire));
  for (const r of [review, minor, refine]) assert.match(r, /\*\*0 options/);
  assert.match(review, /tori-review/);
  assert.match(refine, /at most 1 prototype\*\* only when the user explicitly asks/);
  assert.match(wire, /\*\*3 options\*\*/);
  assert.match(gate, /Default is direct edit \(0 options\)\. Never trigger 3 wireframe options for a review, bug fix, minor tweak, polish, unslop, or edit to existing UI\./);
});

test("option-protocol.md keeps reviews, bug fixes, minor fixes and polish out of the 3-option rule", () => {
  const s1 = read("references/option-protocol.md").split("## 2.")[0];
  for (const w of ["UI review", "bug fix", "minor fix", "polish"]) assert.ok(s1.includes(w), `§1 must exclude ${w}`);
  assert.match(s1, /get 0 options/);
});

test("wireframe files exist, stay neutral and hygienic, and keep their binding tokens", () => {
  for (const rel of [...WIREFRAME_REFS, ...KIT]) {
    assert.ok(existsSync(join(SKILL, rel)), `${rel} missing`);
    const body = read(rel);
    assert.ok(!body.startsWith("---"), `${rel} has frontmatter`);
    assert.deepEqual(legacyIssues(body), [], rel);
    assert.doesNotMatch(body, /\b(react|preact|vue|svelte|solid|vite|webpack|tsx)\b/i, `${rel} names a framework`);
  }
  const css = read("assets/kit/kit.css");
  assert.doesNotMatch(css, /--[\w-]+\s*:/, "kit.css declares a custom property");
  assert.doesNotMatch(css, /<path/);
  const flow = read("references/wireframe-workflow.md");
  for (const t of ["tori-design", "design-contract.md", "scan.mjs", "Five-Line Direction", "§5"]) assert.ok(flow.includes(t), `wireframe-workflow.md lost ${t}`);
  assert.match(flow.split("## Inputs")[1].split("\n## ")[0], /1\. \*\*tori-design\*\*/);
});

test("every local link in SKILL.md and the wireframe references resolves", () => {
  for (const rel of ["SKILL.md", ...WIREFRAME_REFS]) {
    for (const [, target] of stripFences(read(rel)).matchAll(/\]\(([^)#\s]+)[^)]*\)/g)) {
      if (/^[a-z]+:/.test(target)) continue;
      assert.ok(existsSync(join(SKILL, dirname(rel), target)), `${rel}: broken link ${target}`);
    }
  }
});

test("tori-design-architect is gone", () => {
  assert.ok(!existsSync(join(SKILL, "..", "tori-design-architect")));
});
