// Reads the rule registry (tori-design/rules.md): the ID each check prints and the thresholds it uses.
import { readFileSync } from "node:fs";

const md = readFileSync(new URL("../../tori-design/rules.md", import.meta.url), "utf8");
const ROW = /^\| `([a-z]+\.[a-z0-9-]+)` \| (\d+) \|\s*(\d*)\s*\| ([a-z+]+) \|\s*(?:`([^`]*)`)?\s*\|/gm;
export const RULES = [...md.matchAll(ROW)].map((m) => ({
  id: m[1],
  dim: +m[2],
  hl: m[3] ? +m[3] : null,
  check: m[4],
  t: Object.fromEntries((m[5] || "").split(/\s+/).filter(Boolean).map((kv) => { const [k, v] = kv.split("="); return [k, +v]; })),
}));
const byName = new Map(RULES.map((r) => [r.id.split(".")[1], r.id]));
const byId = new Map(RULES.map((r) => [r.id, r]));
// A check with no row prints as `unregistered.<name>`; tests/scripts/rules.test.mjs keeps that from shipping.
export const idOf = (name) => byName.get(name) ?? `unregistered.${name}`;
// One threshold. Throws when the registry lacks it, so code and registry can't drift apart silently.
export function T(id, key) {
  const v = byId.get(id)?.t[key];
  if (typeof v !== "number" || Number.isNaN(v)) throw new Error(`rules.md has no threshold ${key} for ${id}`);
  return v;
}
// Every threshold, for probe.js, which runs in the page and can't import.
export const thresholds = () => Object.fromEntries(RULES.filter((r) => Object.keys(r.t).length).map((r) => [r.id, r.t]));
