// Mirrors assets/templates/tools/link-plans.mjs, in real git worktrees.
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { lstatSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const TEMPLATES = join(dirname(fileURLToPath(import.meta.url)), "../../../../assets/templates");

// A repo with one plan, and a worktree set up with the command t3.json runs.
function checkouts(t) {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), "link plans-")));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const [main, worktree] = [join(dir, "main"), join(dir, "worktree")];
  const plan = (checkout, name) => join(checkout, "developer-docs/updates", name);
  const git = (cwd, ...args) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", ...args], { cwd, encoding: "utf8" });
  for (const d of ["developer-docs/updates", "tools"]) mkdirSync(join(main, d), { recursive: true });
  for (const f of [".gitignore", "t3.json", "tools/link-plans.mjs", "developer-docs/updates/AGENTS.md"]) writeFileSync(join(main, f), readFileSync(join(TEMPLATES, f)));
  git(main, "init", "-q");
  git(main, "add", "-A");
  git(main, "commit", "-qm", "start");
  writeFileSync(plan(main, "1.0.0.md"), "planned");
  git(main, "worktree", "add", "-q", worktree);
  const { command } = JSON.parse(readFileSync(join(TEMPLATES, "t3.json"), "utf8")).scripts.find((s) => s.runOnWorktreeCreate);
  const link = (cwd = worktree) => spawnSync(command, { cwd, encoding: "utf8", shell: true });
  assert.equal(link().status, 0);
  return { main, worktree, plan, git, link };
}

test("a worktree's plans are links that git ignores, and an edit outlives the worktree", (t) => {
  const { main, worktree, plan, git, link } = checkouts(t);
  assert.ok(!lstatSync(plan(worktree, "AGENTS.md")).isSymbolicLink());
  assert.equal(git(worktree, "status", "--porcelain"), "");
  writeFileSync(plan(worktree, "1.0.0.md"), "in progress");
  for (const checkout of [worktree, main]) assert.equal(link(checkout).status, 0);
  assert.ok(!lstatSync(plan(main, "1.0.0.md")).isSymbolicLink());
  git(main, "worktree", "remove", "--force", worktree);
  assert.equal(readFileSync(plan(main, "1.0.0.md"), "utf8"), "in progress");
});

test("a plan written in a worktree moves to the main checkout, and a shipped one leaves no link", (t) => {
  const { main, worktree, plan, link } = checkouts(t);
  writeFileSync(plan(worktree, "2.0.0.md"), "new plan");
  rmSync(plan(main, "1.0.0.md"));
  assert.equal(link().status, 0);
  assert.equal(readFileSync(plan(main, "2.0.0.md"), "utf8"), "new plan");
  assert.ok(lstatSync(plan(worktree, "2.0.0.md")).isSymbolicLink());
  assert.ok(!lstatSync(plan(worktree, "1.0.0.md"), { throwIfNoEntry: false }));
});

test("a link that an edit replaced is reported, and neither version is overwritten", (t) => {
  const { main, worktree, plan, link } = checkouts(t);
  writeFileSync(join(worktree, "edit"), "edited copy");
  renameSync(join(worktree, "edit"), plan(worktree, "1.0.0.md"));
  const { status, stderr } = link();
  assert.equal(status, 1);
  assert.match(stderr, /updates\/1\.0\.0\.md/);
  assert.equal(readFileSync(plan(main, "1.0.0.md"), "utf8"), "planned");
  assert.equal(readFileSync(plan(worktree, "1.0.0.md"), "utf8"), "edited copy");
});
