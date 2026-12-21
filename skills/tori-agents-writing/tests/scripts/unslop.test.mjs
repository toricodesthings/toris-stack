// Mirrors scripts/unslop.mjs (convention 7).
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { lint, parseLexicon } from "../../scripts/unslop.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const SCRIPT = join(HERE, "../../scripts/unslop.mjs");
const ROOT = join(HERE, "../../../..");
const run = (...args) => spawnSync("node", [SCRIPT, ...args], { encoding: "utf8", cwd: ROOT });

test("the lexicon is parsed from the reference's section 4 table, one entry per category at least", () => {
  const lexicon = parseLexicon();
  const categories = new Set(lexicon.map((x) => x.category));
  assert.ok(lexicon.length > 30);
  for (const c of ["Plain words", "AI tell-words", "Filler adverbs", "Throat-clearing", "Chatbot openers and closers"]) assert.ok(categories.has(c), c);
});

test("every category catches bad prose", () => {
  const lexicon = parseLexicon();
  for (const { category, term } of lexicon) assert.ok(lint(`We ${term} here.`, lexicon).some((f) => f.category === category), `${category}: ${term}`);
  const cats = (text) => lint(text, lexicon).map((f) => f.category);
  assert.deepEqual(cats("It said “hi”."), ["Curly quotes"]);
  assert.deepEqual(cats("Ship it 🚀."), ["Decorative emoji"]);
  assert.deepEqual(cats("Fast — and small."), ["Em-dash"]);
  assert.deepEqual(cats("Fast – and small."), ["En-dash join"]);
  assert.deepEqual(cats("See §1A–B, `24px` – `32px`, and the icon–label gap: `a.ts` → `b.ts` ↔ `c.ts`."), []);
});

test("code fences, inline code, link targets, frontmatter, H1 em-dash and numeric ranges are exempt", () => {
  const text = "---\nname: leverage\n---\n# src — the app\n\nRun `leverage` in 1–2 steps, see [docs](https://x.io/delve).\n\n```\nutilize — it\n```\n";
  assert.deepEqual(lint(text), []);
  assert.equal(lint("Leveraged words still count? No: leverage does.").length, 1);
});

test("exit codes: 0 clean, 2 findings, 1 usage; README passes", () => {
  const dir = mkdtempSync(join(tmpdir(), "unslop-"));
  writeFileSync(join(dir, "good.md"), "# good — clean\n\nPlain words.\n");
  writeFileSync(join(dir, "bad.md"), "We delve into it.\n");
  assert.equal(run(join(dir, "good.md")).status, 0);
  const bad = run(join(dir, "bad.md"));
  assert.equal(bad.status, 2);
  assert.match(bad.stdout, /bad\.md:1 {2}AI tell-words: "delve"/);
  assert.equal(run(join(dir, "bad.md"), "--fail-on", "none").status, 0);
  assert.equal(run("--fail-on", "most").status, 1);
  assert.equal(run(join(dir, "missing.md")).status, 1);
  assert.equal(run("README.md").status, 0);
});

test("the §2 word rules are table terms, and the structural pass wants one H1 and no skipped level", () => {
  const terms = ["please", "simply", "easy", "quickly", "In this section, we will", "click here", "etc.", "e.g.", "i.e.", "vs.", "(s)", "could potentially"];
  const lexicon = parseLexicon().map((e) => e.term.toLowerCase());
  for (const t of terms) assert.ok(lexicon.includes(t.toLowerCase()), `${t} is not in the Banned column`);
  assert.equal(lint("Add the file(s) now.").length, 1);
  assert.equal(lint("Add files, tools, etc. today.").length, 1);
  const headings = lint("# One\n\n# Two\n\n### Skipped\n").map((f) => f.target);
  assert.deepEqual(headings, ["one H1 per doc", "no skipped level: H1 to H3"]);
  assert.deepEqual(lint("# One\n\n## Two\n\n### Three\n"), []);
});

test("a doc with no H1, or one that opens at H3, is flagged", () => {
  assert.ok(lint("## Only two\n\ntext\n").some((f) => f.match === "(no H1)"));
  assert.ok(lint("### Opens deep\n").length >= 1);
  assert.deepEqual(lint("plain text, no headings\n"), []);
});
