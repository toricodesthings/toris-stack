#!/usr/bin/env node
// Runs each case in a throwaway sandboxed copy, grades it, and compares it with evals/baseline.json.
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { agentFor, defaultModels } from "./agents.mjs";
import { CASES } from "./cases.mjs";
import { sandboxWorks } from "./sandbox.mjs";
import { ROUTES, TASKS } from "./suite.mjs";
import { destinations, hasRouted, keyOf, parseTrace, regressions, report, routeFailures } from "./trace.mjs";
import { git, grader, missingRepo, workspace } from "./workspace.mjs";

const USAGE = `node evals/run.mjs [--dry] [--all] [--case a,b] [--models sonnet,opus] [--plain] [--save] [--jobs 3] [--budget 4]

With no flags, runs only the cases whose skill changed since evals/baseline.json, and nothing when none did.
  --dry     list what would run and what it cost last time, without spending anything
  --all     run the whole suite: routes (stopped at the first playbook) and tasks (run to the end)
  --case    run these cases, changed or not; also reaches the roomly cases in evals/cases.mjs
  --models  sonnet and opus run in Claude Code, any gemini-* slug from \`agy models\` in Antigravity;
            started by an Antigravity agent, the default is gemini-4-neon-medium
  --plain   run tasks again without the plugin; otherwise the saved numbers are reused
  --save    write the results to evals/baseline.json; needs committed skills
Exit: 0 no regression, 1 usage error or stopped early, 2 a new failure or token use past the limit.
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
  const options = { dry: flag, all: flag, plain: flag, save: flag, help: flag, case: { type: "string" }, models: { type: "string", default: defaultModels(process.env) }, jobs: { type: "string", default: "3" }, budget: { type: "string", default: "4" } };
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
if (!(Number(opts.jobs) >= 1) || !(Number(opts.budget) > 0)) stop(`Bad --jobs or --budget\n${USAGE}`);
const baseline = existsSync(BASELINE) ? JSON.parse(readFileSync(BASELINE, "utf8")) : {};

function skillChanged(skill, commit) {
  // A design review runs tori-review, and every design edit runs its scripts.
  const skills = skill === "tori-design" ? [skill, "tori-review"] : [skill];
  const paths = [...skills.map((name) => `skills/${name}`), ":(exclude)skills/*/tests"];
  return spawnSync("git", ["diff", "--quiet", commit, "--", ...paths], { cwd: ROOT }).status !== 0;
}

function plan() {
  const named = opts.case?.split(",");
  const pool = named ? [...SUITE, ...CASES].filter((test) => named.includes(test.name)) : SUITE;
  if (named && pool.length !== named.length) stop(`Unknown case in --case. Known: ${[...SUITE, ...CASES].map((c) => c.name).join(", ")}`);
  return opts.models.split(",").flatMap((model) =>
    pool.flatMap((test) => {
      const saved = baseline[keyOf({ name: test.name, model, arm: "skill" })];
      const due = named || opts.all || !saved || skillChanged(test.skill, saved.commit);
      const needsPlain = opts.plain || (TASKS.includes(test) && !baseline[keyOf({ name: test.name, model, arm: "plain" })]);
      return [...(due ? [{ test, model, arm: "skill" }] : []), ...(needsPlain && !test.expect ? [{ test, model, arm: "plain" }] : [])];
    }),
  );
}

const queue = plan();
if (!queue.length) {
  console.log("Nothing to run: no skill in the suite changed since the baseline. Use --all or --case to run anyway.");
  process.exit(0);
}
if (opts.dry) {
  const last = queue.map((job) => baseline[keyOf({ ...job, name: job.test.name })]);
  queue.forEach((job, i) => console.log(`${job.test.name} ${job.model} ${job.arm}  ${last[i] ? `${Math.round(last[i].context / 1000)}k last time` : "no baseline yet"}`));
  console.log(`${queue.length} runs, about ${Math.round(last.reduce((sum, row) => sum + (row?.context ?? 0), 0) / 1000)}k context tokens last time`);
  process.exit(0);
}
if (!sandboxWorks()) stop(`bwrap does not work here\n${USAGE}`);
const agents = [...new Set(queue.map((job) => agentFor(job.model)))];
const problem = agents.map((agent) => agent.problem()).find(Boolean);
if (problem) stop(problem);
const missing = queue.map((job) => missingRepo(job.test)).find(Boolean);
if (missing) stop(missing);
if (opts.save && git(ROOT, "status", "--porcelain", "--", "skills", "hooks").trim()) stop("--save needs skills/ and hooks/ committed, so the baseline names what it measured");

const OUT = mkdtempSync(join(tmpdir(), "tori-evals-"));
const COMMIT = git(ROOT, "rev-parse", "HEAD").trim();
const VERSIONS = Object.fromEntries(agents.map((agent) => [agent.name, agent.version()]));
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

async function runCase({ test, model, arm }) {
  const id = keyOf({ name: test.name, model, arm });
  const { cwd, mounts } = workspace(test, join(OUT, id));
  const withSkill = arm === "skill";
  const grade = test.expect ? null : grader(cwd, join(OUT, "grading", id));
  const before = grade?.snapshot();
  const started = Date.now();
  const agent = agentFor(model);
  const data = join(OUT, id, "agent-data");
  const eventsOf = (text) => agent.events(text, data);
  const command = agent.command({ cwd, mounts, model, prompt: promptFor(test, withSkill, agent.prefix), withSkill, data, budget: opts.budget });
  const { out, err } = await launch(command, cwd, test.expect && stopWhenRouted(test, eventsOf));
  const events = eventsOf(out);
  const trace = parseTrace(events);
  writeFileSync(join(OUT, id, "trace.jsonl"), out);
  writeFileSync(join(OUT, id, "reply.md"), trace.reply || err);
  if (neverRan(trace)) throw new Error(`${id} did not run: ${trace.reply || err || "no output"}`);
  const { cost, context, output, calls, errors, agents, denied } = trace;
  const row = { name: test.name, model, arm, commit: COMMIT, [agent.name]: VERSIONS[agent.name], seconds: Math.round((Date.now() - started) / 1000), context, output, cost, calls, errors, agents, denied };
  return { ...row, ...(grade ? gradeTask({ test, trace, cwd, grade, before, withSkill }) : gradeRoute(test, events)) };
}

const rows = [];
let stopped = "";
mkdirSync(join(OUT, "grading"));
console.log(`${queue.length} runs, output in ${OUT}`);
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
writeFileSync(join(OUT, "results.json"), JSON.stringify(rows, null, 2));
console.log(`\n${report(rows, baseline)}\n`);
const worse = regressions(rows, baseline);
if (worse.length) console.log(`Regressions, rerun with --case to rule out noise:\n${worse.map((line) => `- ${line}`).join("\n")}`);
if (opts.save) {
  const merged = { ...baseline, ...Object.fromEntries(rows.map((row) => [keyOf(row), row])) };
  const lines = Object.keys(merged).toSorted().map((key) => `  ${JSON.stringify(key)}: ${JSON.stringify(merged[key])}`);
  writeFileSync(BASELINE, `{\n${lines.join(",\n")}\n}\n`);
  console.log(`Saved ${rows.length} rows to evals/baseline.json`);
}
if (stopped) stop(`Stopped early: ${stopped}`);
process.exit(worse.length ? 2 : 0);
