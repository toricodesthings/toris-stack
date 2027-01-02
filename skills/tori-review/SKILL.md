---
name: tori-review
description: >-
  Manual only: use it only when the user asks for tori-review by name.
  Front door for Tori reviews: matches the goal to the code (diff
  risk), qa (live behavior), design (UI), motion, repo (conventions), architecture
  (what to reshape), comments or state (implicit state machines) playbook, runs each in a fresh
  subagent that verifies findings, then merges verdicts. Edits
  only to add missing Playwright.
argument-hint: "[review goal, domain, or target]"
disable-model-invocation: true
---

# Tori Review

You route the review; you never score it. The context that built the code carries the builder's assumptions, so a fresh-context subagent judges every domain.

---

## 1. Resolve Goal, Mode & Target

**Goal and target:** whatever the user wrote with the request (Claude Code passes it here: `$ARGUMENTS`).

- **Given** (path, component, route, URL, PR number, branch, repo path, or a name like "the settings sheet"): review that.
- **Empty:** review what is being built now. Take it from this conversation first, then from the current diff.
- **Broad** ("all the design", "everything"): scripts cover all of it, eyes cover the most used. *All the design* is one `design` reviewer that scans every UI folder, measures every route, looks at up to six, and groups findings by cause, because one primitive can explain twenty. *Everything* runs `repo`, `design` when there is UI, and `code` on commits since the last tag. Routes nobody looked at go under **Not checked**.
- **Unclear:** review the likeliest target and name it, with the other candidates, in the report's first line. A wrong guess costs one rerun. When the request also asks for fixes and two targets are equally likely, only review.

`git diff --stat` plus the untracked file names is enough to route. Leave the diff itself and the source to the reviewer.

**Mode:** **Finished** (shipped, ready PR, "review this") or **In progress** (mid-build, partial diff, "check where I'm at"). Each playbook defines its verdicts per mode.

---

## 2. Review Directory

| Domain | Playbook | Reference | Route when |
| --- | --- | --- | --- |
| `code` | [`playbooks/code.md`](./playbooks/code.md) | [`references/code-checklist.md`](./references/code-checklist.md), [`references/blast-radius.md`](./references/blast-radius.md) | Code diff, branch, PR or module: correctness, boundaries, regressions, and run-proven adversarial review |
| `qa` | [`playbooks/qa.md`](./playbooks/qa.md) | [`references/browser.md`](./references/browser.md) | Live app behavior: end-to-end flows, runtime console and network health, or exploratory QA of a running UI, API, worker or CLI |
| `design` | [`playbooks/design.md`](./playbooks/design.md) | [`references/design-rubric.md`](./references/design-rubric.md), [`references/browser.md`](./references/browser.md), [`../tori-design/references/rework.md`](../tori-design/references/rework.md) | UI: a screen, component, page, flow, URL, screenshot, design file, or a diff that changes how a screen looks: new markup, layout, styles, visible copy or motion (motion alone goes to `motion`) |
| `motion` | [`playbooks/motion.md`](./playbooks/motion.md) | [`references/browser.md`](./references/browser.md), [`../tori-design/references/motion-and-physics.md`](../tori-design/references/motion-and-physics.md) | Only about movement: does it feel right, too much of it, what should animate, or motion across the app |
| `repo` | [`playbooks/repo.md`](./playbooks/repo.md) | [`references/repo-checklist.md`](./references/repo-checklist.md), [`../tori-repo/SKILL.md`](../tori-repo/SKILL.md), [`../tori-repo/references/conventions.md`](../tori-repo/references/conventions.md) | Repo structure: `AGENTS.md` files, skills, docs, gates, conventions, or a whole-repo audit |
| `comments` | [`playbooks/comments.md`](./playbooks/comments.md) | [`references/reviewer-brief.md`](./references/reviewer-brief.md) | Code comments and lint or type suppressions in a diff or file set |
| `state` | [`playbooks/state.md`](./playbooks/state.md) | [`references/reviewer-brief.md`](./references/reviewer-brief.md) | Implicit state machines: coupled booleans, optional-field bags, phase flags, or non-exhaustive switches in a diff or module |
| `architecture` | [`playbooks/architecture.md`](./playbooks/architecture.md) | [`references/reviewer-brief.md`](./references/reviewer-brief.md), [`../tori-repo/references/codebase-design.md`](../tori-repo/references/codebase-design.md) | A question about structure: what to reshape, how to make an upcoming change easier, or why code is hard to work in |

`design` already scores motion. Run `motion` instead of it when movement is the whole question, never beside it on one target.

The user may name a domain outright. A target that matches several rows (a PR that restyles a screen and moves folders) runs every matching domain. A logic, prop or attribute edit inside a UI file is `code` alone: that reviewer runs the design scan on it. Every `repo` review also runs `comments` on the repo's source, as its own reviewer.

`architecture` runs only when the user asks about structure, never because a diff matched it.

Every `code` review on source files also covers `state` and `comments`, unless the user asks for `code` alone. Up to 400 changed lines, **one** reviewer runs all three, because they read the same files. Past that, start one reviewer per domain, in parallel.

---

## 3. Dispatch Fresh-Context Reviewers

The user asked for these reviewers by running this skill, or by asking `tori-design` for a review. A harness rule against starting subagents unasked is already met, so never review inline because of it.

**Before a `repo` review, install Playwright.** Run `node <tori-repo>/scripts/playwright.mjs <repo> [<repo> ...]` here, with a 10-minute limit, before any reviewer starts. It adds Playwright and its Chromium to each web app that lacks them, and changes nothing in any other repo (`tori-repo` convention 9 says what counts). A Playwright MCP does not replace it, because a script can't import an MCP. Never ask first; skip it only when the user said to change nothing. Leave the change uncommitted and open the report with what the script printed. When it exits `2`, put the reason there and review anyway.

Start one fresh-context subagent per domain, except the joined `code` review above (several reviewers: start them together, except the browser domains below). The kickoff opens with this line, with `<tori-review>` replaced by this skill's absolute folder path and `<domain>` by the row's name:

```text
Read <tori-review>/references/reviewer-brief.md and <tori-review>/playbooks/<domain>.md before anything else.
```

Add the row's Reference files to that line too, so the reviewer reads everything in its first call (`blast-radius.md` only for a boundary diff; of `rework.md`, only §1, §2 and §4). A joined review names `code.md`, `references/code-checklist.md`, `state.md` and `comments.md`. Then give only:

- the user's goal, in their words;
- the mode;
- the resolved target: paths, URL, branch or PR;
- the absolute paths behind `<tori-review>`, `<tori-design>` and `<tori-repo>`, and that of `typescript-best-practices`. All four folders sit side by side. When one the playbook needs is not installed, the reviewer lists it under **Not checked**.

`design`, `motion` and `qa` on a web UI all explore in the Playwright MCP ([`references/browser.md`](./references/browser.md)). Run them one after the other, never in parallel, so two subagents never race on one browser profile.

Pass file pointers, never your own reasons why the code is right. Do not review in this context while the subagents run.

**No subagent tool:** if this session did not build the target, run each playbook here, one after the other, starting with `references/reviewer-brief.md`. If it did, give the user the kickoff to run in a fresh session, and report no verdict of your own.

---

## 4. Merge & Report

- **One reviewer:** return its report as written.
- **Several reviewers:** open with one **Overall Verdict**: the worst domain verdict wins, and any Blocker blocks **Ship**. `architecture` never changes the Overall Verdict, because it ranks opinions. Follow with a `Domain | Verdict | Blockers | Top Lever` table, then each full domain report, then one combined **Not checked**.

Beyond that Playwright install, edit no file under review. A plan or an architecture report goes under `developer-docs/`, where its playbook says: leave it uncommitted.

**After an `architecture` report:** recommend one candidate. Take it when the request already said to act; otherwise end with it as the offer. Settle its shape with `../you-get-me/references/interview.md` when installed, which asks nothing when the shape is clear, then hand it to `tori-dev` `refine`. Add a candidate the user turns down for a lasting reason to `## Rejected` in `developer-docs/architecture.md`.

When the request asked for fixes, apply them now. Otherwise close with one offer that covers every finding, and one yes applies them all. Either way the review is over and this session does the fixing itself, never through a subagent: UI fixes in the `tori-design` [`rework.md`](../tori-design/references/rework.md) §3 pass order, a `repo` plan per `tori-repo` §5, and everything else through `tori-dev` (`fix` or `refine`). When the target is uncommitted work, leave the fixes uncommitted beside it and push nothing, so the user's unfinished edits never land in a commit. Hand `fix` each finding's `Command` and `Observed` output, so it starts from a failure that is already proven, and delete the review's repro scripts once their fixes are proven. Before you say the fixes are done, rerun the check behind each finding and run every further review the report or your offer promised; name each one you did not run.
