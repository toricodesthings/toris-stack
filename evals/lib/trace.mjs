/** Turns a stream-json trace into numbers, and numbers into a verdict. No files, no processes. */
export const TOKEN_LIMIT = 1.3;

export function readEvents(out) {
  return out.split("\n").flatMap((line) => {
    try {
      return [JSON.parse(line)];
    } catch {
      return [];
    }
  });
}

const contentOf = (event) => (Array.isArray(event.message?.content) ? event.message.content : []);
const usesOf = (event) => (event.type === "assistant" ? contentOf(event).filter((c) => c.type === "tool_use") : []);
const isAgent = (use) => use.name === "Agent" || use.name === "Task";

/** A stopped run has no final totals, so add up each message's own usage once. */
function usageByMessage(events) {
  const byId = new Map(events.filter((e) => e.type === "assistant" && e.message?.usage).map((e) => [e.message.id, e.message.usage]));
  return [...byId.values()].reduce((sum, u) => sum + (u.input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0), 0);
}

function finalUsage(end) {
  const spent = Object.values(end.modelUsage ?? {});
  const total = (...keys) => spent.reduce((sum, m) => sum + keys.reduce((n, k) => n + (m[k] ?? 0), 0), 0);
  return { context: total("inputTokens", "cacheCreationInputTokens", "cacheReadInputTokens"), output: total("outputTokens") };
}

export function parseTrace(events) {
  const uses = events.flatMap(usesOf);
  const unfinished = { is_error: true, result: "", total_cost_usd: 0, permission_denials: [] };
  const end = { ...unfinished, ...events.findLast((e) => e.type === "result") };
  const usage = finalUsage(end);
  return {
    ok: end.subtype === "success" && !end.is_error,
    limited: end.is_error && /hit your .{0,40}limit|usage limit reached|quota|RESOURCE_EXHAUSTED|out of AI credits/i.test(end.result ?? ""),
    ran: events.find((e) => e.type === "system" && e.subtype === "init")?.model ?? "",
    reply: end.result ?? "",
    cost: end.total_cost_usd,
    context: usage.context || usageByMessage(events),
    output: usage.output,
    calls: uses.length,
    errors: events.filter((e) => e.type === "user").flatMap(contentOf).filter((c) => c.is_error).length,
    denied: end.permission_denials.length,
    agents: uses.filter(isAgent).length,
    read: JSON.stringify(uses.filter((u) => isAgent(u) || u.name === "Read" || u.name === "Bash").map((u) => u.input)),
  };
}

// The skill read by its full path, or bare after a `cd` into its folder.
const OPENED_DESIGN = /tori-design\/SKILL\.md|cd [^;&|]*tori-design[^;&|/]*(?:;|&&|\\n)\s*(?:cat|head|sed)[^;&|/]* SKILL\.md/;

const NOBODY = { turns: 0, context: 0 };

/** Turns and context tokens of the lead and of its workers. Every turn resends its context, so turns are what cost. */
export function split(events) {
  const seen = new Map(events.filter((e) => e.type === "assistant" && e.message?.usage).map((e) => [e.message.id, e]));
  const add = (total, event) => ({ turns: total.turns + 1, context: total.context + usageByMessage([event]) });
  const byAgent = Map.groupBy(seen.values(), (e) => (e.parent_tool_use_id ? "worker" : "lead"));
  return { lead: (byAgent.get("lead") ?? []).reduce(add, NOBODY), worker: (byAgent.get("worker") ?? []).reduce(add, NOBODY) };
}

/** Playbooks and skills the router itself opened, in order. A subagent's own reads do not count, but handing one the worker brief does. */
export function destinations(events) {
  const found = events.filter((e) => !e.parent_tool_use_id).flatMap(usesOf).flatMap((use) => {
    if (use.name === "Skill") return [`skill:${String(use.input.skill).split(":").pop()}`];
    const text = JSON.stringify(use.input).replace(/playbooks\/\{([^}]+)\}/g, (_, names) => names.split(",").map((n) => `playbooks/${n}`).join(" "));
    const names = [...text.matchAll(/playbooks\/([\w-]+)|(wireframe-workflow)/g)].map((m) => m[1] ?? m[2]);
    if (isAgent(use)) return [...names, ...(text.includes("worker-brief") ? ["worker"] : [])].map((name) => `agent:${name}`);
    return [...names, ...(OPENED_DESIGN.test(text) ? ["opened:tori-design"] : [])];
  });
  return [...new Set(found)].filter((name) => name !== "proof");
}

/** True once the router has chosen: a review when it hands a playbook to a subagent, a plan when it opens the skill its steps need. */
export function hasRouted(test, got) {
  if (!test.expect.length) return got.length > 0;
  const kind = test.expect[0].split(":")[0];
  return got.some((name) => test.expect.includes(name) || test.forbid.includes(name) || (!["agent", "opened"].includes(kind) && !name.includes(":")) || name.startsWith(`${kind}:`));
}

export function routeFailures(test, got) {
  const wrong = test.expect.length ? got.filter((name) => test.forbid.includes(name)) : got;
  const missing = test.expect.length && !got.some((name) => test.expect.includes(name)) ? [`never reached ${test.expect.join(" or ")}`] : [];
  return [...missing, ...wrong.map((name) => `went to ${name}`)];
}

export const keyOf = (row) => `${row.harness}.${row.model}.${row.arm}.${row.name}`;
const sum = (rows, field) => rows.reduce((total, row) => total + row[field], 0);

/** Tasks that name a ceiling, against the same prompt without the plugin. The baseline cannot excuse these. */
function overCeiling(rows, baseline) {
  const now = Object.fromEntries(rows.map((row) => [keyOf(row), row]));
  return rows.filter((row) => row.arm === "skill" && row.ceiling).flatMap((row) => {
    const plainKey = keyOf({ ...row, arm: "plain" });
    const plain = now[plainKey] ?? baseline[plainKey];
    return ["context", "cost"].filter((field) => plain?.[field] && row[field] / plain[field] > row.ceiling).map((field) => `${keyOf(row)}: ${field} is ${(row[field] / plain[field]).toFixed(2)}x no skill, over the ${row.ceiling}x ceiling`);
  });
}

/** Newly failing checks, including any on a case never saved before, any task over its own ceiling, and any model whose task tokens or cost grew past the limit over the same tasks. */
export function regressions(rows, baseline) {
  const known = rows.filter((row) => row.arm === "skill" && baseline[keyOf(row)]);
  const broken = rows.filter((row) => row.arm === "skill").flatMap((row) => {
    const before = baseline[keyOf(row)]?.failed ?? [];
    return row.failed.filter((check) => !before.includes(check)).map((check) => `${keyOf(row)}: ${check}`);
  });
  const tasks = known.filter((row) => !row.route);
  const heavier = [...new Set(tasks.map((row) => `${row.harness} ${row.model}`))].flatMap((group) => {
    const now = tasks.filter((row) => `${row.harness} ${row.model}` === group);
    const then = now.map((row) => baseline[keyOf(row)]);
    return ["context", "cost"].flatMap((field) => {
      const ratio = sum(now, field) / sum(then, field);
      return ratio > TOKEN_LIMIT ? [`${group}: ${field} is ${ratio.toFixed(2)}x the baseline over ${now.length} task(s)`] : [];
    });
  });
  return [...broken, ...overCeiling(rows, baseline), ...heavier];
}

/** "sonnet" can mean a newer model than it did when the baseline was saved, and then the two are not comparable. */
export function modelChanges(rows, baseline) {
  const lines = rows.filter((row) => row.ran).flatMap((row) => {
    const saved = [baseline[keyOf(row)], baseline[keyOf({ ...row, arm: "plain" })]].filter(Boolean);
    return saved.filter((old) => old.ran !== row.ran).map((old) => `${row.harness} ${row.model}: this run used ${row.ran}, the baseline ${old.ran || "did not record its model"}`);
  });
  return [...new Set(lines)];
}

function modelNote(rows, baseline) {
  const changes = modelChanges(rows, baseline);
  return changes.length ? ["", "**Not comparable with the baseline, rerun with `--all --plain --save`:**", "", ...changes.map((line) => `- ${line}`)] : [];
}

const times = (a, b) => (b ? `${(a / b).toFixed(2)}x` : "-");
const k = (row) => (row ? `${Math.round(row.context / 1000)}k${row.cost ? ` $${row.cost.toFixed(2)}` : ""}` : "-");
/** Antigravity reports no price, so its runs compare tokens alone. */
const against = (row, plain) => (plain ? [...(row.cost ? [`${times(row.cost, plain.cost)} cost`] : []), `${times(row.context, plain.context)} tokens`].join(", ") : "-");

/** Where each task's tokens went, from the traces of a saved run. */
export function splitReport(cases) {
  const cell = ({ turns, context }) => `${turns} turns, ${Math.round(context / 1000)}k`;
  const lines = cases.map(({ name, events }) => ({ name, ...split(events) })).map(({ name, lead, worker }) => `| ${name} | ${cell(lead)} | ${cell(worker)} |`);
  return ["| Case | Lead | Workers |", "| --- | --- | --- |", ...lines].join("\n");
}

/** One Markdown table, so an agent or a person can read or paste it as is. */
export function report(rows, baseline) {
  const now = Object.fromEntries(rows.map((row) => [keyOf(row), row]));
  const lines = ["| Case | Model | Checks | With skill | Without | Skill vs none | Time vs none | Context vs baseline | Baseline from |", "| --- | --- | --- | --- | --- | --- | --- | --- | --- |"];
  for (const row of rows.filter((r) => r.arm === "skill").toSorted((a, b) => keyOf(a).localeCompare(keyOf(b)))) {
    const plainKey = keyOf({ ...row, arm: "plain" });
    const plain = now[plainKey] ?? baseline[plainKey];
    const size = row.route ? `${Math.round(row.context / 1000)}k` : k(row);
    lines.push(`| ${row.name} | ${row.model} | ${row.passed}/${row.total} | ${size} | ${k(plain)} | ${row.route ? "-" : against(row, plain)} | ${row.route ? "-" : times(row.seconds, plain?.seconds)} | ${times(row.context, baseline[keyOf(row)]?.context)} | ${baseline[keyOf(row)]?.date ?? "-"} |`);
  }
  return [...lines, ...modelNote(rows, baseline)].join("\n");
}
