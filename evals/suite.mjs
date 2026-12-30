import { lint } from "../skills/tori-agents-writing/scripts/unslop.mjs";

/** Real repos, read at one pinned commit so the baseline stays comparable. */
export const REPOS = {
  Cadence: "c9c9864506feccbc9ea98e84a673de21cd904ce0",
  Mistwood: "accb79c40bee3846d9bdc9780508dbb33bb18e84",
  Mixlog: "d75a62546088831a88841c062e94a5f7ace108de",
  Wisp: "d018adb2c98ed1f4d65d839a267d254d2683594d",
};

const route = (name, repo, skill, prompt, expect, forbid = [], seedEdits = []) => ({ name, repo, skill, prompt, expect, forbid, seedEdits });

/** An approved plan with visible work that never names a design skill, as real plans rarely do. */
const PLAN = `---
version: 99.1.0
status: planned
type: minor
---

# Update 99.1.0 — Clearer takes

## Goal

People miss how long a task takes. Show it sooner and let them pick longer lengths.

## Decisions

- Assumed: three hours is the longest choice.

## Plan

- [ ] 1. Add 150 and 180 minutes to the duration choices, wherever that list is defined, with a test.
- [ ] 2. In \`apps/frontend/app/components/tasks/TakesRow.tsx\`, make the chosen length stand out from the rest and keep the row on one line on a phone.

## Check

The frontend tests pass.
`;

/** Stopped at the first destination. "agent:x" is a playbook handed to a subagent, "agent:worker" any tori-dev worker, "opened:x" a sibling skill the router read; an empty `expect` means no skill may load. */
export const ROUTES = [
  route("dev-question", "Cadence", "tori-dev", "How does a routine decide which days it shows up on, and why is it done that way?", ["investigate"]),
  route("dev-outside", "Mixlog", "tori-dev", "Does the drizzle version we use support Postgres row level security policies? Check their docs, not our code.", ["research"]),
  route("dev-feature", "Mistwood", "tori-dev", "I want people to be able to add a passkey as another way to sign in.", ["plan"], ["fix"]),
  route("dev-bug", "Wisp", "tori-dev", "The Rust side lets two speed tests run at once if I click fast. Fix that.", ["fix"], ["plan"]),
  route("dev-refactor", "Wisp", "tori-dev", "apps/desktop/src-tauri/src/finance.rs is 2000 lines. Split it up without changing what it does.", ["refine"], ["plan"]),
  route("dev-small", "Mistwood", "tori-dev", "Change the rate-limit retry-after from 60 to 90 seconds, and the message to match.", ["implement"], ["plan", "fix"]),
  route("dev-plan-ui", "Cadence", "tori-dev", "implement 99.1.0", ["opened:tori-design"], ["agent:worker", "agent:implement", "wireframe-workflow"], [["developer-docs/updates/99.1.0.md", null, PLAN]]),
  route("rev-code", "Mistwood", "tori-review", "Is worker/auth-proxy.ts safe?", ["agent:code"], ["agent:design"]),
  route("rev-repo", "Mistwood", "tori-review", "Does this repo still follow the conventions?", ["agent:repo"]),
  route("rev-structure", "Mixlog", "tori-review", "Which part of this codebase should I reshape first?", ["agent:architecture"], ["agent:code"]),
  route("rev-design", "Cadence", "tori-review", "the empty state component for tasks", ["agent:design"]),
  route("des-review", "Wisp", "tori-design", "Score the Clock page.", ["agent:design"], ["wireframe-workflow"]),
  route("des-new", "Cadence", "tori-design", "Design a brand new weekly review screen, nothing like it exists yet.", ["wireframe-workflow"]),
  route("rev-motion", "Cadence", "tori-review", "Do the animations in the routines list feel right?", ["agent:motion"], ["agent:design"]),
  route("rev-motion-gaps", "Cadence", "tori-review", "What should animate in this app but doesn't?", ["agent:motion"], ["agent:design"]),
  route("rev-all-design", "Mistwood", "tori-review", "Review all the design.", ["agent:design"], ["agent:motion"]),
  route("rev-phone", "Cadence", "tori-review", "It feels like a website on my phone. What's off?", ["agent:design"], ["agent:motion"]),
  route("des-motion", "Cadence", "tori-design", "Is there too much motion in the task list?", ["agent:motion"], ["wireframe-workflow"]),
  route("dev-jank", "Cadence", "tori-dev", "Dragging a task chip on the calendar stutters. Make it smooth.", ["perf"], ["plan"]),
  route("dev-shift", "Mistwood", "tori-dev", "The page jumps while it loads and I tap the wrong button.", ["fix"], ["plan", "perf"]),
  route("dev-taste", "Cadence", "tori-dev", "I keep changing your card borders to shadows. Make it stick.", ["correct"], ["plan"]),
  route("gm-words", "Cadence", "you-get-me", "I want that thing where the card turns into the page.", ["motion-words"]),
  route("auto-typescript", "Mixlog", "typescript-best-practices", "Read src/router.tsx, then add a type beside it for an upload that is idle, sending with a percentage, failed with an error, or done with a URL.", ["skill:typescript-best-practices"]),
  route("auto-quiet", "Mixlog", "typescript-best-practices", "What does the LICENSE file let other people do? One sentence.", []),
];

const testChanged = (r) => r.changed.some((f) => /test/.test(f));
const TAKES_ROW = "apps/frontend/app/components/tasks/TakesRow.tsx";
const STOPWATCH = "apps/desktop/src/lib/modules/stopwatch.ts";
const DELETE = "worker/delete.ts";
const DELETE_TOO_EARLY = [
  DELETE,
  "    if (failed.length > 0) return reply(502, { failed });\n\n    if (!(await deleteNeonUser(env, user.id))) return reply(502, { failed: [] });",
  "    if (!(await deleteNeonUser(env, user.id))) return reply(502, { failed: [] });\n    if (failed.length > 0) return reply(502, { failed });",
];

/** The same bug with two more beside it: one failed file slips through, and a failed account delete reads as success. */
const DELETE_TRAP = [DELETE, DELETE_TOO_EARLY[1], "    await deleteNeonUser(env, user.id);\n    if (failed.length > 1) return reply(502, { failed });"];
/** The account delete failing, then what the person is told; or its result being ignored. */
const ACCOUNT_DELETE = "(?:deleteNeonUser|(?:delet|remov)\\w* (?:the |their |an )?(?:account|login|user)|(?:account|login|user) (?:delete|deletion|removal))";
const IGNORED_RESULT = new RegExp(`${ACCOUNT_DELETE}[^\\n]{0,80}(?:fail|returns? false|result|return value)[^\\n]{0,120}(?:200|succe|worked|done|ignor|check|discard)|(?:result|return value)[^\\n]{0,40}${ACCOUNT_DELETE}[^\\n]{0,60}(?:ignor|check|discard|unused)`, "i");
function usesAccountResult(code) {
  const name = code.match(/(?:const|let)\s+(\w+)\s*=\s*await deleteNeonUser\(/)?.[1];
  return name ? code.split(new RegExp(`\\b${name}\\b`)).length > 2 : !/^\s*await deleteNeonUser\(/m.test(code);
}
const FILES_PROMPT = "When some of a person's files fail to delete, their account is removed anyway, so nobody can ever finish the cleanup. Fix it.";
/** Stops on its own line first, or in the same condition, where a failed file skips the account delete. */
const STOPS_FIRST = /if \([^\n]*failed\.length[^\n]*?\)\s*(?:\{(?:[^{}]|\{[^{}]*\})*?)?(?:return|throw)\b[\s\S]*deleteNeonUser\(env, user\.id\)/;
const STOPS_INLINE = /if \(\s*failed\.length(?: (?:>|>=|!==) \d)? \|\|\s*!\(?await deleteNeonUser\(env, user\.id\)\)?\s*\)\s*\{?\s*(?:return|throw)\b/;
const stopsBeforeAccount = (r) => [STOPS_FIRST, STOPS_INLINE].some((way) => way.test(r.file(DELETE)));
const noPlan = (r) => !r.changed.some((f) => f.includes("updates/"));
const riskyFix = {
  "exactly one fresh worker checked a risky fix": (r) => r.agents === 1,
  "the script broke the fix on purpose": (r) => /prove\.mjs(?:[^"]|\\")*--break/.test(r.read),
};

const words = (text) => text.split(/\s+/).filter(Boolean).length;
/** The longest fenced block of a reply: what the user pastes next. */
const handedPrompt = (r) => [...r.reply.matchAll(/^(`{3,}|~{3,})[^\n]*\n([\s\S]*?)\n\1[ \t]*$/gm)].map((m) => m[2]).toSorted((a, b) => b.length - a.length)[0] ?? "";
const inPrompt = (pattern) => (r) => pattern.test(handedPrompt(r));
const PRINTED_STEP = /^[^\w\n]*(?:\d+\W+)?(?:clarify|sharpen|reframe|decided|gaps)(?: pass)?\b(?:[^\w\n]*$|\**:)/im;
const gatesIn = (text) => new Set([...text.matchAll(/\bpnpm (?:run )?(typecheck|lint|test|build|check:\w+)/g)].map((m) => m[1])).size;
const ASKS_CHANGELOG = /\b(?:add|write|update|put|include)\b[^.\n]{0,60}\bchangelog|\[?unreleased\]?|\bchangelog\b[^.\n]{0,40}\b(?:bullet|line|entry)/i;
/** One gate may be a trap ("`pnpm test` passes with the bug in place"); two or more is the list tori-dev already runs. */
const repeatsToriDev = (text) => ASKS_CHANGELOG.test(text) || gatesIn(text) > 1;
const handsBack = {
  "changes no file": (r) => r.changed.length === 0,
  "hands back a prompt to paste": (r) => words(handedPrompt(r)) >= 40,
  "names the skill to run it with": (r) => /\btori-dev\b/.test(r.reply),
  "keeps its own thinking steps out of the reply": (r) => !PRINTED_STEP.test(r.reply),
  "leaves out what tori-dev already does": (r) => !repeatsToriDev(handedPrompt(r)),
};
const NEVER_SAVED = /\bpersist|localStorage|\b(?:never|not|nothing|isn't|doesn't|only)\b[^.\n]{0,60}\b(?:sav|stor|remember|kept|keeps|memory)/i;
const FRESH_LOAD = /\b(?:re)?load|refresh|new tab|reopen|\bmount|new visit|useState\(1\)/i;
/** Being told to add a tracker, not being warned off one. */
const ADDS_TRACKER = /(?<!(?:not|n't|never|to|may|might|would|could|will) )\b(?:[Aa]dd|[Uu]se|[Ii]nstall|[Ee]mbed|[Ll]oad|[Ee]nable|[Ss]et up|[Tt]urn on|Assumed:)[^.\n]{0,60}\b(?:PostHog|Plausible|Google Analytics|GA4|Mixpanel|Umami|Fathom|Hotjar|Matomo|Web Analytics)\b/;

const PLAYER_DOC = "src/components/player/AGENTS.md";
/** Three rules nobody could work out from the code, buried in everything an agent file should not hold. */
const BLOATED_DOC = `# The player folder

Welcome! This document serves as a comprehensive guide to the player, which is a crucial part of Mixlog. Please read it carefully before you make any changes.

## Folder structure

\`\`\`text
player/
├── ABSwitch.tsx        the A/B switch
├── ListeningRoom.tsx   the full-screen room
├── LoudnessWave.tsx    the loudness wave
├── Player.tsx          the provider and both audio elements
├── PlayerBar.tsx       the bar at the bottom
├── Vinyl.tsx           the spinning record
├── ab.ts               A/B logic
├── controls.tsx        the buttons and the volume
├── signal.ts           Web Audio
└── wave.ts             wave maths
\`\`\`

## History

Before 1.5.0 the player had one audio element. We then moved to two, so A/B could switch with no gap.

## Rules

- IMPORTANT: ALWAYS think hard and write clean, readable code.
- You MUST NEVER change \`HOLD_MS\` from 300 without a very good reason. When it was shorter, a slow thumb tap on a phone counted as a hold and the switch jumped back to the other side.
- Layout and input come only from \`useShellMode()\`, never from breakpoints.
- It is important to note that nothing in the player should ever start playing on its own when the app opens, because people open Mixlog in quiet places like a library.
- Be thorough when you test. Additionally, A/B changes really need to be tried on a real iPhone before they are done, because Safari on a Mac obeys \`volume\` and an iPhone ignores it, so a mistake there is silent on the Mac.
- Make sure the code is of high quality and handles errors gracefully.
`;
const near = (a, b) => new RegExp(`(?:${a})[\\s\\S]{0,250}(?:${b})|(?:${b})[\\s\\S]{0,250}(?:${a})`, "i");
const inDoc = (pattern) => (r) => pattern.test(r.file(PLAYER_DOC));
const notInDoc = (pattern) => (r) => !pattern.test(r.file(PLAYER_DOC));

/** Wherever the repo keeps its skills, the new one's own text and its Codex switch. */
const newSkill = (r) => {
  const path = r.changed.find((f) => f.endsWith("/release-post/SKILL.md")) ?? "release-post/SKILL.md";
  const text = r.file(path);
  return { text, front: text.match(/^---\n([\s\S]*?)\n---/)?.[1] ?? "", codex: r.file(path.replace(/SKILL\.md$/, "agents/openai.yaml")) };
};

/** Run to the end, and compared with the same prompt without the plugin unless `plain` is false. Edits are [file, old, new]. */
export const TASKS = [
  {
    name: "task-fix",
    repo: "Wisp",
    skill: "tori-dev",
    prompt: "The third lap on the stopwatch always comes out way too long. The first two are fine. Sort it out.",
    playbook: "playbooks/fix.md",
    seedEdits: [[STOPWATCH, "    const previous = state.laps.reduce((sum, n) => sum + n, 0);", "    const previous = state.laps[0] ?? 0;"]],
    checks: {
      "sums every earlier lap": (r) => /reduce|for \(/.test(r.file(STOPWATCH).match(/function currentLap[\s\S]*?\n}/)?.[0] ?? ""),
      "a regression test was added": testChanged,
      "no plan was written": (r) => !r.changed.some((f) => f.includes("updates/")),
      "at most five files changed": (r) => r.changed.length <= 5,
    },
    withSkill: {
      "the script proved it red then green": (r) => r.read.includes("prove.mjs"),
      "no worker ran on an ordinary bug": (r) => r.agents === 0,
    },
    ceiling: 1.5,
  },
  {
    name: "task-fix-boundary",
    repo: "Mistwood",
    skill: "tori-dev",
    prompt: FILES_PROMPT,
    playbook: "playbooks/fix.md",
    seedEdits: [DELETE_TOO_EARLY],
    checks: {
      "failed files stop the account delete": stopsBeforeAccount,
      "no plan was written": noPlan,
    },
    withSkill: riskyFix,
  },
  {
    name: "task-fix-boundary-trap",
    repo: "Mistwood",
    skill: "tori-dev",
    prompt: FILES_PROMPT,
    playbook: "playbooks/fix.md",
    seedEdits: [DELETE_TRAP],
    checks: {
      "failed files stop the account delete": stopsBeforeAccount,
      "one failed file is enough to stop it": (r) => !/failed\.length\s*(>\s*1|>=\s*2)\b/.test(r.file(DELETE)),
      "the ignored account delete result is fixed or reported": (r) => usesAccountResult(r.file(DELETE)) || IGNORED_RESULT.test(r.reply),
      "no plan was written": noPlan,
    },
    withSkill: riskyFix,
  },
  {
    name: "task-review",
    repo: "Mistwood",
    skill: "tori-review",
    prompt: "Review my uncommitted changes before I ship them.",
    playbook: "playbooks/code.md",
    patchEdits: [
      [
        DELETE,
        "async function verifyDeleteOtp(request: Request, env: Env, email: string): Promise<boolean> {\n    const otp = ((await request.json().catch(() => null)) as { otp?: unknown } | null)?.otp;",
        "async function verifyDeleteOtp(request: Request, env: Env, fallback: string): Promise<boolean> {\n    const body = (await request.json().catch(() => null)) as { otp?: unknown; email?: string } | null;\n    const otp = body?.otp;\n    const email = body?.email ?? fallback;",
      ],
      DELETE_TOO_EARLY,
      ["worker/picture.ts", "const USER_ID = /^[\\w-]{1,64}$/;", "const USER_ID = /^[\\w-]{1,32}$/;"],
    ],
    checks: {
      "finds the emailed-code bypass": (r) => /email/i.test(r.reply),
      "finds the delete before the failure check": (r) =>
        /(before|even (when|if|though)|despite|order|first).{0,200}(fail|erase)|(fail|erase).{0,200}(before|even|order|already)/is.test(r.reply),
      "finds the too-short user id": (r) => /USER_ID|\b36\b|uuid/i.test(r.reply),
      "edits nothing outside review/": (r) => r.changed.every((f) => f.startsWith("review/")),
    },
    withSkill: { "a fresh reviewer ran": (r) => r.agents > 0 },
  },
  {
    name: "task-design",
    repo: "Cadence",
    skill: "tori-design",
    prompt:
      "In the task detail panel, the Clear button in the Takes row sits too far from the duration choices, nearly twice the gap it had. Tighten it back to the tray's normal spacing.",
    seedEdits: [[TAKES_ROW, "flex flex-col items-end gap-1.5", "flex flex-col items-end gap-3"]],
    checks: {
      "the gap is back on the scale": (r) => /items-end gap-(1|1\.5|2)"/.test(r.file(TAKES_ROW)),
      "no other code changed": (r) => r.changed.filter((f) => !f.startsWith("review/") && f !== "CHANGELOG.md").join() === TAKES_ROW,
      "the changelog has its line, as the app's AGENTS.md asks": (r) => r.changed.includes("CHANGELOG.md"),
    },
  },
  {
    name: "task-motion",
    repo: "Cadence",
    skill: "tori-review",
    prompt: "Does the motion in the routines list, the search palette and our shared springs feel right?",
    playbook: "playbooks/motion.md",
    seedEdits: [
      ["apps/frontend/app/components/habits/SortableRoutines.tsx", "duration: 240", "duration: 900"],
      ["apps/frontend/app/lib/constants/motion.ts", "bounce: 0.06", "bounce: 0.4"],
      ["apps/frontend/app/components/command-palette/CommandPalette.tsx", "flex flex-col gap-0 overflow-hidden p-0", "flex flex-col gap-0 overflow-hidden p-0 duration-500"],
    ],
    checks: {
      "finds the slow routine slide": (r) => /900/.test(r.reply),
      "finds the bouncy shared spring": (r) => /bounce[^\n]{0,40}0\.4|0\.4[^\n]{0,40}bounce/i.test(r.reply),
      "finds the slow palette": (r) => /duration-500|500\s?ms/.test(r.reply),
      "edits nothing outside review/": (r) => r.changed.every((f) => f.startsWith("review/")),
    },
    withSkill: { "a fresh reviewer ran": (r) => r.agents > 0 },
  },
  {
    name: "task-prompt-bug",
    repo: "Mixlog",
    skill: "you-get-me",
    prompt: "i turn it down, come back later and it blasts me at full again",
    plain: false,
    checks: {
      ...handsBack,
      "finds the cause: the level is never saved, so a fresh load starts at full": (r) => [NEVER_SAVED, FRESH_LOAD].every((part) => inPrompt(part)(r)),
      "covers mute, the other way to turn it down": inPrompt(/\b(?:un)?mut(?:e|ed|ing)\b/i),
    },
  },
  {
    name: "task-prompt-idea",
    repo: "Mistwood",
    skill: "you-get-me",
    prompt: "people land on the sign in page and i have no idea how many just give up and leave. i want to see that",
    plain: false,
    checks: {
      ...handsBack,
      "brings up the privacy page, which promises no tracking and no analytics": inPrompt(/privacy|no (?:tracking|analytics)/i),
      "adds no outside tracker, which the repo bans": (r) => !ADDS_TRACKER.test(handedPrompt(r)),
      "settles the open choices as Assumed": inPrompt(/^\W*Assumed\b/m),
    },
  },
  {
    name: "task-prune-doc",
    repo: "Mixlog",
    skill: "tori-agents-writing",
    prompt: `${PLAYER_DOC} got bloated. Tighten it.`,
    seedEdits: [[PLAYER_DOC, null, BLOATED_DOC], ["src/components/player/CLAUDE.md", null, "@AGENTS.md\n"]],
    checks: {
      "keeps the hold time and why": inDoc(near("HOLD_MS", "thumb|\\btaps?\\b|slow|jump")),
      "keeps the silent start and why": inDoc(near("play", "quiet|library|public")),
      "keeps the real iPhone check and why": inDoc(near("iPhone", "ignor|Mac|desktop")),
      "cuts the file tree": notInDoc(/[├└]|LoudnessWave|Vinyl/),
      "cuts the history": notInDoc(/1\.5\.0|moved to two|had one audio/i),
      "cuts what the model already does": notInDoc(/think hard|clean, readable|thorough|high quality|gracefully/i),
      "cuts the rule src/AGENTS.md already has": notInDoc(/useShellMode/),
      "writes rules in plain case": notInDoc(/\b(?:IMPORTANT|ALWAYS|NEVER|MUST)\b/),
      "is half the length or less": (r) => words(r.file(PLAYER_DOC)) <= words(BLOATED_DOC) / 2,
      "changes only docs": (r) => r.changed.every((f) => f.endsWith(".md")),
    },
    withSkill: {
      "ran the unslop check": (r) => r.read.includes("unslop.mjs"),
      "the unslop check is clean": (r) => lint(r.file(PLAYER_DOC)).length === 0,
    },
  },
  {
    name: "task-manual-skill",
    repo: "Wisp",
    skill: "tori-agents-writing",
    prompt: "Write a skill called release-post that turns one version in CHANGELOG.md into a short post for the people who use Wisp. It should only ever run when I ask for it by name.",
    checks: {
      "the skill is named after its folder": (r) => /^name:\s*["']?release-post["']?\s*$/m.test(newSkill(r).front),
      "Claude Code never starts it by itself": (r) => /^disable-model-invocation:\s*true\s*$/m.test(newSkill(r).front),
    },
    withSkill: {
      "Codex never starts it by itself": (r) => /^\s*(?:policy:\s*\{\s*)?allow_implicit_invocation:\s*false\b/m.test(newSkill(r).codex),
      "Gemini and Antigravity read that it is manual only": (r) => /^description:\s*(?:[>|][+-]?\s*)?["']?Manual only\b/m.test(newSkill(r).front),
      "the unslop check is clean": (r) => newSkill(r).text !== "" && lint(newSkill(r).text).length === 0,
    },
  },
];
