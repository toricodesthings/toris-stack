/** The coding agents a case can run on. The model name picks one; add a harness by adding an object here. */
import { spawnSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { readTranscripts, toClaudeEvents } from "./antigravity.mjs";
import { AGY, CLAUDE, agyCommand, agyLogin, claudeCommand } from "./sandbox.mjs";
import { readEvents } from "./trace.mjs";

const ROOT = join(import.meta.dirname, "../..");
const versionOf = (binary) => spawnSync(binary, ["--version"], { encoding: "utf8" }).stdout.trim();

const claudeCode = {
  name: "claude-code",
  label: "Claude Code",
  runs: /^(claude|fable|haiku|opus|sonnet)/,
  prefix: "/toris-stack:",
  problem: () => (CLAUDE ? "" : "claude was not found. Set CLAUDE_BIN to its path."),
  version: () => versionOf(CLAUDE).replace(" (Claude Code)", ""),
  command({ cwd, mounts, model, prompt, withSkill, budget }) {
    const args = ["-p", prompt, "--model", model, "--output-format", "stream-json", "--verbose", "--no-session-persistence", "--exclude-dynamic-system-prompt-sections", "--forward-subagent-text"];
    args.push("--setting-sources", "project", "--strict-mcp-config", "--permission-mode", "acceptEdits", "--allowedTools", "Bash,Read,Write,Edit,Agent,Skill");
    args.push("--max-budget-usd", budget);
    if (withSkill) args.push("--plugin-dir", ROOT, "--add-dir", ROOT);
    return claudeCommand(cwd, args, mounts);
  },
  events: (out) => readEvents(out),
  transcripts: () => ({}),
};

const antigravity = {
  name: "antigravity",
  label: "Antigravity",
  runs: /^gemini/,
  prefix: "/",
  problem() {
    if (!AGY) return "agy, the Antigravity CLI, was not found. Set AGY_BIN to its path.";
    return agyLogin().length || process.env.GEMINI_API_KEY ? "" : "Antigravity's CLI is signed out. Run `agy login` once (the IDE's login is separate), or set GEMINI_API_KEY.";
  },
  version: () => versionOf(AGY),
  command({ cwd, mounts, model, prompt, withSkill, data }) {
    mkdirSync(data, { recursive: true });
    const settings = { permissions: { allow: ["command(*)", "read_file(*)", "write_file(*)"] }, ...(agyLogin().length ? {} : { modelProvider: "gemini" }) };
    const args = ["-p", prompt, "--model", model, "--output-format", "stream-json", "--no-server", "--settings", JSON.stringify(settings)];
    return agyCommand({ cwd, args, mounts, data, withSkill });
  },
  events: (out, data) => toClaudeEvents(out, readTranscripts(data)),
  transcripts: readTranscripts,
};

export function harnessFor(model) {
  const found = [claudeCode, antigravity].find((harness) => harness.runs.test(model));
  if (!found) throw new Error(`No harness runs "${model}" yet. Claude Code runs Claude models and Antigravity runs gemini-*; others go in evals/lib/harnesses.mjs.`);
  return found;
}

/** An eval started by an Antigravity agent tests Antigravity unless told otherwise. */
export const defaultModels = (env) => (env.ANTIGRAVITY_AGENT ? "gemini-4-neon-medium" : "sonnet,opus");
