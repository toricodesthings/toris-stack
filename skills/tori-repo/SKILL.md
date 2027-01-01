---
name: tori-repo
description: >-
  Manual only: use it only when the user asks for tori-repo by name.
  Repo conventions for Tori repos: where files, folders, areas, tests,
  scripts, skills and docs live; lint and CI wiring; AGENTS.md, CLAUDE.md,
  README.md and developer-docs/ placement. Sets up or aligns repos. Not for
  prose (`tori-agents-writing`), UI (`tori-design`) or reviews
  (`tori-review`).
argument-hint: "[mode, repo path, or convention]"
disable-model-invocation: true
---

# Tori Repo

Every repo should teach a cold agent everything it needs in two reads, and every repo should do it the same way.

Pick your mode first, then load the sections the Files table names for it. Never work from memory of the rules.

**Scope.** This skill decides *where* things live and *how* agent files are structured. `tori-agents-writing` (`../tori-agents-writing/SKILL.md`) decides how they are written. A repo's root `MANIFESTO.md` decides *what* the product is and *why*. If a repo's own `AGENTS.md` disagrees with this skill, that is drift: report it, and don't quietly follow either one.

## Terms

- **unit:** the root, an area, a sub-folder or `developer-docs/`.
- **waterfall:** every `AGENTS.md` from the root down.
- **shared section:** a template section with no `{placeholder}`, copied word for word.
- **drift:** any difference from these conventions or between repos.
- **baseline:** a lint override that lists today's offending files and only shrinks.
- **walk test:** the cold read of a repo that the `tori-review` repo playbook runs.
- **`<tori-repo>`:** the absolute path of the folder that holds this `SKILL.md`. Replace it before running a command.

---

## 0. Why the rules exist

- Tori builds alone and agents do most of the typing. Every agent starts cold, with no memory, so the repo itself has to teach it.
- Drift is a defect. The same question gets the same answer in every repo: if Cadence and Wisp do something differently for no reason, one of them is wrong.

---

## 1. The Twelve Conventions

Full detail lives in `references/conventions.md` under the matching number.

1. **`AGENTS.md` is agent truth, `MANIFESTO.md` the vision, `README.md` for humans.** Foundational guidance and gotchas go in `AGENTS.md`; the app's core vision, at a high level, goes in the root `MANIFESTO.md`, committed. Take rules from `AGENTS.md` only and never cross-link the two; read `../tori-agents-writing/SKILL.md` for prose craft.
2. **Pointers, never copies.** Every `AGENTS.md` has a `CLAUDE.md` (`@AGENTS.md`) beside it and, below the root, an Antigravity rule from `scripts/antigravity.mjs`; no `CONTEXT.md`, orphan pointers, or instructions in other tools' files (`.cursorrules`, `.claude/rules/`).
3. **The waterfall.** Root → area → sub-folder (`SKILL.md` §4), each within word and token budgets.
4. **The root is small.** Copy `assets/templates/AGENTS.root.md` (with `_Avoid_` terms, the 3-part gotcha bar, and exact shared sections).
5. **Now, once.** Only what the agent can't learn from the code, each rule with its reason: current code, edited in place, one home per fact, zero stale paths, no caps or effort words.
6. **`developer-docs/` holds every doc.** Committed except plans and run logs, uniform layout (`AGENTS.md`, `updates/`, `archive/`, optional `design/` and `map/`).
7. **`tests/` mirrors the source.** Area `tests/` mirrors source paths; helpers in `support/`, data in `fixtures/`, never beside source.
8. **Skills live at the repo root.** `.agents/skills/` with `.claude/skills/` symlinks; plugin skills git-ignored with no Claude entry.
9. **Deterministic first.** Linter, formatter, `jscpd` ≤ 0.7%, repo lint plugin, `.tori-hooks.json`, wired CI/hooks, and deny rules for what can't be undone; strongest rung wins.
10. **Change by map.** Inventory, find referrers, show the migration map, then migrate and verify (`SKILL.md` §5).
11. **Build once, inherit everywhere.** One primitive per shared look or behaviour; deep modules at the seam (`references/codebase-design.md`).
12. **One job per function.** Small functions inside deep modules (`references/codebase-design.md`); lint enforces complexity, depth, and params.

---

## 2. Modes

The first matching row wins.

| Mode | When | Does |
| --- | --- | --- |
| **Align** | the request asks to change, fix, move or align a repo | Start from the plan of a `tori-review` repo review. With none, run `scan.mjs` and open `references/conventions.md` and `../tori-review/references/repo-checklist.md` in the same call, then work through the checklist. Then follow `SKILL.md` §5: the map comes first, each concern lands in its own commit, and the scan runs again. Finish the tooling too: run `scripts/playwright.mjs` unless `package.json` or the lockfile has uncommitted work, and install and declare a formatter and linter for every language (convention 9). |
| **Set up** | a new repo | Explore existing files and configs first. Never overwrite: add what is missing, keep what exists, and list the differences in the reply. Copy `assets/templates/` (root and area `AGENTS.md`, `CLAUDE.md`, `MANIFESTO.md`, `.gitignore`, `.claude/settings.json`, `t3.json`, `tools/link-plans.mjs`, and `developer-docs/` without `design/` and `map/`). Add a `README.md`, and a `CHANGELOG.md` with an empty `## [Unreleased]`. Fill every `{placeholder}`, or delete its line when nothing fits; write the vision from what the user said and the repo shows, and report it as `Assumed: …`. Run `scripts/antigravity.mjs` and `scripts/playwright.mjs`, then install and declare a formatter and linter for every language (convention 9), scan. |
| **Add** | a new area, skill or `developer-docs/` folder | Explore existing files first and never overwrite one: list the differences instead. Place by `SKILL.md` §4, copy its template, update the parent's "Where to go", run `scripts/antigravity.mjs` when it has an `AGENTS.md`, scan. |
| **Follow** | otherwise (loaded mid-task) | Apply the conventions above to the change in hand: place files, tests and rules where they belong, compose primitives, keep functions to one goal, keep the gates green. No report. Moving or renaming existing files still goes through `SKILL.md` §5. |

Follow loads only the `references/conventions.md` sections the change touches:

| The change | Load conventions |
| --- | --- |
| adds or moves a file or folder | 3, 6, 7, 8 |
| writes or splits a function | 12 |
| adds a shared component, client or primitive | 11 |
| changes lint, format or CI, or adds a language | 9 |
| edits an agent file, doc, guide, PR or commit | 1, 2, 4, 5, 6 (plus read `../tori-agents-writing/SKILL.md` for prose and anti-slop) |
| adds a `.env` file, a publish, deploy or delete command, or edits `.claude/settings*.json` | 9 |

---

## 3. Scan

`node <tori-repo>/scripts/scan.mjs [--fail-on error|major|warn] <repo> [<repo> ...]` checks every convention a script can decide. It exits `2` when a finding matches `--fail-on`, and `1` on a usage error.

- **Run it** after every Set up, Add and Align. In Follow, run it when the change moves files or touches agent files, `developer-docs/`, lint, CI, hooks or skills.
- **Read each flag as evidence:** confirm it in the file, fix it, and scan again until it is clean.
- **CI and hooks** run `--fail-on major`.
- **A full audit** is the `tori-review` repo playbook.

---

## Files

The `.mjs` scripts need Node and git, the `.py` scripts need Python 3 and no packages, and `playwright.mjs` also needs pnpm. A script that cannot run is reported as not checked, never as passed.

| Path | Load or run when | Command |
| --- | --- | --- |
| `references/conventions.md` | the sections in Follow's table; all of it in the other modes | |
| `references/codebase-design.md` | designing, splitting or deepening modules, interfaces, seams or adapters | |
| `references/map.md` | the work touches `developer-docs/map/` | |
| `assets/templates/` | Set up or Add | |
| `assets/templates/developer-docs/design/AGENTS.md` | adding `developer-docs/design/` or a wireframe kit | |
| `scripts/scan.mjs` | Set up, Add, Align, and Follow on structure/docs/gates/skills | `node <tori-repo>/scripts/scan.mjs [--json] [--fail-on error\|major\|warn] <repo>…` |
| `scripts/antigravity.mjs` | an `AGENTS.md` below the root was added, moved or removed | `node <tori-repo>/scripts/antigravity.mjs <repo>` |
| `scripts/playwright.mjs` | Set up, Align, and before every `tori-review` repo review | `node <tori-repo>/scripts/playwright.mjs <repo>…` |
| `scripts/hook-config.mjs` | never by hand: the scan and the plugin hooks read `.tori-hooks.json` through it | |
| `scripts/links.py` | a doc changed | `python3 -I <tori-repo>/scripts/links.py <dir> --skip archive` |
| `scripts/index.py` | map cards changed (`--check` in CI/hooks) | `python3 -I <tori-repo>/scripts/index.py [--check] <folder>…` |
| `scripts/stale.py` | map cards or cited source changed (`--check` in CI/hooks) | `python3 -I <tori-repo>/scripts/stale.py [--check \| --stamp F] --map … --repo …` |

---

## 4. The Waterfall

Each level routes down and adds only what holds at that level. How nested files load differs by agent, so the root tells every agent to read the `AGENTS.md` files down to the folder it edits.

- **Root:** facts every task needs; no area rules.
- **Area:** always present: each app, service, crate or package group (`apps/*`, `packages/` in a monorepo; distinct stacks like `src/`, `src/server/`, `meter/` in a single-app repo).
- **Sub-folder:** only when rules hold *only* inside it **and** either push the area over budget or the folder is often edited alone (a domain, primitives kit, rig). One or two rules stay in the area file.
- A child never restates its parent. Parents list each child in one line under "Where to go".
- Over budget: split downward or move facts into code (types, tests, lint), never sideways into a doc.

---

## 5. Changing a Repo (Align, Add)

1. **Inventory:** list every agent file (including `.claude/settings*.json` and other tools' instruction files), doc and test folder; classify as truth (`AGENTS.md`), pointer, human (`README.md`), doc, private plan, or dead (propose `archive/`, never delete).
2. **Find referrers first:** check links, backticked paths, symlinks, scripts, CI, `.claude/settings*`, lint configs, and sibling `../<repo>/` paths. Report outside consumers you could not check.
3. **Map:** show a migration map (`Old → New | Role | Referrers | Risk`) and go on. Leave files with uncommitted work alone and list them. Stop only where the root **Autonomy** rule says to, and never delete an untracked file that has no copy.
4. **Migrate:** check case-folded collisions first (macOS/Windows); use `git mv` for tracked files (copy → verify → remove for untracked); update all referrers and test imports in the same change. Add deny rules last, in one edit, because they apply as soon as the file is saved. A manifesto leaving `developer-docs/`, or a `developer-docs/` leaving `.gitignore`, follows convention 10, because it can publish private text.
5. **Verify:** re-run `scan.mjs`, repo gates (typecheck, lint, test), and walk test.
6. **Reply:** moves applied, referrers updated, scan counts before → after, gate results, anything unmoved and why, and unconfirmed outside referrers.
