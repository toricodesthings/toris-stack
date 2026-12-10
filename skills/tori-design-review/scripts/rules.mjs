// Reads the rule registry (tori-design/rules.md) so scan and measure print registry IDs.
import { readFileSync } from "node:fs";

const md = readFileSync(new URL("../../tori-design/rules.md", import.meta.url), "utf8");
export const RULES = [...md.matchAll(/^\| `([a-z]+\.[a-z0-9-]+)` \| (\d+) \|\s*(\d*)\s*\| ([a-z+]+) \|/gm)].map((m) => ({ id: m[1], dim: +m[2], hl: m[3] ? +m[3] : null, check: m[4] }));
const byName = new Map(RULES.map((r) => [r.id.split(".")[1], r.id]));
// A check with no row prints as `unregistered.<name>`; tests/rules.test.mjs keeps that from shipping.
export const idOf = (name) => byName.get(name) ?? `unregistered.${name}`;
