// Reads .tori-hooks.json, where a repo declares its own format and push commands (references/conventions.md, section 9).
import { existsSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";

export const HOOK_CONFIG = ".tori-hooks.json";
const KEYS = ["format", "push"];
const NEEDS_SHELL = /[;&|<>$`"'\\\n]/;

export const globRe = (g) => new RegExp(`^${g.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*\*\//g, "\uE000").replace(/\*/g, "[^/]*").replace(/\?/g, "[^/]").replace(/\uE000/g, "(?:.*/)?")}$`);

const braces = (g) => {
  const m = g.match(/^(.*)\{([^{}]*)\}(.*)$/s);
  return m ? m[2].split(",").flatMap((part) => braces(m[1] + part + m[3])) : [g];
};
// A pattern with no slash matches the file name in any folder; otherwise it matches from the repo root.
const covers = (pattern, rel) => braces(pattern).some((g) => globRe(g.replace(/\*\*$/, "**/*")).test(g.includes("/") ? rel : basename(rel)));

// The first matching pattern wins. Returns its command, null for "leave this file alone", or undefined when nothing matches.
export const formatCommand = (config, rel) => Object.entries(config.format).find(([pattern]) => covers(pattern, rel))?.[1];

function commandIssue(where, command) {
  if (typeof command !== "string" || !command.trim()) return `${where} must be a command`;
  return NEEDS_SHELL.test(command) ? `${where} runs without a shell, so it takes no quotes, pipes or "&&": put "${command}" in a script and name that` : null;
}

function configIssue(config) {
  const isMap = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
  if (!isMap(config)) return "must hold one object";
  const unknown = Object.keys(config).find((k) => !KEYS.includes(k));
  if (unknown) return `unknown key "${unknown}": use ${KEYS.join(" and ")}`;
  if (!isMap(config.format)) return `"format" must map file patterns to commands`;
  if (!Array.isArray(config.push)) return `"push" must list commands ([] when the repo's own git hook checks pushes)`;
  const formats = Object.entries(config.format).filter(([, c]) => c !== null).map(([p, c]) => commandIssue(`format "${p}"`, c));
  return [...formats, ...config.push.map((c) => commandIssue("a push entry", c))].find(Boolean) ?? null;
}

// Returns null when the repo declares nothing, { error } when the file is broken, else { format, push }.
export function loadHookConfig(root) {
  const file = join(root, HOOK_CONFIG);
  if (!existsSync(file)) return null;
  try {
    const config = JSON.parse(readFileSync(file, "utf8"));
    const error = configIssue(config);
    return error ? { error } : config;
  } catch (e) {
    return { error: `is not valid JSON: ${e.message}` };
  }
}
