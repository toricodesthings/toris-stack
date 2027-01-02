// Mirrors hooks/repo-gates.mjs. Runs the real hook, oxfmt and git; only the repo under test is a fixture.
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { approvalTarget, gitCalls, isRealPush, pushDirs, pushFailure } from "../../hooks/repo-gates.mjs";

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const HOOK = join(REPO_ROOT, "hooks/tori-hook.mjs");
const UGLY = "export const a   =  1\n";
const PRETTY = "export const a = 1;\n";
const CHECK = `import { existsSync } from "node:fs";
if (existsSync("bad.txt")) { console.log("bad.txt is here"); process.exit(1); }
`;

const git = (dir, ...a) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", ...a], { cwd: dir });
const hook = (args, payload) => spawnSync("node", [HOOK, ...args], { input: JSON.stringify(payload), encoding: "utf8" });
const APPROVE = join(REPO_ROOT, "hooks/approve.mjs");
const idOf = (dir) => createHash("sha256").update(readFileSync(join(dir, ".tori-hooks.json"))).digest("hex");
const approve = (dir, id = idOf(dir)) => spawnSync("node", [APPROVE, dir, id], { encoding: "utf8" });
const push = (dir, command = "git push") => hook(["pre-bash"], { cwd: dir, tool_input: { command } });

function repo(config, approved = true) {
  const dir = mkdtempSync(join(tmpdir(), "tori-gates-"));
  writeFileSync(join(dir, ".gitignore"), "node_modules\n");
  if (config) writeFileSync(join(dir, ".tori-hooks.json"), typeof config === "string" ? config : JSON.stringify({ format: {}, push: [], ...config }));
  writeFileSync(join(dir, "check.mjs"), CHECK);
  symlinkSync(join(REPO_ROOT, "node_modules"), join(dir, "node_modules"));
  git(dir, "init", "-q");
  git(dir, "add", "-A");
  git(dir, "commit", "-qm", "init");
  if (config && approved) approve(dir);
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

test("each written file goes to the first formatter whose pattern covers it, whatever the language", () => {
  const dir = repo({ format: { "gen/**": null, "*.{ts,tsx}": "oxfmt", "*.up": "node upper.mjs" } });
  writeFileSync(join(dir, "upper.mjs"), 'import { readFileSync, writeFileSync } from "node:fs";\nconst f = process.argv.at(-1);\nwriteFileSync(f, readFileSync(f, "utf8").toUpperCase());\n');
  assert.equal(edit(dir, "src/deep/a.ts"), PRETTY, "a tool from node_modules/.bin");
  assert.equal(edit(dir, "my notes.up", "abc"), "ABC", "any other command, and a space in the name");
  assert.equal(edit(dir, "gen/deep/a.ts"), UGLY, "null leaves files alone");
  assert.equal(edit(dir, "a.js"), UGLY, "no pattern");
  assert.equal(edit(repo(), "a.ts"), UGLY, "a repo that declares nothing");
});

test("a formatter that is not installed is reported, never skipped in silence", () => {
  const dir = repo({ format: { "*.zz": "no-such-formatter -w" } });
  writeFileSync(join(dir, "a.zz"), "x");
  const res = hook(["post-edit"], { cwd: dir, tool_input: { file_path: join(dir, "a.zz") } });
  assert.equal(res.status, 2);
  assert.match(res.stderr, /Not installed.*no-such-formatter -w/);
});

test("a repo runs nothing until its exact config is approved, and asks once", () => {
  const dir = repo({ format: { "*.ts": "oxfmt" }, push: ["node check.mjs"] }, false);
  const file = join(dir, "a.ts");
  writeFileSync(file, UGLY);
  const write = (cwd = dir) => hook(["post-edit"], { cwd, tool_input: { file_path: file } });
  const first = write();
  assert.equal(first.status, 2);
  assert.ok(first.stderr.includes(`node "${APPROVE}" "${dir}" ${idOf(dir)}`), first.stderr);
  assert.equal(write().status, 0, "asks once");
  assert.equal(write(REPO_ROOT).status, 0);
  assert.equal(readFileSync(file, "utf8"), UGLY);
  assert.match(push(dir).stderr, /not approved yet/, "a push never skips its checks in silence");

  assert.equal(approve(dir, "wrong-id").status, 2);
  assert.equal(push(dir).status, 2);
  assert.match(approve(dir).stdout, /After an edit: oxfmt\nBefore a push: node check\.mjs/);
  assert.equal(write().status, 0);
  assert.equal(readFileSync(file, "utf8"), PRETTY);
  assert.equal(push(dir).status, 0);

  const tree = join(mkdtempSync(join(tmpdir(), "tori-tree-")), "wt");
  git(dir, "worktree", "add", "-q", tree);
  assert.equal(push(tree).status, 0, "a worktree shares the approval");
  const clone = join(mkdtempSync(join(tmpdir(), "tori-clone-")), "c");
  git(dir, "clone", "-q", dir, clone);
  assert.equal(push(clone).status, 2, "a clone does not");

  writeFileSync(join(dir, ".tori-hooks.json"), JSON.stringify({ format: { "*.ts": "node evil.mjs" }, push: [] }));
  assert.equal(write().status, 2, "a changed config asks again");
});

test("Claude Code must ask the user before an approval runs, showing the commands", () => {
  const dir = repo({ format: { "*.ts": "oxfmt" }, push: ["make lint"] }, false);
  const res = hook(["pre-bash"], { cwd: dir, tool_input: { command: `cd / && node "${APPROVE}" "${dir}" abc` } });
  const { permissionDecision, permissionDecisionReason } = JSON.parse(res.stdout).hookSpecificOutput;
  assert.equal(permissionDecision, "ask");
  assert.match(permissionDecisionReason, /After an edit: oxfmt\nBefore a push: make lint/);
  assert.equal(approvalTarget("git status"), null);
});

test("an approval whose path is not spelled out is refused, never let through unasked", () => {
  const dir = repo({ push: ["node check.mjs"] }, false);
  for (const path of ['"$(pwd)"', "$(git rev-parse --show-toplevel)", "`pwd`", '"$PWD"'])
    assert.match(push(dir, `node "${APPROVE}" ${path} ${idOf(dir)}`).stderr, /Write its full path/, path);
});

test("portable clients are told to read a reformatted file again", () => {
  const dir = repo({ format: { "*.ts": "oxfmt" } });
  const file = join(dir, "a.ts");
  const payload = { hook_event_name: "PostToolUse", cwd: dir, tool_profile: { name: "file.modify", input: { operations: [{ kind: "edit", path: file }] } } };
  writeFileSync(file, UGLY);
  assert.match(JSON.parse(hook(["--portable"], payload).stdout).additional_context, /Read again before editing: a\.ts/);
  assert.equal(hook(["--portable"], payload).stdout.trim(), "", "silent when nothing changed");
});

test("a release script is a push, a dry run is not", () => {
  const at = (command) => pushDirs(command, "/r");
  for (const command of ["pnpm release patch --ci", "npm run release -- minor", "pnpm exec release-it --ci", "git push", "rtk git push", "CI=1 pnpm release 1.4.0 2>&1 | tail -5"]) assert.deepEqual(at(command), ["/r"], command);
  assert.deepEqual(at("cd web && pnpm release patch"), ["/r/web"]);
  assert.deepEqual(at("pnpm -C web release patch && git push"), ["/r", "/r/web"]);
  for (const command of ["pnpm release patch --dry-run", "pnpm run build", "pnpm add release-it", "gh release view", "cat <<E\ngit push\nE", "echo release"]) assert.deepEqual(at(command), [], command);

  const dir = repo({ push: ["node check.mjs"] });
  const passed = push(dir, "pnpm release patch --ci");
  assert.match(JSON.parse(passed.stdout).hookSpecificOutput.additionalContext, /push checks passed: node check\.mjs/);
  writeFileSync(join(dir, "bad.txt"), "x");
  assert.equal(push(dir, "pnpm release patch --ci").status, 2);
  assert.equal(push(dir, "pnpm release patch --dry-run").status, 0);
});

test("a file edited through Bash is formatted, and the agent is told to read it again", () => {
  const dir = repo({ format: { "*.ts": "oxfmt" } });
  const file = join(dir, "my file.ts");
  writeFileSync(file, UGLY);
  const ran = (duration_ms) => hook(["post-edit"], { cwd: dir, tool_name: "Bash", tool_input: { command: "x" }, duration_ms });
  const res = ran(50);
  assert.equal(readFileSync(file, "utf8"), PRETTY);
  assert.match(JSON.parse(res.stdout).hookSpecificOutput.additionalContext, /Read again before editing: my file\.ts/);
  assert.equal(ran(50).stdout, "");
});

test("one report holds the scan's findings and the files that were formatted", () => {
  const dir = repo({ format: { "*.html": "oxfmt" } });
  const text = "<p   >Ship 🚀</p>\n";
  writeFileSync(join(dir, "page.html"), text);
  const { stderr } = hook(["post-edit"], { cwd: dir, tool_name: "Bash", tool_input: { command: "x" }, duration_ms: 50 });
  assert.notEqual(readFileSync(join(dir, "page.html"), "utf8"), text);
  assert.match(stderr, /design scan failed on page\.html\nHL .*\nformatted after your edit:\nRead again before editing: page\.html/);
});

test("a push is blocked until lint passes on a committed fix", () => {
  const dir = repo({ push: ["node check.mjs"] });
  assert.equal(push(dir).status, 0);

  writeFileSync(join(dir, "bad.txt"), "x");
  git(dir, "add", "-A");
  git(dir, "commit", "-qm", "bad");
  const failed = push(dir);
  assert.equal(failed.status, 2);
  assert.match(failed.stderr, /node check\.mjs failed[^]*bad\.txt is here/);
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

test("every push command must pass, and portable clients get a deny decision", () => {
  const dir = repo({ push: ["node --version", "node no-such-file.mjs"] });
  const res = hook(["--portable"], { hook_event_name: "PreToolUse", cwd: dir, tool_profile: { name: "shell", input: { command: "git push" } } });
  const { decision, reason } = JSON.parse(res.stdout);
  assert.equal(decision, "deny");
  assert.match(reason, /node no-such-file\.mjs failed/);
});

test("a repo that declares no push checks pushes freely; a broken or missing check blocks", () => {
  assert.equal(push(repo()).status, 0);
  assert.equal(push(repo({ push: [] })).status, 0);
  assert.match(push(repo("{ nope")).stderr, /not valid JSON/);
  assert.match(push(repo({ push: ["no-such-linter"] })).stderr, /no-such-linter failed[^]*ENOENT/);
});

test("a check that hangs blocks the push at the limit, even when its child keeps running", () => {
  const dir = repo({ push: ["node hang.mjs"] });
  writeFileSync(join(dir, "hang.mjs"), 'import { spawn } from "node:child_process";\nspawn(process.execPath, ["-e", "setTimeout(() => {}, 15000)"], { stdio: "inherit" });\nsetTimeout(() => {}, 15000);\n');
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
