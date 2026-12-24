import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { clock, folderName, newestTraces, saveCase, saveRun, verdict } from "../../../evals/lib/results.mjs";

const row = (failed = []) => ({ date: "2026-12-22", harness: "antigravity", model: "gemini-4", name: "x", arm: "skill", context: 1000, cost: 0, passed: 1, total: 1, failed });
const run = (when, extra) => {
  const at = clock(when);
  return { folder: folderName(at, "antigravity"), ...at, harness: "antigravity", label: "Antigravity", version: "1.6.2", commit: "abc", models: ["gemini-4"], stopped: "", worse: [], rows: [row()], ...extra };
};

test("a folder name holds the local date, time and harness", () => {
  assert.equal(run(new Date(2026, 0, 5, 9, 7, 3)).folder, "2026-01-05_09-07-03_antigravity");
});

test("the verdict tells an old failure from a new one", () => {
  assert.equal(verdict(run(new Date())), "clean");
  assert.equal(verdict(run(new Date(), { rows: [row(["slow"])] })), "1 failing, none new");
  assert.equal(verdict(run(new Date(), { worse: ["a", "b"] })), "2 regressions");
  assert.equal(verdict(run(new Date(), { stopped: "limit", worse: ["a"] })), "stopped early");
});

test("each run writes its summary, and the history lists every run newest first", () => {
  const root = mkdtempSync(join(tmpdir(), "tori-results-"));
  try {
    const older = run(new Date(2026, 0, 5, 9, 0, 0));
    const newer = run(new Date(2026, 1, 1, 9, 0, 0), { rows: [row(["it broke"])] });
    saveRun(root, older, {});
    saveRun(root, newer, {});
    const summary = readFileSync(join(root, newer.folder, "summary.md"), "utf8");
    assert.match(summary, /Date:\*\* 2026-02-01 09:00:00[\s\S]*Harness:\*\* Antigravity 1\.6\.2[\s\S]*it broke/);
    const history = readFileSync(join(root, "README.md"), "utf8");
    assert.ok(history.indexOf(newer.folder) < history.indexOf(older.folder) && history.includes(older.folder));
  } finally {
    rmSync(root, { recursive: true });
  }
});

test("the newest run with a task trace is found, past route-only runs", () => {
  const root = mkdtempSync(join(tmpdir(), "tori-results-"));
  assert.equal(newestTraces(root), null);
  const saved = (folder, name) => saveCase(join(root, folder, "cases", name), { out: '{"type":"result"}\n', reply: "", transcripts: {} });
  saved("2026-01-01_x", "opus.task-fix.skill");
  saved("2026-01-02_x", "opus.task-fix.skill");
  saved("2026-01-03_x", "opus.dev-bug.skill");
  mkdirSync(join(root, "2026-01-04_x"));
  assert.deepEqual(newestTraces(root), { folder: "2026-01-02_x", cases: [{ name: "opus.task-fix.skill", events: [{ type: "result" }] }] });
  rmSync(root, { recursive: true });
});
