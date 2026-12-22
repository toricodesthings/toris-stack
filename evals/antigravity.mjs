/** Rewrites an Antigravity run as the Claude events trace.mjs reads, so both agents get the same checks. */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { readEvents } from "./trace.mjs";

const TOOLS = { read_file: "Read", view_file: "Read", run_command: "Bash", invoke_subagent: "Agent" };
const SKILL_FILE = /toris-stack\/skills\/([\w-]+)\/SKILL\.md/i;

function toolUse({ name, args }) {
  const tool = TOOLS[name] ?? name;
  // Antigravity has no Skill tool: it loads a skill by reading its SKILL.md.
  const skill = tool === "Read" && SKILL_FILE.exec(JSON.stringify(args))?.[1];
  return { type: "tool_use", name: skill ? "Skill" : tool, input: skill ? { skill } : (args ?? {}) };
}

function assistant(id, root, step) {
  const usage = { input_tokens: step.input_tokens ?? 0, cache_read_input_tokens: step.cache_read_tokens ?? 0, output_tokens: step.output_tokens ?? 0 };
  return { type: "assistant", parent_tool_use_id: id === root ? null : id, message: { id: `${id}-${step.step_index}`, usage, content: (step.tool_calls ?? []).map(toolUse) } };
}

function finish(result, failures, messages) {
  const total = (field) => messages.reduce((sum, m) => sum + m.message.usage[field], 0);
  const ok = result.status === "SUCCESS";
  return {
    type: "result",
    subtype: ok ? "success" : "error",
    is_error: !ok,
    result: ok ? result.response : (result.error ?? ""),
    modelUsage: { all: { inputTokens: total("input_tokens"), cacheReadInputTokens: total("cache_read_input_tokens"), outputTokens: total("output_tokens") } },
    permission_denials: failures.filter((error) => /permission|denied/i.test(JSON.stringify(error))),
  };
}

/** `transcripts` maps each conversation id, subagents included, to its transcript text. */
export function toClaudeEvents(out, transcripts) {
  const stream = readEvents(out);
  const root = stream.find((e) => e.event === "init")?.conversation_id;
  if (!root) return stream.filter((e) => e.event === "result").map((e) => finish(e.result, [], []));
  const steps = Object.entries(transcripts).flatMap(([id, text]) => readEvents(text).filter((s) => s.tool_calls || s.output_tokens !== undefined).map((s) => assistant(id, root, s)));
  const messages = [...new Map(steps.map((m) => [m.message.id, m])).values()];
  const failures = stream.map((e) => e.step_update?.tool_info?.error).filter(Boolean);
  const errors = failures.map(() => ({ type: "user", message: { content: [{ is_error: true }] } }));
  const end = stream.findLast((e) => e.event === "result");
  return [...messages, ...errors, ...(end ? [finish(end.result, failures, messages)] : [])];
}

/** `data` is the run's own copy of ~/.gemini/antigravity-cli. */
export function readTranscripts(data) {
  const brain = join(data, "brain");
  const ids = existsSync(brain) ? readdirSync(brain) : [];
  const files = ids.map((id) => [id, join(brain, id, ".system_generated/logs/transcript_full.jsonl")]);
  return Object.fromEntries(files.filter(([, file]) => existsSync(file)).map(([id, file]) => [id, readFileSync(file, "utf8")]));
}
