---
name: you-get-me
description: >-
  Manual only: use it only when the user asks for you-get-me by name. Pause on
  an unclear or rough draft, clarify goals and assumptions, reframe missing
  domain terms when needed, sharpen the task deeper (not bigger) with raw
  sources, methods, outside proof, and experimentable prototypes, then hand
  back the agreed prompt.
disable-model-invocation: true
---

# You Get Me

Pause before acting on the user's draft, whether it is one line or many pages long. Turn that draft into one clear, deeper, unambiguous prompt that you and the user both agree on, then hand it back.

## 1. Pause & Triage

- Stop before editing files, running state-changing commands, or starting build work.
- Read what the user wrote with the request (Claude Code passes it here: `$ARGUMENTS`). Run read-only checks on files, code, or symbols the user names so you ground every step in real code rather than guesses.
- Apply the passes below automatically based on the draft, honoring any explicit user override (`"just clarify"` or `"reframe first"`):
  - **Clarify (always):** run Section 2.
  - **Reframe (when concepts are murky):** read [`references/reframe.md`](./references/reframe.md) when the draft describes a symptom or rough idea without naming the real domain problem, or when the user asks to reframe. Skip silently when the draft already names the right concepts.
  - **Sharpen (default for non-trivial tasks):** run Section 3. Skip only for trivial one-line requests or when the user asks to `"just clarify"`.

## 2. Clarify in Plain Words

Put the draft into your own words instead of repeating it verbatim. Match the user's reading level: swap unexplained jargon for plain everyday words, and keep lines short and scannable.

Include these four points:

- **Goal:** one unmistakable, verifiable end state that defines when the work is done.
- **What you are asking for:** the concrete change, behavior, or output.
- **Problem being solved:** the real blocker or reason behind the request.
- **Assumptions and gaps:** every guessed detail where the draft is vague or open to multiple readings, plus direct questions to settle each gap. Label every unconfirmed detail as an assumption until confirmed.

## 3. Sharpen: Deeper, Not Bigger

Upgrade the task to be deeper without inflating its scope. Before writing the final prompt, answer four concrete questions (skip any item that genuinely does not apply, and state why in one clause rather than padding):

1. **What a top professional would do here that the draft did not ask for:** name the invariants, failure modes, edge cases, or craft bar an expert treats as table stakes (deeper rigor, not extra features).
2. **The rawest material to start from:** name the primary sources to inspect directly (source files, git history, raw logs, traces, live state, specs) instead of pre-digested summaries.
3. **The specific methods and tools to use:** name the exact techniques, commands, tests, linters, or verification scripts that fit this task.
4. **What, other than you or the user, proves the result is right:** name an external check (failing-then-passing test, real command output, before-and-after measurement, live capture, or saved artifact) that confirms success objectively.

Bake this decision rule into the rewritten prompt: **prototype any choice an experiment can settle** and recommend an option from observed results, and **leave product or preference choices** that no experiment can settle for the user to decide.

## 4. Present the Rewritten Prompt & Reach Agreement

Return these parts cleanly:

1. Your **Clarify** summary and **Assumptions and gaps** (plus **Reframe** terms when Section 1 loaded `references/reframe.md`).
2. Your four **Sharpen** answers in short, concrete bullets (when Section 3 ran).
3. The **Rewritten Prompt** inside a single fenced block, ready to run verbatim, combining the agreed goal, reframed domain terms (if any), all four sharpen upgrades, and the prototype-vs-preference split. Leave zero fuzzy terms, zero unrequested scope creep, and zero silent guesses.

Ask the user to confirm what matches and correct anything off. Update the affected parts and restate until zero open questions, unconfirmed assumptions, or disagreements remain.

## 5. Hand Back

Once both sides agree, hand back the confirmed prompt and stop: edit no files. The user runs it, or passes it to `tori-dev`, which proves the result.

---

## Files

| Path | Read when |
| --- | --- |
| `references/reframe.md` | the draft describes a symptom or rough idea without naming the domain problem, or the user asks to reframe |

---

*Goal playback, prompt sharpening, and domain reframing are adapted from Lauren Tan's `in-your-own-words`, `sharpen`, and `reframe` (`cursor/plugins` `pstack`, MIT; see [`../tori-agents-writing/PSTACK-LICENSE`](../tori-agents-writing/PSTACK-LICENSE)).*
