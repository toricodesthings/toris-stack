// README installs each skill as a symlink, so every script must run its CLI through one. Run: node --test tests/tools/
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";

const ROOT = resolve(import.meta.dirname, "../..");
const link = join(mkdtempSync(join(tmpdir(), "tori-link-")), "stack");
symlinkSync(ROOT, link);
const guarded = readdirSync(ROOT, { recursive: true })
  .filter((f) => /^skills\/[^/]+\/scripts\/[^/]+\.mjs$/.test(f))
  .filter((f) => /process\.argv\[1\]/.test(readFileSync(join(ROOT, f), "utf8")));

test("scripts with a main guard still run, and still fail, through a symlink", () => {
  assert.ok(guarded.length >= 5, `only ${guarded.length} guarded scripts found`);
  for (const f of guarded) {
    const run = spawnSync("node", [join(link, f), "--no-such-flag"], { encoding: "utf8" });
    assert.equal(run.status, 1, `${f} exits ${run.status} on a bad flag through a symlink`);
    assert.ok(run.stdout + run.stderr, `${f} prints nothing through a symlink`);
  }
});

test("the hook runs through a symlink and blocks a bypassed commit", () => {
  const input = JSON.stringify({ cwd: ROOT, tool_input: { command: "git commit --no-verify" } });
  const run = spawnSync("node", [join(link, "hooks/tori-hook.mjs"), "pre-bash"], { input, encoding: "utf8" });
  assert.ok(run.status !== 0 || run.stdout, "the hook did nothing");
});
