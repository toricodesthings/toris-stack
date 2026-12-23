// Proves a bug fix: the command must fail without the fix, showing the symptom, and pass with it.
// usage: node prove.mjs --fix <file> [--fix <file> ...] --expect <symptom text> [--base <commit>] [--timeout <seconds>] -- <command> [args]
//        --fix names every source file the fix changed, never the test. --base is the commit without the fix (default HEAD).
// Your files are put back when it ends, also on Ctrl-C.
// Exit codes: 0 proven, 1 usage error, 2 not proven.
import { spawn, spawnSync } from "node:child_process";
import { copyFileSync, existsSync, lstatSync, mkdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs, stripVTControlCharacters } from "node:util";

class UsageError extends Error {}

const FLAGS = { fix: { type: "string", multiple: true }, expect: { type: "string" }, base: { type: "string", default: "HEAD" }, timeout: { type: "string", default: "120" } };

function readFlags(args) {
  try {
    return parseArgs({ args, options: FLAGS }).values;
  } catch (e) {
    throw new UsageError(e.message);
  }
}

function readOptions(argv) {
  const split = argv.indexOf("--"), at = split < 0 ? argv.length : split;
  const options = { ...readFlags(argv.slice(0, at)), command: argv.slice(at + 1) };
  if (!options.fix || !options.expect?.trim() || !options.command.length) throw new UsageError("--fix, --expect and a command after -- are required");
  if (!(Number(options.timeout) > 0)) throw new UsageError("--timeout must be a number of seconds");
  return options;
}

function git(args) {
  const done = spawnSync("git", args, { maxBuffer: 1 << 28 });
  if (done.status !== 0) throw new UsageError(`git ${args.join(" ")}: ${done.stderr}`.trim());
  return done.stdout;
}

/** The file as `base` had it, or null when the fix created it. */
function baseContent(base, file) {
  const spec = `${base}:./${file}`;
  return spawnSync("git", ["cat-file", "-e", spec]).status === 0 ? git(["cat-file", "--filters", spec]) : null;
}

const isRegular = (file) => !existsSync(file) || lstatSync(file).isFile();

function readFixes({ fix, base }) {
  git(["rev-parse", "--verify", "--quiet", `${base}^{commit}`]);
  return fix.map((file) => {
    if (!isRegular(file)) throw new UsageError(`${file} is not a regular file`);
    const before = baseContent(base, file), now = existsSync(file) ? readFileSync(file) : null;
    if (!before && !now) throw new UsageError(`${file} exists neither here nor at ${base}`);
    return { file, before, changed: !(before && now && before.equals(now)) };
  });
}

/** Swaps in the base files and returns the function that puts yours back. The copies survive a killed run. */
function swapToBase(fixes) {
  const store = join(git(["rev-parse", "--absolute-git-dir"]).toString().trim(), "tori-prove");
  if (existsSync(store)) throw new UsageError(`an earlier run was killed and left the unfixed files in place. Your fix is in ${store}: copy it back, delete that folder, then rerun`);
  const saved = fixes.map(({ file, before }) => ({ file, before, copy: existsSync(file) ? join(store, resolve(file).replace(/[:\\/]+/g, "__")) : null }));
  mkdirSync(store);
  for (const { file, copy } of saved) if (copy) copyFileSync(file, copy);
  for (const { file, before } of saved) {
    if (!before) rmSync(file);
    else {
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, before);
    }
  }
  return () => {
    for (const { file, copy } of saved) {
      if (copy) copyFileSync(copy, file);
      else rmSync(file, { force: true });
    }
    rmSync(store, { recursive: true });
  };
}

/** Its own process group, so a timeout or Ctrl-C also ends what the command started. */
function start([bin, ...args], seconds) {
  const child = spawn(bin, args, { detached: true, stdio: ["ignore", "pipe", "pipe"] });
  let out = "", timedOut = false;
  const kill = () => {
    try {
      process.kill(-child.pid, "SIGKILL");
    } catch {
      child.kill("SIGKILL");
    }
  };
  const timer = setTimeout(() => {
    timedOut = true;
    kill();
  }, seconds * 1000);
  for (const stream of [child.stdout, child.stderr]) stream.setEncoding("utf8").on("data", (d) => (out += d));
  const ended = new Promise((done, fail) => {
    child.on("error", (e) => fail(new UsageError(`cannot run ${bin}: ${e.message}`)));
    child.on("close", (status) => done({ status, timedOut, out: stripVTControlCharacters(out) }));
  }).finally(() => clearTimeout(timer));
  return { ended, kill };
}

async function runOnBase(fixes, options) {
  const restore = swapToBase(fixes);
  let run;
  const signals = ["SIGINT", "SIGTERM", "SIGHUP"];
  const stop = () => {
    run?.kill();
    restore();
    process.exit(1);
  };
  for (const signal of signals) process.once(signal, stop);
  try {
    run = start(options.command, Number(options.timeout));
    return await run.ended;
  } finally {
    for (const signal of signals) process.off(signal, stop);
    restore();
  }
}

const tail = (text, count) => text.trimEnd().split("\n").slice(-count).join("\n");

function around(text, expect) {
  const lines = text.split("\n"), at = lines.findIndex((line) => line.includes(expect));
  return lines.slice(Math.max(0, at - 3), at + 9).join("\n").trim();
}

function redIssue({ status, timedOut, out }, expect) {
  if (timedOut) return "the command timed out without the fix";
  if (status === 0) return "the command passes without the fix, so it does not catch this bug (or --fix misses a file)";
  return out.includes(expect) ? "" : `without the fix the command fails, but never prints "${expect}"`;
}

/** Red first: the last run then builds and caches the fixed files, not the broken ones. */
async function prove(options) {
  const fixes = readFixes(options);
  const same = fixes.filter((f) => !f.changed).map((f) => f.file);
  if (same.length) return { proven: false, report: `${same.join(", ")}: same as ${options.base}, so there is no fix in it to prove` };
  const red = await runOnBase(fixes, options);
  const issue = redIssue(red, options.expect);
  if (issue) return { proven: false, report: `${issue}\n\n${tail(red.out, 20)}` };
  const green = await start(options.command, Number(options.timeout)).ended;
  if (green.status !== 0) return { proven: false, report: `the command still ${green.timedOut ? "times out" : "fails"} with the fix\n\n${tail(green.out, 30)}` };
  return { proven: true, report: `RED without the fix (exit ${red.status}):\n${around(red.out, options.expect)}\n\nGREEN with the fix (exit 0):\n${tail(green.out, 6)}` };
}

async function main(argv) {
  try {
    const { proven, report } = await prove(readOptions(argv));
    console.log(`${proven ? "PROVEN" : "NOT PROVEN"}: ${report}`);
    return proven ? 0 : 2;
  } catch (e) {
    if (!(e instanceof UsageError)) throw e;
    console.error(`${e.message}\nusage: node prove.mjs --fix <file> --expect <symptom text> [--base <commit>] [--timeout <seconds>] -- <command>`);
    return 1;
  }
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) process.exit(await main(process.argv.slice(2)));
