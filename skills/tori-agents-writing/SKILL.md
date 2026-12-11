---
name: tori-agents-writing
description: >-
  Writing craft for agent and human docs: AGENTS.md, README.md, SKILL.md,
  dual-audience plans, specs and prompts. Load before creating or editing agent
  instructions, writing a human-friendly README, structuring a plan an agent
  builds cold, or pruning stale prose and triggers. Not for code implementation
  (`tori-repo`) or UI microcopy (`tori-design`).
when_to_use: >-
  "write AGENTS.md", "edit README.md", "make this README easier to read",
  "humanize the README", "write a skill", "improve skill description",
  "write a plan", "make this plan agent-ready", "tighten this prompt",
  "prune AGENTS.md", "cut doc fluff", "review our docs prose". For repo file
  placement or code structure, use tori-repo; for UI text or button copy, use
  tori-design.
---

# Tori Agents Writing

Core principles of writing ONLY — harness-agnostic and framework-agnostic. This skill governs how you write and prune Markdown instructions, human-facing docs, dual-audience plans, specs, prompts, and skill prose.

- **Not for code implementation or repo layout:** file placement, budgets, `CLAUDE.md` pointers, `developer-docs/`, `CHANGELOG.md` mechanics, code comments, and `scan.mjs` live in `tori-repo`.
- **Not for UI microcopy:** rendered app labels, buttons, empty states, and `copy.*` rules live in `tori-design`.
- **Authoring or editing a `SKILL.md`?** Read [`references/skill-mechanics.md`](./references/skill-mechanics.md) right after this file for invocation switches, cross-harness syntax, and router skills.

---

## 1. Audience & Voice

Pick the voice for the reader before writing the first line. Never blend human onboarding prose into agent rules, and never dump raw agent bullet walls onto a human `README.md`.

| Document | Reader | Voice | Job |
| --- | --- | --- | --- |
| `AGENTS.md`, prompts, agent specs | Coding agents | Terse, imperative, backticked | State binding rules for the code as it is today |
| `README.md` | Humans | Warm, scannable, peer-to-peer | Explain what it is, who it helps, and how to run it |
| Plans & specs (`updates/X.Y.Z.md`) | Human reviewer + cold builder | Calm summary on top, exact steps below | Align decisions with a human, then execute cold |

### Agent Truth (`AGENTS.md`, prompts, agent specs)
- Write terse imperative lines: one rule per line, exact symbols and paths in backticks.
- Describe the code as it exists right now. Cut persuasion, rationales nobody asked for, history, and guided tours.
- Co-locate related rules under clear, scannable headings so an agent finds every constraint for a concern in one glance.

### Humanized `README.md` (Neurodivergent-Readable)
- Open with a 1–2 sentence hook: what the project does and who it helps. Follow with an immediate quickstart so readers can try it before reading theory.
- Leave generous visual breathing room: short paragraphs (2–3 lines max), clear headings, and lists or tables whenever choices branch. Never ship a dense wall of prose.
- Keep one idea per sentence. Use plain domain words and define specialized terms on first use.
- Sound like a clear, warm peer — engaging and concrete, never stiff corporate boilerplate and never breathless AI hype.
- Pair every copy-paste command with a single line of context explaining what it does or what success looks like.

### Dual-Audience Plans & Specs
- **Human review layer (top):** a calm 2–3 sentence **Goal**, crisp **In / Out** scope, and explicit **Decisions** naming the chosen option, why it won, what was rejected, and key trade-offs. Record non-blocking choices as `Assumed: <choice>` — never leave open questions in a ready plan.
- **Cold-agent execution layer (body):** ordered, self-contained steps. Each step names exact file paths, exact symbols, exact changes, and a verifiable pass signal so a cold agent can build without guessing.

---

## 2. Context Pointers & The Two Loads

Every instruction competes for two scarce resources:

- **Context load** is the raw token weight loaded before work begins. Every always-on file and skill description pays this tax on every turn.
- **Cognitive load** is the number of active rules, branches, and exceptions the model must juggle at once. A short file packed with nested caveats still degrades judgment.

A **pointer** (a routing table row, a skill `description`, or a link to a reference file) is your main reliability lever. When an agent misses a rule in a linked doc, sharpen the pointer's wording before inlining the doc:

- **Front-load the leading word:** put the trigger verb or artifact first so the model spots the match immediately.
- **One trigger per distinct branch:** collapse synonym lists (`"edit"`, `"modify"`, `"update"`, `"change"`) into one clean condition.
- **Cut identity the body already carries:** a pointer explains *when* to open the file, not *what* the file's history or philosophy is.

---

## 3. Information Hierarchy, Co-Location & Splitting

Separate **steps** (what to do, in order) from **reference** (lookup tables, examples, edge-case rules). Mixing long reference tables into the middle of a procedure breaks execution flow.

Place each piece of guidance on the lowest rung of this ladder that still works:

1. **In-file step:** belongs in the main procedure when every run needs it.
2. **In-file reference:** belongs in a dedicated section below the steps when most runs consult it briefly.
3. **Disclosed reference (`references/*.md`):** belongs in a linked file when only one branch of work needs it.

Apply the **branching disclosure test**: if a section only applies to a subset of tasks (for example, authoring a new skill vs editing a `README.md`), move it behind a front-loaded pointer.

- **Co-locate by concern, never scatter:** a rule and its exception belong together. Splitting one rule across three headings forces the model to assemble it from memory.
- **Fight sprawl:** three tiny files that are always read together cost more reads and more pointer overhead than one clean file.
- **Split by sequence across a real context boundary:** when a workflow has a sharp phase change (such as finishing a build, then reviewing it), post-completion steps invite rushing in the same window. Hand them off to a fresh subagent or a separate turn instead of cramming a long postscript into one prompt.

---

## 4. Steps & Completion Criteria

Vague steps invite premature completion. Strong procedures combine two qualities:

- **Clarity (binary done vs not-done):** state a checkable finish line — a passing command, a file on disk, a table row filled, a count under budget. Avoid fuzzy verbs like *"ensure quality"* or *"polish as needed"*.
- **Demand (exhaustive bounds):** state the exact scope so the model does the latent legwork instead of sampling. Name the list to cover (*"every unit in the waterfall"*, *"all five skills"*, *"every caller of `foo`"*), including flat reference files when they can drift.

---

## 5. Leading Words & Positive Framing

Models anchor heavily on strong domain words. Pick **leading words** that recruit the right prior — _tight_, _red_, _seam_, _cold read_, _surgical_ — and repeat the exact token consistently instead of rotating synonyms.

Prefer **positive framing** over negation. Telling a model what *not* to do activates the forbidden pattern (*"don't think of an elephant"*):

- Weak: *"Don't write long, rambling multi-sentence rules."*
- Strong: *"Write one imperative rule per line."*

When a hard guardrail must forbid something (security boundaries, banned patterns, destructive git commands), pair the ban with its positive target in the same breath: *"Never amend or force-push; undo with `git revert` or a new commit."*

---

## 6. Pruning Discipline

Docs decay faster than code. Every edit is an opportunity to delete more than you add.

- **Single source of truth:** keep each fact in one home and point to it everywhere else. Never copy a checklist, table, or threshold across two files.
- **Environment as source of truth:** never cache things the agent can inspect in one command — `package.json` scripts, linter configs, CLI `--help` output, or file-by-file directory trees. Record only unwritten conventions, *why* a non-obvious choice exists, and traps that surprise a cold reader.
- **Fight sediment:** describe only what is true now; drop historical narrative and temporary scaffolding.
  - Drop: *"We moved from npm to pnpm in March."* → Keep: *"`pnpm` only; no `package-lock.json`."*
  - Drop: *"Temporary workaround until 1.4 ships."* → Move to `updates/1.4.0.md`.
- **Empirical no-op hunting:** delete whole sentences the model already obeys by default (*"write clean, readable code"*, *"handle errors gracefully"*). If a rule isn't changing behavior, cut it — or upgrade a weak leading word to a concrete, testable requirement.

---

## Files

| Path | Read when |
| --- | --- |
| `references/skill-mechanics.md` | authoring or editing a `SKILL.md`, tuning frontmatter triggers, setting up manual-only switches, or designing router skills |

---

*Context pointers, information hierarchy, leading words, positive framing, and pruning discipline are adapted from Matt Pocock's `writing-for-agents` (`mattpocock/skills`, MIT; see [`POCOCK-LICENSE`](./POCOCK-LICENSE)).*
