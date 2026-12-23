import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../../../../../..");
const HOOK = join(ROOT, "skills/tori-repo/assets/templates/githooks/pre-commit");

// A stack dir whose repo scan is a no-op, so only the checks under test can fail the hook.
const STACK = mkdtempSync(join(tmpdir(), "tori-stack-"));
mkdirSync(join(STACK, "skills/tori-repo/scripts"), { recursive: true });
writeFileSync(join(STACK, "skills/tori-repo/scripts/scan.mjs"), "");
cpSync(join(ROOT, "skills/tori-repo/scripts/links.py"), join(STACK, "skills/tori-repo/scripts/links.py"));
// Copies, not links: the scripts only run when invoked by their real path.
for (const skill of ["tori-review", "tori-design", "tori-agents-writing"]) cpSync(join(ROOT, "skills", skill), join(STACK, "skills", skill), { recursive: true });

function repo(files = {}) {
  const dir = mkdtempSync(join(tmpdir(), "tori-precommit-"));
  const git = (...a) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", ...a], { cwd: dir });
  git("init", "-q");
  writeFileSync(join(dir, "README.md"), "# Demo\n");
  mkdirSync(join(dir, "developer-docs/archive/1.0.0"), { recursive: true });
  writeFileSync(join(dir, "developer-docs/archive/1.0.0/plan.md"), "# Plan\n");
  git("add", "-A");
  git("commit", "-qm", "init");
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, name)), { recursive: true });
    writeFileSync(join(dir, name), text);
  }
  git("add", "-A");
  return dir;
}
const run = (dir, env = {}) =>
  spawnSync("/bin/sh", [HOOK], { cwd: dir, encoding: "utf8", env: { ...process.env, TORI_STACK_DIR: STACK, ...env } });

test("clean staged change passes", () => {
  assert.equal(run(repo({ "a.css": ".a { color: red; }\n" })).status, 0);
});

test("a hard-line design violation blocks the commit", () => {
  const res = run(repo({ "a.html": "<p>Ship \u{1F680}</p>\n" }));
  assert.notEqual(res.status, 0);
  assert.match(res.stdout, /icon\.emoji/);
});

test("a banned word in a staged .md blocks the commit", () => {
  const res = run(repo({ "notes.md": "# Notes\n\nWe leverage a seamless tapestry.\n" }));
  assert.notEqual(res.status, 0);
});

test("modifying an archive file blocks the commit", () => {
  const res = run(repo({ "developer-docs/archive/1.0.0/plan.md": "# Plan\n\nedited\n" }));
  assert.equal(res.status, 1);
  assert.match(res.stderr, /archive is frozen/);
});

test("a committed design archive is frozen too, and design drafts skip the app's design scan", () => {
  const dir = repo({ "developer-docs/design/logo/archive/a/notes.md": "# A\n", "developer-docs/design/logo/drafts/a.html": "<p>Ship \u{1F680}</p>\n" });
  assert.equal(run(dir).status, 0);
  execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "commit", "-qm", "design"], { cwd: dir });
  writeFileSync(join(dir, "developer-docs/design/logo/archive/a/notes.md"), "# B\n");
  execFileSync("git", ["add", "-A"], { cwd: dir });
  assert.match(run(dir).stderr, /archive is frozen/);
});

test("package.json without pnpm exits 1 instead of skipping", () => {
  const bin = mkdtempSync(join(tmpdir(), "tori-nopnpm-"));
  const res = run(repo({ "package.json": "{}\n" }), { PATH: bin });
  assert.equal(res.status, 1);
  assert.match(res.stderr, /pnpm not found/);
});

test("a staged file name with a space is still scanned", () => {
  const res = run(repo({ "my page.html": "<p>Ship \u{1F680}</p>\n" }));
  assert.notEqual(res.status, 0);
  assert.match(res.stdout, /icon\.emoji/);
});
