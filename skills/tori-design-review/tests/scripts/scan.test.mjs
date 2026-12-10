// scan.mjs with a design contract, deviations and --since. Run: node --test skills/tori-design-review/tests/
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const SCAN = join(dirname(fileURLToPath(import.meta.url)), "../../scripts/scan.mjs");
const CONTRACT = (deviations = "") => `# Design contract

## Files
tokens: src/app.css

## Tokens
ink.primary: --ink-primary

## Colours
accent: --accent
foreign.google: #4285f4 | provider mark

## Type
ladder: --t-body

## Deviations
${deviations}`;

function app(contract, extra = {}) {
  const dir = mkdtempSync(join(tmpdir(), "tori-scan-"));
  const files = {
    "design-contract.md": contract,
    "src/app.css": ":root { --t-body: 16px; --ink-primary: #eee; --accent: #fa0; }\n",
    "src/other.css": ":root { --sneaky: 1; --radix-x: 2; }\np {\n  font-size: 13px;\n  color: #abcdef;\n}\n.g {\n  color: #4285f4;\n}\n",
    ...extra,
  };
  for (const [rel, text] of Object.entries(files)) { mkdirSync(dirname(join(dir, rel)), { recursive: true }); writeFileSync(join(dir, rel), text); }
  return dir;
}
const run = (dir, ...a) => execFileSync("node", [SCAN, "src", ...a], { cwd: dir, encoding: "utf8" });

test("contract: undeclared token, colour outside the contract, raw size; foreign colour and runtime var pass", () => {
  const out = run(app(CONTRACT()));
  assert.match(out, /token\.undeclared x1/);
  assert.match(out, /--sneaky/);
  assert.doesNotMatch(out, /--radix-x/);
  assert.match(out, /color\.not-in-contract x1/);
  assert.match(out, /#abcdef/);
  assert.doesNotMatch(out, /4285f4/);
  assert.match(out, /type\.raw-size x1/);
});

test("contract: a listed token the token file lacks is reported", () => {
  assert.match(run(app(CONTRACT().replace("--ink-primary", "--ink-gone"))), /--ink-gone is listed in the contract/);
});

test("contract: a deviation suppresses its rule ID and prints the reason", () => {
  const out = run(app(CONTRACT("type.raw-size: 13px | legacy island")));
  assert.doesNotMatch(out, /^  type\.raw-size x/m);
  assert.match(out, /suppressed by contract deviation: type\.raw-size x1 \(13px \| legacy island\)/);
});

test("--since reports only lines changed since the ref", () => {
  const dir = app(CONTRACT());
  const git = (...a) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", ...a], { cwd: dir });
  git("init", "-q"); git("add", "-A"); git("commit", "-qm", "base");
  assert.match(run(dir, "--since", "HEAD"), /0 findings/);
  writeFileSync(join(dir, "src/other.css"), `${readFileSync(join(dir, "src/other.css"), "utf8")}h1 {\n  font-size: 30px;\n}\n`);
  const out = run(dir, "--since", "HEAD");
  assert.match(out, /1 findings/);
  assert.match(out, /type\.raw-size/);
  assert.doesNotMatch(out, /abcdef/);
});

test("no contract: raw colours keep their own ID", () => {
  const dir = app(CONTRACT());
  execFileSync("rm", [join(dir, "design-contract.md")]);
  const out = run(dir);
  assert.match(out, /color\.raw-colour-outside-token/);
  assert.doesNotMatch(out, /token\.undeclared/);
});
