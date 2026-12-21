// Mirrors assets/templates/tools/oxlint-repo.mjs: each rule is seen failing on a fixture, so it is known to fire.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../../../../../..");
const OXLINT = join(ROOT, "node_modules/.bin/oxlint");
const PLUGIN = join(ROOT, "skills/tori-repo/assets/templates/tools/oxlint-repo.mjs");

function lint(source, rule) {
  const dir = mkdtempSync(join(tmpdir(), "repo-lint-"));
  mkdirSync(join(dir, "src"));
  writeFileSync(join(dir, "src/a.mjs"), source);
  writeFileSync(join(dir, "o.json"), JSON.stringify({ jsPlugins: [PLUGIN], rules: { [`repo/${rule}`]: "error" } }));
  try {
    return execFileSync(OXLINT, ["-c", "o.json", "src"], { cwd: dir, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  } catch (e) {
    return e.stdout + e.stderr;
  }
}

test("repo/shortcut-format flags a shortcut with no upgrade trigger and passes the full form", () => {
  assert.match(lint("// shortcut: no cache\nexport const a = 1;\n", "shortcut-format"), /shortcut-format/);
  assert.doesNotMatch(lint("// shortcut: no cache, add one at 1k rps\nexport const a = 1;\n", "shortcut-format"), /shortcut-format/);
  assert.doesNotMatch(lint("// a plain comment\nexport const a = 1;\n", "shortcut-format"), /shortcut-format/);
});
