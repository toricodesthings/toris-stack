import assert from "node:assert/strict";
import { test } from "node:test";
import { split, splitReport, turnsOf } from "../../../evals/lib/split.mjs";

const said = (id, tokens, parent, name, input) => ({ type: "assistant", parent_tool_use_id: parent, message: { id, content: name ? [{ type: "tool_use", name, input }] : [], usage: { input_tokens: 1000, cache_read_input_tokens: tokens - 1000 } } });
const EVENTS = [
  said("a", 20000, null, "Read", { file_path: "/x/y/fix.md" }),
  said("a", 20000, null, "Bash", { command: "cat /home/me/app/worker/delete.ts | head\n-5" }),
  said("b", 30000, null, "Agent", { description: "Check the fix", prompt: "long" }),
  said("w1", 15000, "t1", "Read", { file_path: "/x/worker-brief.md" }),
  said("c", 32000, null),
  { type: "result", subtype: "success", modelUsage: { opus: { cacheReadInputTokens: 110000 } } },
];

test("tokens split into the lead before and after the worker starts, the worker, and what the trace lacks", () => {
  assert.deepEqual(split(EVENTS), { before: { turns: 1, context: 20000 }, after: { turns: 2, context: 62000 }, worker: { turns: 1, context: 15000 }, missing: 13000 });
  const alone = split([said("a", 20000, null), said("b", 21000, null)]);
  assert.deepEqual([alone.before.turns, alone.after.turns], [2, 0]);
});

test("each turn names its tools briefly, without full paths, and blocks of one message are one turn", () => {
  assert.deepEqual(turnsOf(EVENTS).map((turn) => turn.did), ["Read: fix.md; Bash: cat delete.ts ¦ head -5", "Agent: Check the fix", "Read: worker-brief.md", "(text only)"]);
  const text = splitReport([{ name: "opus.task-x.skill", events: EVENTS }]);
  assert.match(text, /\| opus\.task-x\.skill \| 1 turns, 20k \| 2 turns, 62k \| 1 turns, 15k \| 13k \|/);
  assert.match(text, /\| 4 \| lead \| 32k \| \+2\.0k \| \(text only\) \|/);
});
