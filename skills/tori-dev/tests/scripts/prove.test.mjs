import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";

const BIN = fileURLToPath(new URL("../../scripts/prove.mjs", import.meta.url));
const BUGGY = "module.exports = (laps) => laps[0] ?? 0;\n";
const FIXED = "module.exports = (laps) => laps.reduce((sum, n) => sum + n, 0);\n";
const CHECK = 'const got = require("./total.js")([1, 2, 3]);\nif (got !== 6) { console.error(`expected 6, got ${got}`); process.exit(1); }\nconsole.log("total ok");\n';
const SYMPTOM = "expected 6, got 1";

function repo({ now = FIXED, check = CHECK } = {}) {
  const dir = mkdtempSync(join(tmpdir(), "tori-prove-"));
  const git = (...args) => assert.equal(spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", ...args], { cwd: dir }).status, 0);
  writeFileSync(join(dir, "total.js"), BUGGY);
  git("init", "-q");
  git("add", ".");
  git("commit", "-qm", "init");
  writeFileSync(join(dir, "total.js"), now);
  writeFileSync(join(dir, "check.js"), check);
  return { dir, git, source: () => readFileSync(join(dir, "total.js"), "utf8") };
}
const prove = (dir, { fix = ["total.js"], expect = SYMPTOM, extra = [], command = ["node", "check.js"] } = {}) =>
  spawnSync("node", [BIN, ...fix.flatMap((f) => ["--fix", f]), "--expect", expect, ...extra, "--", ...command], { cwd: dir, encoding: "utf8" });
const clean = (dir) => assert.ok(!existsSync(join(dir, ".git/tori-prove")), "a backup folder was left behind");

test("a fix is proven when the command shows the symptom without it and passes with it", () => {
  const { dir, git, source } = repo();
  const run = prove(dir);
  assert.equal(run.status, 0, run.stdout + run.stderr);
  assert.match(run.stdout, /^PROVEN[\s\S]*expected 6, got 1[\s\S]*total ok/);
  assert.equal(source(), FIXED);
  clean(dir);
  git("add", ".");
  git("commit", "-qm", "fix");
  assert.equal(prove(dir).status, 2, "a committed fix has nothing to prove against HEAD");
  assert.equal(prove(dir, { extra: ["--base", "HEAD~1"] }).status, 0);
});

test("a check that cannot catch the bug, or fails for another reason, proves nothing", () => {
  const blind = repo({ check: 'console.log("ok");\n' });
  assert.match(prove(blind.dir).stdout, /NOT PROVEN: the command passes without the fix/);
  const broken = repo({ check: 'require("./nowhere.js");\n' });
  const run = prove(broken.dir);
  assert.equal(run.status, 2);
  assert.match(run.stdout, /never prints "expected 6, got 1"/);
  for (const r of [blind, broken]) {
    assert.equal(r.source(), FIXED);
    clean(r.dir);
  }
});

test("a fix that does not work, or changed nothing, is not proven", () => {
  const wrong = repo({ now: "module.exports = () => 5;\n" });
  assert.match(prove(wrong.dir).stdout, /NOT PROVEN: the command still fails with the fix[\s\S]*got 5/);
  const none = repo({ now: BUGGY });
  assert.match(prove(none.dir).stdout, /same as HEAD/);
});

test("files the fix added or deleted are put back, with their mode", () => {
  const { dir, git } = repo();
  writeFileSync(join(dir, "old.js"), "module.exports = 1;\n");
  git("add", "old.js");
  git("commit", "-qm", "old");
  spawnSync("rm", [join(dir, "old.js")]);
  mkdirSync(join(dir, "lib"));
  writeFileSync(join(dir, "lib/sum.js"), "module.exports = (l) => l.reduce((a, b) => a + b, 0);\n", { mode: 0o755 });
  writeFileSync(join(dir, "total.js"), 'module.exports = require("./lib/sum.js");\n');
  const run = prove(dir, { fix: ["total.js", "lib/sum.js", "old.js"] });
  assert.equal(run.status, 0, run.stdout + run.stderr);
  assert.ok(!existsSync(join(dir, "old.js")));
  assert.equal(statSync(join(dir, "lib/sum.js")).mode & 0o777, 0o755);
  clean(dir);
});

test("a hanging command times out and an interrupted run restores the fix", async () => {
  const hang = `${CHECK.replace("process.exit(1);", "setInterval(() => {}, 1000); return;").replace("if (got", "(() => { if (got")}})();\n`;
  const { dir, source } = repo({ check: hang });
  const slow = prove(dir, { extra: ["--timeout", "1"] });
  assert.equal(slow.status, 2);
  assert.match(slow.stdout, /timed out without the fix/);
  assert.equal(source(), FIXED);
  const child = spawn("node", [BIN, "--fix", "total.js", "--expect", SYMPTOM, "--", "node", "check.js"], { cwd: dir });
  const ended = new Promise((done) => child.on("exit", done));
  for (let i = 0; i < 100 && source() !== BUGGY; i++) await sleep(50);
  assert.equal(source(), BUGGY, "the run never reached the base files");
  await sleep(200);
  child.kill("SIGTERM");
  assert.equal(await ended, 1);
  assert.equal(source(), FIXED);
  clean(dir);
});

test("a killed run's backup is never overwritten", () => {
  const { dir, source } = repo();
  mkdirSync(join(dir, ".git/tori-prove"));
  const run = prove(dir);
  assert.equal(run.status, 1);
  assert.match(run.stderr, /Your fix is in .*tori-prove/);
  assert.equal(source(), FIXED);
});

test("usage errors exit 1 and touch nothing", () => {
  const { dir, source } = repo();
  assert.equal(prove(dir, { fix: ["missing.js"] }).status, 1);
  assert.equal(prove(dir, { fix: ["."] }).status, 1);
  assert.equal(prove(dir, { extra: ["--base", "nope"] }).status, 1);
  assert.equal(prove(dir, { command: [] }).status, 1);
  assert.equal(prove(dir, { command: ["no-such-binary"] }).status, 1);
  assert.equal(source(), FIXED);
  clean(dir);
});
