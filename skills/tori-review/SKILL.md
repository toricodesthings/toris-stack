---
name: tori-review
description: >-
  Manual only: use it only when the user asks for tori-review by name.
  One front door for every Tori review: matches the goal to the code (diff
  risk), qa (live behavior), design (UI), repo (conventions), comments or
  state (implicit state machines) playbook, runs each in a fresh-context
  subagent that verifies every finding, then merges verdicts. Never edits.
argument-hint: "[review goal, domain, or target]"
disable-model-invocation: true
---

# Tori Review

You route the review; you never score it. The context that built the code carries the builder's assumptions, so every domain is judged by a fresh-context subagent.

---

## 1. Resolve Goal, Mode & Target

**Goal and target:** whatever the user wrote with the request (Claude Code passes it here: `$ARGUMENTS`).

- **Given** (path, component, route, URL, PR number, branch, repo path, or a name like "the settings sheet"): review that.
- **Empty:** review what is being built now. Take it from this conversation first, then from the current diff (`git diff` plus untracked files).
- **Unclear:** ask only when the target is empty and neither source names one thing, when they point at different things, or when a name matches more than one target. List the candidates so the user can pick.

**Mode:** **Finished** (shipped, ready PR, "review this") or **In progress** (mid-build, partial diff, "check where I'm at"). Each playbook defines its verdicts per mode.

---

## 2. Review Directory

| Domain | Playbook | Reference | Route when |
| --- | --- | --- | --- |
| `code` | [`playbooks/code.md`](./playbooks/code.md) | [`references/code-checklist.md`](./references/code-checklist.md), [`references/blast-radius.md`](./references/blast-radius.md) | Code diff, branch, PR or module: correctness, boundaries, regressions, and run-proven adversarial review |
| `qa` | [`playbooks/qa.md`](./playbooks/qa.md) | [`references/reviewer-brief.md`](./references/reviewer-brief.md) | Live app behavior: end-to-end flows, runtime console and network health, or exploratory QA of a running UI, API, worker or CLI |
| `design` | [`playbooks/design.md`](./playbooks/design.md) | [`references/design-rubric.md`](./references/design-rubric.md) | UI: a screen, component, page, flow, URL, screenshot, design file, or a diff touching UI files |
| `repo` | [`playbooks/repo.md`](./playbooks/repo.md) | [`references/repo-checklist.md`](./references/repo-checklist.md) | Repo structure: `AGENTS.md` files, skills, docs, gates, conventions, or a whole-repo audit |
| `comments` | [`playbooks/comments.md`](./playbooks/comments.md) | [`references/reviewer-brief.md`](./references/reviewer-brief.md) | Code comments and lint or type suppressions in a diff or file set |
| `state` | [`playbooks/state.md`](./playbooks/state.md) | [`references/reviewer-brief.md`](./references/reviewer-brief.md) | Implicit state machines: coupled booleans, optional-field bags, phase flags, or non-exhaustive switches in a diff or module |

The user may name a domain outright. A target that matches several rows (a PR touching UI and repo structure) runs every matching domain. Every `repo` review also runs `comments` on the repo's source, as its own reviewer. Every `code` review on source files also runs `state` and `comments` in parallel, unless the user asks for `code` alone.

---

## 3. Dispatch Fresh-Context Reviewers

The user asked for these reviewers by running this skill, or by asking `tori-design` for a review. A harness rule against starting subagents unasked is already met, so never review inline because of it.

For each selected domain, start one fresh-context subagent (several domains: start them together, except the browser domains below). Its kickoff opens with this line, with `<tori-review>` replaced by this skill's absolute folder path and `<domain>` by the row's name:

```text
Read <tori-review>/references/reviewer-brief.md and <tori-review>/playbooks/<domain>.md before anything else.
```

Then give only:

- the user's goal, in their words;
- the mode;
- the resolved target: paths, URL, branch or PR;
- the absolute paths behind `<tori-review>`, `<tori-design>` and `<tori-repo>`, and that of `typescript-best-practices`. All four folders sit side by side. When one the playbook needs is not installed, the reviewer lists it under **Not checked**.

Domains that drive the browser MCP (`qa`, and `design` when it uses Playwright MCP) run one after the other, never in parallel, so two subagents never race on one browser profile. When a reviewer has no browser MCP, it reports `Not checked (no browser MCP)` and writes no script.

Pass file pointers, never your own reasons why the code is right. Do not review in this context while the subagents run.

**No subagent tool:** if this session did not build the target, run each playbook here, one after the other, starting with `references/reviewer-brief.md`. If it did, give the user the kickoff to run in a fresh session, and report no verdict of your own.

---

## 4. Merge & Report

- **One domain:** return the reviewer's report as written.
- **Several domains:** open with one **Overall Verdict**: the worst domain verdict wins, and any Blocker blocks **Ship**. Follow with a `Domain | Verdict | Blockers | Top Lever` table, then each full domain report, then one combined **Not checked**.

Edit zero tracked files. A playbook that ends in an update plan writes it under the git-ignored `developer-docs/updates/`.

Close by offering the fixes, and wait for approval. Once the user approves, the review is over and this session applies them: UI fixes in the `tori-design` §4 pass order, a `repo` plan per `tori-repo` §5, and everything else through `tori-dev` (`fix` or `refine`).

---

## 5. Adding a Review Domain

A new review type is one file, `playbooks/<domain>.md` (no frontmatter), plus optional `references/<domain>-*.md` and `scripts/`, and one row in §2. It never becomes a new top-level `skills/*-review/` skill.
