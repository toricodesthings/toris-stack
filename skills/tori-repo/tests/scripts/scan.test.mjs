// Mirrors scripts/scan.mjs (convention 7). Run: node --test skills/tori-repo/tests/
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { SEVERITY, scan } from "../../scripts/scan.mjs";

const SKILL = join(dirname(fileURLToPath(import.meta.url)), "../..");
const TEMPLATES = join(SKILL, "assets/templates");
const words = (n) => Array.from({ length: n / 10 }, () => "word word word word word word word word word word").join("\n");

// A repo that passes every scan check, built from the templates; `files` overrides or adds paths (null deletes).
function repo(files = {}) {
  const dir = mkdtempSync(join(tmpdir(), "tori-repo-"));
  cpSync(join(TEMPLATES, "developer-docs"), join(dir, "developer-docs"), { recursive: true });
  cpSync(join(TEMPLATES, "AGENTS.root.md"), join(dir, "AGENTS.md"));
  writeFileSync(join(dir, "CLAUDE.md"), "@AGENTS.md\n");
  writeFileSync(join(dir, ".gitignore"), "developer-docs/\n");
  writeFileSync(join(dir, ".jscpd.json"), '{"threshold":0.7}\n');
  execFileSync("git", ["init", "-q", dir]);
  for (const [rel, text] of Object.entries(files)) {
    const abs = join(dir, rel);
    if (text === null) { execFileSync("rm", ["-rf", abs]); continue; }
    mkdirSync(dirname(abs), { recursive: true });
    writeFileSync(abs, text);
  }
  return dir;
}
const ids = (dir) => scan(dir).findings.map((f) => f.id);
const area = (name) => `# ${name} — a job\n\nWhat it is.\n`;

test("templates scaffold: a repo built from the templates has no error", () => {
  const errors = scan(repo()).findings.filter((f) => f.level === "error");
  assert.deepEqual(errors, []);
});

test("developer-docs files are areas; pkg/ is scanned; heading needs an em-dash", () => {
  const dir = repo({
    "developer-docs/updates/AGENTS.md": `# updates — plans\n\n${words(800)}\n`,
    "pkg/foo/AGENTS.md": "# pkg/foo, no dash\n",
    "pkg/foo/CLAUDE.md": "@AGENTS.md\n",
  });
  const { findings, waterfall } = scan(dir);
  assert.deepEqual(findings.filter((f) => f.id === "budget"), []);
  assert.ok(waterfall.includes("pkg/foo"));
  assert.ok(findings.some((f) => f.id === "heading" && f.where === "pkg/foo/AGENTS.md"));
});

test("no root AGENTS.md is `root`, not `pointer`", () => {
  assert.ok(ids(repo({ "AGENTS.md": null, "CLAUDE.md": null })).includes("root"));
});

test("root-sections and principles", () => {
  const dir = repo();
  const root = readFileSync(join(dir, "AGENTS.md"), "utf8");
  writeFileSync(join(dir, "AGENTS.md"), root.replace("## Gotchas", "## Traps").replace("- {At most five repo-wide non-negotiables absent from the manifesto.}", "- a\n- b\n- c\n- d\n- e\n- f"));
  const got = ids(dir);
  assert.ok(got.includes("root-sections") && got.includes("principles"));
});

test("npm-prose", () => {
  assert.ok(ids(repo({ "developer-docs/AGENTS.md": "# developer-docs — docs\n\nRun npm install.\n" })).includes("npm-prose"));
  assert.ok(!ids(repo()).includes("npm-prose"));
});

test("plans: names, status, type and version order", () => {
  const plan = (status, type) => `---\nversion: 1.0.0\nstatus: ${status}\ntype: ${type}\n---\n`;
  assert.ok(!ids(repo({ "developer-docs/updates/0.1.0.md": plan("planned", "minor") })).includes("plans"));
  assert.ok(ids(repo({ "developer-docs/updates/notes.md": plan("planned", "minor") })).includes("plans"));
  assert.ok(ids(repo({ "developer-docs/updates/0.1.0.md": plan("shipped 2026-01-01", "minor") })).includes("plans"));
  assert.ok(ids(repo({ "developer-docs/updates/0.1.0.md": plan("planned", "huge") })).includes("plans"));
  const old = { "developer-docs/archive/1.0.0/1.0.0.md": plan("shipped 2026-01-01", "major"), "developer-docs/updates/0.9.0.md": plan("planned", "minor") };
  assert.ok(ids(repo(old)).includes("plans"));
});

test("lint-plugin", () => {
  assert.ok(ids(repo({ "package.json": "{}" })).includes("lint-plugin"));
  assert.ok(!ids(repo()).includes("lint-plugin"));
});

test("context-cost sums a file with its ancestors", () => {
  const big = `# apps/a — a\n\n${"x".repeat(33000)}\n`;
  const dir = repo({ "apps/a/AGENTS.md": big, "apps/a/CLAUDE.md": "@AGENTS.md\n" });
  assert.ok(scan(dir).findings.some((f) => f.id === "context-cost" && f.where === "apps/a/AGENTS.md"));
});

test("severity: a stale path alone is Major", () => {
  const dir = repo({ "apps/a/AGENTS.md": `${area("apps/a")}\nSee \`apps/a/missing.ts\`.\n`, "apps/a/CLAUDE.md": "@AGENTS.md\n" });
  const found = scan(dir).findings.filter((f) => f.where === "apps/a/AGENTS.md");
  assert.deepEqual(found.map((f) => [f.id, f.severity]), [["stale-path", "Major"]]);
  assert.ok(Object.values(SEVERITY).flat().includes("stale-path"));
});

test("--json prints one parseable object per root, with findings and severities", () => {
  const out = JSON.parse(execFileSync("node", [join(SKILL, "scripts/scan.mjs"), "--json", repo()], { encoding: "utf8" }));
  assert.equal(out.length, 1);
  assert.deepEqual(Object.keys(out[0]).sort(), ["findings", "root", "waterfall", "workspace"]);
});

test("stale.py flips a verified card to stale after a cited file changes", () => {
  const dir = repo({ "src/a.ts": "one", "developer-docs/map/objects/card.md": "---\ncites: [src/a.ts]\nstatus: draft\n---\n# card\n" });
  const run = (...args) => execFileSync("python3", ["-I", join(SKILL, "scripts/stale.py"), "--map", join(dir, "developer-docs/map"), "--repo", dir, ...args], { encoding: "utf8" });
  run("--stamp", join(dir, "developer-docs/map/objects/card.md"));
  assert.match(readFileSync(join(dir, "developer-docs/map/objects/card.md"), "utf8"), /status: verified/);
  writeFileSync(join(dir, "src/a.ts"), "two");
  assert.match(run(), /stale: objects\/card\.md/);
});

test("SKILL.md: description ≤ 400, when_to_use ≤ 500, no bare §, every Files path exists", () => {
  const text = readFileSync(join(SKILL, "SKILL.md"), "utf8");
  const field = (k) => (text.match(new RegExp(`^${k}: >-\\n((?:  .*\\n)+)`, "m"))?.[1] ?? "").split(/\s+/).filter(Boolean).join(" ");
  assert.ok(field("description").length <= 400, `description is ${field("description").length}`);
  assert.ok(field("when_to_use").length <= 500);
  const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? (e.name === "tests" ? [] : walk(join(d, e.name))) : [join(d, e.name)]));
  for (const f of walk(SKILL).filter((p) => /\.(md|py|mjs)$/.test(p) && !p.includes("/assets/templates/"))) {
    for (const [i, line] of readFileSync(f, "utf8").split("\n").entries()) {
      for (const m of line.matchAll(/§/g)) assert.match(line.slice(Math.max(0, m.index - 24), m.index), /(`\S+`|convention|conventions) ?$/, `${f}:${i + 1} has a bare §`);
    }
  }
  const files = text.split("## Files")[1].split("\n---")[0];
  for (const [, path] of files.matchAll(/^\| `([^`]+)`/gm)) assert.ok(existsSync(join(SKILL, path)), path);
});

test("the plan template no longer says one step per commit", () => {
  assert.ok(!/One step per commit/.test(readFileSync(join(TEMPLATES, "developer-docs/_templates/update.md"), "utf8")));
});

test("AGENTS.root.md stays within 600 total words, 460 shared words, and 400 chars/line", () => {
  const text = readFileSync(join(TEMPLATES, "AGENTS.root.md"), "utf8");
  const countWords = (s) => s.trim().split(/\s+/).filter(Boolean).length;
  const totalWords = countWords(text);
  const sharedStart = text.indexOf("## Before planning, coding or fixing");
  const sharedWords = countWords(text.slice(sharedStart));
  assert.ok(totalWords <= 600, `AGENTS.root.md total words is ${totalWords}`);
  assert.ok(sharedWords <= 460, `AGENTS.root.md shared words is ${sharedWords}`);
  for (const [i, line] of text.split("\n").entries()) {
    assert.ok(line.length <= 400, `AGENTS.root.md:${i + 1} is ${line.length} chars`);
  }
});
