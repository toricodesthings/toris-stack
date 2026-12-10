# The full check

Run this on every `/tori-repo-review`. It is one pass that covers every convention, the same way for a single-app repo and for a monorepo with dozens of packages. Each line is **scan** (`scan.mjs` already decides it: confirm the flag in the file) or **read** (no script can decide it: open the files). Detail for each line is in `tori-repo/references/conventions.md` under the same number.

## 0. Find every unit

1. Run `node <tori-repo>/scripts/scan.mjs <repo>`. Its first two lines list the **waterfall** (every `AGENTS.md` folder) and the **workspace** (every package from pnpm, npm/yarn/bun, Cargo or Go workspaces).
2. The units to check are the root, every **area** (each workspace package or package group in a monorepo; each top-level stack folder in a single-app repo, such as `src/`, `src/server/`, `meter/`), every sub-folder `AGENTS.md`, and `developer-docs/`.
3. Check **every** unit. Never sample: a convention that holds in three areas and breaks in the fourth is drift. For a large monorepo, work area by area and keep one row per area in the report.

## 1. Repo-wide (once per repo)

| # | Check | How |
| --- | --- | --- |
| 1 | No link between any `AGENTS.md` and any `README.md`, either way | scan `cross-link` |
| 2 | No orphan `CLAUDE.md`/`GEMINI.md`, no `CONTEXT.md` | scan `orphan-pointer`, `context-md` |
| 4 | Root `AGENTS.md` exists, has every template section, shared sections word for word, ≤ 900 words | scan `root`, `root-sections`, `shared`, `budget`, `pointer` |
| 4 | Root has ≤ 5 principles | scan `principles` |
| 4 | Root covers who, where to go, terms, cross-area gotchas, commands and gates; no area rule sits in it | read |
| 6 | `developer-docs/` exists, is git-ignored, has `AGENTS.md`, `MANIFESTO.md`, `updates/`, `archive/`; starters only in `_templates/` | scan `dev-docs` |
| 6 | No doc outside `developer-docs/`; committed files name its paths in backticks, never links | scan `stray-docs`, `dev-docs-link` |
| 6 | Plans are named `X.Y.Z.md` with a valid `status:` and `type:`, in flight in `updates/`, shipped in `archive/X.Y.Z/` | scan `plans` |
| 6 | One file per release, and each `status:` line is true | read |
| 8 | Skills only at root `.agents/skills/`, each with a `.claude/skills/` symlink; plugin skills git-ignored with no Claude entry | scan `skills` |
| 8 | One folder per skill, never nested or merged; `name` = folder, `description` ≤ 1,024 chars | scan `skills` |
| 8 | Each skill works in every agent: the description alone triggers it, manual-only skills set all three switches, no body depends on `$ARGUMENTS` | read |
| 9 | Linter, formatter and `jscpd` (≤ 0.7, run by `lint`) for **every** stack in the repo (JS/TS, Rust, Python, Go) | scan `gates` |
| 9 | JS/TS uses pnpm: no `package-lock.json`, no `npm`/`npx` in scripts | scan `pnpm` |
| 9 | No `npm`/`npx` command in any `AGENTS.md`, README or doc | scan `npm-prose` |
| 9 | One repo lint plugin `tools/oxlint-<repo>.mjs` | scan `lint-plugin` |
| 9 | Each lint rule has a failing fixture case | read |
| 9 | Each rule sits on the strongest rung available (type, lint rule, primitive, scan check, one `AGENTS.md` line) | read |
| 9 | Gates actually pass: run `typecheck`, `lint`, `test` and any per-stack check named in the root | run |
| 12 | Complexity ≤ 10, depth ≤ 3, params ≤ 7 at `error`; any baseline override only lists files, never grows | scan `gates` + read the override |

## 2. Per unit (every row of the waterfall and every area)

| # | Check | How |
| --- | --- | --- |
| 2 | `CLAUDE.md` beside it: `@AGENTS.md` first, only `@`-imports the `AGENTS.md` also names | scan `pointer` |
| 3 | Every workspace package or stack folder has an `AGENTS.md` (own or group folder) | scan `area` (monorepo), read (single-app) |
| 3 | First line `# <path> — <job>`; within budget (area 1,200, sub 500, lines ≤ 400 chars); with its ancestors ≤ 8,000 tokens | scan `heading`, `budget`, `context-cost` |
| 3 | Area opens with one paragraph: stack, owns, never does, where tests live | read |
| 3 | Parent lists this unit in one line under "Where to go"; this unit never restates its parent | read |
| 3 | A sub-folder file has earned its place (rules true only inside it, and over-budget parent or often edited alone) | read |
| 5 | Every backticked path exists | scan `stale-path` |
| 5 | Describes the code as it is now: no history, dates, plans, "we used to"; each fact in its nearest home | read |
| 7 | No tests beside source or in `__tests__/`; `tests/` mirrors the source; helpers in `support/`, data in `fixtures/` | scan `tests-beside-source`, `tests-mirror` |
| 9 | No paragraph states a rule a script could check; each such rule is a lint rule, test or scan check | read |
| 11 | Lists its primitives by name; shared components compose them; no second implementation, no headless-base import outside `primitives/` | read + lint config |
| 11 | Duplicates the gate misses (reworded copies, a component copied to change one detail) | read |
| 12 | No function under the limit that still does several things (an `And` in its name) | read |

## 3. Across repos (when several roots are passed)

Every shared root section is identical to the template in every repo, and the same question gets the same answer everywhere: the same tree, gates, test layout and skill placement. List each difference with the repo that is right.

## 4. Verdict

Report per §2 of `SKILL.md`, and add the checklist itself: one table with a row per convention and a column per unit (`root`, each area, `developer-docs`), each cell `✓`, `✗ <finding>`, `n/a: <reason>` (a bare `n/a` is invalid) or `? <why it was not run>`. A repo is **Aligned** only when every cell is `✓` or `n/a: <reason>`; a `?` makes it at best **Drifting**.
