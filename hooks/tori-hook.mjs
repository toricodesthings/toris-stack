#!/usr/bin/env node
// Dual-protocol hooks for Toris Stack: Agent Plugins 1.1 (root hooks.json, --portable) and Claude Code (hooks/hooks.json).
// Set TORI_HOOKS=0 to bypass; TORI_HOOKS=1 to force checks outside Tori repos.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, extname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { contractsUnder } from "../skills/tori-design/scripts/contract.mjs";
import { DENY_BASELINE, readRuleCovers } from "../skills/tori-repo/scripts/scan.mjs";
import { listCommands } from "./approve.mjs";
import {
  approvalTarget,
  commandLines,
  formatFiles,
  gitCalls,
  pushChecks,
  pushDirs,
  pushFailure,
} from "./repo-gates.mjs";

const PLUGIN_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const DESIGN_SCAN = join(PLUGIN_ROOT, "skills/tori-review/scripts/scan.mjs");
const REPO_SCAN = join(PLUGIN_ROOT, "skills/tori-repo/scripts/scan.mjs");
const LINKS_PY = join(PLUGIN_ROOT, "skills/tori-repo/scripts/links.py");
const MAX_LINES = 25;
const MAX_FINDINGS = MAX_LINES - 5;
const UI_ONLY_EXT = new Set([
  ".tsx",
  ".jsx",
  ".svelte",
  ".vue",
  ".astro",
  ".html",
  ".css",
  ".scss",
  ".pcss",
]);
const SCRIPT_EXT = new Set([".ts", ".js", ".mjs"]);
// UI-only files are always design-scanned; script files only under a design contract.
const isScannable = (file, dir, root) =>
  UI_ONLY_EXT.has(extname(file)) || (SCRIPT_EXT.has(extname(file)) && hasDesignContract(dir, root));

const REPO_TOUCHED =
  /(^|\/)(AGENTS|CLAUDE)\.md$|^MANIFESTO\.md$|^\.gitignore$|^\.agents\/rules\/|^developer-docs\/|^\.github\/|^\.claude\/|^\.oxlintrc|^\.jscpd\.json|^package\.json|^plugin\.json|^hooks\.json|^\.tori-hooks\.json|^skills\//;

const posix = (p) => p.split(sep).join("/");
const runCmd = (cmd, args, cwd) =>
  spawnSync(cmd, args, { cwd, encoding: "utf8", maxBuffer: 1 << 24 });
const hash = (text) => createHash("sha256").update(text).digest("hex").slice(0, 16);

function readPayload() {
  try {
    const raw = readFileSync(0, "utf8").trim();
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function gitRoot(cwd) {
  const res = runCmd("git", ["rev-parse", "--show-toplevel"], cwd);
  return res.status === 0 ? res.stdout.trim() : null;
}

function isToriRepo(root) {
  return (
    process.env.TORI_HOOKS === "1" ||
    (existsSync(join(root, "AGENTS.md")) && existsSync(join(root, "developer-docs")))
  );
}

function findContractUp(dir, root) {
  for (let cur = resolve(dir); ; cur = dirname(cur)) {
    const candidate = join(cur, "design-contract.md");
    if (existsSync(candidate)) return candidate;
    if (cur === root || dirname(cur) === cur) return null;
  }
}

function sessionContracts(cwd, root) {
  const above = findContractUp(cwd, root);
  if (!existsSync(join(root, ".git"))) return above ? [above] : [];
  return [...new Set([...(above ? [above] : []), ...contractsUnder(cwd)])];
}

function hasDesignContract(dir, root) {
  return process.env.TORI_HOOKS === "1" || Boolean(findContractUp(dir, root));
}

// Broken settings add no rules, so the baseline still holds.
function repoRules(root) {
  const strings = (list) => (Array.isArray(list) ? list.filter((r) => typeof r === "string") : []);
  try {
    const settings = JSON.parse(readFileSync(join(root, ".claude/settings.json"), "utf8"));
    return { deny: strings(settings?.permissions?.deny), ask: strings(settings?.permissions?.ask) };
  } catch {
    return { deny: [], ask: [] };
  }
}

// A repo may ask before a baseline command instead of denying it. Only Claude Code can ask, so other clients still deny it.
function loadDenyRules(root, portable) {
  const { deny, ask } = repoRules(root);
  const asked = new Set(portable ? [] : ask.filter((r) => r.startsWith("Bash(")));
  return [...new Set([...DENY_BASELINE.filter((r) => !asked.has(r)), ...deny])];
}

// `-n` skips hooks on commit, alone or bundled (`-anm`); on push it only means dry run.
const SKIPS_HOOKS = { commit: /^(?:--no-verify|-[aeiopqsvz]*n[a-z]*)$/, push: /^--no-verify$/ };

export function findBypass(command) {
  const call = gitCalls(command).find(({ sub, args }) =>
    args.some((a) => SKIPS_HOOKS[sub]?.test(a)),
  );
  return call ? `git ${call.sub} --no-verify` : null;
}

function bashRuleCovers(rule, segment) {
  const pat = rule.match(/^Bash\((.+)\)$/)?.[1]?.trim();
  if (!pat) return false;
  const escaped = pat.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*");
  return new RegExp(`^${escaped}$`).test(segment);
}

export function matchDeniedShell(command, denyRules = DENY_BASELINE) {
  const bypass = findBypass(command);
  if (bypass) return bypass;
  const segments = commandLines(command);
  const bashRules = denyRules.filter((r) => r.startsWith("Bash("));
  for (const seg of segments) {
    const hit = bashRules.find((r) => bashRuleCovers(r, seg));
    if (hit) return hit;
  }
  return null;
}

export function matchDeniedRead(filePath, root, denyRules = DENY_BASELINE) {
  const rel = root ? posix(relative(root, resolve(filePath))) : basename(filePath);
  const readRules = denyRules.filter((r) => r.startsWith("Read("));
  return (
    readRules.find((r) => readRuleCovers(r, rel) || readRuleCovers(r, basename(filePath))) ?? null
  );
}

function compact(output) {
  const lines = output.trim().split("\n");
  const more = lines.length - MAX_LINES;
  return [...lines.slice(0, MAX_LINES), ...(more > 0 ? [`… and ${more} more lines`] : [])].join(
    "\n",
  );
}

function emitDeny(label, detail, portable) {
  const reason = `[toris-stack hook] ${label}\n${compact(detail)}`;
  if (portable) {
    process.stdout.write(`${JSON.stringify({ decision: "deny", reason })}\n`);
    process.exit(0);
  }
  process.stderr.write(`${reason}\n`);
  process.exit(2);
}

function emitContext(label, detail, portable) {
  const text = label ? `[toris-stack hook] ${label}\n${detail}` : detail.trim();
  if (portable) {
    process.stdout.write(`${JSON.stringify({ additional_context: text })}\n`);
    process.exit(0);
  }
  process.stderr.write(`${text}\n`);
  process.exit(2);
}

function sessionFilePath(dataDir, sessionId, prefix) {
  if (!dataDir || !sessionId || dataDir.includes("${")) return null;
  const safe = String(sessionId)
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .slice(0, 80);
  return join(dataDir, `${prefix}-${safe}.txt`);
}

// A session may work in several repos, and the base commit belongs to one of them.
const baseFile = (dataDir, sessionId, root) =>
  sessionFilePath(dataDir, sessionId, `session-base-${hash(root)}`);

const reflogLength = (root) =>
  Number(runCmd("git", ["rev-list", "-g", "--count", "HEAD"], root).stdout) || 0;

function readState(file) {
  try {
    return readFileSync(file, "utf8");
  } catch {
    return "";
  }
}

// A repo with no commit yet has no HEAD, so its session starts from git's empty tree.
const EMPTY_TREE = "4b825dc642cb6eb9a060e54bf8d69288fbee4904";
const headOf = (root) =>
  runCmd("git", ["rev-parse", "--verify", "--quiet", "HEAD"], root).stdout.trim() || EMPTY_TREE;

// { sha, moves }: where HEAD was when the session began, and how many times it had moved before that.
function readSessionBase(dataDir, sessionId, root) {
  const file = baseFile(dataDir, sessionId, root);
  const [, sha, moves] = /^([0-9a-f]{40,64}) (\d+)\n$/.exec(readState(file)) ?? [];
  return sha ? { sha, moves: Number(moves) } : null;
}

// The first command or edit of a session records it; later ones keep it.
function writeSessionBase(dataDir, sessionId, root) {
  const file = root && baseFile(dataDir, sessionId, root);
  if (!file || readSessionBase(dataDir, sessionId, root)) return;
  try {
    mkdirSync(dataDir, { recursive: true });
    writeFileSync(file, `${headOf(root)} ${reflogLength(root)}\n`);
  } catch {}
}

// A finding's line number may move, so it does not count.
const findingKey = (finding) => hash(finding.replace(/:\d+(?=: )/, ""));

const seenFile = (dataDir, sessionId, root) =>
  sessionFilePath(dataDir, sessionId, `stop-seen-${hash(root)}`);

// Splits the findings in those this session was already shown and the rest. Of two alike, one shown covers one.
function splitSeen(groups, file) {
  const left = readState(file).split("\n");
  const old = [];
  const isNew = (finding) => {
    const at = left.indexOf(findingKey(finding));
    if (at >= 0) old.push(...left.splice(at, 1));
    return at < 0;
  };
  const fresh = groups.map(([label, findings]) => [label, findings.filter(isNew)]);
  return { old, fresh: fresh.filter(([, findings]) => findings.length) };
}

function rememberSeen(keys, file, dataDir) {
  if (!file) return;
  try {
    mkdirSync(dataDir, { recursive: true });
    writeFileSync(file, `${keys.join("\n")}\n`);
  } catch {}
}

// Repos aligned before the manifesto moved to the root still keep it in developer-docs/.
function findManifesto(root) {
  if (existsSync(join(root, "MANIFESTO.md")) && existsSync(join(root, "AGENTS.md")))
    return "MANIFESTO.md";
  const old = "developer-docs/MANIFESTO.md";
  return isToriRepo(root) && existsSync(join(root, old)) ? old : null;
}

function handleSessionStart(payload, portable) {
  if (!portable) return;
  const cwd = payload?.cwd ? resolve(payload.cwd) : process.cwd();
  const root = gitRoot(cwd) ?? cwd;
  const parts = [];
  const manifesto = findManifesto(root);
  if (manifesto) {
    const body = readFileSync(join(root, manifesto), "utf8").trim();
    parts.push(
      body.length <= 1500
        ? `The app's core vision, binding (${manifesto}):\n${body}`
        : `Read ${manifesto} before user-visible or breaking changes.`,
    );
  }
  const names = sessionContracts(cwd, root).map((path) => posix(relative(root, path)));
  if (names.length === 1)
    parts.push(`Active design contract: ${names[0]}. Read it before any UI edit.`);
  if (names.length > 1)
    parts.push(
      `Design contracts, one per app: ${names.join(", ")}. Before any UI edit, read the nearest one above the file.`,
    );
  if (parts.length) emitContext("", parts.join("\n\n"), true);
}

function extractShellCommand({ tool_profile: prof, tool_input: input = {} }) {
  if (prof) return prof.name === "shell" ? prof.input?.command || "" : "";
  return input.command || "";
}

function extractReadPath({ tool_profile: prof, tool_name: tool, tool_input: input = {} }) {
  if (prof) return prof.name === "file.read" ? prof.input?.path || "" : "";
  if (tool !== "Read") return "";
  return input.file_path || input.path || "";
}

// Says who set the rule, so the agent does not go looking for it, and that the rest of the line did not run either.
function denyDetail(rule, root) {
  const owner = repoRules(root).deny.includes(rule)
    ? "this repo's .claude/settings.json"
    : "Toris Stack's own list";
  return `The rule comes from ${owner}. Nothing in this command ran. Run the other parts again on their own, and ask the user when only the blocked part would do.`;
}

function handlePreToolUse(payload, portable, dataDir) {
  const cwd = payload?.cwd ? resolve(payload.cwd) : process.cwd();
  const root = gitRoot(cwd);
  writeSessionBase(dataDir, payload?.session_id, root);
  const denyRules = loadDenyRules(root, portable);

  const readPath = extractReadPath(payload);
  if (readPath) {
    const hit = matchDeniedRead(readPath, root, denyRules);
    if (hit)
      emitDeny(`blocked ${hit}`, `Refused reading secret file "${basename(readPath)}".`, portable);
  }

  const cmd = extractShellCommand(payload);
  if (cmd) checkCommand(cmd, { cwd, root, denyRules, portable });
}

// A command the reader fails on must not slip through as allowed.
function readableDeny(cmd, denyRules, portable) {
  try {
    return matchDeniedShell(cmd, denyRules);
  } catch (error) {
    const detail = `${error.message}. Nothing in this command ran. Split it into smaller commands.`;
    return emitDeny("could not read this command", detail, portable);
  }
}

function checkCommand(cmd, { cwd, root, denyRules, portable }) {
  const hit = readableDeny(cmd, denyRules, portable);
  if (hit) emitDeny(`blocked ${hit}`, denyDetail(hit, root), portable);
  const passed = checkPush(cmd, cwd, portable);
  if (portable) return;
  // Silence looked the same whether the checks passed or never ran.
  if (!askApproval(cmd, cwd) && passed)
    addContext("PreToolUse", `push checks passed: ${passed.join(", ")}`);
}

// Makes Claude Code show its permission prompt, so the model cannot approve a repo by itself.
// Agent Plugins 1.1 has no such decision: other clients apply their own rule for shell commands.
function askApproval(cmd, cwd) {
  const target = approvalTarget(cmd);
  if (target === null) return false;
  if (/^$|[$`]/.test(target))
    emitDeny(
      "the repo to approve is not spelled out",
      "Write its full path, so the user can see which commands they allow.",
      false,
    );
  const repo = resolve(cwd, target);
  const hookSpecificOutput = {
    hookEventName: "PreToolUse",
    permissionDecision: "ask",
    permissionDecisionReason: `[toris-stack hook] Let ${repo} run these without asking?\n${listCommands(repo)}`,
  };
  process.stdout.write(`${JSON.stringify({ hookSpecificOutput })}\n`);
  return true;
}

// Returns the checks that passed, or null when this command pushes nothing that has checks.
function checkPush(cmd, cwd, portable) {
  const roots = pushDirs(cmd, cwd).map((dir) => gitRoot(existsSync(dir) ? dir : cwd));
  const passed = [];
  for (const root of new Set(roots.filter(Boolean))) {
    const failure = pushFailure(root);
    if (failure) emitDeny(failure[0], failure[1], portable);
    passed.push(...pushChecks(root));
  }
  return passed.length ? passed : null;
}

function extractModifiedPaths({ tool_profile: prof, tool_input: input = {} }) {
  if (prof) {
    if (prof.name !== "file.modify") return [];
    const ops = prof.input?.operations || [];
    return ops
      .filter((op) => op && op.kind !== "delete")
      .map((op) => op.to || op.path)
      .filter(Boolean);
  }
  const p = input.file_path || input.path;
  return p ? [p] : [];
}

// Mid-merge or mid-rebase, most changed files are someone else's work.
function isMerging(root) {
  const gitDir = runCmd("git", ["rev-parse", "--absolute-git-dir"], root).stdout.trim();
  return ["MERGE_HEAD", "CHERRY_PICK_HEAD", "REVERT_HEAD", "rebase-merge", "rebase-apply"].some(
    (name) => existsSync(join(gitDir, name)),
  );
}

// Agents mostly edit with sed, python or heredocs, and the client names no file for those.
function touchedByCommand(payload, root) {
  if (!root || !(payload.duration_ms >= 0) || isMerging(root)) return [];
  const since = Date.now() - payload.duration_ms - 1_000;
  return dirtyFiles(root)
    .map((f) => join(root, f))
    .filter((f) => existsSync(f) && statSync(f).isFile() && statSync(f).mtimeMs >= since);
}

// Hard lines only, one per line: a hook is no place for advice.
function designScanFailure(files, root, since = headOf(root)) {
  const dir = mkdtempSync(join(tmpdir(), "tori-scan-"));
  const out = join(dir, "scan.json");
  const args = [DESIGN_SCAN, ...files, "--since", since, "--fail-on", "hl", "--json", out];
  const res = runCmd("node", args, root);
  try {
    if (res.status === 0) return null;
    const hard = JSON.parse(readFileSync(out, "utf8")).findings.filter((f) => f.hl);
    return hard.map((f) => `HL ${f.hl} ${f.id} ${f.where}: ${f.detail}`);
  } catch {
    return (res.stdout + res.stderr).trim().split("\n");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

function checkDesign(paths, root) {
  const uiFiles = paths.filter((p) => isScannable(p, dirname(p), root));
  const failure = uiFiles.length ? designScanFailure(uiFiles, root) : null;
  return (
    failure && [
      `design scan failed on ${uiFiles.map((f) => basename(f)).join(", ")}`,
      failure.join("\n"),
    ]
  );
}

const reread = (changed, root) => [
  "formatted after your edit",
  `Read again before editing: ${changed.map((f) => posix(relative(root, f))).join(", ")}`,
];

// Every problem goes out at once: the first to be sent ends the hook.
function reportProblems([first, ...rest], portable) {
  const detail = rest.flatMap(([label, text]) => [`${label}:`, compact(text)]);
  emitContext(first[0], [compact(first[1]), ...detail].join("\n"), portable);
}

// The files an edit or a command changed, all in one repo, or null.
function editedFiles(payload, byCommand) {
  const cwd = payload?.cwd ? resolve(payload.cwd) : process.cwd();
  const named = byCommand ? touchedByCommand(payload, gitRoot(cwd)) : extractModifiedPaths(payload);
  const paths = named.map((p) => resolve(p)).filter(existsSync);
  const root = paths.length ? gitRoot(dirname(paths[0])) : null;
  return root && { paths, root };
}

function handlePostToolUse(payload, portable, dataDir) {
  const byCommand = !portable && payload?.tool_name === "Bash";
  const edited = editedFiles(payload, byCommand);
  if (!edited) return;
  const { paths, root } = edited;
  writeSessionBase(dataDir, payload?.session_id, root);
  const { changed, problem } = formatFiles(paths, root);
  const problems = [
    problem && ["could not format", problem],
    checkDesign(paths, root),
    checkDocLinks(paths, root),
  ].filter(Boolean);
  // Claude Code reports files a hook changed after its own edit tools; after a command, and in other clients, nothing does.
  const silent = !portable && !byCommand;
  const notes = changed.length && !silent ? [reread(changed, root)] : [];
  reportEdit(problems, notes, portable);
}

function reportEdit(problems, notes, portable) {
  if (problems.length || (portable && notes.length))
    reportProblems([...problems, ...notes], portable);
  else if (notes.length) addContext("PostToolUse", notes[0].join("\n"));
}

// Tells Claude something without calling it a failure.
function addContext(hookEventName, text) {
  const hookSpecificOutput = { hookEventName, additionalContext: `[toris-stack hook] ${text}` };
  process.stdout.write(`${JSON.stringify({ hookSpecificOutput })}\n`);
}

function checkDocLinks(paths, root) {
  const devDocsDir = join(root, "developer-docs") + sep;
  const docs = paths.filter(
    (p) => /^(AGENTS|CLAUDE)\.md$/.test(basename(p)) || p.startsWith(devDocsDir),
  );
  if (!docs.length || !isToriRepo(root)) return null;
  const target = docs.every((p) => p.startsWith(devDocsDir)) ? join(root, "developer-docs") : root;
  const links = runCmd(
    "python3",
    ["-I", LINKS_PY, target, "--skip", "archive", "--skip", "templates"],
    root,
  );
  return links.status === 0 ? null : ["broken documentation links", links.stdout + links.stderr];
}

// A change to these files can cause a finding the scan reports against another path.
const GATE_CONFIG =
  /^\.claude\/|^\.github\/|^package\.json$|^\.oxlintrc|^\.jscpd\.json$|^\.tori-hooks\.json$/;
const GATE_IDS = new Set(["deny", "gates", "lint-plugin", "hook-config"]);

// Only what this session changed blocks Stop: the repo's older gaps belong to pre-commit and CI.
function repoScanFailure(changed, root) {
  const res = runCmd("node", [REPO_SCAN, "--json", "--fail-on", "major", root], root);
  if (res.status === 0) return null;
  const configTouched = changed.some((f) => GATE_CONFIG.test(f));
  const isOwn = (f) =>
    changed.includes(f.where.replace(/:\d+$/, "")) || (configTouched && GATE_IDS.has(f.id));
  try {
    const own = JSON.parse(res.stdout)
      .flatMap((repo) => repo.findings)
      .filter((f) => f.severity !== "Minor" && isOwn(f));
    return own.length ? own.map((f) => `${f.severity} ${f.id} ${f.where}: ${f.msg}`) : null;
  } catch {
    return (res.stdout + res.stderr).trim().split("\n");
  }
}

// Every finding in what the session changed, as [label, findings] groups.
function changedRepoFailures(changed, root, base) {
  const uiFiles = changed.filter(
    (f) => existsSync(join(root, f)) && isScannable(f, dirname(join(root, f)), root),
  );
  const design = uiFiles.length ? designScanFailure(uiFiles, root, base?.sha) : null;
  const touchesRepo = changed.some((f) => REPO_TOUCHED.test(f)) && isToriRepo(root);
  const repo = touchesRepo ? repoScanFailure(changed, root) : null;
  return [
    ["design scan found hard-line violations in changed files", design],
    ["tori-repo scan failed on files this session changed", repo],
  ].filter(([, findings]) => findings);
}

// A file with conflict markers can be neither formatted nor scanned.
const UNMERGED = /^(?:U.|.U|AA|DD)/;

function dirtyFiles(root) {
  const status = runCmd("git", ["status", "--porcelain", "-z", "-uall"], root);
  if (status.status !== 0) return [];
  const entries = status.stdout.split("\0").filter(Boolean);
  const files = [];
  for (let i = 0; i < entries.length; i++) {
    if (!UNMERGED.test(entries[i])) files.push(entries[i].slice(3));
    if (/^[RC]/.test(entries[i])) i++; // the next entry is the old name
  }
  return files;
}

// Files in the commits made here since the base. The reflog tells them from commits a pull or merge brought in.
function committedFiles(root, base) {
  const moves = base ? reflogLength(root) - base.moves : 0;
  if (moves <= 0) return [];
  const log = runCmd("git", ["log", "-g", `-${moves}`, "--format=%H %gs", "HEAD"], root);
  const own = log.stdout
    .split("\n")
    .filter((l) => /^\S+ commit(?: \((?:amend|initial)\))?:/.test(l));
  if (!own.length) return [];
  const shas = own.map((l) => l.split(" ")[0]);
  const show = runCmd("git", ["show", "--format=", "--name-only", "-z", ...shas], root);
  return show.stdout
    .split("\0")
    .map((f) => f.trim())
    .filter(Boolean);
}

const STOP_ADVICE =
  "Fix what this session caused. Leave what was there before, and when the user only asked a question or for a review, change nothing: say so in one line. Each finding is shown once.";

function handleStop(payload, portable, dataDir) {
  if (payload.stop_hook_active || payload.continuation_active) return;
  const root = gitRoot(payload.cwd ? resolve(payload.cwd) : process.cwd());
  if (!root) return;
  const base = readSessionBase(dataDir, payload.session_id, root);
  const dirty = isMerging(root) ? [] : dirtyFiles(root);
  const changed = [...new Set([...dirty, ...committedFiles(root, base)])];
  if (!changed.length) return;
  const file = seenFile(dataDir, payload.session_id, root);
  const { old, fresh } = splitSeen(changedRepoFailures(changed, root, base), file);
  const { lines, shown, left } = stopReport(fresh);
  rememberSeen([...old, ...shown.map(findingKey)], file, dataDir);
  if (!shown.length) return;
  const more = left ? [`${left} more, shown at the end of your next turn.`] : [];
  emitDeny(fresh[0][0], [STOP_ADVICE, ...lines, ...more].join("\n"), portable);
}

// As many findings as fit under the line limit. Only those count as shown.
function stopReport(groups) {
  const lines = [];
  const shown = [];
  for (const [label, findings] of groups) {
    const fit = findings.slice(0, Math.max(0, MAX_FINDINGS - shown.length));
    if (shown.length && fit.length) lines.push(`${label}:`);
    lines.push(...fit);
    shown.push(...fit);
  }
  return { lines, shown, left: groups.flatMap(([, f]) => f).length - shown.length };
}

function parseCli(argv) {
  const portable = argv.includes("--portable");
  const dataIdx = argv.indexOf("--data");
  const dataDir = dataIdx >= 0 ? (argv[dataIdx + 1] ?? "") : "";
  const skip = new Set(dataIdx >= 0 ? [dataIdx + 1] : []);
  const subcommand = argv.find((a, i) => !a.startsWith("--") && !skip.has(i)) ?? "";
  return { portable, dataDir, subcommand };
}

function resolveEvent(subcommand, payload) {
  if (subcommand === "pre-bash") return "PreToolUse";
  if (subcommand === "post-edit") return "PostToolUse";
  if (subcommand === "stop") return "Stop";
  return payload?.hook_event_name ?? "";
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.env.TORI_HOOKS === "0") process.exit(0);
  const { portable: cliPortable, dataDir, subcommand } = parseCli(process.argv.slice(2));
  const payload = readPayload();
  const portable = cliPortable || Boolean(payload?.tool_profile);
  const event = resolveEvent(subcommand, payload);
  if (event === "SessionStart") handleSessionStart(payload, portable);
  else if (event === "PreToolUse") handlePreToolUse(payload, portable, dataDir);
  else if (event === "PostToolUse") handlePostToolUse(payload, portable, dataDir);
  else if (event === "Stop") handleStop(payload, portable, dataDir);
}
