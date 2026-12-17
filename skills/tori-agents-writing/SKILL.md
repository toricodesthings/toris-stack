---
name: tori-agents-writing
description: >-
  Writing craft for agent and human docs: AGENTS.md, README.md, SKILL.md, plans,
  specs, guides, RFCs, PR descriptions, commit messages, and prompts. Load when
  writing or editing instructions, docs, or skills, tightening prose, reducing
  reader load, or cutting AI slop. Not for code structure (`tori-repo`) or UI
  microcopy (`tori-design`).
when_to_use: >-
  "write AGENTS.md", "edit README.md", "humanize the README", "write a guide",
  "write an RFC", "write a PR description", "tighten commit message", "write a
  skill", "improve skill description", "write a plan", "tighten this prompt",
  "prune AGENTS.md", "cut AI slop", "unslop this doc", "tighten prose", "review
  docs". For repo layout or code structure, use tori-repo; for UI text, use
  tori-design.
---

# Tori Agents Writing

Writing craft only, for any harness or framework. This skill governs how you write and prune Markdown instructions, human-facing docs, dual-audience plans, specs, guides, RFCs, PR descriptions, commit messages, prompts, and skill prose.

- **Not for code implementation or repo layout:** file placement, budgets, `CLAUDE.md` pointers, `developer-docs/`, `CHANGELOG.md` mechanics, code comments, and `scan.mjs` live in `tori-repo`.
- **Not for UI microcopy:** rendered app labels, buttons, empty states, and `copy.*` rules live in `tori-design`.
- **Writing or reviewing `README.md`, guides, RFCs, PRs, commits, or running an AI-slop pass?** Read [`references/prose-and-unslop.md`](./references/prose-and-unslop.md) right after this file for Diátaxis mode contracts, Global English prose rules, PR briefing standards, and the full unslop pass.
- **Authoring or editing a `SKILL.md`?** Read [`references/skill-mechanics.md`](./references/skill-mechanics.md) right after this file for invocation switches, cross-harness syntax, and router skills.

---

## 1. Audience, Mode & Voice

Pick the audience and Diátaxis mode before writing the first line. Give every standalone doc one mode (Tutorial, How-to, Reference, or Explanation). In composite docs (`README.md`, dual-audience plans), separate modes strictly by section and keep explanation out of action steps and agent rules.

| Document | Reader | Voice | Job |
| --- | --- | --- | --- |
| `AGENTS.md`, prompts, agent specs | Coding agents | Terse, imperative, backticked | State binding rules for the code as it is today |
| `README.md`, guides, RFCs | Humans | Warm, scannable, peer-to-peer | Explain what it is, who it helps, and how to run or understand it |
| Plans & specs (`updates/X.Y.Z.md`) | Human reviewer + cold builder | Calm summary on top, exact steps below | Align decisions with a human, then execute cold |
| PR descriptions & commit messages | Code reviewer + git history | Sub-1-minute concrete briefing | State what changed, why, and how it was verified; link bulk logs |

### Agent Truth (`AGENTS.md`, prompts, agent specs)
- Write terse imperative lines: one rule per line, exact symbols and paths in backticks.
- Give each rule its reason in a short clause (`use the auth helper in API routes, because it refreshes expired tokens`). The reason also tells the agent where the rule stops applying.
- Describe the code as it exists right now. Cut persuasion, history, and guided tours.
- Hold only what the agent can't learn from the code: the full keep and cut lists are under **Always-loaded agent files** in section 7.
- Co-locate related rules under clear, scannable headings so an agent finds every constraint for a concern in one glance.

### Humanized `README.md` & Guides (Neurodivergent-Readable)
- Open with a 1–2 sentence hook: what the project does and who it helps. Follow with an immediate quickstart so readers can try it before reading theory.
- Separate Diátaxis modes by section: hook, quickstart how-to, and layout reference stay distinct; standalone guides hold one mode.
- Leave generous visual breathing room: short paragraphs (2–3 lines max), clear headings, and lists or tables whenever choices branch.
- Sound like a clear, warm peer: concrete and direct, free of corporate boilerplate and AI hype.
- Pair every copy-paste command with one line explaining what it does or what success looks like.

### Dual-Audience Plans & Specs
- **Human review layer (top — Explanation mode):** a calm 2–3 sentence **Goal**, crisp **In / Out** scope, and explicit **Decisions** naming the chosen option, why it won, what was rejected, and key trade-offs. Record non-blocking choices as `Assumed: <choice>` so ready plans hold zero open questions.
- **Cold-agent execution layer (body — How-to mode):** ordered, self-contained steps naming exact file paths, exact symbols, exact changes, and a verifiable pass signal so a cold agent can build without guessing.

---

## 2. Context Pointers & The Three Loads

Every document competes for three scarce resources:

- **Context load:** the raw token weight loaded before work begins. Every always-on file and skill description pays this tax on every turn.
- **Cognitive load:** the number of active rules, branches, and exceptions the model must juggle at once. A short file packed with nested caveats still degrades judgment.
- **Reader load:** the trace hops between a reader's question and its answer, plus the hidden state the reader must hold in their head. Collapse pass-through forwarding docs that only point elsewhere, and state each invariant once at the boundary instead of repeating guards across sections. Apply the **one-hop cold-read test**: a cold reader should find the binding rule and its exceptions in one hop and under 30 seconds.

A **pointer** (a routing table row, a skill `description`, or a link to a reference file) is your main reliability lever. When an agent misses a rule in a linked doc, sharpen the pointer's wording before inlining the doc:

- **Front-load the leading word:** put the trigger verb or artifact first so the model spots the match immediately.
- **One trigger per distinct branch:** collapse synonym lists (`"edit"`, `"modify"`, `"update"`, `"change"`) into one clean condition.
- **Cut identity the body already carries:** a pointer explains *when* to open the file, not its history or philosophy.

---

## 3. Information Hierarchy, Co-Location & Splitting

Separate **steps** (what to do, in order) from **reference** (lookup tables, examples, edge-case rules). Keeping long reference tables out of the middle of a procedure preserves execution flow.

Place each piece of guidance on the lowest rung of this ladder that still works:

1. **In-file step:** belongs in the main procedure when every run needs it.
2. **In-file reference:** belongs in a dedicated section below the steps when most runs consult it briefly.
3. **Disclosed reference (`references/*.md`):** belongs in a linked file when only one branch of work needs it.

Apply the **branching disclosure test**: when a section applies only to a subset of tasks (such as authoring a skill or running an unslop pass on a `README.md`), move it behind a front-loaded pointer.

- **Co-locate by concern:** keep a rule and its exception together so the reader never assembles one constraint from three headings.
- **Fight sprawl (Reader Load):** three tiny files that are always read together add trace hops and pointer overhead compared to one clean file.
- **Split by sequence across a real context boundary:** when a workflow has a sharp phase change (such as finishing a build, then reviewing it), hand the second phase to a fresh subagent or a separate turn instead of cramming a long postscript into one prompt.

---

## 4. Sentence Craft & Unambiguous Directives

Write every rule and sentence so a cold reader or coding agent parses it on the first pass:

- **One thought per sentence:** use ~20 words (instructions) or ~25 words (narrative) as a split check while keeping varied sentence rhythm in human docs.
- **Condition first, common case first:** put the `If` or `When` clause before the action (`When scan.mjs fails, fix the finding before committing`), and lead with the default path before edge cases.
- **Active voice and real names:** name the actor and exact symbol, path, or command (`scan.mjs checks frontmatter`; drop `frontmatter is checked by the scanner`).
- **Remove ambiguity:** place `only` and `not` directly beside the word they modify; replace vague `it`, `this`, and `they` with the concrete noun; break stacked noun strings with prepositions; keep `the`, `a`, and `that` when dropping them forces a reread.
- **One canonical name per thing:** pick one term for each concept and repeat it verbatim; drop rotating synonyms.
- **Always-on anti-slop core:** use plain words (`use`, not `utilize` or `leverage`), direct verbs (`is` or `has`, not `serves as` or `boasts`), concrete mechanisms or numbers instead of hype, and zero AI tell-words (`delve`, `crucial`, `pivotal`, `landscape`, `underscore`, `vibrant`), vague buzz-nouns (`substrate`, `wedge`, `paradigm`, `flywheel`), or decorative emojis. Keep real repo domain terms (`primitive`, `harness`, `surface`). For the full human-prose and unslop pass, read [`references/prose-and-unslop.md`](./references/prose-and-unslop.md).

---

## 5. Steps & Completion Criteria

Strong procedures combine two qualities that prevent premature completion:

- **Clarity (binary done vs not-done):** state a checkable finish line — a passing command, a file on disk, a table row filled, a count under budget. Replace fuzzy verbs (`ensure quality`, `polish as needed`) with exact checks.
- **Demand (exhaustive bounds):** state the exact scope so the model does the latent legwork instead of sampling. Name the list to cover (`every unit in the waterfall`, `all five skills`, `every caller of foo`), including flat reference files when they can drift.

---

## 6. Leading Words & Positive Framing

Models anchor heavily on strong domain words. Pick **leading words** that recruit the right prior — _tight_, _red_, _seam_, _cold read_, _surgical_ — and repeat the exact token consistently instead of rotating synonyms.

Prefer **positive framing** over negation. Naming a forbidden pattern without its target activates that pattern (*"don't think of an elephant"*):

- Weak: *"Don't write long, rambling multi-sentence rules."*
- Strong: *"Write one imperative rule per line."*

When a hard guardrail must forbid something (security boundaries, banned patterns, destructive git commands), pair the ban with its positive target in the same breath: *"Use `git revert` or a new commit; never amend or force-push."*

Write every rule in plain case. All-caps `IMPORTANT`, `MUST` or `NEVER` makes current models apply the rule too widely, and it does not fix a rule they ignore. A rule that must hold every time is enforced outside the prose, by a deny rule, a hook, lint or CI. Keep one plain sentence for it in the agent file, because other harnesses and auto mode read that sentence.

---

## 7. Pruning Discipline

Docs decay faster than code. Treat every edit as a chance to delete more than you add.

- **Single source of truth:** keep each fact in one home and point to it everywhere else. Keep checklists, tables, and thresholds in one file instead of copying them across two.
- **Environment as source of truth:** omit facts the agent can inspect in one command (`package.json` scripts, linter configs, CLI `--help` output, file-by-file directory trees). Record only unwritten conventions, *why* a non-obvious choice exists, and traps that surprise a cold reader. When a human doc must cite a count or generated tree, verify it at commit time and name the regenerating command.
- **Fight sediment:** describe only what is true now; drop historical narrative and temporary scaffolding.
  - Drop: *"We moved from npm to pnpm in March."* -> Keep: *"`pnpm` only; no `package-lock.json`."*
  - Drop: *"Temporary workaround until 1.4 ships."* -> Move to `updates/1.4.0.md`.
- **Empirical no-op hunting:** delete whole sentences the model already obeys by default (*"write clean, readable code"*, *"handle errors gracefully"*). Cut any rule that does not change behavior, or upgrade a weak leading word to a concrete, testable requirement.

### Always-loaded agent files (`AGENTS.md`, `CLAUDE.md`)

These load on every task, so every line has to change what the agent does. Re-check them after each model upgrade: instructions written for an older model go stale when the model changes.

| Keep | Cut |
| --- | --- |
| Product rules, terms and decisions made outside the repo | File trees, folder tours, and stack or dependency lists the agent reads itself |
| Traps where the code misleads, and why | Effort words (`think hard`, `be thorough`): the effort setting controls them |
| The exact commands to build, test and check | All-caps emphasis: keep the rule, write it plainly with its reason |
| Each rule's reason, in one clause | Step-by-step procedures: a skill loads them only when the task needs them |
| One plain sentence for each enforced hard rule | Fixes for an older model's mistake: delete the line and see if the mistake returns |
| | Anything a linter, test, hook or deny rule enforces, beyond that one sentence |

---

## Files

| Path | Read when |
| --- | --- |
| `references/prose-and-unslop.md` | writing or reviewing `README.md`, guides, RFCs, PR descriptions, commit messages, or running an AI-slop editing pass |
| `scripts/unslop.mjs` | before shipping any Markdown: `node scripts/unslop.mjs <file or dir>` flags the banned lexicon, curly quotes, emojis and dashes (exit `2` on findings, `1` on usage error) |
| `references/skill-mechanics.md` | authoring or editing a `SKILL.md`, tuning frontmatter triggers, setting up manual-only switches, or designing router skills |

---

*Context pointers, information hierarchy, leading words, positive framing, and pruning discipline are adapted from Matt Pocock's `writing-for-agents` (`mattpocock/skills`, MIT; see [`POCOCK-LICENSE`](./POCOCK-LICENSE)). Diátaxis mode discipline, sentence clarity, unslop editing, and reader-load diagnostics are adapted from Lauren Tan's `technical-writing`, `unslop`, and `principle-minimize-reader-load` (`cursor/plugins` `pstack`, MIT; see [`PSTACK-LICENSE`](./PSTACK-LICENSE)).*
