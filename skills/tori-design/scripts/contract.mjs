// Reads an app's design-contract.md (format: tori-design/references/design-contract.md).
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

export const CONTRACT = "design-contract.md";

// Nearest contract at or above `from`, stopping at the repo root. null when there is none.
export function findContract(from) {
  for (let dir = resolve(from); ; dir = dirname(dir)) {
    if (existsSync(join(dir, CONTRACT))) return join(dir, CONTRACT);
    if (existsSync(join(dir, ".git")) || dirname(dir) === dir) return null;
  }
}

const list = (v) => (v || "").split(",").map((s) => s.trim()).filter(Boolean);

export function parseContract(path) {
  const sections = {};
  let cur = null;
  for (const line of readFileSync(path, "utf8").split("\n")) {
    const h = line.match(/^## (.+)$/);
    if (h) { cur = sections[h[1].trim()] = {}; continue; }
    const kv = cur && !line.startsWith("#") && line.match(/^([A-Za-z0-9_.-]+): (.*)$/);
    if (kv) cur[kv[1]] = kv[2].trim();
  }
  const dir = dirname(path);
  const get = (s) => sections[s] || {};
  const files = get("Files");
  const tokenNames = [
    ...Object.values(get("Tokens")),
    ...Object.entries(get("Colours")).filter(([k]) => k === "accent" || k === "world" || k.startsWith("supporting.")).flatMap(([, v]) => list(v.split("|")[0])),
    ...["Type", "Shape", "Motion"].flatMap((s) => Object.values(get(s)).flatMap(list)),
  ].filter((t) => /^--[\w-]+$/.test(t));
  return {
    path,
    tokenFiles: list(files.tokens).map((f) => resolve(dir, f)),
    tokenNames: [...new Set(tokenNames)],
    foreign: new Set(Object.entries(get("Colours")).filter(([k]) => k.startsWith("foreign.")).map(([, v]) => v.split("|")[0].trim().toLowerCase())),
    primitivesDir: files.primitives ? resolve(dir, files.primitives) : null,
    primitives: new Map(Object.entries(get("Primitives")).map(([name, file]) => [name, resolve(dir, file)])),
    icons: files.icons ? (files.icons === "lucide" ? "lucide" : resolve(dir, files.icons)) : null,
    fonts: list(get("Type").fonts),
    vocabulary: new Map(Object.entries(get("Vocabulary")).map(([word, use]) => [word.toLowerCase(), use])),
    deviations: new Map(Object.entries(get("Deviations")).map(([id, v]) => [id, v])),
  };
}
