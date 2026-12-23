// Runs a repo's own format, lint and typecheck scripts, so package.json stays the one place that defines them.
import { spawnSync } from "node:child_process";
import {
  accessSync,
  closeSync,
  constants,
  existsSync,
  mkdtempSync,
  openSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join, relative, resolve, sep } from "node:path";
import { globRe } from "../skills/tori-repo/scripts/scan.mjs";

const FORMATTERS = new Set(["oxfmt", "prettier"]);
const SAFE_FLAG = /^(?:--write|-w|--ignore-unknown|-u|--[\w-]+=.+)$/;
const FORMAT_LIMIT_MS = 8_000;
// Must stay under the PreToolUse timeout in hooks/hooks.json: a hook the client stops lets the push through.
const PUSH_LIMIT_MS = 240_000;
const PUSH_SCRIPTS = ["lint", "typecheck"];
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

function scriptsOf(root) {
  try {
    return JSON.parse(readFileSync(join(root, "package.json"), "utf8")).scripts ?? {};
  } catch {
    return {};
  }
}

// shortcut: one plain oxfmt or prettier command, read a chained script when a repo needs it (its lint still fails at push)
export function parseFormatScript(script = "") {
  const [tool, ...rest] = script
    .trim()
    .replace(/^pnpm (?:exec )?/, "")
    .split(/\s+/)
    .map(unquote);
  const flags = rest.filter((w) => w.startsWith("-"));
  const scope = rest.filter((w) => !w.startsWith("-")).map((p) => p.replace(/^\.\/|\/$/g, ""));
  const plain = !/[;&|<>$`!]/.test(script) && flags.every((f) => SAFE_FLAG.test(f));
  return FORMATTERS.has(tool) && plain ? { tool, flags, scope } : null;
}

const inScope = (rel, scope) =>
  !scope.length ||
  scope.some(
    (p) => p === "." || p === "" || rel === p || rel.startsWith(`${p}/`) || globRe(p).test(rel),
  );

// Formats only files the repo's own `format` script covers; returns the ones it changed.
export function formatFiles(files, root) {
  const format = parseFormatScript(scriptsOf(root).format);
  const bin = format && join(root, "node_modules/.bin", format.tool);
  if (!bin || !existsSync(bin)) return [];
  return files.filter((file) => {
    const rel = relative(root, file).split(sep).join("/");
    if (rel.startsWith("../") || !inScope(rel, format.scope)) return false;
    const before = readFileSync(file);
    spawnSync(bin, [...format.flags, file], { cwd: root, timeout: FORMAT_LIMIT_MS });
    return !before.equals(readFileSync(file));
  });
}

const gitOut = (root, ...args) =>
  spawnSync("git", args, { cwd: root, encoding: "utf8" }).stdout.trim();

// Output goes to a file: with a pipe, a grandchild that outlives the timeout would keep spawnSync waiting.
function runScript(name, root, timeout) {
  const dir = mkdtempSync(join(tmpdir(), "tori-gate-"));
  const log = join(dir, "out.txt");
  const fd = openSync(log, "w");
  const res = spawnSync("pnpm", ["run", name], { cwd: root, timeout, stdio: ["ignore", fd, fd] });
  closeSync(fd);
  const output = readFileSync(log, "utf8").trim().split("\n").slice(-24).join("\n");
  rmSync(dir, { recursive: true, force: true });
  if (res.status === 0) return null;
  if (res.error?.code === "ETIMEDOUT")
    return [
      `pnpm ${name} ran past the push limit`,
      "Run it yourself, make it faster, or ask the user to push.",
    ];
  return [`pnpm ${name} failed, so nothing was pushed`, output || String(res.error ?? "no output")];
}

// A repo whose own git hook lints already decides which pushes to check, and `--no-verify` is blocked.
// Anything else there, such as the Git LFS hook, does not count.
function hasOwnPushGate(root) {
  const hook = resolve(root, gitOut(root, "rev-parse", "--git-path", "hooks/pre-push"));
  try {
    accessSync(hook, constants.X_OK);
    return /^[^#\n]*\blint\b/m.test(readFileSync(hook, "utf8"));
  } catch {
    return false;
  }
}

// Returns [label, detail] when the push must not happen, else null.
export function pushFailure(root, limit = PUSH_LIMIT_MS) {
  const scripts = scriptsOf(root);
  const names = PUSH_SCRIPTS.filter((n) => scripts[n]);
  if (!names.length || hasOwnPushGate(root)) return null;
  const head = gitOut(root, "rev-parse", "HEAD");
  const stamp = resolve(root, gitOut(root, "rev-parse", "--git-path", "tori-push-failed"));
  const failedHead = existsSync(stamp) ? readFileSync(stamp, "utf8") : "";
  // The scripts read the working tree, so a fix that is not committed would pass here and still push the broken commit.
  if (failedHead === head && gitOut(root, "status", "--porcelain", "-uno"))
    return [
      "this commit already failed its checks",
      "Commit the fix in its own command, then push again.",
    ];
  const deadline = Date.now() + limit;
  for (const name of names) {
    const failure = runScript(name, root, Math.max(1, deadline - Date.now()));
    if (!failure) continue;
    writeFileSync(stamp, head);
    return failure;
  }
  rmSync(stamp, { force: true });
  return null;
}
