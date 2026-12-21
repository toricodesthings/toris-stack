import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { checkHarness } from "../../scripts/check-harness.mjs";

const BIN = fileURLToPath(new URL("../../scripts/check-harness.mjs", import.meta.url));
const run = (args) => spawnSync("node", [BIN, ...args], { encoding: "utf8" });
const fence = (cmd) => `\`\`\`bash\n${cmd}\n\`\`\`\n`;

const VALID = `---
name: verify-shop
description: >-
  Launch, drive and capture evidence for the shop app.
---

# Verify shop

## Launch

${fence("pnpm dev --port 5173")}
## Doctor

${fence("curl -fsS http://localhost:5173/health")}
## Drive

1. Open http://localhost:5173 in the browser tool.
2. Add one item to the cart.

## Evidence

${fence("ls artifacts/")}
## Cleanup

${fence("kill %1")}
Captured evidence under \`artifacts/\` is kept.
`;

function harness(text, folder = "verify-shop") {
  const dir = join(mkdtempSync(join(tmpdir(), "tori-harness-")), folder);
  mkdirSync(dir);
  writeFileSync(join(dir, "SKILL.md"), text);
  return join(dir, "SKILL.md");
}

test("a complete harness passes, with ordered-list steps in Drive", () => {
  assert.deepEqual(checkHarness(VALID, "verify-shop"), []);
  assert.equal(run([harness(VALID)]).status, 0);
});

test("frontmatter: name matches folder and starts with verify-, description 1 to 400 chars", () => {
  assert.deepEqual(checkHarness("# no frontmatter\n", "verify-shop"), ["missing frontmatter"]);
  assert.deepEqual(checkHarness(VALID, "verify-other"), ['name "verify-shop" must equal its folder "verify-other"']);
  const shop = VALID.replace("name: verify-shop", "name: shop");
  assert.ok(checkHarness(shop, "shop").includes('name "shop" must start with verify-'));
  const long = VALID.replace("Launch, drive and capture evidence for the shop app.", "x".repeat(401));
  assert.deepEqual(checkHarness(long, "verify-shop"), ["description is 401 chars: 1 to 400"]);
});

test("sections: order, required blocks, placeholders and kept evidence", () => {
  const swapped = VALID.replace("## Launch", "## Tmp").replace("## Doctor", "## Launch").replace("## Tmp", "## Doctor");
  assert.ok(checkHarness(swapped, "verify-shop").includes("H2 sections must be Launch, Doctor, Drive, Evidence, Cleanup, in that order"));
  const emptyLaunch = VALID.replace(fence("pnpm dev --port 5173"), "Run the dev server.\n");
  assert.deepEqual(checkHarness(emptyLaunch, "verify-shop"), ["Launch needs a non-empty fenced code block"]);
  const proseDrive = VALID.replace("1. Open", "Open").replace("2. Add", "Add");
  assert.deepEqual(checkHarness(proseDrive, "verify-shop"), ["Drive needs a non-empty fenced code block or an ordered list"]);
  assert.deepEqual(checkHarness(VALID.replace("pnpm dev", "TODO dev"), "verify-shop"), ["placeholder token left in (TODO, TBD, <command>, <app>)"]);
  const noKeep = VALID.replace("Captured evidence under `artifacts/` is kept.", "Done.");
  assert.deepEqual(checkHarness(noKeep, "verify-shop"), ["Cleanup must state that captured evidence is kept"]);
  const deletes = VALID.replace("Captured evidence under `artifacts/` is kept.", "Delete the evidence; never keep it.");
  assert.deepEqual(checkHarness(deletes, "verify-shop"), ["Cleanup must state that captured evidence is kept"]);
});

test("CLI exits 1 on usage or missing file, 2 with file: rule lines", () => {
  assert.equal(run([]).status, 1);
  assert.equal(run(["/nope/verify-x/SKILL.md"]).status, 1);
  const folder = run([tmpdir()]);
  assert.equal(folder.status, 1);
  assert.match(folder.stderr, /^.*not found\nusage:/);
  const res = run([harness(VALID.replace("pnpm dev", "TBD"))]);
  assert.equal(res.status, 2);
  assert.match(res.stderr, /SKILL\.md: placeholder token left in/);
});

test("a UI repo's harness must run measure.mjs with --fail-on hl; a non-UI repo is exempt", () => {
  const withGate = VALID.replace("ls artifacts/", "node tori-review/scripts/measure.mjs --matrix --fail-on hl\nls artifacts/");
  assert.deepEqual(checkHarness(VALID, "verify-shop", false), []);
  assert.deepEqual(checkHarness(VALID, "verify-shop", true), ["UI repo: the harness must run measure.mjs with --fail-on hl"]);
  assert.deepEqual(checkHarness(withGate, "verify-shop", true), []);
});

test("CLI: repo with a UI-only file and no measure gate exits 2, a repo without UI files exits 0", () => {
  const repo = (files) => {
    const root = mkdtempSync(join(tmpdir(), "tori-ui-"));
    mkdirSync(join(root, ".git"));
    for (const f of files) writeFileSync(join(root, f), "");
    mkdirSync(join(root, "verify-shop"));
    writeFileSync(join(root, "verify-shop/SKILL.md"), VALID);
    return join(root, "verify-shop/SKILL.md");
  };
  const ui = run([repo(["app.css"])]);
  assert.equal(ui.status, 2);
  assert.match(ui.stderr, /measure\.mjs/);
  assert.equal(run([repo(["server.js"])]).status, 0);
});
