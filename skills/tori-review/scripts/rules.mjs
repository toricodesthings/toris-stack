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

export const DIMS = {
  1: "Wonder & story", 2: "Never sterile", 3: "Harmony", 4: "Color & accent",
  5: "Scan path", 6: "Layout & disclosure", 7: "Element economy & copy", 8: "Effort",
  9: "Spacing & symmetry", 10: "Geometry", 11: "Size & legibility", 12: "Icons",
  13: "Typography", 14: "Surfaces & light", 15: "Motion", 16: "States, shell & access",
};

// Rules a landing page breaks on purpose, listed in the registry's "Landing pages" section: ID to what to judge by eye.
export const LANDING = new Map([...md.split("\n## Landing pages\n")[1].split("\n## ")[0].matchAll(/^- `([a-z]+\.[a-z0-9-]+)`: (.+)$/gm)].map((m) => [m[1], m[2]]));

// Takes out every finding whose ID is in `reasons` and that `applies` accepts, and returns each ID with its reason and count.
export function suppress(findings, reasons, applies = () => true) {
  const suppressed = new Map();
  if (!reasons) return suppressed;
  for (let i = findings.length - 1; i >= 0; i--) {
    const reason = reasons.get(findings[i].id);
    if (reason === undefined || !applies(findings[i])) continue;
    const entry = suppressed.get(findings[i].id) ?? [reason, 0];
    entry[1]++;
    suppressed.set(findings[i].id, entry);
    findings.splice(i, 1);
  }
  return suppressed;
}

export function printSuppressed(deviated, eased) {
  for (const [id, [reason, n]] of deviated) console.log(`suppressed by contract deviation: ${id} x${n} (${reason})`);
  for (const [id, [judge, n]] of eased) console.log(`allowed on a landing page: ${id} x${n} (judge by eye: ${judge})`);
}

function groupBy(items, key) {
  const out = new Map();
  for (const item of items) {
    const k = item[key];
    const list = out.get(k);
    if (list) list.push(item);
    else out.set(k, [item]);
  }
  return out;
}

function printCheckGroup(check, list, maxPerCheck, jsonOut) {
  const hlPrefix = list[0].hl ? `[HL ${list[0].hl}] ` : "";
  console.log(`  ${hlPrefix}${check} x${list.length}`);
  for (const f of list.slice(0, maxPerCheck)) {
    const where = f.where ? `${f.where} · ` : "";
    console.log(`    ${where}${f.detail}`);
  }
  if (list.length > maxPerCheck) {
    const more = jsonOut ? ` in ${jsonOut}` : " (use --json for all)";
    console.log(`    ... ${list.length - maxPerCheck} more${more}`);
  }
}

export function printGroupedFindings(findings, { maxPerCheck = 5, jsonOut = null } = {}) {
  const byDim = groupBy(findings, "dim");
  for (const dim of [...byDim.keys()].sort((a, b) => a - b)) {
    console.log(`\n${dim} · ${DIMS[dim]}`);
    for (const [check, list] of groupBy(byDim.get(dim), "id")) {
      printCheckGroup(check, list, maxPerCheck, jsonOut);
    }
  }
}
