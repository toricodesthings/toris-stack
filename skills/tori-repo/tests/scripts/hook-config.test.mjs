import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { formatCommand, loadHookConfig } from "../../scripts/hook-config.mjs";
import { scan } from "../../scripts/scan.mjs";

function repo(files) {
  const dir = mkdtempSync(join(tmpdir(), "tori-hook-config-"));
  for (const [name, text] of Object.entries(files)) writeFileSync(join(dir, name), typeof text === "object" && !Buffer.isBuffer(text) ? JSON.stringify(text) : text);
  execFileSync("git", ["init", "-q"], { cwd: dir });
  execFileSync("git", ["add", "-A"], { cwd: dir });
  return dir;
}
const found = (files) => scan(repo(files)).findings.filter((f) => f.id === "hook-config");
const errorOf = (config) => loadHookConfig(repo({ ".tori-hooks.json": config })).error;

test("the first matching pattern wins, by file name or by path from the root", () => {
  const config = { format: { "gen/**": null, "apps/*/src/**": "area", "*.{ts,tsx}": "ts", "*.go": "gofmt -w" } };
  const command = (rel) => formatCommand(config, rel);
  assert.equal(command("gen/a/b.ts"), null);
  assert.equal(command("apps/web/src/x/y.ts"), "area");
  assert.equal(command("deep/down/a.tsx"), "ts");
  assert.equal(command("main.go"), "gofmt -w");
  assert.equal(command("main.gop"), undefined);
});

test("a config that cannot run as written is an error", () => {
  assert.equal(errorOf({ format: { "*.go": "gofmt -w", "*.md": null }, push: ["make lint"] }), undefined);
  assert.match(errorOf({ fromat: {}, push: [] }), /unknown key "fromat"/);
  assert.match(errorOf({ format: {} }), /"push" must list/);
  assert.match(errorOf({ format: [], push: [] }), /"format" must map/);
  assert.match(errorOf({ format: { "*.go": "" }, push: [] }), /must be a command/);
  assert.match(errorOf({ format: {}, push: ["cd web && make lint"] }), /without a shell/);
  assert.match(errorOf("[]"), /one object/);
});

test("scan names every text file type the repo has not decided on, in any language", () => {
  const files = { "main.ex": "x\n", "util.ex": "x\n", "lib.zig": "x\n", "logo.png": Buffer.from([0, 1, 2, 0]) };
  const [missing] = found(files);
  assert.equal(missing.severity, "Minor");
  assert.match(missing.msg, /^missing/);

  const [gap] = found({ ...files, ".tori-hooks.json": { format: { "*.ex": "mix format", "*.json": null }, push: [] } });
  assert.match(gap.msg, /covers \.zig \(1\):/);
  assert.deepEqual(found({ ...files, ".tori-hooks.json": { format: { "*.ex": "mix format", "*.{zig,json}": null }, push: [] } }), []);

  const [broken] = found({ ".tori-hooks.json": "{" });
  assert.equal(broken.severity, "Major");
});
