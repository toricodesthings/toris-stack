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
import { readCommands, unwrapAt } from "./shell.mjs";
import { approvalRequest, firstRequest, isApproved } from "./approve.mjs";

// Both limits must stay under the timeouts in hooks/hooks.json: a hook the client stops lets the push through.
const FORMAT_LIMIT_MS = 8_000;
const PUSH_LIMIT_MS = 240_000;
const GIT_OPTS_WITH_ARG = new Set(["-C", "-c", "--git-dir", "--work-tree", "--namespace"]);

// The commands in a shell line with their wrappers taken off, as plain words.
const shellCommands = (command) =>
  readCommands(command).map((words) => {
    const [name, ...args] = words.slice(unwrapAt(words)).map((w) => w.text);
    return name === undefined ? [] : [name.replace(/^.*\/git$/, "git"), ...args];
  });

const gitOptionsEnd = (words) => {
  let i = 1;
  while (words[i]?.startsWith("-")) i += GIT_OPTS_WITH_ARG.has(words[i]) ? 2 : 1;
  return i;
};

// Each command in the forms a permission rule may spell: as written, without its wrappers, and without `git -C <dir>`.
export function commandLines(command) {
  const lines = readCommands(command).flatMap((words) => {
    const bare = words.map((w) => w.bare);
    const at = unwrapAt(words);
    const real = bare.slice(at);
    if (at < words.length) real[0] = words[at].text.replace(/^.*\/git$/, "git");
    const plain = real[0] === "git" ? ["git", ...real.slice(gitOptionsEnd(real))] : real;
    return [bare, real, plain].map((form) => form.join(" "));
  });
  return [...new Set(lines)].filter(Boolean);
}

const enter = (dir, to = "~") => resolve(dir, to.replace(/^~(?=\/|$)/, homedir()));

function parseGit(words, cwd) {
  let dir = cwd;
  let i = 1;
  while (words[i]?.startsWith("-")) {
    if (words[i] === "-C") dir = enter(dir, words[i + 1]);
    i += GIT_OPTS_WITH_ARG.has(words[i]) ? 2 : 1;
  }
  return { sub: words[i], args: words.slice(i + 1), dir };
}

// The repo an approval command names, so the client can show the user what they are approving.
export function approvalTarget(command) {
  for (const words of shellCommands(command)) {
    const i = words.findIndex((w) => /(?:^|[/\\])approve\.mjs$/.test(w));
    if (i >= 0 && words.length > i + 1) return words[i + 1];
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
  return calls;
}

export const isRealPush = ({ sub, args }) =>
  sub === "push" && !args.some((a) => ["--dry-run", "-n", "--delete", "-d"].includes(a));

// release-it pushes from inside itself, so the release command is the last place the checks can run.
const PACKAGE_RUNNER = /^(?:pnpm|npm|npx|yarn|bun|bunx)$/;
const RUNNER_OPTS_WITH_ARG = new Set(["-C", "--dir", "--prefix", "--filter", "-F"]);
const RELEASE = /^release(?:$|:)|^release-it(?:@.*)?$/;
const NO_RELEASE = /^(?:--dry-run|-d|--help|-h|--version|-v|--release-version|--changelog)$/;

// Splits `pnpm -C web run release patch` into the folder it runs in and the script with its arguments.
function runnerCall(words, cwd) {
  let dir = cwd;
  let i = 1;
  while (/^(?:-|run$|exec$|dlx$)/.test(words[i] ?? "")) {
    if (["-C", "--dir", "--prefix"].includes(words[i])) dir = enter(dir, words[i + 1]);
    i += RUNNER_OPTS_WITH_ARG.has(words[i]) ? 2 : 1;
  }
  return { dir, script: words.slice(i) };
}

function releaseDir(words, cwd) {
  const bare = words[0] === "release-it";
  if (!bare && !PACKAGE_RUNNER.test(words[0])) return null;
  const { dir, script } = bare ? { dir: cwd, script: words } : runnerCall(words, cwd);
  return RELEASE.test(script[0]) && !script.some((w) => NO_RELEASE.test(w)) ? dir : null;
}

// Every folder a shell command would push from, by `git push` or by a release script.
export function pushDirs(command, cwd = process.cwd()) {
  const pushes = gitCalls(command, cwd)
    .filter(isRealPush)
    .map(({ dir }) => dir);
  let dir = cwd;
  for (const words of shellCommands(command)) {
    if (words[0] === "cd") dir = enter(dir, words[1]);
    const release = releaseDir(words, dir);
    if (release) pushes.push(release);
  }
  return [...new Set(pushes)];
}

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
  const jobs = files
    .map((file) => [file, formatCommand(config, relative(root, file).split(sep).join("/"))])
    .filter(([, command]) => command);
  const deadline = Date.now() + FORMAT_LIMIT_MS;
  const changed = [];
  const missing = new Set();
  let done = 0;
  for (; done < jobs.length && Date.now() < deadline; done++) {
    const [file, command] = jobs[done];
    const before = readFileSync(file);
    const res = run(command, [file], root, { timeout: Math.max(1, deadline - Date.now()) });
    if (res.error?.code === "ENOENT") missing.add(command);
    else if (!before.equals(readFileSync(file))) changed.push(file);
  }
  return { changed, problem: formatGaps(missing, jobs.length - done) };
}

function formatGaps(missing, left) {
  const gaps = [
    missing.size && `Not installed, so nothing was formatted: ${[...missing].join(", ")}`,
    left && `Out of time with ${left} files left. Run the formatter on them yourself.`,
  ];
  return gaps.filter(Boolean).join("\n") || null;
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

// The checks a push from this repo runs, for the line that says they passed.
export const pushChecks = (root) => loadHookConfig(root)?.push ?? [];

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
