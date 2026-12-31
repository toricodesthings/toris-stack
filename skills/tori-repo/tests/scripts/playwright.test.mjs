// Mirrors scripts/playwright.mjs (convention 7). A stand-in pnpm edits package.json, so nothing is downloaded.
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const CLI = join(dirname(fileURLToPath(import.meta.url)), "../../scripts/playwright.mjs");
const PNPM = `const fs = require("node:fs"), args = process.argv.slice(2);
fs.appendFileSync(process.env.PNPM_LOG, process.cwd() + " " + args.join(" ") + "\\n");
if (args[0] === process.env.PNPM_BREAK) { console.error("ERR_PNPM_FETCH offline"); process.exit(1); }
if (args[0] === "add") {
  const pkg = JSON.parse(fs.readFileSync("package.json", "utf8"));
  fs.writeFileSync("package.json", JSON.stringify({ ...pkg, devDependencies: { ...pkg.devDependencies, playwright: "1.0.0" } }));
  fs.writeFileSync("pnpm-lock.yaml", "");
}
`;
const web = '{"dependencies":{"next":"1.0.0"}}';

function repo(files) {
  const dir = execFileSync("realpath", [mkdtempSync(join(tmpdir(), "tori-playwright-"))], { encoding: "utf8" }).trim();
  for (const [rel, text] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), text);
  }
  const git = (...a) => execFileSync("git", ["-C", dir, "-c", "user.name=t", "-c", "user.email=t@localhost", ...a], { encoding: "utf8" });
  git("init", "-q", "-b", "main");
  git("add", "-A");
  git("commit", "-qm", "start");
  return { dir, git };
}

function install(targets, broken = "") {
  const bin = mkdtempSync(join(tmpdir(), "tori-pnpm-"));
  const log = join(bin, "log");
  const shim = join(bin, "pnpm.cjs");
  const shQuote = (s) => "'" + s.replaceAll("'", "'\\''") + "'";
  writeFileSync(shim, PNPM);
  writeFileSync(join(bin, "pnpm"), `#!/bin/sh\nexec ${shQuote(process.execPath)} ${shQuote(shim)} "$@"\n`);
  chmodSync(join(bin, "pnpm"), 0o755);
  const env = { ...process.env, PATH: [bin, process.env.PATH].join(delimiter), PNPM_LOG: log, PNPM_BREAK: broken };
  const { status, stdout, stderr } = spawnSync(process.execPath, [CLI, ...targets], { encoding: "utf8", env });
  return { status, stdout, stderr, calls: existsSync(log) ? readFileSync(log, "utf8").trim().split("\n") : [] };
}

test("a web app without Playwright gets the package and Chromium, uncommitted; a second run does nothing", () => {
  const { dir, git } = repo({ "package.json": web });
  const got = install([dir]);
  assert.equal(got.status, 0, got.stderr);
  assert.deepEqual(got.calls, [`${dir} add -D playwright`, `${dir} exec playwright install chromium`]);
  assert.match(got.stdout, /installed Playwright and Chromium in package\.json\n {2}uncommitted: package\.json, pnpm-lock\.yaml/);
  assert.equal(git("rev-list", "--count", "HEAD").trim(), "1");
  const again = install([dir]);
  assert.deepEqual([again.status, again.calls], [0, []]);
  assert.match(again.stdout, /no web app lacks Playwright/);
});

test("a workspace gets one copy at its root for all its web apps; an app outside one gets its own", () => {
  const mono = repo({ "package.json": "{}", "pnpm-workspace.yaml": "packages:\n  - apps/*\n", "apps/a/package.json": web, "apps/b/package.json": web });
  assert.deepEqual(install([mono.dir]).calls, [`${mono.dir} add -D -w playwright`, `${mono.dir} exec playwright install chromium`]);
  const mixed = repo({ "go.mod": "module demo\n", "web/package.json": web });
  assert.equal(install([mixed.dir]).calls[0], `${mixed.dir}/web add -D playwright`);
});

test("uncommitted edits to package.json survive and are named", () => {
  const { dir } = repo({ "package.json": web });
  writeFileSync(join(dir, "package.json"), '{"dependencies":{"next":"1.0.0"},"mine":true}');
  const got = install([dir]);
  assert.equal(got.status, 0);
  assert.match(got.stdout, /those edits are still there: package\.json/);
  assert.equal(JSON.parse(readFileSync(join(dir, "package.json"), "utf8")).mine, true);
});

test("another package manager's lockfile or an unfinished merge is refused before pnpm runs", () => {
  const npm = install([repo({ "package.json": web, "package-lock.json": "{}" }).dir]);
  assert.deepEqual([npm.status, npm.calls], [2, []]);
  assert.match(npm.stderr, /still uses package-lock\.json: move it to pnpm first/);
  const { dir, git } = repo({ "package.json": web, "a.txt": "base\n" });
  git("checkout", "-qb", "side");
  writeFileSync(join(dir, "a.txt"), "side\n");
  git("commit", "-qam", "side");
  git("checkout", "-q", "main");
  writeFileSync(join(dir, "a.txt"), "main\n");
  git("commit", "-qam", "main");
  assert.throws(() => git("merge", "-q", "side"));
  const merging = install([dir]);
  assert.deepEqual([merging.status, merging.calls], [2, []]);
  assert.match(merging.stderr, /a merge is in progress/);
});

test("a failed step exits 2 with its reason and still lists what changed; one bad repo never stops the next", () => {
  const [a, b] = [repo({ "package.json": web }), repo({ "package.json": web, "yarn.lock": "" })];
  const offline = install([a.dir], "exec");
  assert.equal(offline.status, 2);
  assert.match(offline.stderr, /`pnpm exec playwright install chromium` failed: ERR_PNPM_FETCH offline/);
  assert.match(offline.stdout, /uncommitted: package\.json, pnpm-lock\.yaml/);
  const both = install([b.dir, repo({ "package.json": web }).dir]);
  assert.deepEqual([both.status, both.calls.length], [2, 2]);
  assert.equal(install([join(a.dir, "gone")]).status, 1);
});
