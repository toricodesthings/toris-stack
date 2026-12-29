// Mirrors SKILL.md (router contract). Run: node --test skills/tori-review/tests/
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { SEVERITY } from "../../tori-repo/scripts/scan.mjs";

const SKILL = join(dirname(fileURLToPath(import.meta.url)), "..");
const text = readFileSync(join(SKILL, "SKILL.md"), "utf8");

test("SKILL.md is a manual-only router within budget that dispatches fresh-context reviewers", () => {
  assert.match(text, /^disable-model-invocation: true$/m);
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

test("playbooks carry no frontmatter and keep their contract terms", () => {
  for (const f of readdirSync(join(SKILL, "playbooks"))) {
    const body = readFileSync(join(SKILL, "playbooks", f), "utf8");
    assert.ok(!body.startsWith("---"), `${f} has frontmatter`);
    if (f === "comments.md") assert.match(body, /contract and type contract[\s\S]*`KILL`[\s\S]*`CONTRACT-ENCODE`/);
    if (f === "state.md") for (const t of ["state-scan.mjs", "`MODEL-EXPLICIT`", "`EXHAUSTIVE-CHECK`", "typescript-best-practices/references/patterns.md"]) assert.ok(body.includes(t), `state.md must name ${t}`);
  }
});

test("architecture.md names its vocabulary, report home and healthy verdict, and never decides Ship", () => {
  const body = readFileSync(join(SKILL, "playbooks/architecture.md"), "utf8");
  for (const t of ["codebase-design.md", "developer-docs/architecture.md", "`Healthy`", "## Rejected"]) assert.ok(body.includes(t), `architecture.md must name ${t}`);
  assert.match(text, /`architecture` never changes the Overall Verdict/);
  assert.match(text, /`architecture` runs only when the user asks about structure/);
});

test("motion.md names its scopes and verdicts and holds no motion values, which live in motion-and-physics.md", () => {
  const body = readFileSync(join(SKILL, "playbooks/motion.md"), "utf8");
  for (const t of ["**Change**", "**Sweep**", "**Gaps**", "**Excess**", "**Delete**", "**Shorten**", "**Rebuild**", "**Add**", "**Keep.**", "Considered and rejected"]) assert.ok(body.includes(t), `motion.md must name ${t}`);
  assert.doesNotMatch(body, /cubic-bezier\(|stiffness|bounce:|\d\s?ms\b/);
});

test("design and motion reviews send a landing page to its own rules", () => {
  assert.ok(existsSync(join(SKILL, "../tori-design/references/landing-pages.md")));
  for (const f of ["design.md", "motion.md"]) {
    const body = readFileSync(join(SKILL, "playbooks", f), "utf8");
    assert.match(body, /landing-pages\.md/, f);
    assert.match(body, /`--landing`/, f);
  }
});

test("design reviews protect deliberate styling on every screen, but never excuse a measured or usability break", () => {
  assert.match(readFileSync(join(SKILL, "../tori-design/references/philosophy-and-laws.md"), "utf8"), /^### Crafted On Purpose \(every screen/m);
  const body = readFileSync(join(SKILL, "playbooks/design.md"), "utf8");
  assert.match(body, /5, 6, 8 and 9 never apply to a crafted element/);
  assert.match(body, /1 to 4, 7, 10 and 11 always apply/);
});

const NEUTRAL = /\b(react|preact|vue|svelte|solid|next\.?js|nuxt|astro|vite|webpack|express|django|rails)\b/i;

test("qa.md names its harness, drivers and scopes, and stays framework neutral", () => {
  const body = readFileSync(join(SKILL, "playbooks/qa.md"), "utf8");
  for (const t of ["verify-<app>", "references/browser.md", "Scoped sign-off", "Exploratory audit"]) assert.ok(body.includes(t), `qa.md must name ${t}`);
  assert.doesNotMatch(body, NEUTRAL);
});

test("both qa scopes explore a web UI after the scripted checks, and a script confirms what exploring finds", () => {
  const body = readFileSync(join(SKILL, "playbooks/qa.md"), "utf8");
  const line = (scope) => body.split("## 3. Probe")[1].split("\n").find((l) => l.startsWith(`- **${scope}:**`));
  assert.match(line("Scoped sign-off"), /touches UI code, even one that claims no behavior change, add one exploring charter .*cancel and reopen/);
  assert.match(line("Exploratory audit"), /explore every charter/);
  assert.match(body, /A finding counts once a script under `review\/` reproduces it/);
  assert.match(body, /`unreproduced` with the exact steps\. Never drop it/);
});

test("the router installs Playwright before a repo review, and that is the only edit any review makes", () => {
  assert.match(text, /\*\*Before a `repo` review, install Playwright\.\*\* Run `node <tori-repo>\/scripts\/playwright\.mjs/);
  assert.match(text, /Beyond that Playwright install, edit no file under review/);
  assert.doesNotMatch(text, /Never edits/);
  assert.match(readFileSync(join(SKILL, "playbooks/repo.md"), "utf8"), /A `playwright` finding means the install failed or was skipped\. Never install it yourself/);
});

test("browser.md bounds the hunt for Playwright and ends it in the MCP", () => {
  const steps = readFileSync(join(SKILL, "references/browser.md"), "utf8").split("### Find Playwright")[1];
  const order = ["**This repo:**", "**The projects beside it:**", "`browser_run_code_unsafe`", "`Not checked`", "Never search the home folder or the whole disk"].map((t) => steps.indexOf(t));
  assert.ok(order.every((at, i) => at > (order[i - 1] ?? -1)), order.join());
});

test("SKILL.md serializes the reviewers that share the Playwright MCP", () => {
  assert.match(text, /`design`, `motion` and `qa` on a web UI all explore .* Run them one after the other, never in parallel/);
});

test("browser.md is the one home of the browser rule: explore in the MCP, check with a script", () => {
  const home = readFileSync(join(SKILL, "references/browser.md"), "utf8");
  assert.match(home, /^\| \*\*Explore\*\*.*design work.*`qa` \| Playwright MCP/m);
  assert.match(home, /^\| \*\*Check\*\* .*\| A script/m);
  for (const f of readdirSync(join(SKILL, ".."), { recursive: true }).filter((p) => p.endsWith(".md") && !p.endsWith("browser.md"))) {
    const body = readFileSync(join(SKILL, "..", f), "utf8");
    if (/browser script|browser-tool|(?:in|through) the Playwright MCP/.test(body) && !f.includes("templates")) assert.match(body, /references\/browser\.md/, `${f} must point to browser.md`);
    const tools = [...body.matchAll(/\bbrowser_[a-z_]+/g)].map((m) => m[0]).filter((t) => t !== "browser_evaluate");
    assert.deepEqual(tools, [], `${f}: MCP tool names live in browser.md`);
  }
});

test("code.md names its checklist and report sections, blast-radius lives here, and SKILL.md joins code with state and comments", () => {
  const body = readFileSync(join(SKILL, "playbooks/code.md"), "utf8");
  for (const t of ["code-checklist.md", "blast-radius.md", "Proven Defects", "Inferred Risks"]) assert.ok(body.includes(t), `code.md must name ${t}`);
  assert.doesNotMatch(body, NEUTRAL);
  for (const f of ["references/blast-radius.md", "references/code-checklist.md"]) assert.ok(existsSync(join(SKILL, f)), `${f} missing`);
  assert.match(text, /`code` review on source files also covers `state` and `comments`/);
  assert.match(text, /Up to 400 changed lines, \*\*one\*\* reviewer runs all three/);
  for (const t of ["state.md", "comments.md"]) assert.ok(body.includes(t), `code.md must name ${t}`);
});

test("a repo review reaches every scan check: repo.md reads the conventions and checklist, and both name every id", () => {
  const playbook = readFileSync(join(SKILL, "playbooks/repo.md"), "utf8");
  for (const t of ["scripts/scan.mjs", "references/conventions.md", "references/repo-checklist.md", "Never sample"]) assert.ok(playbook.includes(t), `repo.md must name ${t}`);
  const docs = ["references/repo-checklist.md", "../tori-repo/references/conventions.md"];
  for (const doc of docs) {
    const body = readFileSync(join(SKILL, doc), "utf8");
    assert.deepEqual(Object.values(SEVERITY).flat().filter((id) => !body.includes(`\`${id}\``)), [], `${doc} misses a scan id`);
  }
  assert.match(readFileSync(join(SKILL, docs[1]), "utf8"), /^## ICM, as adapted here$/m);
});
