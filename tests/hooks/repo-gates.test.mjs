// Mirrors hooks/repo-gates.mjs. Runs the real hook, pnpm and oxfmt; only the repo under test is a fixture.
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { gitCalls, isRealPush, parseFormatScript, pushFailure } from "../../hooks/repo-gates.mjs";

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const HOOK = join(REPO_ROOT, "hooks/tori-hook.mjs");
const UGLY = "export const a   =  1\n";
const PRETTY = "export const a = 1;\n";
const LINT = "node -e \"process.exit(require('fs').existsSync('bad.txt') ? (console.log('bad.txt is here'), 1) : 0)\"";

const git = (dir, ...a) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", ...a], { cwd: dir });
const hook = (args, payload) => spawnSync("node", [HOOK, ...args], { input: JSON.stringify(payload), encoding: "utf8" });
const push = (dir, command = "git push") => hook(["pre-bash"], { cwd: dir, tool_input: { command } });

function repo(scripts, agents = "# Demo\n\nPlans live in developer-docs/.\n") {
  const dir = mkdtempSync(join(tmpdir(), "tori-gates-"));
  mkdirSync(join(dir, "src"));
  writeFileSync(join(dir, "AGENTS.md"), agents);
  writeFileSync(join(dir, ".gitignore"), "node_modules\n");
  writeFileSync(join(dir, "package.json"), JSON.stringify({ name: "demo", private: true, type: "commonjs", scripts }));
  symlinkSync(join(REPO_ROOT, "node_modules"), join(dir, "node_modules"));
  git(dir, "init", "-q");
  git(dir, "add", "-A");
  git(dir, "commit", "-qm", "init");
  return dir;
}

function edit(dir, name, text = UGLY) {
  const file = join(dir, name);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, text);
  const res = hook(["post-edit"], { cwd: dir, tool_input: { file_path: file } });
  assert.equal(res.status, 0, res.stderr);
  return readFileSync(file, "utf8");
}

test("a written file is formatted when the repo's format script covers it", () => {
  const dir = repo({ format: "pnpm exec oxfmt src" });
  assert.equal(edit(dir, "src/a.ts"), PRETTY);
  assert.equal(edit(dir, "other/a.ts"), UGLY, "outside the script's folders");
  assert.equal(edit(repo({ format: "oxfmt" }), "other/a.ts"), PRETTY, "no folders means the whole repo");
  assert.equal(edit(repo({ format: "oxfmt 'src/**/*.ts'" }), "src/deep/a.ts"), PRETTY);
  assert.equal(edit(repo({}), "src/a.ts"), UGLY, "no format script");
  assert.equal(edit(repo({ format: "oxfmt" }, "# Not a Tori repo\n"), "src/a.ts"), UGLY);
});

test("portable clients are told to read a reformatted file again", () => {
  const dir = repo({ format: "oxfmt" });
  const file = join(dir, "src/a.ts");
  const payload = { hook_event_name: "PostToolUse", cwd: dir, tool_profile: { name: "file.modify", input: { operations: [{ kind: "edit", path: file }] } } };
  writeFileSync(file, UGLY);
  assert.match(JSON.parse(hook(["--portable"], payload).stdout).additional_context, /Read again before editing: src\/a\.ts/);
  assert.equal(hook(["--portable"], payload).stdout.trim(), "", "silent when nothing changed");
});

test("Stop never blocks a clone for the developer-docs folder git cannot give it", () => {
  const dir = repo({});
  writeFileSync(join(dir, "AGENTS.md"), "# Demo\n\nRead `developer-docs/AGENTS.md`.\n");
  assert.equal(hook(["stop"], { cwd: dir }).status, 0);
});

test("format scripts the hook cannot reproduce exactly are left alone", () => {
  assert.deepEqual(parseFormatScript("prettier --write ./src/"), { tool: "prettier", flags: ["--write"], scope: ["src"] });
  for (const script of ["oxfmt && other", "oxfmt --config x.json", "oxfmt --check", "oxfmt . '!gen'", "dprint fmt", undefined]) assert.equal(parseFormatScript(script), null, script);
});

test("a push is blocked until lint passes on a committed fix", () => {
  const dir = repo({ lint: LINT });
  assert.equal(push(dir).status, 0);

  writeFileSync(join(dir, "bad.txt"), "x");
  git(dir, "add", "-A");
  git(dir, "commit", "-qm", "bad");
  const failed = push(dir);
  assert.equal(failed.status, 2);
  assert.match(failed.stderr, /pnpm lint failed[^]*bad\.txt is here/);
  assert.equal(push(REPO_ROOT, `cd "${dir}" && git push -u origin x`).status, 2, "follows cd");
  assert.equal(push(dir, "git status").status, 0);

  git(dir, "rm", "-q", "bad.txt");
  const uncommitted = push(dir);
  assert.equal(uncommitted.status, 2);
  assert.match(uncommitted.stderr, /Commit the fix/);

  git(dir, "commit", "-qm", "fix");
  assert.equal(push(dir).status, 0);
  assert.equal(existsSync(join(dir, ".git/tori-push-failed")), false);
});

test("typecheck gates a push too, and portable clients get a deny decision", () => {
  const dir = repo({ lint: "node -e 0", typecheck: "node -e 'process.exit(1)'" });
  const res = hook(["--portable"], { hook_event_name: "PreToolUse", cwd: dir, tool_profile: { name: "shell", input: { command: "git push" } } });
  const { decision, reason } = JSON.parse(res.stdout);
  assert.equal(decision, "deny");
  assert.match(reason, /pnpm typecheck failed/);
});

test("a repo's own linting pre-push hook decides instead; any other pre-push hook does not", () => {
  const dir = repo({ lint: "node -e 'process.exit(1)'" });
  const own = join(dir, ".git/hooks/pre-push");
  mkdirSync(dirname(own), { recursive: true });
  writeFileSync(own, "#!/bin/sh\n# lint\ngit lfs pre-push\n", { mode: 0o755 });
  assert.equal(push(dir).status, 2);
  writeFileSync(own, "#!/bin/sh\npnpm lint\n");
  assert.equal(push(dir).status, 0);
  chmodSync(own, 0o644);
  assert.equal(push(dir).status, 2, "git ignores a hook that is not executable");
});

test("a check that hangs blocks the push at the limit, even when its child keeps running", () => {
  const dir = repo({ lint: "node -e 'setTimeout(() => {}, 20000)'" });
  const start = Date.now();
  assert.match(pushFailure(dir, 1500)[0], /ran past the push limit/);
  assert.ok(Date.now() - start < 10_000);
});

test("the push limit stays under the Claude Code hook timeout", () => {
  const { hooks } = JSON.parse(readFileSync(join(REPO_ROOT, "hooks/hooks.json"), "utf8"));
  const limit = Number(readFileSync(join(REPO_ROOT, "hooks/repo-gates.mjs"), "utf8").match(/PUSH_LIMIT_MS = ([\d_]+)/)[1].replaceAll("_", ""));
  assert.ok(limit < hooks.PreToolUse[0].hooks[0].timeout * 1000);
});

test("finds real pushes and the folder they run in", () => {
  const pushes = (command) => gitCalls(command, "/w").filter(isRealPush).map((c) => c.dir);
  assert.deepEqual(pushes("git push"), ["/w"]);
  assert.deepEqual(pushes("cd 'my app' && git -c a=b push 2>&1 | tail"), ["/w/my app"]);
  assert.deepEqual(pushes("(git -C /x push)"), ["/x"]);
  assert.deepEqual(pushes("if true; then GIT_TRACE=1 git push; fi"), ["/w"]);
  assert.deepEqual(pushes("git \\\n  push"), ["/w"]);
  for (const safe of ["git push --dry-run", "git push origin --delete x", "git commit -m 'git push'", "git commit -m \"a; git push\"", "echo git push", "git stash push"]) assert.deepEqual(pushes(safe), [], safe);
});
