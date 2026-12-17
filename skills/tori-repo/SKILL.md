---
name: tori-repo
description: >-
  Repo conventions binding in every Tori repo. Load before adding, moving or
  naming files, folders, areas, tests, scripts, skills or docs; splitting
  functions; building primitives; changing lint or CI; or placing AGENTS.md,
  CLAUDE.md, README.md or developer-docs/. Sets up or aligns repos. Not for
  prose, PRs or slop (`tori-agents-writing`), UI (`tori-design`) or UI review
  (`tori-review`, design playbook).
when_to_use: >-
  "fix the drift", "align Wisp with Cadence", "set up a new repo", "add a
  package", "where should this go", "where should this rule go", "should this
  folder get an AGENTS.md", "set up a plan file", "add a lint rule", "dedupe
  this", "make this shared", "this function does too much", "restructure the
  docs". For prose, README, guide, PR, commit, skill, plan or anti-slop edits,
  use tori-agents-writing; for audits, use tori-review.
---

# Tori Repo

Every repo should teach a cold agent everything it needs in two reads, and every repo should do it the same way.

Load the sections the Files table names for your mode. Never work from memory of the rules.

**Scope.** This skill decides *where* things live and *how* agent files are structured. `tori-agents-writing` owns prose, README, guide, PR, commit, skill, plan and anti-slop writing craft. A repo's `developer-docs/MANIFESTO.md` decides *what* the product is and *why*. If a repo's own `AGENTS.md` disagrees with this skill, that is drift: report it and don't quietly follow either one.

## Terms

- **unit:** the root, an area, a sub-folder or `developer-docs/`.
- **waterfall:** every `AGENTS.md` from the root down.
- **shared section:** a template section with no `{placeholder}`, copied word for word.
- **drift:** any difference from these conventions or between repos.
- **baseline:** a lint override that lists today's offending files and only shrinks.
- **walk test:** the cold read of a repo that the `tori-review` repo playbook runs.
- **ICM:** the source framework, credited at the end of this file.
- **`<tori-repo>`:** the folder that holds this `SKILL.md`.

---

## 0. Why the rules exist

- Tori builds alone and agents do most of the typing. Every agent starts cold, with no memory, so the repo itself has to teach it.
- Drift is a defect. The same question gets the same answer in every repo: if Cadence and Wisp do something differently for no reason, one of them is wrong.

---

## 1. The Twelve Conventions

Full detail lives in `references/conventions.md` under the matching number.

1. **`AGENTS.md` is agent truth; `README.md` is for humans.** Take rules from `AGENTS.md` only and never cross-link the two; load `tori-agents-writing` for prose craft.
2. **Pointers, never copies.** Every `AGENTS.md` has a `CLAUDE.md` (`@AGENTS.md`) beside it; no `CONTEXT.md`, orphan pointers, or instructions in other tools' files (`.cursorrules`, `.claude/rules/`).
3. **The waterfall.** Root → area → sub-folder (`SKILL.md` §4), each within word and token budgets.
4. **The root is small.** Copy `assets/templates/AGENTS.root.md` (with `_Avoid_` terms, the 3-part gotcha bar, and exact shared sections).
5. **Now, once.** Only what the agent can't learn from the code, each rule with its reason: current code, edited in place, one home per fact, zero stale paths, no caps or effort words.
6. **`developer-docs/` holds every doc.** Git-ignored, uniform layout (`AGENTS.md`, `MANIFESTO.md`, `updates/`, `archive/`, optional `design/` and `map/`).
7. **`tests/` mirrors the source.** Area `tests/` mirrors source paths; helpers in `support/`, data in `fixtures/`, never beside source.
8. **Skills live at the repo root.** `.agents/skills/` with `.claude/skills/` symlinks; plugin skills git-ignored with no Claude entry.
9. **Deterministic first.** Linter, formatter, `jscpd` ≤ 0.7%, repo lint plugin, wired CI/hooks, and deny rules for what can't be undone; strongest rung wins.
10. **Change by proposal.** Inventory, find referrers, get approval on the migration map, then migrate and verify (`SKILL.md` §5).
11. **Build once, inherit everywhere.** One primitive per shared look or behaviour; deep modules at the seam (`references/codebase-design.md`).
12. **One job per function.** Small functions inside deep modules (`references/codebase-design.md`); lint enforces complexity, depth, and params.

---

## 2. Modes

The first matching row wins.

| Mode | When | Does |
| --- | --- | --- |
| **Align** | the request asks to change, fix, move or align a repo | Start from a `tori-review` repo report and its plan (if no review plan exists, run `scan.mjs` and check `../tori-review/references/repo-checklist.md` first), then the migration in `SKILL.md` §5. Applies changes only after approval, then re-scans. |
| **Set up** | a new repo | Explore existing files and configs first; confirm before overwriting anything present. Copy `assets/templates/` (root and area `AGENTS.md`, `CLAUDE.md`, `.claude/settings.json`, `developer-docs/`), fill placeholders, scan. |
| **Add** | a new area, skill or `developer-docs/` folder | Explore existing files first and confirm before overwriting. Place by `SKILL.md` §4, copy its template, update the parent's "Where to go", scan. |
| **Follow** | otherwise (loaded mid-task) | Apply the conventions below to the change in hand: place files, tests and rules where they belong, compose primitives, keep functions to one goal, keep the gates green. No report. Moving or renaming existing files still goes through `SKILL.md` §5. |

Follow loads only the `references/conventions.md` sections the change touches:

| The change | Load conventions |
| --- | --- |
| adds or moves a file or folder | 3, 6, 7, 8 |
| writes or splits a function | 12 |
| adds a shared component, client or primitive | 11 |
| changes lint, format or CI | 9 |
| edits an agent file, doc, guide, PR or commit | 1, 2, 4, 5, 6 (plus `tori-agents-writing` for prose and anti-slop) |
| adds a `.env` file, a publish, deploy or delete command, or edits `.claude/settings*.json` | 9 |

---

## 3. Scan

`node <tori-repo>/scripts/scan.mjs [--fail-on error|major|warn] <repo> [<repo> ...]` checks every convention a script can decide (exit `2` when findings match `--fail-on`). Run it after every Set up, Add, Align, and in Follow whenever a change adds/moves files, edits `AGENTS.md`/`CLAUDE.md`/`developer-docs/`, or changes lint, CI, hooks, or skills. CI and hooks run `--fail-on major` (or `--strict`). Its output is evidence, not a verdict: confirm each flag in the file. A full audit, with the walk test and the read-only checks, is the `tori-review` repo playbook.

---

## Files

| Path | Load or run when | Command |
| --- | --- | --- |
| `references/conventions.md` | the sections in Follow's table; all of it in the other modes | |
| `references/codebase-design.md` | designing, splitting or deepening modules, interfaces, seams or adapters | |
| `references/map.md` | the work touches `developer-docs/map/` | |
| `assets/templates/` | Set up or Add | |
| `assets/templates/developer-docs/design/AGENTS.md` | adding `developer-docs/design/` or a wireframe kit | |
| `scripts/scan.mjs` | Set up, Add, Align, and Follow on structure/docs/gates/skills | `node <tori-repo>/scripts/scan.mjs [--json] [--fail-on error\|major\|warn] <repo>…` |
| `scripts/links.py` | a doc changed | `python3 -I <tori-repo>/scripts/links.py <dir> --skip archive` |
| `scripts/index.py` | map cards changed (`--check` in CI/hooks) | `python3 -I <tori-repo>/scripts/index.py [--check] <folder>…` |
| `scripts/stale.py` | map cards or cited source changed (`--check` in CI/hooks) | `python3 -I <tori-repo>/scripts/stale.py [--check \| --stamp F] --map … --repo …` |

---

## 4. The Waterfall

ICM's context hierarchy applied recursively: each level routes down and adds only what holds at that level. Agents load nested files automatically (Codex/Antigravity walk up, Gemini CLI scans subdirectories, Claude Code loads sub-folder `CLAUDE.md` on read).

- **Root:** facts every task needs; no area rules.
- **Area:** always present — each app, service, crate or package group (`apps/*`, `packages/` in a monorepo; distinct stacks like `src/`, `src/server/`, `meter/` in a single-app repo).
- **Sub-folder:** only when rules hold *only* inside it **and** either push the area over budget or the folder is often edited alone (a domain, primitives kit, rig). One or two rules stay in the area file.
- A child never restates its parent. Parents list each child in one line under "Where to go".
- Over budget: split downward or move facts into code (types, tests, lint), never sideways into a doc.

---

## 5. Changing a Repo (Align, Add)

1. **Inventory:** list every agent file (including `.claude/settings*.json` and other tools' instruction files), doc and test folder; classify as truth (`AGENTS.md`), pointer, human (`README.md`), private doc, or dead (propose `archive/`, never delete).
2. **Find referrers first:** check links, backticked paths, symlinks, scripts, CI, `.claude/settings*`, lint configs, and sibling `../<repo>/` paths; ask the user about outside consumers.
3. **Propose:** present a migration map (`Old → New | Role | Referrers | Risk`) and name dirty files; wait for approval.
4. **Migrate:** check case-folded collisions first (macOS/Windows); use `git mv` for tracked files (copy → verify → remove for untracked); update all referrers and test imports in the same change. Add deny rules last, in one edit, because they apply as soon as the file is saved.
5. **Verify:** re-run `scan.mjs`, repo gates (typecheck, lint, test), and walk test.
6. **Reply:** moves applied, referrers updated, scan counts before → after, gate results, anything unmoved and why, and unconfirmed outside referrers.

---

*Context hierarchy, walk test, budgets and the restructure protocol are adapted from the [ICM Architect](https://arxiv.org/abs/2603.16021) skill by Jake Van Clief, MIT (see `ICM-LICENSE`); `links.py` is used unchanged. Deep-module design in `references/codebase-design.md` is adapted from Matt Pocock's `codebase-design` (`mattpocock/skills`, MIT; see `POCOCK-LICENSE`), and code reader-load rules from Lauren Tan's `principle-minimize-reader-load` (`cursor/plugins` `pstack`, MIT; see `PSTACK-LICENSE`).*
