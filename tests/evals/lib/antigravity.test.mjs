import assert from "node:assert/strict";
import { test } from "node:test";
import { defaultModels, harnessFor } from "../../../evals/lib/harnesses.mjs";
import { toClaudeEvents } from "../../../evals/lib/antigravity.mjs";
import { destinations, parseTrace } from "../../../evals/lib/trace.mjs";

const lines = (...rows) => rows.map((r) => JSON.stringify(r)).join("\n");
const init = { event: "init", conversation_id: "root", init: {} };
const step = (step_index, name, args) => ({ step_index, type: "PLANNER_RESPONSE", input_tokens: 10, cache_read_tokens: 90, output_tokens: 5, tool_calls: [{ name, args }] });
const result = (status, extra) => ({ event: "result", result: { conversation_id: "root", status, response: "Done", ...extra } });

const transcripts = {
  root: lines(
    { step_index: 0, type: "USER_INPUT", content: "/tori-review" },
    step(1, "read_file", { Path: "/h/plugins/toris-stack/skills/typescript-best-practices/SKILL.md" }),
    step(2, "invoke_subagent", { Role: "Reviewer", Prompt: "Read playbooks/code.md" }),
    step(2, "invoke_subagent", { Role: "Reviewer", Prompt: "Read playbooks/code.md" }),
  ),
  child: lines(step(1, "read_file", { Path: "/x/playbooks/design.md" })),
};

test("an Antigravity run counts its subagents' tokens but not their routing", () => {
  const events = toClaudeEvents(lines(init, result("SUCCESS")), transcripts);
  assert.deepEqual(destinations(events), ["skill:typescript-best-practices", "agent:code"]);
  const trace = parseTrace(events);
  assert.deepEqual([trace.ok, trace.reply, trace.context, trace.output, trace.agents], [true, "Done", 300, 15, 1]);
});

test("a run stopped before its result still has a route and tokens", () => {
  const trace = parseTrace(toClaudeEvents(lines(init), transcripts));
  assert.deepEqual([trace.ok, trace.context, trace.calls], [false, 300, 3]);
});

test("failed tools and a used-up quota are reported, not scored", () => {
  const failed = { event: "step_update", step_update: { step_type: "tool", tool_info: { name: "run_command", error: { type: "PERMISSION", message: "permission denied" } } } };
  const trace = parseTrace(toClaudeEvents(lines(init, failed, result("ERROR", { error: "5-hour usage limit reached" })), {}));
  assert.deepEqual([trace.errors, trace.denied, trace.limited, trace.context], [1, 1, true, 0]);
  assert.equal(parseTrace(toClaudeEvents(lines(result("ERROR", { error: "authentication failed" })), {})).reply, "authentication failed");
});

test("the model picks the harness, and Antigravity tests itself by default", () => {
  assert.equal(harnessFor("gemini-4-neon-medium").name, "antigravity");
  assert.equal(harnessFor("opus").name, "claude-code");
  assert.equal(harnessFor(defaultModels({ ANTIGRAVITY_AGENT: "1" })).name, "antigravity");
  assert.throws(() => harnessFor("gpt-6"), /No harness runs "gpt-6"/);
  assert.equal(defaultModels({}), "sonnet,opus");
});
