// Registry and scripts must agree. Run: node --test skills/tori-review/tests/
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { LANDING, RULES } from "../../scripts/rules.mjs";

const src = (f) => readFileSync(new URL(`../../scripts/${f}`, import.meta.url), "utf8");
const names = (text, res) => new Set(res.flatMap((re) => [...text.matchAll(re)].map((m) => m[1])));
const scanned = names(src("scan.mjs"), [/^\s*\[\d+, (?:null|\d+), "([a-z0-9-]+)", "/gm, /check: "([a-z0-9-]+)"/g, /\.check = "([a-z0-9-]+)"/g]);
const measured = names(src("measure.mjs") + src("probe.js"), [/\badd\(\d+, [^,]+, "([a-z0-9-]+)"/g, /check: "([a-z0-9-]+)"/g, /\.check = "([a-z0-9-]+)"/g]);
const rows = (kind) => new Set(RULES.filter((r) => r.check.split("+").includes(kind)).map((r) => r.id.split(".")[1]));

test("IDs are unique", () => assert.equal(new Set(RULES.map((r) => r.id)).size, RULES.length));
test("a landing page only drops looks and motion rules that exist, never access, layout, spacing or copy", () => {
  assert.ok(LANDING.size > 0);
  for (const id of LANDING.keys()) {
    assert.ok(RULES.some((r) => r.id === id), `${id} has no registry row`);
    assert.notEqual(id, "icon.emoji");
    assert.match(id, /^(color|icon|motion|primitive|shape|type)\./);
  }
});
for (const [kind, emitted] of [["scan", scanned], ["measure", measured]]) {
  test(`every ${kind} check has a registry row`, () => assert.deepEqual([...emitted].filter((n) => !rows(kind).has(n)).sort(), []));
  test(`every ${kind} row has an implementation`, () => assert.deepEqual([...rows(kind)].filter((n) => !emitted.has(n)).sort(), []));
}

test("every threshold a script reads is in the registry, and every scan or measure threshold is read", () => {
  const used = names(src("scan.mjs") + src("probe.js"), [/\bT\("([a-z]+\.[a-z0-9-]+", "\w+)"\)/g]);
  const listed = new Set(RULES.filter((r) => /scan|measure/.test(r.check)).flatMap((r) => Object.keys(r.t).map((k) => `${r.id}", "${k}`)));
  assert.deepEqual([...used].filter((u) => !listed.has(u)).sort(), []);
  assert.deepEqual([...listed].filter((l) => !used.has(l)).sort(), []);
});

test("the UI hype list lives once, in tori-design/scripts/lexicon.mjs", () => {
  const read = (rel) => readFileSync(new URL(`../../../${rel}`, import.meta.url), "utf8");
  for (const rel of ["tori-design/lint/tori.mjs", "tori-review/scripts/scan.mjs", "tori-review/scripts/probe.js", "tori-review/scripts/measure.mjs"]) {
    assert.doesNotMatch(read(rel), /supercharge/, `${rel} restates the hype list`);
  }
});
