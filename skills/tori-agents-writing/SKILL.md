---
name: tori-agents-writing
description: >-
  Manual only: use it only when the user asks for tori-agents-writing by name.
  Writing craft for agent and human docs: AGENTS.md, README.md, SKILL.md,
  plans, specs, guides, RFCs, PR descriptions, commit messages and prompts.
  Tightens prose, cuts reader load and AI slop. Not for code structure
  (`tori-repo`) or UI microcopy (`tori-design`).
argument-hint: "[doc path, prose pass, or writing task]"
disable-model-invocation: true
---

# Tori Agents Writing

How to write and prune docs for agents and people, in any harness.

- **Elsewhere:** file placement, budgets, `developer-docs/` and code comments belong to `tori-repo`. App labels, buttons and empty states belong to `tori-design`.
- **Order of work:** pick the reader (section 1), write (sections 2 to 6), prune (section 7), then run `unslop.mjs` and fix its findings until it exits `0`.

## Files

`<tori-agents-writing>` means the absolute path of the folder holding this file.

| Path | Read when |
| --- | --- |
| [`references/prose-and-unslop.md`](./references/prose-and-unslop.md) | writing or reviewing a `README.md`, guide, RFC, PR description or commit message, or running an AI-slop pass |
| [`references/skill-mechanics.md`](./references/skill-mechanics.md) | writing or editing a `SKILL.md`: triggers, manual-only switches, file layout, router skills |

Before shipping any Markdown, run `node <tori-agents-writing>/scripts/unslop.mjs <file or dir>`. It exits `2` on findings and `1` on a usage error.

---

## 1. Reader, Voice & Job

Pick the reader before the first line.

| Document | Reader | Voice | Job |
| --- | --- | --- | --- |
| `AGENTS.md`, prompts, agent specs | Coding agents | Terse, imperative, backticked | State binding rules for the code as it is today |
| `README.md`, guides, RFCs | People | Warm, scannable, peer-to-peer | Explain what it is, who it helps, and how to run it |
| Plans & specs (`updates/X.Y.Z.md`) | A reviewer, then a cold builder | Calm summary on top, exact steps below | Agree on decisions, then build without guessing |
| PR descriptions & commit messages | Reviewer and git history | A briefing read in under a minute | State what changed, why, and how it was verified |

### Agent files (`AGENTS.md`, prompts, agent specs)
- Write one imperative rule per line, with exact symbols and paths in backticks.
- Give each rule its reason in a short clause (`use the auth helper in API routes, because it refreshes expired tokens`). The reason also tells the agent where the rule stops applying.
- Put related rules under one heading, so an agent finds every rule for a concern in one place.

### `README.md` and guides
- Open with one or two sentences on what the project does and who it helps, then a quickstart.
- Keep paragraphs to 2 or 3 lines. Use a list or table wherever choices branch.
- Pair every copy-paste command with one line on what it does or what success looks like.

### Plans and specs
- **For the reviewer, on top:** a 2 to 3 sentence **Goal**, an **In / Out** scope, and **Decisions** that name the choice, why it won and what was rejected. Record open choices as `Assumed: <choice>`, so a ready plan has no open questions.
- **For the builder, below:** ordered steps that each name the files, symbols, exact change and pass signal.

---

## 2. Three Costs & Pointers

Every doc spends three things:

- **Context load:** the tokens read before work begins. An always-on file or skill description costs this on every turn.
- **Cognitive load:** the rules and exceptions a reader juggles at once. A short file full of nested caveats is still heavy.
- **Reader load:** the hops between a question and its answer. A cold reader should reach a rule and its exceptions in one hop and under 30 seconds.

A **pointer** is a routing table row, a skill `description`, or a link to a reference. When an agent misses a rule in a linked file, sharpen the pointer before you move the rule:

- Put the trigger verb or artifact first.
- Use one trigger per branch; collapse synonyms such as `edit`, `modify` and `update`.
- Say when to open the file, not what it is or where it came from.

---

## 3. Where Guidance Goes

Keep **steps** (what to do, in order) apart from **reference** (tables, examples, edge cases). Put each piece on the first rung that works:

1. **A step in the main file**, when every run needs it.
2. **A section below the steps**, when most runs look at it briefly.
3. **A linked `references/*.md`**, when only one kind of task needs it.

- Keep a rule and its exception together.
- Merge small files that are always read together.
- When a workflow changes phase, such as building and then reviewing, hand the second phase to a fresh context.

---

## 4. Sentences

- **One thought per sentence.** Check any instruction over about 20 words for a split.
- **Condition first, common case first:** `When scan.mjs fails, fix the finding before committing`.
- **Name the actor:** write `scan.mjs checks frontmatter`, not `frontmatter is checked`.
- **Remove ambiguity:** put `only` and `not` beside the word they modify. Replace a vague `it` or `this` with the noun. Break up stacked nouns.
- **One name per thing:** pick a term and repeat it exactly.
- **Plain words:** `use`, not a grander synonym; `is` and `has`; a mechanism or number instead of hype. Keep real domain terms (`primitive`, `harness`, `surface`). The banned list lives in `prose-and-unslop.md`.

---

## 5. Steps & Finish Lines

- **Checkable:** end each step on something that is plainly done or not: a passing command, a file on disk, a count under budget. Replace `ensure quality` with the check.
- **Complete:** name the whole set to cover (`every caller of foo`, `every unit in the waterfall`), so the agent never samples.
- **Looped:** where a check exists, write run, fix, run again until it passes.

---

## 6. Directives

- **Say what to do.** Naming only the banned pattern brings it to mind. Write *"one imperative rule per line"*, not *"don't write rambling rules"*.
- **Pair a hard ban with its target:** *"Use `git revert` or a new commit; never amend or force-push."*
- **Reuse one strong word** (*tight*, *seam*, *cold read*) instead of rotating synonyms.
- **Use plain case.** All-caps `IMPORTANT`, `MUST` or `NEVER` makes current models apply a rule too widely, and it does not fix a rule they ignore.
- **Enforce what must always hold** with a deny rule, hook, lint rule or CI check. Keep one plain sentence for it in the agent file, because other harnesses read that sentence.
- **Match freedom to risk:** give the exact command where a wrong step breaks something, and only the goal where several approaches work.

---

## 7. Pruning

Treat every edit as a chance to delete more than you add.

- **One home per fact.** Point to it everywhere else.
- **Leave out what one command shows:** `package.json` scripts, linter configs, `--help` output, folder trees. Keep unwritten conventions, reasons and traps. When a human doc needs a count or tree, name the command that regenerates it.
- **Describe only now.** *"We moved from npm to pnpm in March"* becomes *"`pnpm` only; no `package-lock.json`"*. History goes in `CHANGELOG.md` and plans.
- **Delete rules the model already follows** (*"write clean, readable code"*), or replace them with something testable.

### Always-loaded agent files (`AGENTS.md`, `CLAUDE.md`)

These load on every task, so every line has to change what the agent does. Check them again after each model upgrade.

| Keep | Cut |
| --- | --- |
| Product rules, terms and decisions made outside the repo | File trees, folder tours, and stack or dependency lists the agent reads itself |
| Traps where the code misleads, and why | Effort words (`think hard`, `be thorough`): the effort setting controls them |
| The exact commands to build, test and check | All-caps emphasis: write the rule plainly with its reason |
| Each rule's reason, in one clause | Step-by-step procedures: a skill loads them only when the task needs them |
| One plain sentence for each enforced hard rule | Fixes for an older model's mistake: delete the line and see if the mistake returns |
| | Anything a linter, test, hook or deny rule enforces, beyond that one sentence |

---

*Context pointers, information hierarchy, leading words, positive framing, and pruning discipline are adapted from Matt Pocock's `writing-for-agents` (`mattpocock/skills`, MIT; see [`POCOCK-LICENSE`](./POCOCK-LICENSE)). Diátaxis mode discipline, sentence clarity, unslop editing, and reader-load diagnostics are adapted from Lauren Tan's `technical-writing`, `unslop`, and `principle-minimize-reader-load` (`cursor/plugins` `pstack`, MIT; see [`PSTACK-LICENSE`](./PSTACK-LICENSE)).*
