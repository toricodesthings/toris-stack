---
name: you-get-me
description: >-
  Manual only: use it only when the user asks for you-get-me by name.
  Pause before acting on an unclear prompt, restate goals, intent, problem, and
  assumptions in plain language into one unambiguous prompt, and build from it
  once full agreement is reached.
disable-model-invocation: true
---

# You Get Me

Pause before acting on the user's draft, whether it is one line or many pages long. Turn that draft into one unambiguous prompt that you and the user both agree on, then build from it.

## 1. Pause First

- Stop before editing files, running state-changing commands, or starting build work.
- Run read-only checks only when needed to identify files or symbols the user names.

## 2. Restate as an Unambiguous Prompt

Put the user's draft into your own words instead of repeating it verbatim. Match the user's reading level: swap unexplained jargon for plain everyday words, and keep lines short and scannable.

Include these four sections:

- **Goal:** one unmistakable, verifiable end state that defines when the work is done.
- **What you are writing:** the concrete change, behavior, or output the draft asks for.
- **Problem being solved:** the real blocker or reason behind the request.
- **Assumptions and gaps:** every guessed detail where the draft is vague or open to multiple readings, plus direct questions to settle each gap.

Prompt rules:

- Leave zero ambiguity: avoid fuzzy terms, unrequested scope, and silent guesses.
- Label every unconfirmed detail as an assumption until the user confirms or replaces it.

## 3. Reach Full Agreement

- Ask the user to confirm what matches and correct anything that is off.
- When the user changes or clarifies anything, update those parts and restate the revised prompt.
- Repeat until zero open questions, unconfirmed assumptions, or disagreements remain.

## 4. Build from the Agreed Prompt

- Once both sides agree, lock the confirmed restatement as the **agreed prompt**.
- Feed the agreed prompt back as your execution instruction and build recursively across sub-tasks until the goal is complete.
- Stay anchored to the agreed goal without adding unapproved scope or new ambiguity.
