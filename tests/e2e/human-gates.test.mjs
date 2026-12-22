import assert from "node:assert/strict";
import { globSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

const ROOT = process.env.GATES_ROOT ?? join(import.meta.dirname, "../..");
const STOP = new RegExp(
  [
    String.raw`\bask(s|ed)? (it to )?(the )?(user|human|Tori)\b`,
    String.raw`\bask (only|once|them|which)\b`,
    String.raw`\bsuggest [^.|]*\bto the user\b`,
    String.raw`\b(confirm|verify|check|agree)\b[^.|]*\bwith the user\b`,
    String.raw`\bconfirm before\b`,
    String.raw`\b(user|human) (approves?|confirms?|decides?|picks?|gives)\b`,
    String.raw`\bwait(s|ing)? (for|on|until)\b[^.|]*\b(user|human|approval|answer|go-ahead|OK)\b`,
    String.raw`\b(get|needs?|for|after|upon|without) (explicit |the )?(user('s)? )?approval\b`,
    String.raw`\bplan approval\b`,
  ].join("|"),
  "i",
);

const RULES = {
  irreversible: "deploys, publishes, deletes for good, messages someone, or loosens a safety rule",
  money: "spends money",
  product: "settles what the product is or how a brand-new screen feels",
  "last resort": "nothing the agent can run reaches the answer",
};
const ALLOWED = [
  ["you-get-me/SKILL.md", "never ask the user a question before reading", "product"],
  ["you-get-me/SKILL.md", "When the interview has questions, ask them first", "product"],
  ["you-get-me/references/interview.md", "ask only when all three hold", "product"],
  ["tori-dev/SKILL.md", "once the user approves the plan", "product"],
  ["tori-dev/SKILL.md", "then ask once with a recommended answer", "irreversible"],
  ["tori-dev/playbooks/plan.md", "plan approval is the only gate", "product"],
  ["tori-dev/playbooks/fix.md", "Ask the user only when no command can reach the failure", "last resort"],
  ["tori-dev/playbooks/proof.md", "asks the user to run it in a fresh session", "last resort"],
  ["tori-repo/references/conventions.md", "↓ user approves", "product"],
  ["tori-repo/assets/templates/AGENTS.root.md", "Ask once, only before deploying", "irreversible"],
  ["tori-repo/assets/templates/developer-docs/updates/AGENTS.md", "Starts once the user approves the plan", "product"],
  ["tori-repo/assets/templates/developer-docs/design/AGENTS.md", "Only the user approves", "product"],
  ["tori-repo/assets/templates/developer-docs/design/AGENTS.md", "the user decides twice", "product"],
  ["tori-design/SKILL.md", "the user picks one, you merge", "product"],
  ["tori-design/references/kit-architecture.md", "once the user approves an option", "product"],
  ["tori-design/references/option-protocol.md", "The user decides twice", "product"],
  ["tori-design/references/option-protocol.md", "**The user picks one**", "product"],
  ["tori-design/references/option-protocol.md", "**The user gives the final OK**", "product"],
  ["tori-design/references/visuals-effects-and-refs.md", "Confirm before spending", "money"],
  ["tori-design/references/wireframe-workflow.md", "ask the user to pick", "product"],
];

test("skills wait for the user only where the Autonomy rule allows it", () => {
  const used = new Set();
  const unlisted = [];
  const skills = join(ROOT, "skills");
  for (const file of globSync("**/*.md", { cwd: skills })) {
    for (const [i, line] of readFileSync(join(skills, file), "utf8").split("\n").entries()) {
      if (!STOP.test(line)) continue;
      const entries = ALLOWED.filter(([path, text]) => path === file && line.includes(text));
      for (const entry of entries) used.add(entry);
      if (!entries.length) unlisted.push(`${file}:${i + 1} ${line.trim().slice(0, 160)}`);
    }
  }
  assert.deepEqual(unlisted, [], "decide and record it as Assumed, or list the stop with its rule");
  assert.deepEqual(ALLOWED.filter((entry) => !used.has(entry)), [], "allowlist entries that match nothing");
  for (const [, text, rule] of ALLOWED) assert.ok(rule in RULES, `${text}: unknown rule ${rule}`);
});
