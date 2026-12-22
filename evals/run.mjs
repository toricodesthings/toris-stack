#!/usr/bin/env node
// Runs each case in a fresh sandboxed copy of the fixture app and grades what the agent left behind.
import { spawn, spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { CASES } from "./cases.mjs";
import { agentCommand, sandboxWorks } from "./sandbox.mjs";

const USAGE = `node evals/run.mjs [--models haiku,sonnet,opus] [--case name] [--baseline] [--jobs 4] [--budget 5]
Uses your own Claude plan or API key. CLAUDE_BIN names the claude binary when it is not on PATH.
Needs bwrap (Linux), which keeps each run off the rest of your disk.`;
let opts;
try {
  opts = parseArgs({
    options: {
      models: { type: "string", default: "haiku,sonnet,opus" },
      case: { type: "string" },
      baseline: { type: "boolean", default: false },
      jobs: { type: "string", default: "4" },
      budget: { type: "string", default: "5" },
      help: { type: "boolean", default: false },
    },
  }).values;
} catch (error) {
  console.error(`${error.message}\n${USAGE}`);
  process.exit(1);
}
if (opts.help) {
  console.log(USAGE);
  process.exit(0);
}
const cases = CASES.filter((c) => !opts.case || c.name === opts.case);
if (!cases.length || !(Number(opts.jobs) >= 1)) {
  console.error(`Unknown case or bad --jobs\n${USAGE}`);
  process.exit(1);
}

if (!sandboxWorks()) {
  console.error(`claude was not found, or bwrap does not work here\n${USAGE}`);
  process.exit(1);
}

const ROOT = join(import.meta.dirname, "..");
const OUT = mkdtempSync(join(tmpdir(), "tori-evals-"));
const TIMEOUT_MS = 25 * 60_000;
function git(cwd, ...args) {
  const run = spawnSync("git", ["-c", "user.name=eval", "-c", "user.email=eval@localhost", ...args], { cwd, encoding: "utf8" });
  if (run.status !== 0) throw new Error(`git ${args.join(" ")}: ${run.stderr}`);
  return run.stdout;
}

function workspace(test, id) {
  const cwd = join(OUT, id, "roomly");
  cpSync(join(ROOT, "evals/fixtures/roomly"), cwd, { recursive: true });
  git(cwd, "init", "-q", "-b", "main");
  git(cwd, "config", "user.name", "eval");
  git(cwd, "config", "user.email", "eval@localhost");
  if (test.seed) git(cwd, "apply", test.seed);
  git(cwd, "add", "-A");
  git(cwd, "commit", "-qm", "chore: roomly 0.3.0");
  git(cwd, "tag", "base");
  if (test.patch) git(cwd, "apply", test.patch);
  return cwd;
}

/** Grades from its own git folder, which the agent cannot write, so no config it left behind ever runs. */
function grader(cwd, id) {
  const repo = [`--git-dir=${join(OUT, "grading", id)}`, `--work-tree=${cwd}`];
  git(cwd, ...repo, "init", "-q");
  return {
    snapshot() {
      git(cwd, ...repo, "add", "-A");
      return git(cwd, ...repo, "write-tree").trim();
    },
    diff: (...args) => git(cwd, ...repo, "diff", ...args),
  };
}

function claude(cwd, model, prompt, withSkill) {
  const args = ["-p", prompt, "--model", model, "--output-format", "stream-json", "--verbose", "--no-session-persistence"];
  args.push("--setting-sources", "project", "--strict-mcp-config", "--permission-mode", "acceptEdits", "--allowedTools", "Bash,Read,Write,Edit,Agent,Skill");
  args.push("--max-budget-usd", opts.budget);
  if (withSkill) args.push("--plugin-dir", ROOT, "--add-dir", ROOT);
  const command = agentCommand(cwd, args);
  return new Promise((done) => {
    const child = spawn("bwrap", command.args, { cwd, env: command.env, stdio: ["ignore", "pipe", "pipe"], timeout: TIMEOUT_MS });
    let out = "";
    let err = "";
    child.stdout.on("data", (d) => (out += d));
    child.stderr.on("data", (d) => (err += d));
    child.on("error", (e) => done({ out, err: String(e) }));
    child.on("close", () => done({ out, err }));
  });
}

function parseTrace(out) {
  const events = out.split("\n").flatMap((line) => {
    try {
      return [JSON.parse(line)];
    } catch {
      return [];
    }
  });
  const uses = events.filter((e) => e.type === "assistant").flatMap((e) => e.message.content.filter((c) => c.type === "tool_use"));
  const inputs = (...names) => uses.filter((u) => names.includes(u.name)).map((u) => u.input);
  const unfinished = { is_error: true, result: "", total_cost_usd: 0, permission_denials: [] };
  const end = { ...unfinished, ...events.findLast((e) => e.type === "result") };
  const spent = Object.values(end.modelUsage ?? {});
  const total = (...keys) => spent.reduce((sum, m) => sum + keys.reduce((n, k) => n + (m[k] ?? 0), 0), 0);
  return {
    ok: end.subtype === "success" && !end.is_error,
    reply: end.result,
    cost: end.total_cost_usd,
    context: total("inputTokens", "cacheCreationInputTokens", "cacheReadInputTokens"),
    output: total("outputTokens"),
    calls: uses.length,
    errors: events.filter((e) => e.type === "user" && Array.isArray(e.message.content)).flatMap((e) => e.message.content).filter((c) => c.is_error).length,
    denied: end.permission_denials.length,
    agents: inputs("Agent", "Task").length,
    read: JSON.stringify(inputs("Read", "Bash", "Agent", "Task")),
  };
}

function score(test, run, withSkill) {
  const checks = { ...test.checks, ...(withSkill && test.withSkill) };
  if (withSkill && test.playbook) checks["opened the right playbook"] = (r) => r.read.includes(test.playbook);
  const failed = Object.entries(checks).filter(([, holds]) => !holds(run)).map(([name]) => name);
  if (!run.ok) failed.unshift("the run finished");
  return { checks, failed };
}

async function runCase({ test, model, arm }) {
  const id = `${test.name}.${model}.${arm}`;
  const cwd = workspace(test, id);
  const grade = grader(cwd, id);
  const before = grade.snapshot();
  const withSkill = arm === "skill";
  const started = Date.now();
  const { out, err } = await claude(cwd, model, withSkill ? `/toris-stack:${test.skill} ${test.prompt}` : test.prompt, withSkill);
  writeFileSync(join(OUT, id, "trace.jsonl"), out);
  const trace = parseTrace(out);
  // A usage limit or a failed login says nothing about the skill, so stop instead of scoring it.
  if (!trace.ok && trace.cost === 0) throw new Error(`${id} never started: ${trace.reply || err || "no output"}`);
  const after = grade.snapshot();
  const run = {
    ...trace,
    seconds: Math.round((Date.now() - started) / 1000),
    cwd,
    changed: grade.diff("--name-only", before, after).split("\n").filter(Boolean),
    diff: grade.diff(before, after),
  };
  writeFileSync(join(OUT, id, "reply.md"), run.reply || err);
  const { checks, failed } = score(test, run, withSkill);
  const total = Object.keys(checks).length + 1;
  const row = { id, passed: total - failed.length, total, failed, cost: run.cost, context: run.context, output: run.output, calls: run.calls, errors: run.errors, seconds: run.seconds, denied: run.denied, agents: run.agents, changed: run.changed };
  console.log(`${failed.length ? "FAIL" : "ok  "} ${id}  ${row.passed}/${total}  $${run.cost.toFixed(2)}  ${Math.round(run.context / 1000)}k in  ${Math.round(run.output / 1000)}k out  ${run.errors}/${run.calls} calls failed  ${run.seconds}s${failed.length ? `  missed: ${failed.join("; ")}` : ""}`);
  return row;
}

const arms = opts.baseline ? ["skill", "plain"] : ["skill"];
const queue = arms.flatMap((arm) => opts.models.split(",").flatMap((model) => cases.map((test) => ({ test, model, arm }))));
const rows = [];
mkdirSync(join(OUT, "grading"));
console.log(`${queue.length} runs, output in ${OUT}`);
let stopped = "";
await Promise.all(
  Array.from({ length: Number(opts.jobs) }, async () => {
    for (let job = queue.shift(); job && !stopped; job = queue.shift()) {
      try {
        rows.push(await runCase(job));
      } catch (error) {
        stopped = error.message;
      }
    }
  }),
);
writeFileSync(join(OUT, "results.json"), JSON.stringify(rows, null, 2));
const missed = rows.filter((r) => r.failed.length).length;
console.log(`${rows.length - missed}/${rows.length} runs met every check · $${rows.reduce((sum, r) => sum + r.cost, 0).toFixed(2)} · ${(rows.reduce((sum, r) => sum + r.context, 0) / 1e6).toFixed(2)}M context tokens`);
if (stopped) console.error(`Stopped early: ${stopped}`);
process.exit(stopped ? 1 : missed ? 2 : 0);
