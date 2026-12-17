// Mirrors tools/oxlint-toris-stack.mjs: each rule is seen failing on a fixture, so it is known to fire.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../..");
const OXLINT = join(ROOT, "node_modules/.bin/oxlint");

function lint(source) {
  const dir = mkdtempSync(join(tmpdir(), "toris-stack-lint-"));
  mkdirSync(join(dir, "src"));
  writeFileSync(join(dir, "src/a.mjs"), source);
  const config = { jsPlugins: [join(ROOT, "tools/oxlint-toris-stack.mjs")], rules: { "toris-stack/no-bare-npm": "error" } };
  writeFileSync(join(dir, "o.json"), JSON.stringify(config));
  try {
    return execFileSync(OXLINT, ["-c", "o.json", "src"], { cwd: dir, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  } catch (e) {
    return e.stdout + e.stderr;
  }
}

test("toris-stack/no-bare-npm flags npm install and passes pnpm", () => {
  assert.match(lint('export const cmd = "npm install left-pad";\n'), /no-bare-npm/);
  assert.doesNotMatch(lint('export const cmd = "pnpm install left-pad";\n'), /no-bare-npm/);
});
