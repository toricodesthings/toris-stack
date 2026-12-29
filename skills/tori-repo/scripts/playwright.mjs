// Installs Playwright and its Chromium for every web app the scan finds without it (conventions.md, 9). Commits nothing.
// usage: node playwright.mjs [repo ...]   (default: .)
// Exit codes: 0 every web app has it, 1 usage error, 2 a web app still lacks it.
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { scan } from "./scan.mjs";

const STEP_LIMIT_MS = 240_000;
const OTHER_LOCKS = ["package-lock.json", "yarn.lock", "bun.lock", "bun.lockb"];
const TOUCHED = ["package.json", "pnpm-lock.yaml", "pnpm-workspace.yaml"];

function run(command, args, cwd) {
  const r = spawnSync(command, args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], timeout: STEP_LIMIT_MS });
  const lines = `${r.stdout ?? ""}\n${r.stderr ?? ""}`.split("\n").map((l) => l.trim()).filter(Boolean);
  return { ok: r.status === 0, out: r.stdout ?? "", why: r.error?.message ?? lines.find((l) => /err/i.test(l)) ?? lines.at(-1) };
}
const step = (cwd, args) => {
  const r = run("pnpm", args, cwd);
  if (!r.ok) throw new Error(`\`pnpm ${args.join(" ")}\` failed: ${r.why}`);
};
const dirty = (home) => run("git", ["status", "--porcelain", "--", ...TOUCHED], home).out.split("\n").filter(Boolean).map((l) => l.slice(3));
const lacking = (root) => scan(root).findings.filter((f) => f.id === "playwright");

// A workspace gets one copy at its root, which every package below it can load; any other app gets its own.
function installHome(app, root) {
  for (let dir = app; ; dir = dirname(dir)) {
    if (existsSync(join(dir, "pnpm-workspace.yaml")) && existsSync(join(dir, "package.json"))) return { dir, flags: ["-w"] };
    if (dir === root || dir === dirname(dir)) return { dir: app, flags: [] };
  }
}

function refusal(dir, root) {
  if (run("git", ["ls-files", "--unmerged"], root).out) return "a merge is in progress: finish it, then run this again";
  const lock = OTHER_LOCKS.find((l) => existsSync(join(dir, l)));
  if (lock && !existsSync(join(dir, "pnpm-lock.yaml"))) return `it still uses ${lock}: move it to pnpm first (convention 9), then run this again`;
  return "";
}

function install({ dir, flags }, root) {
  const name = relative(root, join(dir, "package.json"));
  const refused = refusal(dir, root);
  if (refused) return `not installed in ${name}: ${refused}`;
  const before = dirty(dir);
  let problem = "";
  try {
    step(dir, ["add", "-D", ...flags, "playwright"]);
    step(dir, ["exec", "playwright", "install", "chromium"]);
  } catch (e) {
    problem = `not finished in ${name}: ${e.message}`;
  }
  const changed = dirty(dir);
  if (!problem) console.log(`installed Playwright and Chromium in ${name}`);
  if (changed.length) console.log(`  uncommitted: ${changed.join(", ")}`);
  if (before.length) console.log(`  edited before this ran, and those edits are still there: ${before.join(", ")}`);
  return problem;
}

function ensure(root) {
  const apps = lacking(root);
  if (!apps.length) console.log(`${root}: no web app lacks Playwright`);
  const homes = new Map(apps.map((f) => installHome(dirname(join(root, f.where)), root)).map((h) => [h.dir, h]));
  const problems = [...homes.values()].map((home) => install(home, root)).filter(Boolean);
  if (apps.length && !problems.length) problems.push(...lacking(root).map((f) => `${f.where} still lacks Playwright after the install`));
  return problems;
}

const args = process.argv.slice(2);
const roots = (args.length ? args : ["."]).map((r) => resolve(r));
const missing = roots.find((r) => !existsSync(r));
if (missing) {
  console.error(`no such folder: ${missing}\nusage: node playwright.mjs [repo ...]`);
  process.exit(1);
}
const problems = roots.flatMap(ensure);
for (const p of problems) console.error(p);
process.exit(problems.length ? 2 : 0);
