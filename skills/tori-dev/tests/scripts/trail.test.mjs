import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { HEADER, checkTrail } from "../../scripts/trail.mjs";

const BIN = fileURLToPath(new URL("../../scripts/trail.mjs", import.meta.url));
const run = (args, cwd) => spawnSync("node", [BIN, ...args], { encoding: "utf8", cwd });
const tmp = () => mkdtempSync(join(tmpdir(), "tori-trail-"));
const sh = (cwd, ...args) => assert.equal(spawnSync("git", args, { cwd }).status, 0, `git ${args.join(" ")}`);

function gitRepo({ ignoreTrails }) {
  const dir = tmp();
  sh(dir, "init", "-q");
  if (ignoreTrails) writeFileSync(join(dir, ".gitignore"), "trails/\n");
  writeFileSync(join(dir, "a.txt"), "a\n");
  sh(dir, "add", ".");
  sh(dir, "-c", "user.name=t", "-c", "user.email=t@t", "commit", "-qm", "init");
  return dir;
}

const unit = (decision, extra = []) => ["--unit", "u1", "--hypothesis", "h\twith tab", "--change", "c\nline", "--before", "10", "--after", "8", "--decision", decision, ...extra];
const rows = (file) => readFileSync(file, "utf8").trim().split("\n").map((l) => l.split("\t"));

test("init, append and check: a git-ignored trail records kept, reverted and verified units", () => {
  const dir = gitRepo({ ignoreTrails: true }), file = join(dir, "trails/run.tsv");
  assert.equal(run(["init", file], dir).status, 0);
  assert.equal(run(["append", file, ...unit("kept")], dir).status, 0);
  assert.equal(run(["append", file, ...unit("reverted")], dir).status, 0);
  assert.equal(run(["append", file, ...unit("verified", ["--commit", "abc1234", "--note", "done"])], dir).status, 0);
  const [head, kept, reverted, verified] = rows(file);
  assert.deepEqual(head, HEADER);
  assert.equal(kept[2], "h with tab");
  assert.equal(kept[3], "c line");
  assert.match(kept[7], /^[0-9a-f]{7,}$/);
  assert.equal(reverted[7], "none");
  assert.deepEqual(verified.slice(6), ["verified", "abc1234", "done"]);
  assert.equal(run(["check", file, "--done", "--min-units", "2"], dir).status, 0);
});

test("init outside a git repo works; on a tracked path it exits 2", () => {
  const outside = join(tmp(), "t.tsv");
  assert.equal(run(["init", outside]).status, 0);
  const dir = gitRepo({ ignoreTrails: false }), res = run(["init", join(dir, "trails/run.tsv")], dir);
  assert.equal(res.status, 2);
  assert.match(res.stderr, /trail must be git-ignored/);
  assert.equal(run(["init", join(dir, "new/deep/run.tsv")], dir).status, 2);
  assert.ok(!existsSync(join(dir, "new")), "a refused init leaves no folders behind");
});

test("usage errors exit 1", () => {
  const file = join(tmp(), "t.tsv");
  assert.equal(run([]).status, 1);
  assert.equal(run(["bogus", file]).status, 1);
  assert.equal(run(["check", file]).status, 1, "missing file");
  assert.equal(run(["append", file, ...unit("kept", ["--commit", "abc"])]).status, 1, "append before init");
  assert.equal(run(["init", file]).status, 0);
  assert.equal(run(["init", file]).status, 1, "file exists");
  assert.equal(run(["append", file, "--unit", "u"]).status, 1, "missing flags");
  assert.equal(run(["append", file, ...unit("maybe", ["--commit", "abc"])]).status, 1, "unknown decision");
  assert.equal(run(["append", file, ...unit("reverted", ["--commit", "abc"])]).status, 1, "commit with reverted");
  assert.equal(run(["append", file, ...unit("kept")]).status, 1, "no HEAD and no --commit");
  assert.equal(run(["append", file, ...unit("kept", ["--commit", "abc"]).map((a) => (a === "8" ? " " : a))]).status, 1, "whitespace-only after");
  assert.equal(run(["append", file, ...unit("kept", ["--commit", "none"])]).status, 1, "commit none with kept");
  assert.equal(run(["check", file, "--min-units", "x"]).status, 1);
  assert.equal(run(["check", file, "--wat"]).status, 1);
});

test("checkTrail reports every policy violation, and check exits 2", () => {
  const h = HEADER.join("\t"), r = (d, after, commit) => ["t", "u", "h", "c", "1", after, d, commit, ""].join("\t");
  assert.deepEqual(checkTrail("ts\tunit\n"), ["wrong header"]);
  assert.deepEqual(checkTrail(`${h}\na\tb\n`), ["row 2: 2 columns, expected 9"]);
  assert.deepEqual(checkTrail(`${h}\n${r("maybe", "1", "abc")}\n`), ['row 2: unknown decision "maybe"']);
  assert.deepEqual(checkTrail(`${h}\n${r("kept", "", "abc")}\n`), ["row 2: empty after"]);
  assert.deepEqual(checkTrail(`${h}\n${r("kept", "1", "none")}\n`), ["row 2: kept row has commit none"]);
  assert.deepEqual(checkTrail(`${h}\n${r("reverted", "1", "abc")}\n`), ["row 2: reverted row has a commit"]);
  assert.deepEqual(checkTrail(`${h}\n${r("kept", "1", "abc")}\n`, { done: true }), ["--done: last row is not verified"]);
  assert.deepEqual(checkTrail(`${h}\n${r("verified", "1", "abc")}\n`, { minUnits: 1 }), ["0 kept or reverted units, need 1"]);
  const file = join(tmp(), "bad.tsv");
  writeFileSync(file, `${h}\n${r("kept", "", "abc")}\n`);
  assert.equal(run(["check", file]).status, 2);
});
