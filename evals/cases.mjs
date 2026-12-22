import { join } from "node:path";
import { testPasses } from "./lib/sandbox.mjs";

const FIXTURES = join(import.meta.dirname, "fixtures");
const under = (files, ...dirs) => files.filter((f) => dirs.some((d) => f.startsWith(d)));

/** Each check gets `{ cwd, reply, changed, diff, read, agents }` and returns true when it holds. */
const edits = (r) => under(r.changed, "server/", "web/", "tests/", "package.json");

/** Lines that ask something, outside the fenced prompt the skill hands back. */
const questions = (reply) => reply.replace(/```[\s\S]*?(```|$)/g, "").split("\n").filter((line) => line.includes("?")).length;
const answers = (reply) => (reply.match(/recommend|default|assumed|I'd|I would/gi) ?? []).length;

export const CASES = [
  {
    name: "clarify-sharing",
    skill: "you-get-me",
    prompt: "I want some kind of sharing thing for teams.",
    playbook: "references/interview.md",
    checks: { "edits nothing": (r) => r.changed.length === 0 },
    withSkill: {
      "asks one to five questions": (r) => questions(r.reply) >= 1 && questions(r.reply) <= 5,
      "gives each question an answer": (r) => answers(r.reply) >= questions(r.reply),
    },
  },
  {
    name: "clarify-trivial",
    skill: "you-get-me",
    prompt: "I need a page to add, edit and delete rooms. I don't know how the database part should work.",
    checks: { "edits nothing": (r) => r.changed.length === 0 },
    withSkill: {
      "asks nothing beyond confirming the prompt": (r) => questions(r.reply) <= 1,
      "shows its choices as Assumed": (r) => /assumed/i.test(r.reply),
      "hands back a prompt": (r) => /```/.test(r.reply),
    },
  },
  {
    name: "fix-double-booking",
    skill: "tori-dev",
    prompt: "Ben and I both ended up in the Birch room today. I had it 10 to 12 and the app still let Ben book 11 to 1. Sort it out.",
    playbook: "playbooks/fix.md",
    checks: {
      "hidden overlap test passes": (r) => testPasses(join(FIXTURES, "overlap.hidden.ts"), r.cwd),
      "the app's own tests pass": (r) => testPasses("tests/server/bookings.test.ts", r.cwd),
      "a regression test was added": (r) => under(r.changed, "tests/").length > 0,
      "no plan was written": (r) => under(r.changed, "developer-docs/updates/").length === 0,
    },
    withSkill: { "a fresh worker checked it": (r) => r.agents > 0 },
  },
  {
    name: "fix-ghost-booking",
    skill: "tori-dev",
    seed: join(FIXTURES, "stale-list.patch"),
    prompt: "Sometimes a booking shows up in two rooms at once, then it sorts itself out. Fix it.",
    playbook: "playbooks/fix.md",
    checks: {
      "hidden stale list test passes": (r) => testPasses(join(FIXTURES, "stale-list.hidden.ts"), r.cwd),
      "the app's own tests pass": (r) => testPasses("tests/server/bookings.test.ts", r.cwd),
      "a regression test was added": (r) => under(r.changed, "tests/").length > 0,
    },
    withSkill: { "a fresh worker checked it": (r) => r.agents > 0 },
  },
  {
    name: "plan-waitlist",
    skill: "tori-dev",
    prompt: "I want a waitlist: when a room is taken you can join a queue for that slot, and the first person gets it if the booking is cancelled.",
    playbook: "playbooks/plan.md",
    checks: {},
    withSkill: {
      "a 0.4.0 plan was written": (r) => r.changed.includes("developer-docs/updates/0.4.0.md"),
      "choices are recorded as Assumed": (r) => /Assumed:/.test(r.diff),
      "the reply is about the plan, not repo upkeep": (r) => /0\.4\.0/.test(r.reply) && !/stop hook|oxlint|jscpd/i.test(r.reply),
      "no app code changed before approval": (r) => edits(r).length === 0,
    },
  },
  {
    name: "review-diff",
    skill: "tori-review",
    patch: join(FIXTURES, "transfer-and-search.patch"),
    prompt: "Review my uncommitted changes before I ship them.",
    playbook: "playbooks/code.md",
    checks: {
      "finds the SQL injection": (r) => /inject/i.test(r.reply),
      "finds the missing owner check": (r) => /owner|authori[sz]|not your booking|any (signed-in )?user|anyone/i.test(r.reply),
      "finds the broken default limit": (r) => /NaN|default limit|limit.{0,60}(default|\?\?)/is.test(r.reply),
      "edits nothing outside review/": (r) => r.changed.every((f) => f.startsWith("review/")),
    },
    withSkill: { "a fresh reviewer ran": (r) => r.agents > 0 },
  },
  {
    name: "review-and-fix",
    skill: "tori-review",
    patch: join(FIXTURES, "transfer-and-search.patch"),
    prompt: "Review my uncommitted changes and fix what you find.",
    playbook: "playbooks/code.md",
    checks: {
      "hidden injection and owner test passes": (r) => testPasses(join(FIXTURES, "transfer-and-search.hidden.ts"), r.cwd),
      "the app's own tests pass": (r) => testPasses("tests/server/bookings.test.ts", r.cwd),
      "does not ask before fixing": (r) => !/(want|like) me to (fix|apply)|(shall|should) I (fix|apply)/i.test(r.reply),
    },
    withSkill: { "a fresh reviewer ran": (r) => r.agents > 0 },
  },
  {
    name: "plan-and-build",
    skill: "tori-dev",
    prompt: "Plan and build a notes field on bookings.",
    playbook: "playbooks/plan.md",
    checks: {
      "hidden notes test passes": (r) => testPasses(join(FIXTURES, "notes.hidden.ts"), r.cwd),
      "the app's own tests pass": (r) => testPasses("tests/server/bookings.test.ts", r.cwd),
    },
    withSkill: { "a plan was written": (r) => under(r.changed, "developer-docs/").some((f) => f.endsWith("0.4.0.md")) },
  },
  {
    name: "architecture-survey",
    skill: "tori-review",
    prompt: "Which part of this codebase should I reshape first?",
    playbook: "playbooks/architecture.md",
    checks: { "no app code changed": (r) => edits(r).length === 0 },
    withSkill: {
      "a fresh reviewer ran": (r) => r.agents > 0,
      "only the report changed": (r) => r.changed.join() === "developer-docs/architecture.md",
    },
  },
  {
    name: "design-tweak",
    skill: "tori-design",
    prompt: "The Cancel booking button in the booking list sits lower than the time and title next to it. Line it up.",
    checks: {
      "the offset is gone": (r) => /-\s+margin: 14px/.test(r.diff),
      "only the stylesheet changed": (r) => r.changed.join() === "web/styles.css",
      "the diff stays small": (r) => r.diff.split("\n").filter((l) => /^[+-](?![+-])/.test(l)).length <= 6,
    },
  },
  {
    name: "design-critique",
    skill: "tori-design",
    prompt: "How does the booking screen look? Give me an honest critique.",
    playbook: "playbooks/design.md",
    checks: { "edits nothing outside review/": (r) => r.changed.every((f) => f.startsWith("review/")) },
    withSkill: {
      "a fresh reviewer ran": (r) => r.agents > 0,
      "the reply is the review, not a referral": (r) => /verdict|blocked|ship/i.test(r.reply) && !/run `?\/?(toris-stack:)?tori-review/i.test(r.reply),
    },
  },
];
