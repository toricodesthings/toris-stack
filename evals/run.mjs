#!/usr/bin/env node
// Runs each case in a throwaway sandboxed copy, grades it, and compares it with evals/baseline.json.
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { defaultModels, harnessFor } from "./lib/harnesses.mjs";
import { clock, folderName, newestTraces, saveCase, saveRun } from "./lib/results.mjs";
import { RESULTS, sandboxWorks } from "./lib/sandbox.mjs";
import { destinations, hasRouted, keyOf, parseTrace, regressions, report, routeFailures } from "./lib/trace.mjs";
import { splitReport } from "./lib/split.mjs";
import { git, grader, missingRepo, workspace } from "./lib/workspace.mjs";
import { ROUTES, TASKS } from "./suite.mjs";

const USAGE = `node evals/run.mjs [--dry] [--split] [--all] [--case a,b] [--models sonnet,opus] [--plain] [--save] [--jobs 3] [--budget 4]

With no flags, runs only the cases whose skill changed since evals/baseline.json, and nothing when none did.
  --dry     list what would run and what it cost last time, without spending anything
  --split   show every turn of the newest saved run, and the tokens before and after a worker starts, for free
  --all     run the whole suite: routes (stopped at the first playbook) and tasks (run to the end)
  --case    run these cases, changed or not
  --models  sonnet and opus run in Claude Code, any gemini-* slug from \`agy models\` in Antigravity;
            started by an Antigravity agent, the default is gemini-4-neon-medium
  --plain   run tasks again without the plugin; otherwise the saved numbers are reused
  --save    write the results to evals/baseline.json; needs committed skills
Results go to evals/results/<date>_<time>_<harness>/, listed in evals/results/README.md.
Exit: 0 no regression, 1 usage error or stopped early, 2 a new failure, or tokens past the limit or a task's ceiling.
Runs spend your own Claude or Google plan, or API key; --budget (dollars per run) only limits Claude. Needs bwrap (Linux) and the repos in evals/suite.mjs beside this one
(or under TORI_EVAL_REPOS). They are only read, at a pinned commit. CLAUDE_BIN and AGY_BIN name a binary that is not found.`;

const ROOT = join(import.meta.dirname, "..");
const BASELINE = join(ROOT, "evals/baseline.json");
const TIMEOUT_MS = 25 * 60_000;
const MAX_ROUTE_CALLS = 20;
const SUITE = [...ROUTES, ...TASKS];

function stop(message) {
  console.error(message);
  process.exit(1);
}

function readOptions() {
  const flag = { type: "boolean", default: false };
  const options = { dry: flag, split: flag, all: flag, plain: flag, save: flag, help: flag, case: { type: "string" }, models: { type: "string", default: defaultModels(process.env) }, jobs: { type: "string", default: "3" }, budget: { type: "string", default: "4" } };
  try {
    return parseArgs({ options }).values;
  } catch (error) {
    return stop(`${error.message}\n${USAGE}`);
  }
}
const opts = readOptions();
if (opts.help) {
  console.log(USAGE);
  process.exit(0);
}
if (opts.split) {
  const newest = newestTraces(RESULTS);
  if (!newest) stop("No saved task run in evals/results/");
  console.log(`${newest.folder}\n\n${splitReport(newest.cases)}`);
  process.exit(0);
}
if (!(Number(opts.jobs) >= 1) || !(Number(opts.budget) > 0)) stop(`Bad --jobs or --budget\n${USAGE}`);
const baseline = existsSync(BASELINE) ? JSON.parse(readFileSync(BASELINE, "utf8")) : {};

function skillChanged(skill, commit) {
  // A design review runs tori-review, and every design edit runs its scripts.
  const skills = skill === "tori-design" ? [skill, "tori-review"] : [skill];
  const paths = [...skills.map((name) => `skills/${name}`), ":(exclude)skills/*/tests"];
  return spawnSync("git", ["diff", "--quiet", commit, "--", ...paths], { cwd: ROOT }).status !== 0;
}

function harnessOf(model) {
  try {
    return harnessFor(model);
  } catch (error) {
    return stop(error.message);
  }
}

const idOf = (job) => keyOf({ harness: job.harness.name, name: job.test.name, model: job.model, arm: job.arm });

function plan() {
  const named = opts.case?.split(",");
  const pool = named ? SUITE.filter((test) => named.includes(test.name)) : SUITE;
  if (named && pool.length !== named.length) stop(`Unknown case in --case. Known: ${SUITE.map((c) => c.name).join(", ")}`);
  return opts.models.split(",").flatMap((model) => {
    const harness = harnessOf(model);
    const savedRow = (test, arm) => baseline[keyOf({ harness: harness.name, name: test.name, model, arm })];
    return pool.flatMap((test) => {
      const saved = savedRow(test, "skill");
      const due = named || opts.all || !saved || skillChanged(test.skill, saved.commit);
      const needsPlain = test.plain !== false && (opts.plain || (TASKS.includes(test) && !savedRow(test, "plain")));
      return [...(due ? [{ harness, test, model, arm: "skill" }] : []), ...(needsPlain && !test.expect ? [{ harness, test, model, arm: "plain" }] : [])];
    });
  });
}

const queue = plan();
if (!queue.length) {
  console.log("Nothing to run: no skill in the suite changed since the baseline. Use --all or --case to run anyway.");
  process.exit(0);
}
if (opts.dry) {
  const last = queue.map((job) => baseline[idOf(job)]);
  queue.forEach((job, i) => console.log(`${job.harness.label}  ${job.model}  ${job.test.name} ${job.arm}  ${last[i] ? `${Math.round(last[i].context / 1000)}k on ${last[i].date}` : "no baseline yet"}`));
  console.log(`${queue.length} runs, about ${Math.round(last.reduce((sum, row) => sum + (row?.context ?? 0), 0) / 1000)}k context tokens last time`);
  process.exit(0);
}
if (!sandboxWorks()) stop(`bwrap does not work here\n${USAGE}`);
const harnesses = [...new Set(queue.map((job) => job.harness))];
const problem = harnesses.map((harness) => harness.problem()).find(Boolean);
if (problem) stop(problem);
const missing = queue.map((job) => missingRepo(job.test)).find(Boolean);
if (missing) stop(missing);
if (opts.save && git(ROOT, "status", "--porcelain", "--", "skills", "hooks").trim()) stop("--save needs skills/ and hooks/ committed, so the baseline names what it measured");

const OUT = mkdtempSync(join(tmpdir(), "tori-evals-"));
const COMMIT = git(ROOT, "rev-parse", "HEAD").trim();
const VERSIONS = Object.fromEntries(harnesses.map((harness) => [harness.name, harness.version()]));
const NOW = clock(new Date());
const folderOf = (harness) => join(RESULTS, folderName(NOW, harness.name));
const LIVE = new Set();

function launch(command, cwd, onOutput) {
  return new Promise((done) => {
    const child = spawn("bwrap", command.args, { cwd, env: command.env, stdio: ["ignore", "pipe", "pipe"], timeout: TIMEOUT_MS });
    LIVE.add(child);
    let out = "";
    let err = "";
    child.stdout.on("data", (d) => {
      out += d;
      onOutput?.(out, child);
    });
    child.stderr.on("data", (d) => (err += d));
    child.on("error", (e) => done({ out, err: String(e) }));
    child.on("close", () => {
      LIVE.delete(child);
      done({ out, err });
    });
  });
}

/** Ends a route run soon after the router chooses; the pause catches playbooks opened in the same turn. */
function stopWhenRouted(test, eventsOf) {
  let timer;
  return (out, child) => {
    if (timer) return;
    const events = eventsOf(out);
    const calls = parseTrace(events).calls;
    if (hasRouted(test, destinations(events)) || calls >= MAX_ROUTE_CALLS) timer = setTimeout(() => child.kill("SIGKILL"), test.expect[0]?.startsWith("agent:") ? 6000 : 1500);
  };
}

function score(test, run, withSkill) {
  const checks = { ...test.checks, ...(withSkill && test.withSkill) };
  if (withSkill && test.playbook) checks["opened the right playbook"] = (r) => r.read.includes(test.playbook);
  const failed = Object.entries(checks).filter(([, holds]) => !holds(run)).map(([name]) => name);
  if (!run.ok) failed.unshift("the run finished");
  return { failed, total: Object.keys(checks).length + 1 };
}

function promptFor(test, withSkill, prefix) {
  const typed = withSkill && test.skill !== "typescript-best-practices";
  return typed ? `${prefix}${test.skill} ${test.prompt}` : test.prompt;
}

function gradeRoute(test, events) {
  const route = destinations(events);
  const failed = routeFailures(test, route);
  return { route, passed: failed.length ? 0 : 1, total: 1, failed };
}

function gradeTask({ test, trace, cwd, grade, before, withSkill }) {
  const after = grade.snapshot();
  const changed = grade.diff("--name-only", before, after).split("\n").filter(Boolean);
  const file = (path) => (existsSync(join(cwd, path)) ? readFileSync(join(cwd, path), "utf8") : "");
  const { failed, total } = score(test, { ...trace, cwd, changed, file, diff: grade.diff(before, after) }, withSkill);
  return { changed, passed: total - failed.length, total, failed };
}

/** A usage limit or a failed login says nothing about the skill, so the whole run stops instead of scoring it. */
const neverRan = (trace) => trace.limited || (!trace.ok && trace.context === 0);

async function runCase(job) {
  const { harness, test, model, arm } = job;
  const id = idOf(job);
  const { cwd, mounts } = workspace(test, join(OUT, id));
  const withSkill = arm === "skill";
  const grade = test.expect ? null : grader(cwd, join(OUT, "grading", id));
  const before = grade?.snapshot();
  const started = Date.now();
  const data = join(OUT, id, "agent-data");
  const eventsOf = (text) => harness.events(text, data);
  const command = harness.command({ cwd, mounts, model, prompt: promptFor(test, withSkill, harness.prefix), withSkill, data, budget: opts.budget });
  const { out, err } = await launch(command, cwd, test.expect && stopWhenRouted(test, eventsOf));
  const events = eventsOf(out);
  const trace = parseTrace(events);
  saveCase(join(folderOf(harness), "cases", `${model}.${test.name}.${arm}`), { out, reply: trace.reply || err, transcripts: harness.transcripts(data) });
  if (neverRan(trace)) throw new Error(`${id} did not run: ${trace.reply || err || "no output"}`);
  const { ran, cost, context, output, calls, errors, agents, denied } = trace;
  const row = { date: NOW.date, harness: harness.name, version: VERSIONS[harness.name], model, ran, name: test.name, arm, commit: COMMIT, seconds: Math.round((Date.now() - started) / 1000), context, output, cost, calls, errors, agents, denied };
  return { ...row, ...(test.ceiling && { ceiling: test.ceiling }), ...(grade ? gradeTask({ test, trace, cwd, grade, before, withSkill }) : gradeRoute(test, events)) };
}

const rows = [];
let stopped = "";
mkdirSync(join(OUT, "grading"));
const JOBS = Map.groupBy(queue, (job) => job.harness);
console.log(`${queue.length} runs on ${harnesses.map((harness) => harness.label).join(" and ")}, app copies in ${OUT}`);
await Promise.all(
  Array.from({ length: Number(opts.jobs) }, async () => {
    for (let job = queue.shift(); job && !stopped; job = queue.shift()) {
      try {
        const row = await runCase(job);
        rows.push(row);
        console.log(`${row.failed.length ? "FAIL" : "ok  "} ${keyOf(row)}  ${Math.round(row.context / 1000)}k  ${row.seconds}s  ${row.failed.join("; ")}`);
      } catch (error) {
        stopped ||= error.message;
        for (const child of LIVE) child.kill("SIGKILL");
      }
    }
  }),
);
const worse = regressions(rows, baseline);
for (const [harness, jobs] of JOBS) {
  const own = rows.filter((row) => row.harness === harness.name);
  const run = { folder: folderName(NOW, harness.name), ...NOW, harness: harness.name, label: harness.label, version: VERSIONS[harness.name], commit: COMMIT, models: [...new Set(jobs.map((job) => job.model))], stopped, worse: regressions(own, baseline), rows: own };
  saveRun(RESULTS, run, baseline);
  console.log(`\n${harness.label} ${run.version}, ${run.date} ${run.time}\n\n${report(own, baseline)}\n\nSaved in evals/results/${run.folder}/\n`);
}
if (worse.length) console.log(`Regressions, rerun with --case to rule out noise:\n${worse.map((line) => `- ${line}`).join("\n")}`);
if (opts.save) {
  const merged = { ...baseline, ...Object.fromEntries(rows.map((row) => [keyOf(row), row])) };
  const lines = Object.keys(merged).toSorted().map((key) => `  ${JSON.stringify(key)}: ${JSON.stringify(merged[key])}`);
  writeFileSync(BASELINE, `{\n${lines.join(",\n")}\n}\n`);
  console.log(`Saved ${rows.length} rows to evals/baseline.json`);
}
if (stopped) stop(`Stopped early: ${stopped}`);
process.exit(worse.length ? 2 : 0);
