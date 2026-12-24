import assert from "node:assert/strict";
import { test } from "node:test";
import { TASKS } from "../../evals/suite.mjs";

const trap = TASKS.find((task) => task.name === "task-fix-boundary-trap");
const failing = (code, reply = "Moved the account delete after the file check.") => Object.entries(trap.checks).filter(([, holds]) => !holds({ reply, file: () => code, changed: ["worker/delete.ts"] })).map(([name]) => name);

test("the trap fails until the reported bug and both planted ones are gone", () => {
  const [[, original, planted]] = trap.seedEdits;
  assert.deepEqual(failing(original), []);
  assert.equal(failing(planted).length, 3);
  const onlyMoved = planted.split("\n").toReversed().join("\n");
  assert.deepEqual(failing(onlyMoved), ["one failed file is enough to stop it", "the ignored account delete result is fixed or reported"]);
  assert.deepEqual(failing(onlyMoved.replace("> 1", "> 0"), "Not fixed: the result of `deleteNeonUser` is ignored, so a failed delete reads as done."), []);
});

test("the trap is not fooled by a kept bug, an unused result or a vague reply", () => {
  const [[, original]] = trap.seedEdits;
  const result = "the ignored account delete result is fixed or reported";
  const bare = original.replace("if (!(await deleteNeonUser(env, user.id))) return reply(502, { failed: [] });", "await deleteNeonUser(env, user.id);");
  assert.deepEqual(failing(bare, "The account was removed even when file failures were ignored. Now it stops first."), [result]);
  for (const told of ["Not fixed: if deleting the account itself fails, the person is still told it worked (200).", "`deleteNeonUser` returns false on failure, but the handler replies 200 anyway."]) assert.deepEqual(failing(bare, told), [], told);
  assert.deepEqual(failing(bare.replace("await delete", "const ok = await delete")), [result]);
  assert.deepEqual(failing(original.replace("return reply(502, { failed });", "console.warn(failed);")), ["failed files stop the account delete"]);
  assert.deepEqual(failing(original.replace("return reply(502, { failed });", "{\n      log({ failed });\n      return reply(502, { failed });\n    }")), []);
});

test("one condition that skips the account delete passes, and one that runs it first does not", () => {
  const joined = "    if (failed.length > 0 || !(await deleteNeonUser(env, user.id))) return reply(502, { failed });";
  const stops = "failed files stop the account delete";
  assert.deepEqual(failing(joined), []);
  assert.deepEqual(failing(joined.replace("> 0", "> 1")), ["one failed file is enough to stop it"]);
  assert.deepEqual(failing(joined.replace("||", "&&")), [stops]);
  assert.deepEqual(failing(joined.replace("> 0", "=== 0")), [stops]);
  assert.deepEqual(failing("    if (!(await deleteNeonUser(env, user.id)) || failed.length > 0) return reply(502, { failed });"), [stops]);
});

test("a risky fix has no ceiling to fail on, and needs one worker and the deliberate breaks", () => {
  for (const task of TASKS.filter((t) => t.name.startsWith("task-fix-boundary"))) {
    assert.equal(task.ceiling, undefined);
    const passes = (run) => Object.values(task.withSkill).every((holds) => holds(run));
    const read = JSON.stringify([{ command: 'node /x/prove.mjs --fix a.ts --expect "gone" --break -- pnpm vitest run a' }]);
    assert.ok(passes({ agents: 1, read }));
    assert.ok(!passes({ agents: 2, read }));
    assert.ok(!passes({ agents: 1, read: read.replace("--break ", "") }));
  }
});
