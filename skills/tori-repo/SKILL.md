---
name: tori-repo
description: >-
  Tori's repo conventions, binding in every Tori repo. Load before adding,
  moving or naming a file, folder, area, test, script, skill or doc; writing or
  splitting a function; building a primitive; changing lint or CI; or placing
  AGENTS.md, CLAUDE.md, README.md or developer-docs/. Sets up or aligns repos.
  Not for prose (`tori-agents-writing`), UI (`tori-design`) or UI review
  (`tori-design-review`).
when_to_use: >-
  "fix the drift", "align Wisp with Cadence", "set up a new repo", "add a
  package", "where should this go", "where should this rule go", "should this
  folder get an AGENTS.md", "set up a plan file", "add a lint rule", "dedupe
  this", "make this shared", "this function does too much", "restructure the
  docs". For prose, README, skill or plan writing, use tori-agents-writing; for
  audits, use tori-repo-review.
---

# Tori Repo

Every repo should teach a cold agent everything it needs in two reads, and every repo should do it the same way.

Load the sections the Files table names for your mode. Never work from memory of the rules.

**Scope.** This skill decides *where* things live and *how* agent files are structured. `tori-agents-writing` owns prose, README, skill and plan writing craft. A repo's `developer-docs/MANIFESTO.md` decides *what* the product is and *why*. If a repo's own `AGENTS.md` disagrees with this skill, that is drift: report it and don't quietly follow either one.

## Terms

- **unit:** the root, an area, a sub-folder or `developer-docs/`.
- **waterfall:** every `AGENTS.md` from the root down.
- **shared section:** a template section with no `{placeholder}`, copied word for word.
- **drift:** any difference from these conventions or between repos.
- **baseline:** a lint override that lists today's offending files and only shrinks.
- **walk test:** the cold read of a repo that `tori-repo-review` runs.
- **ICM:** the source framework, credited at the end of this file.
- **`<tori-repo>`:** the folder that holds this `SKILL.md`.

---

## 0. Why the rules exist

- Tori builds alone and agents do most of the typing. Every agent starts cold, with no memory, so the repo itself has to teach it.
- Drift is a defect. The same question gets the same answer in every repo: if Cadence and Wisp do something differently for no reason, one of them is wrong.

---

## 1. The Twelve Conventions

Full detail lives in `references/conventions.md` under the matching number.

1. **`AGENTS.md` is agent truth; `README.md` is for humans.** Never read READMEs for context or cross-link them; load `tori-agents-writing` for prose craft.
2. **Pointers, never copies.** Every `AGENTS.md` has a `CLAUDE.md` (`@AGENTS.md`) beside it; no `CONTEXT.md` or orphan pointers.
3. **The waterfall.** Root → area → sub-folder (`SKILL.md` §4), each within word and token budgets.
4. **The root is small.** Copy `assets/templates/AGENTS.root.md` (with `_Avoid_` terms, the 3-part gotcha bar, and exact shared sections).
5. **Now, once.** Current code only, edited in place, one home per fact, zero stale paths.
6. **`developer-docs/` holds every doc.** Git-ignored, uniform layout (`AGENTS.md`, `MANIFESTO.md`, `updates/`, `archive/`, optional `design/` and `map/`).
7. **`tests/` mirrors the source.** Area `tests/` mirrors source paths; helpers in `support/`, data in `fixtures/`, never beside source.
8. **Skills live at the repo root.** `.agents/skills/` with `.claude/skills/` symlinks; plugin skills git-ignored with no Claude entry.
9. **Deterministic first.** Linter, formatter, `jscpd` ≤ 0.7%, repo lint plugin, and wired CI/hooks; strongest rung wins.
10. **Change by proposal.** Inventory, find referrers, get approval on the migration map, then migrate and verify (`SKILL.md` §5).
11. **Build once, inherit everywhere.** One primitive per shared look or behaviour; deep modules at the seam (`references/codebase-design.md`).
12. **One job per function.** Small functions inside deep modules (`references/codebase-design.md`); lint enforces complexity, depth, and params.

---

## 2. Modes

The first matching row wins.

| Mode | When | Does |
| --- | --- | --- |
| **Align** | the request asks to change, fix, move or align a repo | Start from a `tori-repo-review` report and its plan (if no review plan exists, run `scan.mjs` and check `../tori-repo-review/references/checklist.md` first), then the migration in `SKILL.md` §5. Applies changes only after approval, then re-scans. |
| **Set up** | a new repo | Explore existing files and configs first; confirm before overwriting anything present. Copy `assets/templates/` (root and area `AGENTS.md`, `CLAUDE.md`, `developer-docs/`), fill placeholders, scan. |
| **Add** | a new area, skill or `developer-docs/` folder | Explore existing files first and confirm before overwriting. Place by `SKILL.md` §4, copy its template, update the parent's "Where to go", scan. |
| **Follow** | otherwise (loaded mid-task) | Apply the conventions below to the change in hand: place files, tests and rules where they belong, compose primitives, keep functions to one goal, keep the gates green. No report. Moving or renaming existing files still goes through `SKILL.md` §5. |

Follow loads only the `references/conventions.md` sections the change touches:

| The change | Load conventions |
| --- | --- |
| adds or moves a file or folder | 3, 6, 7, 8 |
| writes or splits a function | 12 |
| adds a shared component, client or primitive | 11 |
| changes lint, format or CI | 9 |
| edits an agent file or a doc | 1, 2, 4, 5, 6 (plus `tori-agents-writing` for prose) |

---

## 3. Scan

`node <tori-repo>/scripts/scan.mjs <repo> [<repo> ...]` checks every convention a script can decide. Run it after every Set up, Add and Align, and keep it at exit 0. Its output is evidence, not a verdict: confirm each flag in the file. A full audit, with the walk test and the read-only checks, is `tori-repo-review`.

---

## Files

| Path | Load or run when | Command |
| --- | --- | --- |
| `references/conventions.md` | the sections in Follow's table; all of it in the other modes | |
| `references/codebase-design.md` | designing, splitting or deepening modules, interfaces, seams or adapters | |
| `references/map.md` | the work touches `developer-docs/map/` | |
| `assets/templates/` | Set up or Add | |
| `scripts/scan.mjs` | every mode except Follow | `node <tori-repo>/scripts/scan.mjs [--json] <repo>…` |
| `scripts/links.py` | a doc changed | `python3 -I <tori-repo>/scripts/links.py <dir> --skip archive` |
| `scripts/index.py` | map cards changed | `python3 -I <tori-repo>/scripts/index.py <folder>…` |
| `scripts/stale.py` | map cards or their cited source changed | `python3 -I <tori-repo>/scripts/stale.py [--stamp F] --map … --repo …` |

---

## 4. The Waterfall

This is ICM's context hierarchy applied recursively. Each level routes down and adds only what is true at that level. Agents load nested files on their own: Codex and Antigravity walk up from the working folder to the root, Gemini CLI scans subdirectories, and Claude Code loads a sub-folder's `CLAUDE.md` when it reads files there. A rule placed at the right depth gets loaded exactly when it's needed.

- **Root:** facts every task needs. Area rules never go here.
- **Area:** always present. This means each app, service, crate or package group: `apps/*` and `packages/` in a monorepo, or distinct stacks such as `src/`, `src/server/` and `meter/` in a single-app repo.
- **Sub-folder:** only when its rules hold *only* inside it, **and** either they would push the area file over budget, or the folder is often edited on its own (a domain, a primitives kit, a rig). If there are one or two such rules, they stay in the area file.
- A child never restates its parent. The parent names each child in one line under "Where to go", so agents that don't load nested files still find it.
- A file over budget splits downward, or moves its facts into code (types, tests, lint). It never moves them sideways into a doc.

---

## 5. Changing a Repo (Align, Add)

1. **Inventory.** List every agent file, doc and test folder. Classify each as truth (`AGENTS.md`), pointer, human (`README.md`), private doc, or dead (stale or superseded: propose `archive/`, never delete).
2. **Find every referrer before proposing a move.** Check links, backticked paths, symlinks, scripts, CI, `.claude/settings*`, lint configs, and sibling repos' `../<repo>/` paths. Nothing inside the tree names its outside consumers, so ask the user.
3. **Propose.** Give a migration map: `Old → New | Role | Referrers | Risk`. Get approval. A dirty working tree is a risk: name the files that are already modified.
4. **Migrate.** Check for case-folded collisions first (on Windows and macOS, `context.md` → `CONTEXT.md` silently overwrites). Use `git mv` for tracked files, copy then verify then remove for untracked ones, and update every referrer in the same change. Moving tests updates their imports, and the test run proves it.
5. **Verify.** Re-run `scan.mjs`, run the repo's gates (typecheck, lint, test), and walk it again.
6. **Reply:** moves applied (Old → New), referrers updated, scan error/warning counts before → after, gates run and their result, anything left unmoved and why, and any outside referrer you couldn't confirm.

---

*Context hierarchy, walk test, budgets and the restructure protocol are adapted from the [ICM Architect](https://arxiv.org/abs/2603.16021) skill by Jake Van Clief, MIT (see `ICM-LICENSE`); `links.py` is used unchanged. Deep-module design in `references/codebase-design.md` is adapted from Matt Pocock's `codebase-design` (`mattpocock/skills`, MIT; see `POCOCK-LICENSE`).*
