import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const ROOT = join(import.meta.dirname, "..");
const CONFIG = join(homedir(), ".claude");
const BASE = "--ro-bind / / --dev /dev --proc /proc --tmpfs /tmp --unshare-pid --die-with-parent".split(" ");
const bind = (flag, paths) => paths.filter(existsSync).flatMap((path) => [flag, path, path]);
const hide = (names) => names.map((name) => join(homedir(), name)).filter(existsSync).flatMap((path) => ["--tmpfs", path]);

/** An agent run writes only to its own folder, `/tmp` and Claude's session state, never to your settings. */
export function agentSandbox(home) {
  const locked = ["settings.json", "CLAUDE.md", "skills", "plugins", "projects"].map((name) => join(CONFIG, name));
  return [...BASE, ...hide([".ssh"]), ...bind("--bind", [home, CONFIG]), ...bind("--ro-bind", [ROOT, ...locked])];
}

/** Runs a test over code the agent wrote: no network, no credentials, nothing writable but the app copy. */
export function testPasses(test, cwd) {
  const args = [...BASE, "--unshare-net", ...hide([".ssh", ".claude"]), ...bind("--bind", [cwd]), ...bind("--ro-bind", [ROOT])];
  const env = { PATH: process.env.PATH, EVAL_APP: cwd };
  return spawnSync("bwrap", [...args, "node", "--test", test], { cwd, env, timeout: 60_000 }).status === 0;
}

export const sandboxWorks = () => spawnSync("bwrap", [...BASE, "true"]).status === 0;
