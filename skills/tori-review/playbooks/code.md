# Code

Review a diff, branch, PR or module for correctness, boundaries and regressions. A finding survives only when a run proves it. Edit zero tracked files.

**Modes:** Finished (`Ship`, `Fix required`, `Blocked`) or In progress (`On track`, `Risks found`, `Off course`).

## 1. Scope, Intent & Diff Type

Resolve the named diff, branch (merge base through the working tree, untracked source included), PR or module. Restate the intent from the user's message, the commits and the PR description. When an approved plan covers the change, compare the diff with each of its steps: a missing, extra or wrong step is a finding that quotes the plan line, and the diff is its proof. Classify the diff type per [`code-checklist.md`](../references/code-checklist.md).

## 2. Gates First

Run the gates the target repo's root `AGENTS.md` lists (typecheck, lint, test). A failing gate is a proven finding. When the diff touches a UI file, also run `node <tori-review>/scripts/scan.mjs <changed UI files> --since <base>` and check that each changed control keeps its accessible name, focus and keyboard path.

## 3. Risk Pass & Adversarial Proof

Walk each applicable Pass 1 class in [`code-checklist.md`](../references/code-checklist.md) and run its adversarial brief against every suspected defect. For a `boundary` diff, also run [`blast-radius.md`](../references/blast-radius.md). Keep only failures that a command reproduced and that break the intent. Merge findings that share a root cause and drop style nits.

## 4. State & Comments

When the kickoff also names [`state.md`](./state.md) and [`comments.md`](./comments.md), run them now on the changed files you already read, and judge only what the diff added or changed. Do not rerun a gate or reread a file for them. Otherwise another reviewer owns those checks.

## 5. Report

1. **Verdict**
2. **Intent & Diff Type**
3. **Proven Defects:** `Severity | Where | Command | Observed | Required`, labeled `measured`
4. **Inferred Risks:** `Where | Risk | Certainty Rung`, labeled `inferred`; they block only when code plainly breaks a boundary invariant
5. **Blast Radius** (boundary diffs)
6. **State** and **Comments**, when you ran them: one line each with the counts, then a findings table only if there are findings
7. **Dropped / Cleared**
8. **Not checked**
