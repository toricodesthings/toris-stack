// Proves a bug fix: the command must fail without the fix, showing the symptom, and pass with it.
// usage: node prove.mjs --fix <file> [--fix <file> ...] --expect <symptom text> [--base <commit>] [--timeout <seconds>] [--break] -- <command> [args]
//        --fix names every source file the fix changed, never the test. --base is the commit without the fix (default HEAD).
//        --break then breaks the fixed lines in up to six small ways, one at a time, and lists each break the command misses.
//        A miss is a lead, not a failure: some breaks change nothing a user sees.
// Your files are put back when it ends, also on Ctrl-C.
// Exit codes: 0 proven, 1 usage error, 2 not proven.
import { spawn, spawnSync } from "node:child_process";
import { copyFileSync, existsSync, lstatSync, mkdirSync, readFileSync, realpathSync, rmSync, statSync, utimesSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs, stripVTControlCharacters } from "node:util";
import { breakFile, changedLines, pickBreaks } from "./breaks.mjs";

class UsageError extends Error {}

const FLAGS = { fix: { type: "string", multiple: true }, expect: { type: "string" }, base: { type: "string", default: "HEAD" }, timeout: { type: "string", default: "120" }, break: { type: "boolean", default: false } };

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
  return fix.map((path) => {
    const file = relative(process.cwd(), resolve(path)) || "."; // git reads an absolute path as one that never existed
    if (!isRegular(file)) throw new UsageError(`${file} is not a regular file`);
    const before = baseContent(base, file), now = existsSync(file) ? readFileSync(file) : null;
    if (!before && !now) throw new UsageError(`${file} exists neither here nor at ${base}`);
    return { file, before, changed: !(before && now && before.equals(now)) };
  });
}

/** Python and some build tools reuse a cached file when size and whole-second time match, so every write moves the time on by a second. */
function write(file, put) {
  const last = existsSync(file) ? statSync(file).mtimeMs : 0;
  put();
  const next = Math.floor(Math.max(last, Date.now()) / 1000) + 1;
  utimesSync(file, next, next);
}

/** Swaps in each file's `before` and returns the function that puts yours back. The copies survive a killed run. */
function swapIn(fixes) {
  const store = join(git(["rev-parse", "--absolute-git-dir"]).toString().trim(), "tori-prove");
  if (existsSync(store)) throw new UsageError(`an earlier run was killed and left broken files in place. Your fix is in ${store}: copy it back, delete that folder, then rerun`);
  const saved = fixes.map(({ file, before }) => ({ file, before, copy: existsSync(file) ? join(store, resolve(file).replace(/[:\\/]+/g, "__")) : null }));
  mkdirSync(store);
  for (const { file, copy } of saved) if (copy) copyFileSync(file, copy);
  for (const { file, before } of saved) {
    if (!before) rmSync(file);
    else {
      mkdirSync(dirname(file), { recursive: true });
      write(file, () => writeFileSync(file, before));
    }
  }
  return () => {
    for (const { file, copy } of saved) {
      if (copy) write(file, () => copyFileSync(copy, file));
      else rmSync(file, { force: true });
    }
    rmSync(store, { recursive: true });
  };
}

/** Every process the command started, also those that moved to a group of their own, as turbo's tasks do. */
function descendants(pid) {
  const children = new Map();
  const table = spawnSync("ps", ["-A", "-o", "pid=,ppid="], { encoding: "utf8" }).stdout ?? "";
  for (const [, child, parent] of [...table.matchAll(/(\d+)\s+(\d+)/g)].map((m) => m.map(Number))) {
    children.set(parent, [...(children.get(parent) ?? []), child]);
  }
  const found = [pid];
  for (const one of found) found.push(...(children.get(one) ?? []));
  return found;
}

const GRACE_MS = 1_000;

/** A process that has already ended throws, which is fine. */
function killOne(pid) {
  try {
    process.kill(pid, "SIGKILL");
  } catch {}
}

/** Its own process group, so a timeout or Ctrl-C also ends what the command started. */
function start([bin, ...args], seconds) {
  const child = spawn(bin, args, { detached: true, stdio: ["ignore", "pipe", "pipe"] });
  let out = "", timedOut = false;
  const kill = () => child.pid && [...descendants(child.pid), -child.pid].forEach(killOne);
  const timer = setTimeout(() => {
    timedOut = true;
    kill();
  }, seconds * 1000);
  for (const stream of [child.stdout, child.stderr]) stream.setEncoding("utf8").on("data", (d) => (out += d));
  const ended = new Promise((done, fail) => {
    child.on("error", (e) => fail(new UsageError(`cannot run ${bin}: ${e.message}`)));
    const finish = (status) => done({ status, timedOut, out: stripVTControlCharacters(out) });
    child.on("close", finish);
    // A process it left running can hold the pipe open, and then `close` never comes.
    child.on("exit", (status) => setTimeout(finish, GRACE_MS, status));
  }).finally(() => {
    clearTimeout(timer);
    if (child.pid) killOne(-child.pid);
    for (const stream of [child.stdout, child.stderr]) stream.destroy();
  });
  return { ended, kill };
}

async function runWith(fixes, command, seconds) {
  const restore = swapIn(fixes);
  let run;
  const signals = ["SIGINT", "SIGTERM", "SIGHUP"];
  const stop = () => {
    run?.kill();
    restore();
    process.exit(1);
  };
  for (const signal of signals) process.once(signal, stop);
  try {
    run = start(command, seconds);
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

/** Lines close together count as one change, so a moved line also brings the lines it moved past. */
function breaksOf({ file, before }, base) {
  const text = existsSync(file) ? readFileSync(file, "latin1") : "";
  const numbers = before ? changedLines(git(["diff", "--no-ext-diff", "--no-color", "-U0", "--inter-hunk-context=3", base, "--", file]).toString("latin1")) : text.split("\n").map((_, i) => i + 1);
  return breakFile(text, numbers).map((found) => ({ ...found, file }));
}

const readable = (latin1) => Buffer.from(latin1, "latin1").toString("utf8");

/** Runs the command on each break. A break that loops forever is caught by a limit taken from the passing run. */
async function tryBreaks(fixes, options, greenMs) {
  const found = fixes.flatMap((fix) => breaksOf(fix, options.base));
  const breaks = pickBreaks(found);
  if (!breaks.length) return "BREAKS: the changed lines hold no condition or number to break";
  const seconds = Math.min(Number(options.timeout), Math.max(5, (greenMs * 10) / 1000));
  const missed = [];
  for (const one of breaks) {
    const run = await runWith([{ file: one.file, before: Buffer.from(one.text, "latin1") }], options.command, seconds);
    if (run.status === 0) missed.push(`  ${one.file}:${one.line}\n    was: ${readable(one.was)}\n    now: ${readable(one.now)}`);
  }
  const head = `BREAKS: the command caught ${breaks.length - missed.length} of ${breaks.length}${found.length > breaks.length ? ` tried (${found.length} possible)` : ""}`;
  return missed.length ? `${head}. It still passed with:\n${missed.join("\n")}` : head;
}

/** The last run is on the fixed files again, so no build keeps a broken one. */
async function withBreaks(proof, fixes, options, greenMs) {
  const report = await tryBreaks(fixes, options, greenMs);
  const last = await runWith([], options.command, Number(options.timeout));
  if (last.status !== 0) return { proven: false, report: `the command passed with the fix, then failed on the same files after the breaks. Either it is flaky, or a break left a file, lock or process behind: clean up, then run it alone\n\n${tail(last.out, 30)}` };
  return { ...proof, report: `${proof.report}\n\n${report}` };
}

/** Red first: the last run then builds and caches the fixed files, not the broken ones. */
async function prove(options) {
  const fixes = readFixes(options);
  const same = fixes.filter((f) => !f.changed).map((f) => f.file);
  if (same.length) return { proven: false, report: `${same.join(", ")}: same as ${options.base}, so there is no fix in it to prove` };
  const red = await runWith(fixes, options.command, Number(options.timeout));
  const issue = redIssue(red, options.expect);
  if (issue) return { proven: false, report: `${issue}\n\n${tail(red.out, 20)}` };
  const began = Date.now();
  const green = await runWith([], options.command, Number(options.timeout));
  if (green.status !== 0) return { proven: false, report: `the command still ${green.timedOut ? "times out" : "fails"} with the fix\n\n${tail(green.out, 30)}` };
  const greenMs = Date.now() - began;
  const proof = { proven: true, report: `RED without the fix (exit ${red.status}):\n${around(red.out, options.expect)}\n\nGREEN with the fix (exit 0):\n${tail(green.out, 6)}` };
  return options.break ? withBreaks(proof, fixes, options, greenMs) : proof;
}

async function main(argv) {
  try {
    const { proven, report } = await prove(readOptions(argv));
    console.log(`${proven ? "PROVEN" : "NOT PROVEN"}: ${report}`);
    return proven ? 0 : 2;
  } catch (e) {
    if (!(e instanceof UsageError)) throw e;
    console.error(`${e.message}\nusage: node prove.mjs --fix <file> --expect <symptom text> [--base <commit>] [--timeout <seconds>] [--break] -- <command>`);
    return 1;
  }
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) process.exit(await main(process.argv.slice(2)));
