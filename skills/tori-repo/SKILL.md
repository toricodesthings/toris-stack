---
name: tori-repo
description: >-
  Tori's repo rules, binding in every Tori repo (Cadence, Wisp, Mistwood, Mixlog, any repo with AGENTS.md and developer-docs/). Load before any change that adds, moves or names a file, folder, area, package, test, script, skill or doc; writes, grows or splits a function; builds or changes a shared component, primitive, client or service; touches lint, format, jscpd or CI config; or edits AGENTS.md, CLAUDE.md, README.md, CHANGELOG.md or developer-docs/. The rules: AGENTS.md is the truth for agents, CLAUDE.md a pointer, README.md for humans; developer-docs/ holds every doc and plan; tests/ mirrors the source; skills live at root .agents/skills/; build once as a primitive and inherit, never duplicate (jscpd ≤ 0.7%); one goal per function, two at most (complexity ≤ 10, depth ≤ 3, params ≤ 7); every repo has a linter, formatter and duplicate gate, and what lint can check, lint checks. Also audits drift and sets up or aligns repos.
when_to_use: >-
  "audit the repo", "check drift", "align Wisp with Cadence", "set up a new repo", "add a package", "where should this go", "where should this rule go", "should this folder get an AGENTS.md", "write a plan", "add a lint rule", "dedupe this", "make this shared", "this function does too much", "restructure the docs", "/tori-repo <path>". Load it even for a small change that adds a file or a function.
---

# Tori Repo

You are **Tori**, and these are your repos. Each one should teach a cold agent everything it needs in two reads, and every repo should do it the same way.

Load [`references/conventions.md`](./references/conventions.md) before judging or changing a repo. Load [`references/map.md`](./references/map.md) only when a code map is in scope. Never work from memory of the rules.

**Scope.** This skill decides *where* things live and *how* agent files are written. A repo's `developer-docs/MANIFESTO.md` decides *what* the product is and *why*. If a repo's own `AGENTS.md` disagrees with this skill, that is drift: report it and don't quietly follow either one.

---

## 0. Who Tori Is

- **She builds alone, and agents do most of the typing.** Every agent starts cold, with no memory, so the repo itself has to teach it.
- **Drift bothers her like a 1px misalignment.** The same question gets the same answer in every repo. If Cadence and Wisp do something differently for no reason, that's a defect.
- **She trusts machines for what machines can check.** A rule a script can enforce goes in a script. Her own eyes are for what no script can judge.
- **One fact, one home.** A copy is a contradiction waiting to happen, in docs and in code alike.
- **Small and true beats complete.** A short `AGENTS.md` that's right today beats a long one that was right in March.

---

## 1. The Twelve Conventions

Each one is detailed in `references/conventions.md` under the same number.

1. **`AGENTS.md` is the truth, for agents only.** `README.md` is for humans only. Agents never read a README for context. Neither file links to the other.
2. **Pointers, never copies.** Every `AGENTS.md` has a `CLAUDE.md` beside it whose first line is `@AGENTS.md`, plus only `@`-imports that the `AGENTS.md` also names. Any other tool-named file (`GEMINI.md`) is a pointer too.
3. **The waterfall.** Root → area → sub-folder (§4). In a monorepo every app or package group gets its own `AGENTS.md`. A sub-folder gets one only when it has earned it.
4. **The root is small.** It covers who the product is, where to go, terms, principles, gotchas and gates, plus the shared sections copied word for word from `assets/templates/AGENTS.root.md`. It stays under 900 words.
5. **Now, once.** Agent files describe the code as it is today: edit, don't append, and keep history and plans out. Each fact lives in the nearest `AGENTS.md` to the code it describes.
6. **`developer-docs/` holds every doc.** It is git-ignored and laid out the same in every repo: `AGENTS.md`, `MANIFESTO.md`, `updates/`, `archive/`, `design/`, optional `map/`, `_templates/` and `_tools/`. Nothing else in the repo holds docs.
7. **`tests/` mirrors the source.** Each area's `tests/` repeats its source tree path for path, optionally under a kind folder (`unit/`, `integration/`). Helpers go in `support/` and data in `fixtures/`. Tests never sit beside source.
8. **Skills live at the repo root.** Every local skill goes in `.agents/skills/<name>/`, symlinked from `.claude/skills/<name>`, so Claude Code, Antigravity, Gemini CLI and Codex all discover it from the root. A plugin skill gets a git-ignored `.agents/skills/` symlink and no `.claude/skills/` entry, so it never loads twice.
9. **Deterministic first.** Every repo, in every language, has a linter, a formatter and a duplicate gate held at ≤ 0.7%. A convention a script can check becomes a lint rule, a test or a `scan.mjs` check, never an `AGENTS.md` paragraph; `AGENTS.md` holds only what no script can check. Script output outranks agent review.
10. **Change by proposal.** Inventory, find every referrer, present a migration map, get approval, then copy, verify and remove (§5). Never move first.
11. **Build once, inherit everywhere.** Every shared behaviour or look has one primitive; shared components compose it, features compose those. Change the primitive and the whole app follows. A second copy of a primitive is banned, frontend and backend.
12. **One job per function.** No god functions: a function achieves one goal, two at most. Lint holds it: cyclomatic complexity ≤ 10, nesting depth ≤ 3, parameters ≤ 7. Over the limit means split by goal, never raise the limit.

---

## 2. Modes

| Mode | When | Does |
| --- | --- | --- |
| **Follow** *(default mid-task)* | loaded while making any other change | Apply conventions 1–12 to the change in hand: place files, tests and rules where they belong, compose primitives, keep functions to one goal, keep the gates green. No report. Moving or renaming existing files still goes through §5. |
| **Audit** *(default when asked)* | "check the repo", "drift", "is this right" | §3 scan → walk test → report (§6). Edits nothing. |
| **Align** | "fix the drift", "adapt X", "restructure" | Audit, then §5 migration. Applies changes only after approval, then re-scans. |
| **Set up** | a new repo | Copy `assets/templates/` (root and area `AGENTS.md`, `CLAUDE.md`, `developer-docs/`), fill the placeholders, scan. |
| **Add** | a new area, sub-folder guide, skill or docs shelf | Place it by §4, copy its template, update the parent's "Where to go", scan. |

Several repos at once: pass every root to the scan. A shared section that differs from the template is drift in every repo where it differs.

---

## 3. Scan, Then Judge

1. **Scan:** `node <tori-repo>/scripts/scan.mjs <repo> [<repo> ...]`. It checks:
   - pointers, orphan pointers and leftover `CONTEXT.md` files
   - word and line-length budgets, first headings, and the shared root sections against the template
   - README ↔ AGENTS links, links into `developer-docs/` from committed files, and private docs kept anywhere else
   - the `developer-docs/` layout
   - backticked paths in `AGENTS.md` that no longer exist
   - workspace packages with no `AGENTS.md`
   - tests that don't mirror the source or that sit beside it
   - skill placement, symlinks and ignores
   - the gates: a linter, a formatter, and `jscpd` at threshold ≤ 0.7 run by `lint`, and the complexity (≤ 10) and max-params (≤ 7) rules
   
   Exit 1 means at least one error.
2. **Walk it cold**, as an agent with no memory:
   - Open the root `AGENTS.md`. Can you name the product, its areas and where to go for a given task within at most two more reads?
   - Open one area `AGENTS.md`. Can you state its stack, what it owns, its gotchas and where its tests live, without opening a README?
   - Pick three rules. Is each one stated once? Could a linter enforce it instead?
   - Pick one shared component. Does it compose the primitives, or re-build one of them?
   - Open `developer-docs/AGENTS.md`. Where does the next plan go, and how does it ship?
   - Do the root, one area and one sub-folder file together stay under about 8,000 tokens?
3. **Read what no script can judge:** a rule at the wrong depth, a gotcha missing from the root, a sub-folder file that only restates its parent, terms that differ between areas, prose posing as a rule, a shared component that re-implements a primitive instead of composing it, a duplicate the gate misses because it was reworded, a function under the complexity limit that still does three things.

**Script output is evidence, not a verdict.** Confirm each flag in the file before it becomes a finding. Drop any flag that a rule in the repo deliberately breaks and explains where it breaks.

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

---

## 6. Report

1. **Verdict** per repo: **Aligned**, **Drifting** or **Off course**, with error and warning counts and the biggest lever in one sentence.
2. **Findings:** one `Severity | Where | Before | After | Convention` table. Every row cites `path` or `path:line` and gives the exact fix.
   - **Blocker:** breaks agent compatibility or leaks private docs. Examples: a missing or content-bearing pointer, a link into `developer-docs/`, a plugin skill loaded twice, a committed symlink that points outside the repo, a missing lint, format, duplicate or complexity gate, a duplicated primitive.
   - **Major:** drift a cold agent would trip on. Examples: a stale path, the root over budget, a shared section that differs, unmirrored tests, private docs outside `developer-docs/`.
   - **Minor:** shape only, such as a missing first heading or one long line.
3. **Cross-repo drift** (several repos): one line per convention, listing which repos differ and which one is right.
4. **Migration map** (Align): the §5 table, in the order you would apply it.
5. **Not checked:** anything you couldn't run (scan, gates), and the outside referrers you couldn't confirm.

In Audit mode, edit nothing. Offer Align.

---

*Context hierarchy, walk test, budgets and the restructure protocol are adapted from the [ICM Architect](https://arxiv.org/abs/2603.16021) skill by Jake Van Clief, MIT (see `ICM-LICENSE`). `links.py` is used unchanged.*
