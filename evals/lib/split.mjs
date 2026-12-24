/** Where a saved run's tokens went. Every turn resends its context, so the number of turns is what costs. */
import { isAgent, parseTrace, usageByMessage, usesOf } from "./trace.mjs";

const lastPart = (path) => String(path).split("/").at(-1);
const shorten = (text) => text.replace(/\s+/g, " ").replace(/(?:\/[\w.@-]+){2,}/g, lastPart).replaceAll("|", "¦").slice(0, 110);

function describe({ name, input }) {
  const what = input.command ?? (input.file_path ? lastPart(input.file_path) : (input.description ?? input.pattern ?? ""));
  return `${name}: ${shorten(String(what))}`;
}

/** One entry per model call. A message arrives as several events, one per block, that share an id. */
export function turnsOf(events) {
  const said = events.filter((e) => e.type === "assistant" && e.message?.usage);
  return [...Map.groupBy(said, (e) => e.message.id).values()].map((parts) => {
    const uses = parts.flatMap(usesOf);
    return { who: parts[0].parent_tool_use_id ? "worker" : "lead", context: usageByMessage(parts), starts: uses.some(isAgent), did: uses.map(describe).join("; ") || "(text only)" };
  });
}

function add(turns) {
  return { turns: turns.length, context: turns.reduce((sum, turn) => sum + turn.context, 0) };
}

/** The lead before it starts a worker, the lead from then on, the worker, and what the trace does not show. */
export function split(events) {
  const turns = turnsOf(events);
  const lead = turns.filter((turn) => turn.who === "lead");
  const start = lead.findIndex((turn) => turn.starts);
  const at = start < 0 ? lead.length : start;
  return { before: add(lead.slice(0, at)), after: add(lead.slice(at)), worker: add(turns.filter((turn) => turn.who === "worker")), missing: parseTrace(events).context - add(turns).context };
}

const k = (tokens) => `${Math.round(tokens / 1000)}k`;

function turnTable({ name, events }) {
  const last = {};
  const lines = turnsOf(events).map(({ who, context, did }, i) => {
    const grew = context - (last[who] ?? 0);
    last[who] = context;
    return `| ${i + 1} | ${who} | ${k(context)} | ${grew < 0 ? "" : "+"}${(grew / 1000).toFixed(1)}k | ${did} |`;
  });
  return ["", `### ${name}`, "", "| # | Who | Context | Added | Did |", "| --- | --- | --- | --- | --- |", ...lines];
}

export function splitReport(cases) {
  const cell = ({ turns, context }) => `${turns} turns, ${k(context)}`;
  const lines = cases.map(({ name, events }) => {
    const { before, after, worker, missing } = split(events);
    return `| ${name} | ${cell(before)} | ${cell(after)} | ${cell(worker)} | ${k(missing)} |`;
  });
  return ["| Case | Lead before the worker | Lead from the worker's start | Worker | Not in the trace |", "| --- | --- | --- | --- | --- |", ...lines, ...cases.flatMap(turnTable)].join("\n");
}
