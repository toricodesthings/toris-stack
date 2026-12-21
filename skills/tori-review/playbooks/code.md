# Code

Review a diff, branch, PR or module for correctness, boundaries and regressions. A finding survives only when a run proves it. Edit zero tracked files.

**Modes:** Finished (`Ship`, `Fix required`, `Blocked`) or In progress (`On track`, `Risks found`, `Off course`).

## 1. Scope, Intent & Diff Type

Resolve the named diff, branch (merge base through the working tree, untracked source included), PR or module. Restate the intent from the user's message, the commits and the PR description; ask when it stays unclear. Classify the diff type per [`code-checklist.md`](../references/code-checklist.md).

## 2. Gates First

Run the gates the target repo's root `AGENTS.md` lists (typecheck, lint, test). A failing gate is a proven finding.

## 3. Risk Pass & Adversarial Proof

Walk each applicable Pass 1 class in [`code-checklist.md`](../references/code-checklist.md) and run its adversarial brief against every suspected defect. For a `boundary` diff, also run [`blast-radius.md`](../references/blast-radius.md). Rerun each repro command yourself and keep only failures that break the intent. Merge findings that share a root cause and drop style nits.

## 4. Sibling Domains

`tori-review` runs `state` and `comments` beside `code` on source diffs. Leave their checks to them.

## 5. Report

1. **Verdict**
2. **Intent & Diff Type**
3. **Proven Defects:** `Severity | Where | Command | Observed | Required`, labeled `measured`
4. **Inferred Risks:** `Where | Risk | Certainty Rung`, labeled `inferred`; they block only when code plainly breaks a boundary invariant
5. **Blast Radius** (boundary diffs)
6. **Dropped / Cleared**
7. **Not checked**

Offer to apply fixes through `tori-dev`.
