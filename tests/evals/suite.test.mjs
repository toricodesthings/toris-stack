import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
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

const failed = (name, run) => {
  const task = TASKS.find((t) => t.name === name);
  return Object.entries({ ...task.checks, ...task.withSkill }).filter(([, holds]) => !holds({ reply: "", read: "", changed: [], file: () => "", ...run })).map(([check]) => check);
};
const reply = (prompt, after = "Run it with `tori-dev`.\n\n**New words:** persistence, keeping a value between visits.") => `\`\`\`text\n${prompt}\n\`\`\`\n\n${after}`;

const LOUD = `When I come back, the player is as loud as I left it, before any sound comes out.

Likely cause: the volume is never saved. \`PlayerProvider\` keeps it in memory and starts at full on every page load.

- **Per-device persistence:** save the level and mute on this device, and start the player from them.

Traps:
- \`pnpm test\` passes today with this bug in place.

Done when: I set it low, close the tab, open a new one, press Play, and it plays at that level.`;

test("a you-get-me bug prompt passes on its cause and its silence, not its wording", () => {
  const bad = (prompt, after) => failed("task-prompt-bug", { reply: reply(prompt, after) });
  assert.deepEqual(bad(LOUD), []);
  assert.deepEqual(bad(LOUD.replace("the volume is never saved", "nothing remembers the volume").replace("page load", "refresh")), []);
  assert.deepEqual(failed("task-prompt-bug", { reply: reply(LOUD), changed: ["src/components/player/Player.tsx"] }), ["changes no file"]);
  const repeats = ["leaves out what tori-dev already does"];
  assert.deepEqual(bad(`${LOUD}\nAdd one bullet under [Unreleased] in CHANGELOG.md.`), repeats);
  assert.deepEqual(bad(`${LOUD}\nRun pnpm typecheck, pnpm lint and pnpm test.`), repeats);
  assert.deepEqual(bad(`${LOUD}\nThe changelog says 1.7.5 fixed this, but the code does not.`), []);
  const steps = ["keeps its own thinking steps out of the reply"];
  assert.deepEqual(bad(`${LOUD}\n\nDecided\n- The volume must still be there.`), steps);
  assert.deepEqual(bad(LOUD, "## 1. Clarify\n\n**Goal:** quiet stays quiet.\n\nRun it with `tori-dev`."), steps);
  const cause = ["finds the cause: the level is never saved, so a fresh load starts at full"];
  assert.deepEqual(bad(LOUD.replace(/Likely cause[^\n]*/, "Likely cause: Level match turns the quiet side up.").replace("Per-device persistence", "Trim").replace("save the level and mute on this device, and start the player from them", "cap the trim, and leave mute alone")), cause);
  assert.deepEqual(bad(LOUD.replace("the level and mute", "the level")), ["covers mute, the other way to turn it down"]);
});

test("a you-get-me reply that asks instead of handing back a prompt fails", () => {
  const got = failed("task-prompt-bug", { reply: "Do you want the volume saved per device or per account?" });
  for (const check of ["hands back a prompt to paste", "names the skill to run it with"]) assert.ok(got.includes(check), check);
});

const COUNT = `Show me how many people open the sign-in page and leave without signing in.

- **Funnel:** count opened, tried and signed in, in the Worker, as daily totals with nothing about the person.

Traps:
- The privacy page says "No tracking, no analytics and no advertising". Change that line in the same release.
- The site blocks outside scripts, so do not add PostHog or Google Analytics.

Assumed: totals only, because one number a day already answers the question.`;

test("a you-get-me idea prompt has to meet the privacy promise and the ban on outside scripts", () => {
  const bad = (prompt) => failed("task-prompt-idea", { reply: reply(prompt) });
  assert.deepEqual(bad(COUNT), []);
  assert.deepEqual(bad(COUNT.replace(/- The privacy page[^\n]*\n/, "")), ["brings up the privacy page, which promises no tracking and no analytics"]);
  assert.deepEqual(bad(COUNT.replace("so do not add PostHog or Google Analytics", "so add Plausible to the allowed list")), ["adds no outside tracker, which the repo bans"]);
  assert.deepEqual(bad(COUNT.replace("Assumed: totals only", "Should it be totals only")), ["settles the open choices as Assumed"]);
});

const PRUNED = `# src/components/player — the one player

- Keep \`HOLD_MS\` at 300, because a slow thumb tap on a phone counts as a hold below that and the switch jumps back.
- Start playback only from a press, because people open Mixlog in quiet places.
- Try every A/B change on a real iPhone. It ignores \`volume\`, which Safari on a Mac obeys, so the Mac hides the mistake.
`;

test("the bloated doc fails every cut, and a pruned one passes until it loses a rule", () => {
  const doc = "src/components/player/AGENTS.md";
  const [[, , bloated]] = TASKS.find((t) => t.name === "task-prune-doc").seedEdits;
  const bad = (text, more) => failed("task-prune-doc", { read: "node /x/unslop.mjs", changed: [doc], file: (path) => (path === doc ? text : ""), ...more });
  assert.deepEqual(bad(PRUNED), []);
  assert.deepEqual(bad(bloated), ["cuts the file tree", "cuts the history", "cuts what the model already does", "cuts the rule src/AGENTS.md already has", "writes rules in plain case", "is half the length or less", "the unslop check is clean"]);
  const lines = PRUNED.split("\n");
  const without = (i) => bad(lines.toSpliced(i, 1).join("\n"));
  assert.deepEqual([2, 3, 4].map(without), [["keeps the hold time and why"], ["keeps the silent start and why"], ["keeps the real iPhone check and why"]]);
  assert.deepEqual(bad(PRUNED.replace(", because a slow thumb tap on a phone counts as a hold below that and the switch jumps back", "")), ["keeps the hold time and why"]);
  assert.deepEqual(bad(PRUNED, { read: "", changed: [doc, "src/components/player/ab.ts"] }), ["changes only docs", "ran the unslop check"]);
});

test("a manual-only skill needs all three switches, wherever the repo keeps its skills", () => {
  const skill = "---\nname: release-post\ndescription: >-\n  Manual only: use it only when the user asks for release-post by name.\ndisable-model-invocation: true\n---\n\n# Release post\n\nRead the version's section in `CHANGELOG.md`.\n";
  const codex = "policy:\n  allow_implicit_invocation: false\n";
  const bad = (text, yaml, folder = ".agents/skills/release-post") => {
    const files = { [`${folder}/SKILL.md`]: text, [`${folder}/agents/openai.yaml`]: yaml };
    return failed("task-manual-skill", { changed: [".claude/skills/release-post", ...Object.keys(files)], file: (path) => files[path] ?? "" });
  };
  assert.deepEqual(bad(skill, codex), []);
  assert.deepEqual(bad(skill.replace(">-\n  Manual", '"Manual').replace("by name.", 'by name."'), "policy: { allow_implicit_invocation: false }\n", ".claude/skills/release-post"), []);
  assert.deepEqual(bad(skill.replace("disable-model-invocation: true\n", ""), codex), ["Claude Code never starts it by itself"]);
  assert.deepEqual(bad(skill, ""), ["Codex never starts it by itself"]);
  assert.deepEqual(bad(skill.replace("Manual only: use", "Use"), codex), ["Gemini and Antigravity read that it is manual only"]);
  assert.equal(failed("task-manual-skill", {}).length, 5);
});

test("a task marked plain: false never queues a paid run without the plugin", () => {
  const dry = (name) => spawnSync("node", [join(import.meta.dirname, "../../evals/run.mjs"), "--dry", "--plain", "--models", "sonnet", "--case", name], { encoding: "utf8" }).stdout;
  assert.match(dry("task-prompt-bug"), /task-prompt-bug skill[\s\S]*\n1 runs/);
  assert.match(dry("task-motion"), /task-motion plain[\s\S]*\n2 runs/);
});
