// The shared tori/* lint plugin. Run: node --test skills/tori-design/tests/
// Resolves oxlint and svelte from this repo's root node_modules (installed via pnpm install), with env/sibling fallbacks.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { COVERS } from "../../lint/tori.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = join(HERE, "../../../..");
const PLUGIN = join(HERE, "../../lint/tori.mjs");
const SIBLINGS = join(REPO_ROOT, "..");
const OXLINT = [process.env.ORLINT_BIN, join(REPO_ROOT, "node_modules/.bin/oxlint"), join(SIBLINGS, "Cadence/node_modules/.bin/oxlint")].find((p) => p && existsSync(p));
const SVELTE = [process.env.SVELTE_MODULES, existsSync(join(REPO_ROOT, "node_modules/svelte")) && join(REPO_ROOT, "node_modules"), join(SIBLINGS, "Wisp/apps/desktop/node_modules")].find((p) => p && existsSync(p));
const REGISTRY = readFileSync(join(HERE, "../../rules.md"), "utf8");
const NO_SKIP = process.env.CI === "true" || process.env.TORI_NO_SKIP === "1";
if (NO_SKIP && (!OXLINT || !SVELTE)) {
  throw new Error(`tori.test.mjs requires pinned oxlint and svelte in CI (oxlint=${OXLINT ?? "missing"}, svelte=${SVELTE ?? "missing"}); run pnpm install`);
}

test("every rule maps to registry IDs that exist, and the vocabulary rule is registered", () => {
  for (const [name, ids] of Object.entries(COVERS)) for (const id of ids) assert.ok(REGISTRY.includes(`\`${id}\``), `${name} covers unknown ${id}`);
  assert.ok(REGISTRY.includes("| `copy.vocabulary` |"));
});

const CONTRACT = `# Design contract

## Files
tokens: tokens.css
primitives: src/primitives

## Colours
foreign.google: #4285f4 | provider mark

## Type
fonts: --font-display, --font-sans

## Vocabulary
login: sign in
`;
const rules = Object.keys(COVERS);
const CONFIG = { jsPlugins: [PLUGIN], rules: Object.fromEntries(rules.map((r) => [`tori/${r}`, "error"])) };

function lint(files, { svelte = false } = {}) {
  const dir = mkdtempSync(join(tmpdir(), "tori-lint-"));
  const all = { "design-contract.md": CONTRACT, "tokens.css": "", "o.json": JSON.stringify(CONFIG), ...files };
  for (const [rel, text] of Object.entries(all)) { mkdirSync(dirname(join(dir, rel)), { recursive: true }); writeFileSync(join(dir, rel), text); }
  if (svelte) symlinkSync(SVELTE, join(dir, "node_modules"));
  let out = "";
  try { out = execFileSync(OXLINT, ["-c", "o.json", "src"], { cwd: dir, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }); } catch (e) { out = e.stdout + e.stderr; }
  return [...out.matchAll(/tori\(([a-z-]+)\)/g)].map((m) => m[1]);
}
const opts = { skip: !OXLINT && "oxlint not found" };

const CASES = {
  "surface-tokens": [`export const A = () => <div className="surface-card" style={{ boxShadow: "rgb(0 0 0 / 0.4)", fill: "#4285f4" }} />;`, `export const A = () => <div className="bg-slate-800 text-white" />;`, 2],
  "focus-ring": [`export const A = () => <button className="outline-none focus-visible:ring-2" />;`, `export const A = () => <button className="outline-none" />;`, 1],
  layers: [`export const A = () => <div className="z-10" />;`, `export const A = () => <div className="z-50" />;`, 1],
  motion: [`export const A = () => <div className="transition-opacity ease-out" />;`, `export const A = () => <div className="transition-all ease-in" />;`, 2],
  fonts: [`export const A = () => <p style={{ fontFamily: "var(--font-sans)" }} />;`, `export const A = () => <p className="font-['Inter']" />;`, 1],
  "raw-size": [`export const A = () => <p className="text-[length:var(--t-body)]" />;`, `export const A = () => <p className="text-sm text-[13px]" />;`, 2],
  "no-dom-title": [`export const A = () => <><svg><title>x</title></svg><iframe title="x" /></>;`, `export const A = () => <span title="x" />;`, 1],
  "icon-label": [`export const A = () => <button aria-label="Close"><svg /></button>;`, `export const A = () => <button><svg /></button>;`, 1],
  "no-arbitrary-grid": [`export const A = () => <div className="p-[16px] mt-[2px]" />;`, `export const A = () => <div className="p-[13px]" />;`, 1],
  "primitive-boundary": [`import { Dialog } from "@radix-ui/react-dialog";\nexport const A = () => <button />;`, null, 0],
  "no-ui-emoji": [`export const A = () => <p>Done</p>;`, `export const A = () => <p>Done 🚀</p>;`, 1],
  "ui-vocabulary": [`export const A = () => <p>Sign in</p>;`, `export const A = () => <p>Unlock a login</p>;`, 2],
};
for (const [rule, [valid, invalid, count]] of Object.entries(CASES)) {
  test(`tori/${rule}: valid passes, invalid is reported`, opts, () => {
    assert.deepEqual(lint({ "src/A.tsx": valid }).filter((r) => r === rule), rule === "primitive-boundary" ? ["primitive-boundary", "primitive-boundary"] : []);
    if (invalid) assert.equal(lint({ "src/A.tsx": invalid }).filter((r) => r === rule).length, count);
  });
}

test("tori/contract reports a malformed contract once", opts, () => {
  const dir = { "src/A.tsx": "export const A = 1;", "src/B.tsx": "export const B = 1;", "src/primitives/.keep": "" };
  assert.deepEqual(lint(dir).filter((r) => r === "contract"), []);
  assert.equal(lint({ ...dir, "design-contract.md": CONTRACT + "\n## Colors\n" }).filter((r) => r === "contract").length, 1);
});

test("tori/primitive-boundary allows the contract's primitives folder", opts, () => {
  assert.deepEqual(lint({ "src/primitives/Button.tsx": `import * as D from "@radix-ui/react-dialog";\nexport const B = () => <button>Save</button>;` }), []);
});

test("token files are exempt from colour and size rules", opts, () => {
  assert.deepEqual(lint({ "src/x.ts": `export const c = "#abcdef";`, "tokens.css": "" }).filter((r) => r === "surface-tokens"), ["surface-tokens"]);
});

test("plain .ts files are linted (not only components)", opts, () => {
  assert.equal(lint({ "src/logos.ts": `export const brand = "#e11d48";` }).filter((r) => r === "surface-tokens").length, 1);
});

test("tori/* rules read .svelte markup and <style>", { skip: (!OXLINT && "oxlint not found") || (!SVELTE && "svelte not found") }, () => {
  const hits = lint({ "src/C.svelte": `<script lang="ts">\n  import { Dialog } from "bits-ui";\n</script>\n<button class="p-2"><svg></svg></button>\n<style>\n  p { font-family: Georgia; z-index: 99; }\n</style>\n` }, { svelte: true });
  for (const r of ["fonts", "layers", "primitive-boundary", "icon-label"]) assert.ok(hits.includes(r), `${r} missing in ${hits}`);
});
