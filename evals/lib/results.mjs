/** One dated folder per harness and run, plus a history table over all of them. */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { keyOf, readEvents, report } from "./trace.mjs";

/** Local time, as the "2026-12-22" and "14:05:33" a person would write. */
export function clock(when) {
  const [date, time] = when.toLocaleString("sv").split(" ");
  return { date, time };
}

/** Sorts by date in any file list: 2026-12-22_14-05-33_claude-code */
export const folderName = ({ date, time }, harness) => `${date}_${time.replaceAll(":", "-")}_${harness}`;

export function verdict({ stopped, worse, rows }) {
  if (stopped) return "stopped early";
  if (worse.length) return `${worse.length} regression${worse.length > 1 ? "s" : ""}`;
  const failing = rows.filter((row) => row.failed.length).length;
  return failing ? `${failing} failing, none new` : "clean";
}

/** The page a person opens first. */
export function summary(run, baseline) {
  const failed = run.rows.filter((row) => row.failed.length).map((row) => `- ${keyOf(row)}: ${row.failed.join("; ")}`);
  const list = (title, lines) => (lines.length ? ["", `## ${title}`, "", ...lines] : []);
  return [
    `# ${run.label}: ${verdict(run)}`,
    "",
    `- **Date:** ${run.date} ${run.time}`,
    `- **Harness:** ${run.label} ${run.version}`,
    `- **Models:** ${run.models.join(", ")}`,
    `- **Skills at commit:** ${run.commit}`,
    ...(run.stopped ? [`- **Stopped early:** ${run.stopped}`] : []),
    "",
    report(run.rows, baseline),
    ...list("Failed checks", failed),
    ...list("Regressions", run.worse.map((line) => `- ${line}`)),
    "",
  ].join("\n");
}

export function history(runs) {
  const lines = runs.toSorted((a, b) => b.folder.localeCompare(a.folder)).map((run) => {
    const passed = run.rows.filter((row) => !row.failed.length).length;
    return `| [${run.date} ${run.time}](${run.folder}/summary.md) | ${run.label} | ${run.models.join(", ")} | ${passed}/${run.rows.length} | ${verdict(run)} |`;
  });
  return ["# Eval history", "", "| Date | Harness | Models | Runs passed | Verdict |", "| --- | --- | --- | --- | --- |", ...lines, ""].join("\n");
}

/** Rebuilt from the folders each time, so deleting an old run is enough to forget it. */
function writeHistory(root) {
  const files = readdirSync(root).map((folder) => join(root, folder, "results.json")).filter((file) => existsSync(file));
  writeFileSync(join(root, "README.md"), history(files.map((file) => JSON.parse(readFileSync(file, "utf8")))));
}

export function saveRun(root, run, baseline) {
  mkdirSync(join(root, run.folder), { recursive: true });
  writeFileSync(join(root, run.folder, "results.json"), `${JSON.stringify(run, null, 2)}\n`);
  writeFileSync(join(root, run.folder, "summary.md"), summary(run, baseline));
  writeHistory(root);
}

/** The task traces of the newest run that has any, to see where its tokens went. */
export function newestTraces(root) {
  const casesIn = (folder) => {
    const cases = join(root, folder, "cases");
    const names = existsSync(cases) ? readdirSync(cases).filter((name) => name.includes(".task-")) : [];
    return names.toSorted().map((name) => ({ name, events: readEvents(readFileSync(join(cases, name, "trace.jsonl"), "utf8")) }));
  };
  for (const folder of readdirSync(root).toSorted().toReversed()) {
    const cases = casesIn(folder);
    if (cases.length) return { folder, cases };
  }
  return null;
}

/** What the agent did in one case: its events, its last reply, and any transcripts the harness keeps. */
export function saveCase(folder, { out, reply, transcripts }) {
  mkdirSync(folder, { recursive: true });
  writeFileSync(join(folder, "trace.jsonl"), out);
  writeFileSync(join(folder, "reply.md"), reply);
  for (const [id, text] of Object.entries(transcripts)) writeFileSync(join(folder, `transcript-${id}.jsonl`), text);
}
