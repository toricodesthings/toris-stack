import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, realpathSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";

const ROOT = join(import.meta.dirname, "../..");
/** Dated run folders. Hidden from every run, so no agent reads an earlier answer. */
export const RESULTS = join(ROOT, "evals/results");
mkdirSync(RESULTS, { recursive: true });
const HOME = homedir();
const CREDENTIALS = join(HOME, ".claude/.credentials.json");
const GEMINI = join(HOME, ".gemini");
const PLUGIN = join(GEMINI, "config/plugins/toris-stack");
const AGY_DATA = join(GEMINI, "antigravity-cli");
const which = (name) => spawnSync("sh", ["-c", 'command -v "$1"', "sh", name], { encoding: "utf8" }).stdout.trim();
const real = (path) => (path && existsSync(path) ? realpathSync(path) : "");
export const CLAUDE = real(process.env.CLAUDE_BIN || which("claude") || process.env.CLAUDE_CODE_EXECPATH);
export const AGY = real(process.env.AGY_BIN || which("agy"));

const readable = (paths) => paths.filter((path) => path && existsSync(path)).flatMap((path) => ["--ro-bind", path, path]);
const NODE = real(process.execPath);
const NPM = join(dirname(dirname(NODE)), "lib/node_modules");
// Home, /run, /mnt and /tmp start empty, so no run sees your files, tokens or host sockets.
const BASE = [
  ..."--ro-bind / / --dev /dev --proc /proc --tmpfs /tmp --tmpfs /run --tmpfs /mnt --unshare-pid --new-session --die-with-parent".split(" "),
  "--tmpfs",
  HOME,
  ...readable([ROOT, dirname(NODE), NPM, process.env.PNPM_HOME, real("/etc/resolv.conf")]),
  "--tmpfs",
  RESULTS,
];
const envOf = (names) => Object.fromEntries(names.filter((name) => process.env[name]).map((name) => [name, process.env[name]]));

/** Only the app copy is writable. Claude's login is readable, because the run needs it to call the model. */
export function claudeCommand(cwd, args, mounts = []) {
  const env = envOf(["PATH", "HOME", "LANG", "ANTHROPIC_API_KEY", "PNPM_HOME"]);
  return { args: [...BASE, ...readable([CLAUDE, CREDENTIALS]), "--bind", cwd, cwd, ...mounts, CLAUDE, ...args], env };
}

export const agyLogin = () => ["antigravity-oauth-token", "antigravity-oauth-token-unified-session"].map((name) => join(AGY_DATA, name)).filter((path) => existsSync(path));

/** `data` replaces Antigravity's own folder, so a run sees none of your chats, rules or plugins and leaves its transcripts there. */
export function agyCommand({ cwd, args, mounts = [], data, withSkill }) {
  const login = agyLogin();
  const env = envOf(["PATH", "HOME", "LANG", "PNPM_HOME", ...(login.length ? [] : ["GEMINI_API_KEY"])]);
  const plugin = withSkill ? ["--ro-bind", ROOT, PLUGIN, "--tmpfs", join(PLUGIN, "evals/results")] : [];
  return { args: [...BASE, ...readable([AGY]), "--bind", data, AGY_DATA, ...readable(login), ...plugin, "--bind", cwd, cwd, ...mounts, AGY, ...args], env };
}

/** Runs a test over code the agent wrote, with no network and no login. */
export function testPasses(test, cwd) {
  const args = [...BASE, "--unshare-net", "--bind", cwd, cwd, process.execPath, "--test", test];
  return spawnSync("bwrap", args, { cwd, env: { ...envOf(["PATH", "HOME"]), EVAL_APP: cwd }, timeout: 60_000 }).status === 0;
}

export const sandboxWorks = () => spawnSync("bwrap", [...BASE, "true"]).status === 0;
