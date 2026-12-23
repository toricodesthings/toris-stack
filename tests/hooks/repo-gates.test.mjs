// Mirrors hooks/repo-gates.mjs. Runs the real hook, oxfmt and git; only the repo under test is a fixture.
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { gitCalls, isRealPush, pushFailure } from "../../hooks/repo-gates.mjs";

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const HOOK = join(REPO_ROOT, "hooks/tori-hook.mjs");
const UGLY = "export const a   =  1\n";
const PRETTY = "export const a = 1;\n";
const CHECK = `import { existsSync } from "node:fs";
if (existsSync("bad.txt")) { console.log("bad.txt is here"); process.exit(1); }
`;

const git = (dir, ...a) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", ...a], { cwd: dir });
const hook = (args, payload) => spawnSync("node", [HOOK, ...args], { input: JSON.stringify(payload), encoding: "utf8" });
const push = (dir, command = "git push") => hook(["pre-bash"], { cwd: dir, tool_input: { command } });

function repo(config) {
  const dir = mkdtempSync(join(tmpdir(), "tori-gates-"));
  writeFileSync(join(dir, ".gitignore"), "node_modules\n");
  if (config) writeFileSync(join(dir, ".tori-hooks.json"), typeof config === "string" ? config : JSON.stringify({ format: {}, push: [], ...config }));
  writeFileSync(join(dir, "check.mjs"), CHECK);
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

test("editing a file in some other repo never runs that repo's commands", () => {
  const [mine, other] = [repo(), repo({ format: { "*.ts": "oxfmt" } })];
  const file = join(other, "a.ts");
  writeFileSync(file, UGLY);
  assert.equal(hook(["post-edit"], { cwd: mine, tool_input: { file_path: file } }).status, 0);
  assert.equal(readFileSync(file, "utf8"), UGLY);
});

test("portable clients are told to read a reformatted file again", () => {
  const dir = repo({ format: { "*.ts": "oxfmt" } });
  const file = join(dir, "a.ts");
  const payload = { hook_event_name: "PostToolUse", cwd: dir, tool_profile: { name: "file.modify", input: { operations: [{ kind: "edit", path: file }] } } };
  writeFileSync(file, UGLY);
  assert.match(JSON.parse(hook(["--portable"], payload).stdout).additional_context, /Read again before editing: a\.ts/);
  assert.equal(hook(["--portable"], payload).stdout.trim(), "", "silent when nothing changed");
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
