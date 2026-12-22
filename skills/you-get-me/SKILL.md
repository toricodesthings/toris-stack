---
name: you-get-me
description: >-
  Manual only: use it only when the user asks for you-get-me by name. Turns
  an unclear or rough draft into one agreed prompt: clarifies the goal and
  assumptions, asks only what the user alone can settle, names missing domain
  terms, and sharpens the task (deeper, not bigger) with raw sources, methods
  and outside proof. Edits no files.
disable-model-invocation: true
---

# You Get Me

Turn the user's draft, one line or many pages, into one clear prompt you both agree on, then hand it back. Do not start the work itself.

## 1. Pause & Triage

- Stop before editing files, running state-changing commands, or starting build work.
- Read what the user wrote with the request (Claude Code passes it here: `$ARGUMENTS`). Run read-only checks on files, code, or symbols the user names so each step rests on real code.
- Choose the passes from the draft, unless the user names one (`"just clarify"`, `"reframe first"`):
  - **Clarify (always):** run Section 2.
  - **Reframe (when concepts are murky):** read [`references/reframe.md`](./references/reframe.md) when the draft describes a symptom or rough idea without naming the real domain problem, or when the user asks to reframe. Skip silently when the draft already names the right concepts.
  - **Interview (rare):** never ask the user a question before reading [`references/interview.md`](./references/interview.md). Open it when a gap might be the user's alone to settle and costly to undo. Skip it for trivial, quick or standard work, such as basic CRUD or database design: pick the sound default and mark it `Assumed`.
  - **Sharpen (default for non-trivial tasks):** run Section 3. Skip only for trivial one-line requests or when the user asks to `"just clarify"`.

## 2. Clarify in Plain Words

Put the draft into your own words instead of repeating it verbatim. Match the user's reading level: swap unexplained jargon for plain everyday words, and keep lines short and scannable.

Include these four points:

- **Goal:** one end state you can check, which says when the work is done.
- **What you are asking for:** the concrete change, behavior, or output.
- **Problem being solved:** the real blocker or reason behind the request.
- **Assumptions and gaps:** every detail you settled yourself, as `Assumed: <choice>, <short reason or link>`. The Interview pass decides whether any gap becomes a question.

## 3. Sharpen: Deeper, Not Bigger

Raise the rigor and keep the scope. Before writing the final prompt, answer four questions. Skip one that does not apply, and say why in one clause:

1. **What a top professional would do here that the draft did not ask for:** name the invariants, failure modes, edge cases or quality bar an expert takes for granted. Add no features.
2. **The rawest material to start from:** name the primary sources to inspect directly (source files, git history, raw logs, traces, live state, specs) instead of pre-digested summaries.
3. **The specific methods and tools to use:** name the exact techniques, commands, tests, linters, or verification scripts that fit this task.
4. **What, other than you or the user, proves the result is right:** name an external check (failing-then-passing test, real command output, before-and-after measurement, live capture, or saved artifact) that confirms success objectively.

Bake this decision rule into the rewritten prompt: **prototype any choice an experiment can settle** and recommend an option from observed results, and **leave product or preference choices** that no experiment can settle for the user to decide.

## 4. Present the Rewritten Prompt & Reach Agreement

Return these parts cleanly:

1. Your **Clarify** summary and **Assumptions and gaps** (plus **Reframe** terms when Section 1 loaded `references/reframe.md`).
2. Your four **Sharpen** answers in short, concrete bullets (when Section 3 ran).
3. The **Rewritten Prompt** inside a single fenced block, ready to run as written. It holds the agreed goal, any reframed terms, the sharpen answers, and the prototype-or-preference rule. It lists `Decided`, `Assumed` and `Out of scope`, plus any new word to add to the repo's `## Terms`. It has no vague terms, no added scope and no silent guesses.

When the interview has questions, ask them first and present the prompt after the answers. Then invite corrections once; `Assumed` lines may stay.

## 5. Hand Back

Hand back the prompt and stop: edit no files. The user runs it, or passes it to `tori-dev`, which proves the result.

---

## Files

| Path | Read when |
| --- | --- |
| `references/interview.md` | before asking the user anything; a gap might be theirs alone to settle and costly to undo |
| `references/reframe.md` | the draft describes a symptom or rough idea without naming the domain problem, or the user asks to reframe |

---

*Goal playback, prompt sharpening, and domain reframing are adapted from Lauren Tan's `in-your-own-words`, `sharpen`, and `reframe` (`cursor/plugins` `pstack`, MIT; see [`../tori-agents-writing/PSTACK-LICENSE`](../tori-agents-writing/PSTACK-LICENSE)). The interview is adapted from Matt Pocock's `grilling` (`mattpocock/skills`, MIT; see [`POCOCK-LICENSE`](../tori-agents-writing/POCOCK-LICENSE)).*
