// Mirrors hooks/tori-hook.mjs (convention 7). Covers Claude Code and Agent Plugins 1.1 portable protocols.
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { findBypass, matchDeniedRead, matchDeniedShell } from "../../hooks/tori-hook.mjs";

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const HOOK = join(REPO_ROOT, "hooks/tori-hook.mjs");

const runHook = (args, payload, env = {}) =>
  spawnSync("node", [HOOK, ...args], {
    input: JSON.stringify(payload),
    encoding: "utf8",
    env: { ...process.env, ...env },
  });

function makeUiRepo() {
  const dir = mkdtempSync(join(tmpdir(), "tori-hook-"));
  const git = (...a) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", ...a], { cwd: dir });
  mkdirSync(join(dir, "src"), { recursive: true });
  mkdirSync(join(dir, "developer-docs"), { recursive: true });
  writeFileSync(join(dir, "AGENTS.md"), "# Demo — app\n");
  writeFileSync(join(dir, "developer-docs/MANIFESTO.md"), "# Manifesto\n\n1. Calm before power.\n");
  writeFileSync(join(dir, "design-contract.md"), "# Design contract\n\n## Files\ntokens: src/tokens.css\n");
  writeFileSync(join(dir, "src/tokens.css"), ":root { --ink-primary: #eee; }\n");
  writeFileSync(join(dir, "src/App.tsx"), "export const App = () => <p>Clean</p>;\n");
  git("init", "-q");
  git("add", "-A");
  git("commit", "-qm", "init");
  return dir;
}

test("root plugin.json and hooks.json conform to Agent Plugins 1.1.0 and stay aligned with .claude-plugin", () => {
  const plugin = JSON.parse(readFileSync(join(REPO_ROOT, "plugin.json"), "utf8"));
  const claudePlugin = JSON.parse(readFileSync(join(REPO_ROOT, ".claude-plugin/plugin.json"), "utf8"));
  const hooks = JSON.parse(readFileSync(join(REPO_ROOT, "hooks.json"), "utf8"));

  assert.equal(plugin.$schema, "https://agent-plugins.org/schemas/1.1.0/plugin.schema.json");
  assert.equal(hooks.$schema, "https://agent-plugins.org/schemas/1.1.0/hooks.schema.json");
  assert.equal(plugin.name, claudePlugin.name);
  assert.equal(plugin.version, claudePlugin.version);
  assert.equal(plugin.version, JSON.parse(readFileSync(join(REPO_ROOT, "package.json"), "utf8")).version, "release with `pnpm release`, which sets every version");
  const marketplace = JSON.parse(readFileSync(join(REPO_ROOT, ".claude-plugin/marketplace.json"), "utf8"));
  assert.equal(claudePlugin.description, plugin.description);
  assert.equal(marketplace.plugins[0].description, plugin.description);
  const words = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
  const skills = readdirSync(join(REPO_ROOT, "skills")).filter((d) => existsSync(join(REPO_ROOT, "skills", d, "SKILL.md")));
  assert.match(plugin.description, new RegExp(`^Bundle of ${words[skills.length]} Agent Skills`));
  assert.deepEqual(Object.keys(hooks).sort(), ["$schema", "hooks"]);

  const checkRootArgs = (args = []) => {
    for (const arg of args.filter((a) => a.startsWith("${PLUGIN_ROOT}/"))) {
      const target = resolve(REPO_ROOT, arg.slice("${PLUGIN_ROOT}/".length));
      assert.ok(target.startsWith(REPO_ROOT + "/") && existsSync(target), `missing ${arg}`);
    }
  };
  for (const [event, handlers] of Object.entries(hooks.hooks)) {
    assert.ok(Array.isArray(handlers) && handlers.length > 0, `${event} must be non-empty`);
    for (const h of handlers) {
      assert.equal(typeof h.command, "string");
      assert.ok(!/\s|\$\{/.test(h.command), `${event} command must be one token without placeholders`);
      checkRootArgs(h.args);
    }
  }
});

test("Claude Code pre-bash blocks bypass and destructive commands, allows normal commits", () => {
  assert.equal(findBypass("git commit --no-verify -m 'fix'") !== null, true);
  assert.equal(findBypass("git commit -n -m 'fix'") !== null, true);
  assert.equal(findBypass("git commit -m 'mention --no-verify in text'") !== null, false);
  assert.equal(findBypass("git -C 'my dir' commit -n") !== null, true);
  assert.equal(findBypass("cd x && HUSKY=0 git commit --no-verify") !== null, true);
  assert.equal(findBypass("cat .git/hooks/post-commit && sed -n 1,20p a.txt") !== null, false);
  assert.equal(findBypass("git log -n 5 -- hooks/post-commit") !== null, false);
  assert.equal(findBypass("git commit -m x; sed -n 1p a.txt") !== null, false);
  assert.equal(findBypass("git commit -anm x") !== null, true);
  assert.equal(findBypass("git commit -mnote"), null);
  assert.equal(findBypass("git push --no-verify origin x"), "git push --no-verify");
  assert.equal(findBypass("git push -n"), null);
  assert.equal(matchDeniedShell("git reset --hard HEAD") !== null, true);
  assert.equal(matchDeniedShell("git push origin main --force") !== null, true);
  assert.equal(matchDeniedShell("git commit -m 'fix git clean bug'"), null);
  assert.equal(matchDeniedRead("/repo/.env.local", "/repo") !== null, true);
  assert.equal(matchDeniedRead("/repo/src/App.tsx", "/repo"), null);

  assert.equal(runHook(["pre-bash"], { tool_input: { command: "git commit --no-verify -m 'x'" } }).status, 2);
  assert.equal(runHook(["pre-bash"], { tool_input: { command: "git commit -m 'x'" } }).status, 0);
  assert.equal(runHook(["pre-bash"], { tool_input: { command: "git commit --no-verify -m 'x'" } }, { TORI_HOOKS: "0" }).status, 0);
});

test("deny rules read commands the way a shell does", () => {
  const trailer = 'git commit -m "fix: x\n\nCo-Authored-By: A <a@b>"';
  for (const command of [
    `${trailer} && git push --force; echo "done"`,
    `${trailer} && git reset --hard; echo "done"`,
    "git commit -F - <<'E'\nthe viewer's own\nE\ngit push --force; git log --format='%h'",
    "rtk git push --force origin main",
    "timeout 60 git push --force",
    "git -C '/a b' push --force origin main",
    "for b in a; do git push --force; done",
    "bash <<'E'\ngit reset --hard\nE",
  ]) assert.ok(matchDeniedShell(command), command);
  for (const command of [
    "cat > notes.md <<'E'\ngit push --force is bad\ngit reset --hard\nE",
    'git commit -m "explain\ngit checkout -- . and --hard"',
    `git commit -m "$(cat <<'E'\ndon't run\ngit clean -fd\nE\n)"`,
    "python3 - <<E\ngit restore x\nE",
    "grep -rn 'git reset --hard' docs",
  ]) assert.equal(matchDeniedShell(command), null, command);
});

test("a blocked command says who set the rule and that nothing ran", () => {
  const dir = makeUiRepo();
  const blocked = (command) => runHook(["pre-bash"], { cwd: dir, tool_input: { command } }).stderr;
  assert.match(blocked("git reset --hard"), /Toris Stack's own list\. Nothing in this command ran/);
  mkdirSync(join(dir, ".claude"));
  writeFileSync(join(dir, ".claude/settings.json"), JSON.stringify({ permissions: { deny: ["Bash(make nuke*)"] } }));
  assert.match(blocked("make nuke"), /this repo's \.claude\/settings\.json/);
});

test("a merge is asked, not denied, and the repo's own deny and ask rules decide the rest", () => {
  const dir = makeUiRepo();
  const bash = (command) => runHook(["pre-bash"], { cwd: dir, tool_input: { command } }).status;
  const portable = (command) => runHook(["--portable"], { hook_event_name: "PreToolUse", cwd: dir, tool_profile: { name: "shell", input: { command } } }).stdout;
  const permissions = (rules) => writeFileSync(join(dir, ".claude/settings.json"), JSON.stringify({ permissions: rules }));
  const merges = ["gh pr merge 5 --squash", "gh api -X PUT repos/o/r/pulls/5/merge"];
  const force = "git push --force origin main";
  mkdirSync(join(dir, ".claude"));

  assert.deepEqual(merges.map(bash), [0, 0]);
  assert.equal(portable(merges[0]), "");
  assert.equal(bash(force), 2);

  permissions({ deny: ["Bash(gh pr merge*)"] });
  assert.deepEqual(merges.map(bash), [2, 0], "the repo's own deny still blocks");

  permissions({ ask: ["Bash(git push*)"] });
  assert.equal(bash(force), 2, "asking before every push does not lift the force-push rule");

  permissions({ ask: ["Bash(git push --force*)", "Read(.env.*)"] });
  assert.equal(bash(force), 0);
  assert.equal(JSON.parse(portable(force)).decision, "deny", "a client that cannot ask keeps the block");
  assert.equal(bash("git commit --no-verify -m x"), 2);
  assert.equal(runHook(["pre-bash"], { cwd: dir, tool_name: "Read", tool_input: { file_path: join(dir, ".env.local") } }).status, 2);

  permissions({ deny: ["Bash(git push --force*)"], ask: ["Bash(git push --force*)"] });
  assert.equal(bash(force), 2, "deny wins over ask");

  permissions({ deny: null, ask: "Bash(git push --force*)" });
  assert.equal(bash(force), 2, "broken settings keep the baseline");
});

test("Claude Code post-edit and stop block hard-line violations and respect stop_hook_active", () => {
  const dir = makeUiRepo();
  assert.equal(runHook(["stop"], { cwd: dir, stop_hook_active: false }).status, 0);

  writeFileSync(join(dir, "src/App.tsx"), "export const App = () => <p>Ship 🚀</p>;\n");
  const postRes = runHook(["post-edit"], { tool_input: { file_path: join(dir, "src/App.tsx") } });
  assert.equal(postRes.status, 2);
  assert.match(postRes.stderr, /icon\.emoji/);

  const stopRes = runHook(["stop"], { cwd: dir, stop_hook_active: false });
  assert.equal(stopRes.status, 2);
  assert.match(stopRes.stderr, /icon\.emoji/);

  assert.equal(runHook(["stop"], { cwd: dir, stop_hook_active: true }).status, 0);
});

test("Agent Plugins 1.1 PreToolUse denies .env file.read and destructive shell via stdout JSON", () => {
  const dir = makeUiRepo();

  const readEnv = runHook(["--portable"], {
    hook_event_name: "PreToolUse",
    cwd: dir,
    tool_profile: { name: "file.read", input: { path: join(dir, ".env.local") } },
  });
  assert.equal(readEnv.status, 0);
  assert.equal(JSON.parse(readEnv.stdout).decision, "deny");

  const readOk = runHook(["--portable"], {
    hook_event_name: "PreToolUse",
    cwd: dir,
    tool_profile: { name: "file.read", input: { path: join(dir, "src/App.tsx") } },
  });
  assert.equal(readOk.status, 0);
  assert.equal(readOk.stdout.trim(), "");

  const badShell = runHook(["--portable"], {
    hook_event_name: "PreToolUse",
    cwd: dir,
    tool_profile: { name: "shell", input: { command: "git push --force origin main" } },
  });
  assert.equal(badShell.status, 0);
  assert.equal(JSON.parse(badShell.stdout).decision, "deny");
});

test("SessionStart loads the root manifesto even in a clone, and the old place until a repo is realigned", () => {
  const dir = makeUiRepo();
  const context = () => JSON.parse(runHook(["--portable"], { hook_event_name: "SessionStart", cwd: dir }).stdout).additional_context;
  assert.match(context(), /\(developer-docs\/MANIFESTO\.md\):[^]*Calm before power/);
  writeFileSync(join(dir, "MANIFESTO.md"), "# Manifesto\n\nPlanning without guilt.\n");
  assert.match(context(), /\(MANIFESTO\.md\):[^]*Planning without guilt/);
  assert.doesNotMatch(context(), /Calm before power/);
  rmSync(join(dir, "developer-docs"), { recursive: true });
  assert.match(context(), /Planning without guilt/);
});

test("SessionStart at a monorepo root names every app's contract", () => {
  const dir = makeUiRepo();
  for (const name of ["web", "admin"]) {
    mkdirSync(join(dir, "apps", name), { recursive: true });
    writeFileSync(join(dir, "apps", name, "design-contract.md"), "# Design contract\n\n## Files\ntokens: a.css\n");
  }
  const { additional_context: context } = JSON.parse(runHook(["--portable"], { hook_event_name: "SessionStart", cwd: dir }).stdout);
  assert.match(context, /one per app: design-contract\.md, apps\/admin\/design-contract\.md, apps\/web\/design-contract\.md\./);
});

test("Agent Plugins 1.1 SessionStart, PostToolUse file.modify, and Stop loop guard via PLUGIN_DATA", () => {
  const dir = makeUiRepo();
  const dataDir = mkdtempSync(join(tmpdir(), "tori-plugin-data-"));

  const start = runHook(["--portable", "--data", dataDir], { hook_event_name: "SessionStart", cwd: dir });
  assert.equal(start.status, 0);
  const startCtx = JSON.parse(start.stdout).additional_context;
  assert.match(startCtx, /Calm before power/);
  assert.match(startCtx, /design-contract\.md/);

  // Multi-file file.modify emits additional_context (not exit 2)
  writeFileSync(join(dir, "src/App.tsx"), "export const App = () => <p>Ship 🚀</p>;\n");
  const post = runHook(["--portable", "--data", dataDir], {
    hook_event_name: "PostToolUse",
    session_id: "sess-1",
    cwd: dir,
    tool_profile: {
      name: "file.modify",
      input: {
        operations: [
          { kind: "edit", path: join(dir, "src/App.tsx") },
          { kind: "delete", path: join(dir, "src/removed.tsx") },
        ],
      },
    },
  });
  assert.equal(post.status, 0);
  assert.match(JSON.parse(post.stdout).additional_context, /icon\.emoji/);

  // Each finding stops a session once
  const stop = () => runHook(["--portable", "--data", dataDir], { hook_event_name: "Stop", session_id: "sess-1", cwd: dir }).stdout.trim();
  assert.equal(JSON.parse(stop()).decision, "deny");
  assert.equal(stop(), "");
});

test("Stop scans work committed since the session's first edit; a clean tree with no base is allowed", () => {
  const dir = makeUiRepo();
  const dataDir = mkdtempSync(join(tmpdir(), "tori-plugin-data-"));
  const args = ["--portable", "--data", dataDir];
  const stop = { hook_event_name: "Stop", session_id: "sess-c", cwd: dir };
  assert.equal(runHook(args, stop).stdout.trim(), "");

  writeFileSync(join(dir, "src/App.tsx"), "export const App = () => <p>Clean</p>;\n// edit\n");
  runHook(args, {
    hook_event_name: "PostToolUse",
    session_id: "sess-c",
    cwd: dir,
    tool_profile: { name: "file.modify", input: { operations: [{ kind: "edit", path: join(dir, "src/App.tsx") }] } },
  });
  writeFileSync(join(dir, "src/App.tsx"), "export const App = () => <p>Ship 🚀</p>;\n");
  execFileSync("git", ["add", "-A"], { cwd: dir });
  execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "commit", "-qm", "work"], { cwd: dir });
  assert.equal(JSON.parse(runHook(args, stop).stdout).decision, "deny");
});

test("Stop blocks on repo findings in changed files, never on gaps the repo already had", () => {
  const dir = makeUiRepo();
  const stop = { hook_event_name: "Stop", cwd: dir };
  mkdirSync(join(dir, "developer-docs/updates"));
  writeFileSync(join(dir, "developer-docs/updates/notes.txt"), "plan\n");
  assert.equal(runHook(["--portable"], stop).stdout.trim(), "");

  mkdirSync(join(dir, ".github"));
  writeFileSync(join(dir, ".github/ci.yml"), "on: push\n");
  assert.match(JSON.parse(runHook(["--portable"], stop).stdout).reason, /deny/, "a gate config change keeps gate findings on other files");
  rmSync(join(dir, ".github"), { recursive: true });

  writeFileSync(join(dir, "AGENTS.md"), "# Demo — app\n\nEdited.\n");
  const { reason } = JSON.parse(runHook(["--portable"], stop).stdout);
  assert.match(reason, /AGENTS\.md/);
  assert.doesNotMatch(reason, /oxlintrc/);
});

// Runs the exact command strings Claude Code runs, so a flag missing from hooks/hooks.json fails here.
function claudeSession(dir) {
  const { hooks } = JSON.parse(readFileSync(join(REPO_ROOT, "hooks/hooks.json"), "utf8"));
  const data = mkdtempSync(join(tmpdir(), "tori-claude-data-"));
  const fire = (event, tool, payload) => {
    const group = hooks[event].find((g) => !tool || new RegExp(`^(?:${g.matcher})$`).test(tool));
    return group && spawnSync("bash", ["-c", group.hooks[0].command], {
      input: JSON.stringify({ session_id: "s1", cwd: dir, hook_event_name: event, tool_name: tool, ...payload }),
      encoding: "utf8",
      env: { ...process.env, CLAUDE_PLUGIN_ROOT: REPO_ROOT, CLAUDE_PLUGIN_DATA: data },
    });
  };
  const bash = (command) => {
    const pre = fire("PreToolUse", "Bash", { tool_input: { command } });
    if (pre.status !== 0) return pre;
    const began = Date.now();
    const env = { ...process.env, GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@t", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@t" };
    execFileSync("bash", ["-c", command], { cwd: dir, env });
    return fire("PostToolUse", "Bash", { tool_input: { command }, duration_ms: Date.now() - began });
  };
  return { bash, stop: (payload) => fire("Stop", null, payload) };
}
const ROCKET = `sed -i 's/Clean/Ship 🚀/' "src/App.tsx"`;

test("Claude Code: an edit made through Bash is scanned right away", () => {
  const dir = makeUiRepo();
  const { bash } = claudeSession(dir);
  assert.equal(bash("ls src").status, 0);
  const res = bash(ROCKET);
  assert.equal(res.status, 2);
  assert.match(res.stderr, /design scan failed on App\.tsx\nHL \d+ icon\.emoji src\/App\.tsx:1/);
  const earlier = new Date(Date.now() - 5_000);
  utimesSync(join(dir, "src/App.tsx"), earlier, earlier);
  assert.equal(bash("git status").status, 0, "a later command that touches nothing stays quiet");
});

test("Claude Code: Stop scans what the session committed, shows each finding once, and skips pulled commits", () => {
  const dir = makeUiRepo();
  const { bash, stop } = claudeSession(dir);
  const commit = "git add -A && git commit -qm";
  bash("true");
  execFileSync("git", ["checkout", "-qb", "theirs"], { cwd: dir });
  bash(`printf '<p>Theirs 🚀</p>' > theirs.html && ${commit} theirs && git checkout -q -`);

  const mine = claudeSession(dir);
  mine.bash("git merge -q --no-edit theirs");
  assert.equal(mine.stop().status, 0, "a merged commit is not this session's work");

  mine.bash(`${ROCKET} && ${commit} mine`);
  const first = mine.stop();
  assert.equal(first.status, 2);
  assert.match(first.stderr, /src\/App\.tsx/);
  assert.doesNotMatch(first.stderr, /theirs\.html/);
  assert.equal(mine.stop().status, 0, "the same finding never stops the session twice");
  mine.bash("printf '\\n\\n' | cat - src/App.tsx > t && mv t src/App.tsx");
  assert.equal(mine.stop().status, 0, "nor after its line moved");
  mine.bash("printf '<p>New 🚀</p>' > new.html");
  assert.match(mine.stop().stderr, /new\.html/);
  assert.equal(stop({ stop_hook_active: true }).status, 0);
});

test("findings that did not fit are counted, and come at the next stop", () => {
  const dir = makeUiRepo();
  const { bash, stop } = claudeSession(dir);
  const { stderr } = bash("for i in $(seq 40); do echo \"<p>🚀 $i</p>\"; done > many.html");
  assert.match(stderr, /… and 15 more lines/);
  const shown = (res) => res.stderr.split("\n").filter((l) => l.startsWith("HL ")).length;
  const first = stop();
  assert.match(first.stderr, /20 more, shown at the end of your next turn/);
  assert.deepEqual([shown(first), shown(stop()), stop().status], [20, 20, 0]);
});

test("of two alike findings, showing one does not hide the other", () => {
  const dir = makeUiRepo();
  const { bash, stop } = claudeSession(dir);
  bash("for i in $(seq 30); do printf '.r%s {\\n  outline: none;\\n}\\n' $i; done > a.css");
  const shown = () => stop().stderr.split("\n").filter((l) => l.startsWith("HL ")).length;
  assert.deepEqual([shown(), shown(), shown()], [20, 10, 0]);
});

test("a repo with no commit yet has its first one checked", () => {
  const dir = mkdtempSync(join(tmpdir(), "tori-hook-empty-"));
  execFileSync("git", ["init", "-q"], { cwd: dir });
  const { bash, stop } = claudeSession(dir);
  bash("true");
  assert.match(bash("echo '<p>Ship 🚀</p>' > page.html").stderr, /HL \d+ icon\.emoji page\.html/);
  bash("git add -A && git commit -qm first");
  assert.match(stop().stderr, /page\.html/);
});

test("a merge in progress is left alone", () => {
  const dir = makeUiRepo();
  const { bash, stop } = claudeSession(dir);
  const write = (text) => `echo '<p>${text} 🚀</p>' > page.html && git add -A && git commit -qm x`;
  execFileSync("bash", ["-c", `git config user.name t; git config user.email t@t; git checkout -qb theirs; ${write("a")}; git checkout -q -; ${write("b")}`], { cwd: dir });
  const res = bash("git merge -q theirs || true");
  assert.deepEqual([res.status, stop().status], [0, 0]);
});

test("Stop design-scans files inside a new untracked folder", () => {
  const dir = makeUiRepo();
  mkdirSync(join(dir, "web"));
  writeFileSync(join(dir, "web/page.html"), "<p>Ship 🚀</p>\n");
  assert.equal(JSON.parse(runHook(["--portable"], { hook_event_name: "Stop", cwd: dir }).stdout).decision, "deny");
});

test("without a design contract Stop scans UI-only files but not script files", () => {
  const dir = mkdtempSync(join(tmpdir(), "tori-hook-nc-"));
  const git = (...a) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", ...a], { cwd: dir });
  mkdirSync(join(dir, "developer-docs"));
  writeFileSync(join(dir, "AGENTS.md"), "# Demo\n");
  git("init", "-q");
  git("add", "-A");
  git("commit", "-qm", "init");
  const stop = { hook_event_name: "Stop", cwd: dir };
  writeFileSync(join(dir, "note.ts"), "export const a = '🚀';\n");
  assert.equal(runHook(["--portable"], stop).stdout.trim(), "");
  writeFileSync(join(dir, "page.html"), "<p>Ship 🚀</p>\n");
  assert.equal(JSON.parse(runHook(["--portable"], stop).stdout).decision, "deny");
});
