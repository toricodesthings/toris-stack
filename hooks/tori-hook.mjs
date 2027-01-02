#!/usr/bin/env node
// Dual-protocol hooks for Toris Stack: Agent Plugins 1.1 (root hooks.json, --portable) and Claude Code (hooks/hooks.json).
// Set TORI_HOOKS=0 to bypass; TORI_HOOKS=1 to force checks outside Tori repos.
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { basename, dirname, extname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { contractsUnder } from "../skills/tori-design/scripts/contract.mjs";
import { DENY_BASELINE, readRuleCovers } from "../skills/tori-repo/scripts/scan.mjs";
import { listCommands } from "./approve.mjs";
import { approvalTarget, formatFiles, gitCalls, isRealPush, pushFailure } from "./repo-gates.mjs";

const PLUGIN_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const DESIGN_SCAN = join(PLUGIN_ROOT, "skills/tori-review/scripts/scan.mjs");
const REPO_SCAN = join(PLUGIN_ROOT, "skills/tori-repo/scripts/scan.mjs");
const LINKS_PY = join(PLUGIN_ROOT, "skills/tori-repo/scripts/links.py");
const STALE_PY = join(PLUGIN_ROOT, "skills/tori-repo/scripts/stale.py");
const MAX_STOP_BLOCKS = 2;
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
const stripQuotes = (s) => s.replace(/(["'])(?:\\.|(?!\1).)*\1/g, "");
const shellSegments = (command) =>
  stripQuotes(command)
    .split(/(?:&&|\|\||[;|\n])/)
    .map((s) => s.trim())
    .filter(Boolean);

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
  const segments = shellSegments(command);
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
  return output.trim().split("\n").slice(0, 25).join("\n");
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
  const text = label ? `[toris-stack hook] ${label}\n${compact(detail)}` : detail.trim();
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

function readStopCount(dataDir, sessionId) {
  const file = sessionFilePath(dataDir, sessionId, "stop-count");
  if (!file || !existsSync(file)) return 0;
  return Number.parseInt(readFileSync(file, "utf8").trim(), 10) || 0;
}

function writeStopCount(dataDir, sessionId, count) {
  const file = sessionFilePath(dataDir, sessionId, "stop-count");
  if (!file) return;
  try {
    if (count === 0) rmSync(file, { force: true });
    else {
      mkdirSync(dataDir, { recursive: true });
      writeFileSync(file, `${count}\n`);
    }
  } catch {}
}

function readSessionBase(dataDir, sessionId) {
  const file = sessionFilePath(dataDir, sessionId, "session-base");
  return file && existsSync(file) ? readFileSync(file, "utf8").trim() : "";
}

// First post-edit of a session records HEAD; later edits keep it.
function writeSessionBase(dataDir, sessionId, root) {
  const file = sessionFilePath(dataDir, sessionId, "session-base");
  if (!file || existsSync(file)) return;
  const head = runCmd("git", ["rev-parse", "HEAD"], root);
  if (head.status !== 0) return;
  try {
    mkdirSync(dataDir, { recursive: true });
    writeFileSync(file, `${head.stdout.trim()}\n`);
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

function handlePreToolUse(payload, portable) {
  const cwd = payload?.cwd ? resolve(payload.cwd) : process.cwd();
  const root = gitRoot(cwd);
  const denyRules = loadDenyRules(root, portable);

  const readPath = extractReadPath(payload);
  if (readPath) {
    const hit = matchDeniedRead(readPath, root, denyRules);
    if (hit)
      emitDeny(`blocked ${hit}`, `Refused reading secret file "${basename(readPath)}".`, portable);
  }

  const cmd = extractShellCommand(payload);
  if (cmd) {
    const hit = matchDeniedShell(cmd, denyRules);
    if (hit) {
      emitDeny(
        `blocked ${hit}`,
        "Fix the failing gate or ask the user instead of running a denied command.",
        portable,
      );
    }
    checkPush(cmd, cwd, portable);
    if (!portable) askApproval(cmd, cwd);
  }
}

// Makes Claude Code show its permission prompt, so the model cannot approve a repo by itself.
// Agent Plugins 1.1 has no such decision: other clients apply their own rule for shell commands.
function askApproval(cmd, cwd) {
  const target = approvalTarget(cmd);
  if (!target) return;
  const repo = resolve(cwd, target);
  const hookSpecificOutput = {
    hookEventName: "PreToolUse",
    permissionDecision: "ask",
    permissionDecisionReason: `[toris-stack hook] Let ${repo} run these without asking?\n${listCommands(repo)}`,
  };
  process.stdout.write(`${JSON.stringify({ hookSpecificOutput })}\n`);
}

function checkPush(cmd, cwd, portable) {
  const roots = gitCalls(cmd, cwd)
    .filter(isRealPush)
    .map(({ dir }) => gitRoot(existsSync(dir) ? dir : cwd));
  for (const root of new Set(roots)) {
    const failure = root ? pushFailure(root) : null;
    if (failure) emitDeny(failure[0], failure[1], portable);
  }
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

function designScanFailure(files, root, since = "HEAD") {
  const res = runCmd("node", [DESIGN_SCAN, ...files, "--since", since, "--fail-on", "hl"], root);
  return res.status === 0 ? null : res.stdout + res.stderr;
}

function checkDesign(paths, root, portable) {
  const uiFiles = paths.filter((p) => isScannable(p, dirname(p), root));
  const scanFailure = uiFiles.length ? designScanFailure(uiFiles, root) : null;
  if (scanFailure) {
    emitContext(
      `design scan failed on ${uiFiles.map((f) => basename(f)).join(", ")}`,
      scanFailure,
      portable,
    );
  }
}

// Claude Code reports files a hook changed; other clients may still hold the old text.
function reportFormat({ changed, problem }, root, portable) {
  if (problem) emitContext("could not format", problem, portable);
  if (!portable || !changed.length) return;
  const names = changed.map((f) => posix(relative(root, f))).join(", ");
  emitContext("formatted after your edit", `Read again before editing: ${names}`, portable);
}

function handlePostToolUse(payload, portable, dataDir) {
  writeStopCount(dataDir, payload?.session_id, 0);
  const paths = extractModifiedPaths(payload)
    .map((p) => resolve(p))
    .filter(existsSync);
  if (!paths.length) return;
  const root = gitRoot(dirname(paths[0]));
  if (!root) return;
  writeSessionBase(dataDir, payload?.session_id, root);
  const format = formatFiles(paths, root);
  checkDesign(paths, root, portable);
  checkDocLinks(paths, root, portable);
  reportFormat(format, root, portable);
}

function checkDocLinks(paths, root, portable) {
  const devDocsDir = join(root, "developer-docs") + sep;
  const docs = paths.filter(
    (p) => /^(AGENTS|CLAUDE)\.md$/.test(basename(p)) || p.startsWith(devDocsDir),
  );
  if (!docs.length || !isToriRepo(root)) return;
  const target = docs.every((p) => p.startsWith(devDocsDir)) ? join(root, "developer-docs") : root;
  const links = runCmd(
    "python3",
    ["-I", LINKS_PY, target, "--skip", "archive", "--skip", "templates"],
    root,
  );
  if (links.status !== 0)
    emitContext("broken documentation links", links.stdout + links.stderr, portable);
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
    return own.map((f) => `${f.severity} ${f.id} ${f.where}: ${f.msg}`).join("\n") || null;
  } catch {
    return res.stdout + res.stderr;
  }
}

function checkChangedRepo(dirty, root, base) {
  const uiFiles = dirty.filter(
    (f) => existsSync(join(root, f)) && isScannable(f, dirname(join(root, f)), root),
  );
  if (uiFiles.length) {
    const scanFailure = designScanFailure(uiFiles, root, base || "HEAD");
    if (scanFailure)
      return ["design scan found hard-line violations in changed files", scanFailure];
  }
  if (dirty.some((f) => REPO_TOUCHED.test(f)) && isToriRepo(root)) {
    const repoFailure = repoScanFailure(dirty, root);
    if (repoFailure) return ["tori-repo scan failed on files this session changed", repoFailure];
    if (existsSync(join(root, "developer-docs/map"))) {
      const stale = runCmd(
        "python3",
        ["-I", STALE_PY, "--check", "--map", join(root, "developer-docs/map"), "--repo", root],
        root,
      );
      if (stale.status !== 0) return ["stale map cards detected", stale.stdout + stale.stderr];
    }
  }
  return null;
}

function dirtyFiles(root) {
  const status = runCmd("git", ["status", "--porcelain", "-uall"], root);
  if (status.status !== 0 || !status.stdout.trim()) return [];
  return status.stdout
    .split("\n")
    .filter(Boolean)
    .map((l) => l.slice(3).trim().split(" -> ").pop())
    .filter(Boolean);
}

function committedFiles(root, base) {
  if (!base) return [];
  const res = runCmd("git", ["diff", "--name-only", base, "HEAD"], root);
  return res.status === 0 ? res.stdout.split("\n").filter(Boolean) : [];
}

function handleStop(payload, portable, dataDir) {
  const stopCount = readStopCount(dataDir, payload.session_id);
  if (payload.stop_hook_active || stopCount >= MAX_STOP_BLOCKS) return;
  const root = gitRoot(payload.cwd ? resolve(payload.cwd) : process.cwd());
  if (!root) return;
  const base = readSessionBase(dataDir, payload.session_id);
  const changed = [...new Set([...dirtyFiles(root), ...committedFiles(root, base)])];
  if (!changed.length) return;
  const failure = checkChangedRepo(changed, root, base);
  if (!failure) return;
  writeStopCount(dataDir, payload.session_id, stopCount + 1);
  emitDeny(failure[0], failure[1], portable);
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
  else if (event === "PreToolUse") handlePreToolUse(payload, portable);
  else if (event === "PostToolUse") handlePostToolUse(payload, portable, dataDir);
  else if (event === "Stop") handleStop(payload, portable, dataDir);
}
