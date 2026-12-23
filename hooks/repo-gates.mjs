// Runs the commands a repo declares in .tori-hooks.json, so this file names no language or tool.
import { spawnSync } from "node:child_process";
import {
  closeSync,
  existsSync,
  mkdtempSync,
  openSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { homedir, tmpdir } from "node:os";
import { delimiter, join, relative, resolve, sep } from "node:path";
import {
  HOOK_CONFIG,
  formatCommand,
  loadHookConfig,
} from "../skills/tori-repo/scripts/hook-config.mjs";
import { approvalRequest, firstRequest, isApproved } from "./approve.mjs";

// Both limits must stay under the timeouts in hooks/hooks.json: a hook the client stops lets the push through.
const FORMAT_LIMIT_MS = 8_000;
const PUSH_LIMIT_MS = 240_000;
const GIT_OPTS_WITH_ARG = new Set(["-C", "-c", "--git-dir", "--work-tree", "--namespace"]);
const SHELL_WORD = /(?:"(?:\\[^]|[^"\\])*"|'[^']*'|\\[^]|[^\s"'\\;|&])+|[;|&\n]/g;
const SHELL_PREFIX = /^(?:\w+=.*|[({!]|then|do|else|time|command|env)$/s;

const unquote = (word) =>
  word.replace(/"((?:\\[^]|[^"\\])*)"|'([^']*)'/g, (_, double, single) => double ?? single);

function shellCommands(command) {
  const commands = [[]];
  for (const [word] of command.replace(/\\\n/g, " ").matchAll(SHELL_WORD)) {
    if (/^[;|&\n]$/.test(word)) commands.push([]);
    else commands.at(-1).push(unquote(word).replace(/^\(+(?=.)/, ""));
  }
  return commands.map((words) => {
    const start = words.findIndex((w) => !SHELL_PREFIX.test(w));
    return start < 0 ? [] : words.slice(start);
  });
}

const enter = (dir, to = "~") => resolve(dir, to.replace(/^~(?=\/|$)/, homedir()));

function parseGit(words, cwd) {
  let dir = cwd;
  let i = 1;
  while (words[i]?.startsWith("-")) {
    if (words[i] === "-C") dir = enter(dir, words[i + 1]);
    i += GIT_OPTS_WITH_ARG.has(words[i]) ? 2 : 1;
  }
  return { sub: words[i], args: words.slice(i + 1).map((a) => a.replace(/\)+$/, "")), dir };
}

// The repo an approval command names, so the client can show the user what they are approving.
export function approvalTarget(command) {
  for (const words of shellCommands(command)) {
    const i = words.findIndex((w) => /(?:^|[/\\])approve\.mjs$/.test(w));
    if (i >= 0 && words[i + 1]) return words[i + 1];
  }
  return null;
}

// Every git call in a shell command, with the folder it runs in after any `cd` or `-C`.
export function gitCalls(command, cwd = process.cwd()) {
  const calls = [];
  let dir = cwd;
  for (const words of shellCommands(command)) {
    if (words[0] === "cd") dir = enter(dir, words[1]);
    if (words[0] === "git") calls.push(parseGit(words, dir));
  }
  return calls.map((c) => ({ ...c, sub: c.sub?.replace(/\)+$/, "") }));
}

export const isRealPush = ({ sub, args }) =>
  sub === "push" && !args.some((a) => ["--dry-run", "-n", "--delete", "-d"].includes(a));

function run(command, extra, root, options) {
  const [bin, ...args] = command.trim().split(/\s+/);
  const path = [join(root, "node_modules/.bin"), process.env.PATH].join(delimiter);
  return spawnSync(bin, [...args, ...extra], {
    cwd: root,
    env: { ...process.env, PATH: path },
    ...options,
  });
}

// Runs the declared formatter on each file. A syntax error mid-edit stays quiet; a missing formatter does not.
export function formatFiles(files, root) {
  const config = loadHookConfig(root);
  if (!config) return { changed: [], problem: null };
  if (config.error) return { changed: [], problem: `${HOOK_CONFIG} ${config.error}` };
  if (!isApproved(root)) return { changed: [], problem: firstRequest(root) };
  const deadline = Date.now() + FORMAT_LIMIT_MS;
  const changed = [];
  const missing = new Set();
  for (const file of files) {
    const command = formatCommand(config, relative(root, file).split(sep).join("/"));
    if (!command) continue;
    const before = readFileSync(file);
    const res = run(command, [file], root, { timeout: Math.max(1, deadline - Date.now()) });
    if (res.error?.code === "ENOENT") missing.add(command);
    else if (!before.equals(readFileSync(file))) changed.push(file);
  }
  const problem = missing.size
    ? `Not installed, so nothing was formatted: ${[...missing].join(", ")}`
    : null;
  return { changed, problem };
}

const gitOut = (root, ...args) =>
  spawnSync("git", args, { cwd: root, encoding: "utf8" }).stdout.trim();

// Output goes to a file: with a pipe, a grandchild that outlives the timeout would keep spawnSync waiting.
function runCheck(command, root, timeout) {
  const dir = mkdtempSync(join(tmpdir(), "tori-gate-"));
  const log = join(dir, "out.txt");
  const fd = openSync(log, "w");
  const res = run(command, [], root, { timeout, stdio: ["ignore", fd, fd] });
  closeSync(fd);
  const output = readFileSync(log, "utf8").trim().split("\n").slice(-24).join("\n");
  rmSync(dir, { recursive: true, force: true });
  if (res.status === 0) return null;
  if (res.error?.code === "ETIMEDOUT")
    return [
      `${command} ran past the push limit`,
      "Run it yourself, make it faster, or ask the user to push.",
    ];
  return [`${command} failed, so nothing was pushed`, output || String(res.error ?? "no output")];
}

function firstFailure(commands, root, limit) {
  const deadline = Date.now() + limit;
  for (const command of commands) {
    const failure = runCheck(command, root, Math.max(1, deadline - Date.now()));
    if (failure) return failure;
  }
  return null;
}

// Returns [label, detail] when the push must not happen, else null.
export function pushFailure(root, limit = PUSH_LIMIT_MS) {
  const config = loadHookConfig(root);
  if (config?.error) return ["the push checks could not be read", `${HOOK_CONFIG} ${config.error}`];
  if (!config?.push.length) return null;
  if (!isApproved(root)) return ["the push checks are not approved yet", approvalRequest(root)];
  return checkCommit(config.push, root, limit);
}

function checkCommit(commands, root, limit) {
  const head = gitOut(root, "rev-parse", "HEAD");
  const stamp = resolve(root, gitOut(root, "rev-parse", "--git-path", "tori-push-failed"));
  const failedHead = existsSync(stamp) ? readFileSync(stamp, "utf8") : "";
  // The checks read the working tree, so a fix that is not committed would pass here and still push the broken commit.
  if (failedHead === head && gitOut(root, "status", "--porcelain", "-uno"))
    return [
      "this commit already failed its checks",
      "Commit the fix in its own command, then push again.",
    ];
  const failure = firstFailure(commands, root, limit);
  if (failure) writeFileSync(stamp, head);
  else rmSync(stamp, { force: true });
  return failure;
}
