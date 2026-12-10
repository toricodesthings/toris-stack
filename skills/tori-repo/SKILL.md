---
name: tori-repo
description: >-
  Tori's repo conventions, binding in every Tori repo. Load before you add, move or name a file, folder, area, test, script, skill or doc; write or split a function; build a shared component or primitive; change lint, format or CI config; or edit AGENTS.md, CLAUDE.md, README.md or developer-docs/. Also sets up or aligns repos. Not for UI rules (`tori-design`) or design review (`tori-design-review`).
when_to_use: >-
  "fix the drift", "align Wisp with Cadence", "set up a new repo", "add a package", "where should this go", "where should this rule go", "should this folder get an AGENTS.md", "write a plan", "add a lint rule", "dedupe this", "make this shared", "this function does too much", "restructure the docs". For "audit the repo", "check drift" or "full audit", use tori-repo-review. Load it even for a small change that adds a file or a function.
---

# Tori Repo

Every repo should teach a cold agent everything it needs in two reads, and every repo should do it the same way.

Load the sections the Files table names for your mode. Never work from memory of the rules.

**Scope.** This skill decides *where* things live and *how* agent files are written. A repo's `developer-docs/MANIFESTO.md` decides *what* the product is and *why*. If a repo's own `AGENTS.md` disagrees with this skill, that is drift: report it and don't quietly follow either one.

## Terms

- **unit:** the root, an area, a sub-folder or `developer-docs/`.
- **area:** see `SKILL.md` §4.
- **sub-folder:** see `SKILL.md` §4.
- **waterfall:** every `AGENTS.md` from the root down.
- **shared section:** a template section with no `{placeholder}`, copied word for word.
- **primitive:** see convention 11.
- **headless base:** see convention 11.
- **drift:** any difference from these conventions or between repos.
- **baseline:** a lint override that lists today's offending files and only shrinks.
- **walk test:** the cold read of a repo that `tori-repo-review` runs.
- **ICM:** the source framework, credited at the end of this file.
- **`<tori-repo>`:** the folder that holds this `SKILL.md`.

---

## 0. Why the rules exist

- Tori builds alone and agents do most of the typing. Every agent starts cold, with no memory, so the repo itself has to teach it.
- Drift is a defect. The same question gets the same answer in every repo: if Cadence and Wisp do something differently for no reason, one of them is wrong.
- Machines check what machines can check. A rule a script can enforce goes in a script, and review is for what no script can judge.
- One fact, one home. A copy is a contradiction waiting to happen, in docs and in code alike.
- Small and true beats complete. A short `AGENTS.md` that's right today beats a long one that was right in March.

---

## 1. The Twelve Conventions

Each one is detailed in `references/conventions.md` under the same number.

1. **`AGENTS.md` is the truth, for agents only.** `README.md` is for humans only. Agents never read a README for context. Neither file links to the other.
2. **Pointers, never copies.** Every `AGENTS.md` has a `CLAUDE.md` beside it whose first line is `@AGENTS.md`, plus only `@`-imports that the `AGENTS.md` also names. Any other tool-named file (`GEMINI.md`) is a pointer too.
3. **The waterfall.** Root → area → sub-folder (`SKILL.md` §4). In a monorepo every app or package group gets its own `AGENTS.md`. A sub-folder gets one only when it has earned it.
4. **The root is small.** It covers who the product is, where to go, terms, principles, gotchas and gates, plus the shared sections copied word for word from `assets/templates/AGENTS.root.md`. It stays under 900 words.
5. **Now, once.** Agent files describe the code as it is today: edit, don't append, and keep history and plans out. Each fact lives in the nearest `AGENTS.md` to the code it describes.
6. **`developer-docs/` holds every doc.** It is git-ignored and laid out the same in every repo: `AGENTS.md`, `MANIFESTO.md`, `updates/`, `archive/`, `design/`, optional `map/` and `_templates/`. Nothing else in the repo holds docs. Plans follow the plan line in `references/conventions.md` convention 6.
7. **`tests/` mirrors the source.** Each area's `tests/` repeats its source tree path for path, optionally under a kind folder (`unit/`, `integration/`). Helpers go in `support/` and data in `fixtures/`. Tests never sit beside source.
8. **Skills live at the repo root.** Every local skill goes in `.agents/skills/<name>/`, symlinked from `.claude/skills/<name>`, so Claude Code, Antigravity, Gemini CLI and Codex all discover it from the root. A plugin skill gets a git-ignored `.agents/skills/` symlink and no `.claude/skills/` entry, so it never loads twice.
9. **Deterministic first.** Every repo, in every language, has a linter, a formatter and a duplicate gate held at ≤ 0.7%. A convention a script can check becomes a lint rule, a test or a `scan.mjs` check, never an `AGENTS.md` paragraph; `AGENTS.md` holds only what no script can check. Script output outranks agent review.
10. **Change by proposal.** Inventory, find every referrer, present a migration map, get approval, then copy, verify and remove (`SKILL.md` §5). Never move first.
11. **Build once, inherit everywhere.** Every shared behaviour or look has one primitive; shared components compose it, features compose those. Change the primitive and the whole app follows. A second copy of a primitive is banned, frontend and backend.
12. **One job per function.** No god functions: a function achieves one goal, two at most. Lint holds it: cyclomatic complexity ≤ 10, nesting depth ≤ 3, parameters ≤ 7. Over the limit means split by goal, never raise the limit.

---

## 2. Modes

The first matching row wins.

| Mode | When | Does |
| --- | --- | --- |
| **Align** | the request asks to change, fix, move or align a repo | Start from a `tori-repo-review` report and its plan (run the review first if there is none), then the migration in `SKILL.md` §5. Applies changes only after approval, then re-scans. An old `_tools` folder under `developer-docs/` or `map/` moves to `archive/` when nothing else references it. |
| **Set up** | a new repo | Copy `assets/templates/` (root and area `AGENTS.md`, `CLAUDE.md`, `developer-docs/`), fill the placeholders, scan. |
| **Add** | a new area, skill or `developer-docs/` folder | Place it by `SKILL.md` §4, copy its template, update the parent's "Where to go", scan. |
| **Follow** | otherwise (loaded mid-task) | Apply the conventions below to the change in hand: place files, tests and rules where they belong, compose primitives, keep functions to one goal, keep the gates green. No report. Moving or renaming existing files still goes through `SKILL.md` §5. |

Follow loads only the `references/conventions.md` sections the change touches:

| The change | Load conventions |
| --- | --- |
| adds or moves a file or folder | 3, 6, 7, 8 |
| writes or splits a function | 12 |
| adds a shared component, client or primitive | 11 |
| changes lint, format or CI | 9 |
| edits an agent file or a doc | 1, 2, 4, 5, 6 |

Auditing a repo, one or several, is the `tori-repo-review` skill: it runs the scan, the gates, the walk test and the full checklist, then proposes a plan.

---

## 3. Scan

`node <tori-repo>/scripts/scan.mjs <repo> [<repo> ...]` checks every convention a script can decide. Run it after every Set up, Add and Align, and keep it at exit 0. Its output is evidence, not a verdict: confirm each flag in the file. A full audit, with the walk test and the read-only checks, is `tori-repo-review`.

---

## Files

| Path | Load or run when | Command |
| --- | --- | --- |
| `references/conventions.md` | the sections in Follow's table; all of it in the other modes | |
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

Budgets: root ≤ 900 words, area ≤ 1,200, sub-folder ≤ 500, and no line over 400 characters. A 2,000-character bullet is a paragraph pretending to be a rule.

---

## 5. Changing a Repo (Align, Add)

1. **Inventory.** List every agent file, doc and test folder. Classify each as truth (`AGENTS.md`), pointer, human (`README.md`), private doc, or dead (stale or superseded: propose `archive/`, never delete).
2. **Find every referrer before proposing a move.** Check links, backticked paths, symlinks, scripts, CI, `.claude/settings*`, lint configs, and sibling repos' `../<repo>/` paths. Nothing inside the tree names its outside consumers, so ask the user.
3. **Propose.** Give a migration map: `Old → New | Role | Referrers | Risk`. Get approval. A dirty working tree is a risk: name the files that are already modified.
4. **Migrate.** Check for case-folded collisions first (on Windows and macOS, `context.md` → `CONTEXT.md` silently overwrites). Use `git mv` for tracked files, copy then verify then remove for untracked ones, and update every referrer in the same change. Moving tests updates their imports, and the test run proves it.
5. **Verify.** Re-run `scan.mjs`, run the repo's gates (typecheck, lint, test), and walk it again.
6. **Reply:** moves applied (Old → New), referrers updated, scan error/warning counts before → after, gates run and their result, anything left unmoved and why, and any outside referrer you couldn't confirm.

---

---

*Context hierarchy, walk test, budgets and the restructure protocol are adapted from the [ICM Architect](https://arxiv.org/abs/2603.16021) skill by Jake Van Clief, MIT (see `ICM-LICENSE`). `links.py` is used unchanged.*
