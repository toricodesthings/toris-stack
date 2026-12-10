// Registry and scripts must agree. Run: node --test skills/tori-design-review/tests/
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { RULES } from "../../scripts/rules.mjs";

const src = (f) => readFileSync(new URL(`../../scripts/${f}`, import.meta.url), "utf8");
const names = (text, res) => new Set(res.flatMap((re) => [...text.matchAll(re)].map((m) => m[1])));
const scanned = names(src("scan.mjs"), [/^\s*\[\d+, (?:null|\d+), "([a-z0-9-]+)", "/gm, /check: "([a-z0-9-]+)"/g, /\.check = "([a-z0-9-]+)"/g]);
const measured = names(src("measure.mjs") + src("probe.js"), [/\badd\(\d+, [^,]+, "([a-z0-9-]+)"/g, /check: "([a-z0-9-]+)"/g, /\.check = "([a-z0-9-]+)"/g]);
const rows = (kind) => new Set(RULES.filter((r) => r.check.split("+").includes(kind)).map((r) => r.id.split(".")[1]));

test("IDs are unique", () => assert.equal(new Set(RULES.map((r) => r.id)).size, RULES.length));
for (const [kind, emitted] of [["scan", scanned], ["measure", measured]]) {
  test(`every ${kind} check has a registry row`, () => assert.deepEqual([...emitted].filter((n) => !rows(kind).has(n)).sort(), []));
  test(`every ${kind} row has an implementation`, () => assert.deepEqual([...rows(kind)].filter((n) => !emitted.has(n)).sort(), []));
}
