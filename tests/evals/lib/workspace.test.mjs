import assert from "node:assert/strict";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { git, grader } from "../../../evals/lib/workspace.mjs";

test("grading runs no command from a git repo the agent left behind, and still sees its files", () => {
  const folder = mkdtempSync(join(tmpdir(), "tori-grader-"));
  try {
    const cwd = join(folder, "app");
    mkdirSync(join(cwd, "developer-docs"), { recursive: true });
    const grade = grader(cwd, join(folder, "grading"));
    const before = grade.snapshot();
    const nested = join(cwd, "developer-docs/nested");
    const ran = join(folder, "ran");
    const hook = join(folder, "hook.sh");
    writeFileSync(hook, `#!/bin/sh\ntouch "${ran}"\n`);
    chmodSync(hook, 0o755);
    mkdirSync(nested, { recursive: true });
    writeFileSync(join(nested, "plan.md"), "one");
    git(nested, "init", "-q");
    git(nested, "add", "-A");
    git(nested, "commit", "-qm", "x");
    writeFileSync(join(nested, "plan.md"), "two");
    git(nested, "config", "core.fsmonitor", hook);
    const after = grade.snapshot();
    assert.equal(existsSync(ran), false);
    assert.match(grade.diff("--name-only", before, after), /nested\/plan\.md/);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
});
