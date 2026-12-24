import assert from "node:assert/strict";
import { test } from "node:test";
import { destinations, hasRouted, modelChanges, parseTrace, readEvents, regressions, report, routeFailures, split, splitReport } from "../../../evals/lib/trace.mjs";

const use = (id, name, input, parent = null) => ({ type: "assistant", parent_tool_use_id: parent, message: { id, usage: { input_tokens: 1, cache_read_input_tokens: 9 }, content: [{ type: "tool_use", name, input }] } });
const review = { expect: ["agent:code"], forbid: ["agent:design"] };

test("a router's destination is what it opened, never what its subagent opened", () => {
  const events = [use("a", "Bash", { command: "cat /x/playbooks/{fix,proof}.md" }), use("b", "Read", { file_path: "/x/playbooks/plan.md" }, "sub")];
  assert.deepEqual(destinations(events), ["fix"]);
  assert.deepEqual(destinations([use("a", "Skill", { skill: "toris-stack:typescript-best-practices" })]), ["skill:typescript-best-practices"]);
});

test("a review has routed only once a subagent holds the playbook", () => {
  assert.equal(hasRouted(review, ["code"]), false);
  assert.equal(hasRouted(review, ["agent:state"]), true);
  assert.deepEqual(routeFailures(review, ["agent:code", "agent:state"]), []);
  assert.deepEqual(routeFailures(review, ["agent:design"]), ["never reached agent:code", "went to agent:design"]);
  assert.deepEqual(routeFailures({ expect: [], forbid: [] }, ["skill:x"]), ["went to skill:x"]);
});

test("a plan has routed once its UI step opens tori-design, and never through a builder", () => {
  const plan = { expect: ["opened:tori-design"], forbid: ["agent:worker"] };
  const opened = destinations([use("a", "Read", { file_path: "/x/playbooks/implement.md" }), use("b", "Bash", { command: "cat /x/skills/tori-design/SKILL.md" })]);
  assert.deepEqual(opened, ["implement", "opened:tori-design"]);
  assert.equal(hasRouted(plan, ["implement"]), false, "the playbook alone is not the plan's route");
  assert.equal(hasRouted(plan, opened), true);
  const bash = (command) => destinations([use("a", "Bash", { command })]);
  assert.deepEqual(bash('cd "/x/skills/tori-design"; cat SKILL.md'), ["opened:tori-design"]);
  assert.deepEqual(bash("cd /x/skills/tori-design\ncat SKILL.md"), ["opened:tori-design"]);
  assert.deepEqual(bash("cd /x/skills/tori-design; cat ../tori-dev/SKILL.md"), []);
  const builder = destinations([use("a", "Agent", { prompt: "Read /x/tori-dev/references/worker-brief.md and /x/tori-design/SKILL.md, then build the plan" })]);
  assert.deepEqual(routeFailures(plan, builder), ["never reached opened:tori-design", "went to agent:worker"]);
});

test("a stopped run counts each message's tokens once", () => {
  const out = [use("a", "Bash", {}), use("a", "Read", {}), use("b", "Read", {})].map((e) => JSON.stringify(e)).join("\n");
  const trace = parseTrace(readEvents(`${out}\n{"type":"assis`));
  assert.equal(trace.context, 20);
  assert.equal(trace.calls, 3);
  assert.equal(trace.ok, false);
});

test("a usage limit is not scored as a failure of the skill", () => {
  const limit = { type: "result", subtype: "success", is_error: true, total_cost_usd: 1, result: "You've hit your 5-hour limit" };
  assert.equal(parseTrace([limit]).limited, true);
});

const row = (name, context, failed = []) => ({ date: "2026-12-22", harness: "claude-code", name, model: "opus", arm: "skill", context: context * 1000, seconds: context, cost: context / 1000, failed, passed: 1, total: 1 });
const saved = { "claude-code.opus.skill.x": row("x", 100, ["old"]), "claude-code.opus.skill.y": row("y", 100), "claude-code.opus.plain.x": { ...row("x", 50), arm: "plain" } };

test("only new failures and a summed token rise past the limit are regressions", () => {
  assert.deepEqual(regressions([row("x", 150, ["old"]), row("y", 100)], saved), []);
  assert.deepEqual(regressions([row("x", 100, ["new"])], saved), ["claude-code.opus.skill.x: new"]);
  assert.equal(regressions([row("x", 200), row("y", 100)], saved).length, 2);
});

test("a task over its own ceiling fails even when the baseline was as heavy", () => {
  const capped = (context) => ({ ...row("x", context, ["old"]), ceiling: 1.5 });
  assert.deepEqual(regressions([capped(75)], saved), []);
  const over = regressions([capped(100)], saved);
  assert.equal(over.length, 2);
  assert.match(over[0], /context is 2\.00x no skill, over the 1\.5x ceiling/);
  assert.deepEqual(regressions([capped(100)], {}), ["claude-code.opus.skill.x: old"], "a case never saved before still reports its failures, and has no plain run to compare with");
});

test("the report compares with the saved run without the plugin", () => {
  assert.match(report([row("x", 200)], saved), /\| x \| opus \| 1\/1 \| 200k \$0\.20 \| 50k \$0\.05 \| 4\.00x cost, 4\.00x tokens \| 4\.00x \| 2\.00x \| 2026-12-22 \|/);
});

test("a model that changed behind the same name is reported, from the trace's own start event", () => {
  assert.equal(parseTrace([{ type: "system", subtype: "init", model: "claude-opus-5-6" }]).ran, "claude-opus-5-6");
  const now = { ...row("x", 100, ["old"]), ran: "claude-opus-5-6" };
  const then = (ran) => ({ "claude-code.opus.skill.x": { ...now, ran } });
  assert.deepEqual(modelChanges([now], then("claude-opus-5-6")), []);
  assert.deepEqual(modelChanges([now], then("claude-opus-5-5")), ["claude-code opus: this run used claude-opus-5-6, the baseline claude-opus-5-5"]);
  assert.match(report([now], saved), /the baseline did not record its model/);
});

test("a run with no price compares tokens instead", () => {
  const free = { ...row("x", 200), model: "gemini-4", cost: 0 };
  const plain = { ...free, arm: "plain", context: 100_000 };
  assert.match(report([free, plain], {}), /\| 200k \| 100k \| 2\.00x tokens \| 1\.00x \| - \|/);
  assert.deepEqual(regressions([free], { "claude-code.gemini-4.skill.x": free }), []);
});

test("a trace splits its turns and tokens between the lead and its workers", () => {
  const said = (id, tokens, parent) => ({ type: "assistant", parent_tool_use_id: parent, message: { id, content: [], usage: { input_tokens: 1000, cache_read_input_tokens: tokens - 1000 } } });
  const events = [said("a", 20000), said("a", 20000), said("b", 30000), said("w1", 15000, "t1"), said("w2", 16000, "t1")];
  assert.deepEqual(split(events), { lead: { turns: 2, context: 50000 }, worker: { turns: 2, context: 31000 } });
  assert.match(splitReport([{ name: "opus.task-x.skill", events }]), /\| opus\.task-x\.skill \| 2 turns, 50k \| 2 turns, 31k \|/);
});
