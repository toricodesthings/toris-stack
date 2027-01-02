# The full check

Run this on every `tori-review` repo review. One pass covers every convention, the same way for a single-app repo and a monorepo. Each line is **scan** (`scan.mjs` decides it: confirm the flag in the file) or **read** (no script can decide it: open the files). Detail lives in `tori-repo/references/conventions.md` under the matching number.

## 0. Find every unit

1. Run `node <tori-repo>/scripts/scan.mjs <repo>`. Its first two lines list the **waterfall** and the **workspace**.
2. Units follow `tori-repo/SKILL.md` §4: the root, every area, every sub-folder `AGENTS.md`, `developer-docs/`, and each workflow folder in it (`updates/`, `design/`, `map/`).
3. Check **every** unit; never sample. In a large monorepo, work area by area with one column per unit in the report.

## 1. Repo-wide (once per repo)

| # | Check | How |
| --- | --- | --- |
| 1 | No link between any `AGENTS.md` and any `README.md`, either way | scan `cross-link` |
| 1 | `MANIFESTO.md` is at the root, committed and imported by the root `CLAUDE.md`, with no second copy in `developer-docs/` | scan `manifesto` |
| 1 | The manifesto holds only the app's core vision, at a high level; guidance, commands and gotchas sit in `AGENTS.md` | read |
| 2 | Every `AGENTS.md` below the root has its generated Antigravity rule in `.agents/rules/`, committed, under 24,000 bytes with its include, and no other rule file is there | scan `rule-pointer` |
| 2 | No orphan `CLAUDE.md`/`GEMINI.md`, no `CONTEXT.md` | scan `orphan-pointer`, `context-md` |
| 2 | Each workflow folder's `AGENTS.md` has Inputs (with `Skip:`), Process, Outputs and Check | scan `contract` |
| 2 | Each contract is true: its inputs are what the work needs and no more, its steps are followed, and its Check is one a person or script can do | read |
| 2 | No agent instructions in other tools' files (`.cursorrules`, `.cursor/rules/`, `.github/copilot-instructions.md`, `.claude/rules/`, `CLAUDE.local.md`, a `GEMINI.md` with content); their live rules moved into the nearest `AGENTS.md` | scan `directives` + read each one |
| 4 | Root `AGENTS.md` exists, has every template section, shared sections word for word, ≤ 900 words | scan `root`, `root-sections`, `shared`, `budget`, `pointer` |
| 4 | Root has ≤ 5 principles | scan `principles` |
| 4 | Root covers who, where to go, terms (with `_Avoid_` synonyms on ambiguous terms), gotchas passing the 3-part bar (no superseded traps), commands and gates; no area rule sits in it | read |
| 6 | `developer-docs/` exists, is committed except plans and run logs, has `AGENTS.md`, `updates/`, `archive/`; starters only in `_templates/` | scan `dev-docs` |
| 6 | No doc outside `developer-docs/`; no committed file links to a private plan or run log | scan `stray-docs`, `dev-docs-link` |
| 6 | Every link and Inputs path in `developer-docs/` resolves | scan `doc-links` |
| 6 | **Code map** (when `map/` exists): no stale card, every `_index.md` current | scan `map` |
| 6 | **Code map**: passes the walk test in `tori-repo/references/map.md` | read |
| 6 | Each `[Unreleased]` bullet in `CHANGELOG.md` is ≤ 120 chars | scan `changelog` |
| 6 | Plans are named `X.Y.Z.md` with valid `status:` and `type:`, in flight in `updates/`, shipped in `archive/X.Y.Z/` | scan `plans` |
| 6 | One file per release, and each `status:` line is true | read |
| 6 | `t3.json` and `tools/link-plans.mjs` give a new worktree links to the main checkout's plans | scan `worktree` |
| 6 | **Wireframe kit** (when `developer-docs/design/` exists): `design/wireframes/` has `app-kit/`, every design option lives under `<subject>/{drafts,final,archive}/` and loads from `app-kit/`, keeps what ships in `view/`, the three `wireframe` commands exist, and a kit test exists (structure only; kit contents and design judgment belong to the repo's kit test and `tori-review` (design playbook)) | scan `wireframe-kit` |
| 8 | Skills only at root `.agents/skills/`, each with a `.claude/skills/` symlink; plugin skills git-ignored with no Claude entry; one folder per skill; valid YAML frontmatter, `name` = folder, `description` ≤ 1,024 chars, 3-switch manual-only parity, bare skill names, guarded `$ARGUMENTS` | scan `skills` |
| 8 | Each skill's `SKILL.md` names every support file; its length is never a finding | scan `skill-files` |
| 8 | Skill `description` trigger quality (distinct branches, front-loaded leading words, standalone triggers) per `tori-agents-writing` | read |
| 9 | Linter, formatter, `jscpd` (≤ 0.7, run by `lint`), and wired guardrails (CI or git/agent hooks) for **every** stack | scan `gates` + read |
| 9 | `.tori-hooks.json` declares a formatter, or `null`, for every text file type, and the push checks | scan `hook-config` |
| 9 | Each declared format and push command runs here, and suits its language (convention 9) | run |
| 9 | Every web app can load Playwright, from its own `package.json` or one above it | scan `playwright` |
| 9 | JS/TS uses pnpm: no `package-lock.json`, no `npm`/`npx` in scripts | scan `pnpm` |
| 9 | No `npm`/`npx` command in any `AGENTS.md`, README or doc | scan `npm-prose` |
| 9 | One repo lint plugin `tools/oxlint-<repo>.mjs`, loaded in `jsPlugins` with a rule enabled | scan `lint-plugin` |
| 9 | `.claude/settings.json` holds the template's deny rules (a `Bash` one may be under `ask`), a `Read` rule covers every `.env` file, and no allow rule pre-approves push, merge, reset, clean, delete, publish or deploy | scan `deny` |
| 9 | Every never or always rule in any agent file is enforced by a deny rule, hook, lint rule or CI check, and keeps one plain sentence in `AGENTS.md`; the rest are judgment and stay prose | read |
| 9 | Every command that can't be undone here (publish, deploy, delete data, release) has a deny or ask rule; check `package.json` scripts, CI and the README | read |
| 9 | Each lint rule has a failing fixture case | scan `lint-plugin` + read each rule |
| 9 | Each rule sits on the strongest rung available (type, lint rule, primitive, scan check, one `AGENTS.md` line) | read |
| 9 | Code comments and suppressions pass Comment Psycho ([`../playbooks/comments.md`](../playbooks/comments.md)): zero narration, banners, dead code or correctness suppressions; internal constraints encoded in types, contracts, tests or lint | `comments` reviewer |
| 9 | Gates pass: run `typecheck`, `lint`, `test` and any per-stack check named in the root | run |
| 12 | Complexity ≤ 10, depth ≤ 3, params ≤ 7 at `error`; any baseline override only lists files, never grows | scan `gates` + read the override |

## 2. Per unit (every row of the waterfall and every area)

| # | Check | How |
| --- | --- | --- |
| 2 | `CLAUDE.md` beside it: `@AGENTS.md` first, only `@`-imports the `AGENTS.md` also names | scan `pointer` |
| 3 | Every workspace package or stack folder has an `AGENTS.md` (own or group folder) | scan `area` (monorepo), read (single-app) |
| 3 | First line `# <path> — <job>`; within budget (area 1,200, sub 500, lines ≤ 400 chars); with its ancestors ≤ 8,000 tokens | scan `heading`, `budget`, `context-cost` |
| 3 | Area opens with one paragraph: stack, owns, never does, where tests live | scan `area-intro` (paragraph present) + read |
| 3 | Parent lists this unit in one line under "Where to go"; this unit never restates its parent | scan `where-to-go` (child named) + read |
| 3 | A sub-folder file has earned its place (rules true only inside it, and over-budget parent or often edited alone) | read |
| 5 | Every backticked path exists | scan `stale-path` |
| 5 | No template `{placeholder}` is left unfilled | scan `placeholder` |
| 5 | No all-caps emphasis, effort words (`think hard`) or file trees in `AGENTS.md`, `CLAUDE.md` or a local `SKILL.md` | scan `legacy` |
| 5 | Describes the code as it is now (no history, dates, plans); each fact in its nearest home; no cached script/tree inventories, no no-op truisms, positive framing, one-hop reader load, unambiguous sentences, zero AI slop (`tori-agents-writing`) | scan `unslop.mjs` + read |
| 5 | Holds only what the agent can't learn from the code (`tori-agents-writing` §7, **Always-loaded agent files**): no stack or dependency lists, no folder tours, no step-by-step procedure that belongs in a skill, no fix for an older model's mistake (delete test); every rule gives its reason | read |
| 7 | No tests beside source or in `__tests__/`; `tests/` mirrors the source; helpers in `support/`, data in `fixtures/` | scan `tests-beside-source`, `tests-mirror` |
| 7 | Deep modules tested at public entry points (`codebase-design.md`) | read |
| 9 | No paragraph states a rule a script could check; each such rule is a lint rule, test or scan check | read |
| 11 | Restricted imports, raw controls outside `primitives/`, import cycles, giant barrels, tests importing `internal/` | scan `arch-boundaries` + lint |
| 11 | Lists its primitives by name; shared components compose them; no second implementation | read |
| 11 | No pass-through wrappers that fail the Deletion Test or hypothetical 1-adapter seams; deep vs shallow; bounded mutable state and 30-second trace test (`codebase-design.md`); no reworded duplicates | read (`no-pass-through-export` lint warns) |
| 12 | No function under the limit that still does several things; no single-caller micro-helpers leaking out of a module | read (`no-and-export` lint warns) |

## 3. Across repos (when several roots are passed)

Every shared root section is identical to the template in every repo, and the same question gets the same answer everywhere: the same tree, gates, test layout and skill placement. List each difference with the repo that is right.

## 4. Verdict

Report per [`../playbooks/repo.md`](../playbooks/repo.md) §2 and include the checklist table: one row per convention, one column per unit (`root`, each area, `developer-docs`), each cell `✓`, `✗ <finding>`, `n/a: <reason>` (never bare `n/a`) or `? <why not run>`.
