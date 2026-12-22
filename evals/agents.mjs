/** The two command-line agents a case can run on. The model name picks one. */
import { spawnSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { readTranscripts, toClaudeEvents } from "./antigravity.mjs";
import { AGY, CLAUDE, agyCommand, agyLogin, claudeCommand } from "./sandbox.mjs";
import { readEvents } from "./trace.mjs";

const ROOT = join(import.meta.dirname, "..");
const versionOf = (binary) => spawnSync(binary, ["--version"], { encoding: "utf8" }).stdout.trim();

const claude = {
  name: "claude",
  prefix: "/toris-stack:",
  problem: () => (CLAUDE ? "" : "claude was not found. Set CLAUDE_BIN to its path."),
  version: () => versionOf(CLAUDE),
  command({ cwd, mounts, model, prompt, withSkill, budget }) {
    const args = ["-p", prompt, "--model", model, "--output-format", "stream-json", "--verbose", "--no-session-persistence", "--exclude-dynamic-system-prompt-sections"];
    args.push("--setting-sources", "project", "--strict-mcp-config", "--permission-mode", "acceptEdits", "--allowedTools", "Bash,Read,Write,Edit,Agent,Skill");
    args.push("--max-budget-usd", budget);
    if (withSkill) args.push("--plugin-dir", ROOT, "--add-dir", ROOT);
    return claudeCommand(cwd, args, mounts);
  },
  events: (out) => readEvents(out),
};

const antigravity = {
  name: "agy",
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
};

export const agentFor = (model) => (model.startsWith("gemini") ? antigravity : claude);

/** An eval started by an Antigravity agent tests Antigravity unless told otherwise. */
export const defaultModels = (env) => (env.ANTIGRAVITY_AGENT ? "gemini-4-neon-medium" : "sonnet,opus");
