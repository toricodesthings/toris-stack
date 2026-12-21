// achieve trail: one TSV row per unit, so a run's keep-or-revert history is checkable.
// usage: node trail.mjs init <file>
//        node trail.mjs append <file> --unit <id> --hypothesis <t> --change <t> --before <t> --after <t> --decision <kept|reverted|verified> [--commit <sha>] [--note <t>]
//        node trail.mjs check <file> [--done] [--min-units <n>]
// Exit codes: 0 clean, 1 usage error, 2 policy violation.
import { spawnSync } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const HEADER = ["ts", "unit", "hypothesis", "change", "before", "after", "decision", "commit", "note"];
export const DECISIONS = ["kept", "reverted", "verified"];
const REQUIRED = ["unit", "hypothesis", "change", "before", "after", "decision"];
const VALUE_FLAGS = new Set([...REQUIRED, "commit", "note", "min-units"]);

class UsageError extends Error {}

const clean = (value) => String(value).replace(/[\t\r\n]+/g, " ").trim();

export function parseArgs(argv) {
  const positional = [], flags = {};
  for (let i = 0; i < argv.length; i++) {
    const name = argv[i].startsWith("--") ? argv[i].slice(2) : null;
    if (name === null) positional.push(argv[i]);
    else if (name === "done") flags.done = true;
    else if (!VALUE_FLAGS.has(name) || i + 1 >= argv.length) throw new UsageError(`bad option --${name}`);
    else flags[name] = clean(argv[++i]);
  }
  return { positional, flags };
}

const git = (cwd, args) => spawnSync("git", ["-C", cwd, ...args], { encoding: "utf8" });

export function init(file) {
  if (existsSync(file)) throw new UsageError(`${file} already exists`);
  const dir = dirname(resolve(file));
  let probe = dir;
  while (!existsSync(probe)) probe = dirname(probe);
  const insideRepo = git(probe, ["rev-parse", "--is-inside-work-tree"]).status === 0;
  if (insideRepo && git(probe, ["check-ignore", "-q", resolve(file)]).status !== 0) return [`${file}: trail must be git-ignored`];
  mkdirSync(dir, { recursive: true });
  writeFileSync(file, `${HEADER.join("\t")}\n`);
  return [];
}

function commitFor(file, flags) {
  if (flags.decision === "reverted") {
    if (flags.commit) throw new UsageError("--commit is not allowed with --decision reverted");
    return "none";
  }
  if (flags.commit === "none") throw new UsageError(`--commit none is only for --decision reverted`);
  if (flags.commit) return flags.commit;
  const head = git(dirname(resolve(file)), ["rev-parse", "--short", "HEAD"]);
  if (head.status !== 0) throw new UsageError("no git HEAD: pass --commit <sha>");
  return head.stdout.trim();
}

export function append(file, flags, now = new Date()) {
  if (!existsSync(file)) throw new UsageError(`${file} not found: run init first`);
  const missing = REQUIRED.filter((k) => !flags[k]);
  if (missing.length) throw new UsageError(`missing --${missing.join(", --")}`);
  if (!DECISIONS.includes(flags.decision)) throw new UsageError(`--decision must be one of ${DECISIONS.join(", ")}`);
  const row = [now.toISOString(), ...REQUIRED.map((k) => flags[k]), commitFor(file, flags), flags.note ?? ""];
  appendFileSync(file, `${row.map(clean).join("\t")}\n`);
  return [];
}

function rowIssues(cells, n) {
  if (cells.length !== HEADER.length) return [`row ${n}: ${cells.length} columns, expected ${HEADER.length}`];
  const row = Object.fromEntries(HEADER.map((k, i) => [k, cells[i]]));
  const out = [];
  if (!DECISIONS.includes(row.decision)) out.push(`row ${n}: unknown decision "${row.decision}"`);
  if (!row.after) out.push(`row ${n}: empty after`);
  if (row.decision === "reverted" && row.commit !== "none") out.push(`row ${n}: reverted row has a commit`);
  if (row.decision !== "reverted" && row.commit === "none") out.push(`row ${n}: ${row.decision} row has commit none`);
  return out;
}

export function checkTrail(text, { done = false, minUnits = 0 } = {}) {
  const [head, ...lines] = text.split("\n").filter((l) => l !== "");
  if (head !== HEADER.join("\t")) return ["wrong header"];
  const rows = lines.map((l) => l.split("\t"));
  const out = rows.flatMap((cells, i) => rowIssues(cells, i + 2));
  const units = rows.filter((c) => c[6] === "kept" || c[6] === "reverted").length;
  if (units < minUnits) out.push(`${units} kept or reverted units, need ${minUnits}`);
  if (done && rows.at(-1)?.[6] !== "verified") out.push("--done: last row is not verified");
  return out;
}

function check(file, flags) {
  if (!existsSync(file)) throw new UsageError(`${file} not found`);
  const minUnits = flags["min-units"] === undefined ? 0 : Number(flags["min-units"]);
  if (!Number.isInteger(minUnits) || minUnits < 0) throw new UsageError("--min-units must be a whole number");
  return checkTrail(readFileSync(file, "utf8"), { done: flags.done, minUnits }).map((m) => `${file}: ${m}`);
}

const COMMANDS = { init: (file) => init(file), append, check };

export function main(argv) {
  try {
    const { positional, flags } = parseArgs(argv);
    const [command, file, extra] = positional;
    if (!COMMANDS[command] || !file || extra) throw new UsageError("expected <init|append|check> <file>");
    const issues = COMMANDS[command](file, flags);
    for (const issue of issues) console.error(issue);
    return issues.length ? 2 : 0;
  } catch (e) {
    if (!(e instanceof UsageError)) throw e;
    console.error(`${e.message}\nusage: node trail.mjs <init|append|check> <file> [options]`);
    return 1;
  }
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) process.exit(main(process.argv.slice(2)));
