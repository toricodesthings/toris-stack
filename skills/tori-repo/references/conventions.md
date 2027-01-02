# Conventions — the detail

The twelve conventions from `SKILL.md`, one section each. `assets/templates/` holds copies to start from. `scripts/scan.mjs` enforces every rule here that a script can check; each rule names its check id in brackets.

## Contents

- ICM, as adapted here
- The canonical tree
1. AGENTS.md is the truth, for agents only
2. Pointers, never copies
3. The waterfall
4. The root is small
5. Now, once
6. `developer-docs/` holds every doc
7. `tests/` mirrors the source
8. Skills live at the repo root
9. Deterministic first
10. Change by map
11. Build once, inherit everywhere
12. One job per function

## ICM, as adapted here

These conventions adapt ICM (Interpretable Context Methodology: folder structure decides what an agent loads). This table is the whole adaptation. Judge a repo by it, never by upstream ICM.

| ICM invariant | Here | Convention |
| --- | --- | --- |
| One folder, one job, stated inside it | the `AGENTS.md` heading and opening paragraph | 3 |
| Small entry file that only routes | root `AGENTS.md`; unlike ICM it also holds the shared working rules | 4 |
| Numbers where order matters | plans by version, design options by `NN`; code folders are never numbered | 6 |
| A contract per working folder | Inputs, Process, Outputs, Check inside `AGENTS.md`, never a `CONTEXT.md` | 2 |
| Factory apart from product | `_templates/`, `_meta/` and `app-kit/` apart from plans, drafts and cards | 6 |
| Every step ends at a check | `## Check`; verdicts go in the plan's `## Notes`, not a `check.md` | 2, 6 |
| Load only what the step needs | the waterfall, `Skip:` lines, 8,000 tokens per file with its ancestors | 3 |
| One home per fact, links resolve | pointers, never copies | 2, 5 |
| Status on disk, indexes generated | `status:` lines, `_index.md` from `index.py` | 6 |
| New work copies a template | `_templates/` | 6 |
| A broken invariant is explained where it breaks | not adopted: a local exception is drift, and a rule changes here for every repo | 4 |

## The canonical tree

```
<repo>/
├─ AGENTS.md            root rules + shared sections
├─ CLAUDE.md            @AGENTS.md + @MANIFESTO.md
├─ MANIFESTO.md         the app's core vision, committed
├─ README.md            human GitHub page
├─ CHANGELOG.md         ## [Unreleased] on top
├─ .claude/settings.json  deny and ask rules for what can't be undone
├─ .agents/skills/      repo skills; git-ignored plugin symlinks
├─ .agents/rules/       one generated Antigravity pointer per AGENTS.md below the root
├─ .agents/playbooks/   repo-local tori-dev playbooks, committed
├─ .claude/skills/      symlinks to ../../.agents/skills/<name>
├─ t3.json              new T3 threads start in a worktree with its plans linked
├─ tools/               oxlint-<repo>.mjs, link-plans.mjs and repo scripts
├─ apps/<area>/         AGENTS.md, CLAUDE.md, README.md, src/ (or app/), tests/
├─ packages/            AGENTS.md, tests/ mirroring packages/
└─ developer-docs/      committed, except plans and run logs
   ├─ AGENTS.md         plans, design, changelog, releasing
   ├─ CLAUDE.md         @AGENTS.md
   ├─ README.md         human start page
   ├─ <SPEC>.md         optional deep spec (e.g. MASCOT.md)
   ├─ updates/          AGENTS.md + X.Y.Z.md plans in flight (plans git-ignored)
   ├─ archive/X.Y.Z/    shipped plans, frozen (git-ignored)
   ├─ trails/           optional run logs from tori-dev (git-ignored)
   ├─ design/           AGENTS.md; wireframes/app-kit/; <subject>/{drafts,final,archive}/
   ├─ map/              optional code map (references/map.md)
   └─ _templates/       update.md and every blank starter
```

In a single-app repo (no `apps/`), the areas are the top-level source folders that have their own stack: `src/` (UI), `src/server/` (backend), a native crate such as `meter/`.

---

## 1. AGENTS.md is the truth, for agents only

| File | Reader | Holds |
| --- | --- | --- |
| `AGENTS.md` | agents | terse rules about the code as it is now |
| `MANIFESTO.md` (root only) | both | the app's core vision, at a high level: who it is for, what it stands for, what it will never become |
| `README.md` | humans | what it is, how to run it, written as prose |
| `developer-docs/*` | both | contracts, design, map and notes, committed; plans and run logs, never committed |

- **Vision or guidance:** `MANIFESTO.md` says what the app is and why; `AGENTS.md` says how to work on it. A rule about code, a command, a trap or a term belongs in `AGENTS.md`, even when it serves the vision. Every session loads both, so keep the manifesto to one short page.
- The root `MANIFESTO.md` is committed, so a clone, a cloud agent and CI all get it, and the root `CLAUDE.md` imports it [`manifesto`].
- An agent never reads a `README.md` for context, including `developer-docs/README.md`. Anything an agent needs goes in `developer-docs/AGENTS.md`.
- For writing voice (`AGENTS.md` vs humanized `README.md`), Diátaxis modes, sentence clarity, reader load, positive framing, anti-slop and pruning, read `../../tori-agents-writing/SKILL.md`.
- No Markdown link from an `AGENTS.md` to a README, or the other way round [`cross-link`]. Mentioning the word is fine.
- Edit a README only when the user asks, or when your change makes one of its lines wrong.

## 2. Pointers, never copies

- Every `AGENTS.md` has a `CLAUDE.md` beside it [`pointer`]. Its first line is `@AGENTS.md`. Any further line is another `@`-import that the `AGENTS.md` also names (the root's `@MANIFESTO.md`), so Claude gets it loaded for free while other agents still read it by name. Claude Code reads a bare `AGENTS.md` only when no `CLAUDE.md` exists, so the pointer is what keeps one file for every tool and lets the root import the manifesto.
- Every `AGENTS.md` below the root also has a rule in `.agents/rules/` [`rule-pointer`]. Antigravity opened at the root never loads an `AGENTS.md` further down, but a rule with `trigger: glob` switches on when it touches a matching file, and the rule includes that folder's `AGENTS.md`. `scripts/antigravity.mjs` writes these files: never write or edit one by hand, and run it again when an `AGENTS.md` is added, moved or removed. The include resolves from the rule file's own folder, and Antigravity cuts a rule at 24,000 bytes with its include counted.
- A `CLAUDE.md` or `GEMINI.md` with no `AGENTS.md` beside it is an orphan [`orphan-pointer`]. Either the content moves into a new `AGENTS.md`, or the file goes.
- No `CONTEXT.md` [`context-md`]. A folder's contract is its `AGENTS.md`: tools load `AGENTS.md` automatically and never load `CONTEXT.md`. A workflow folder (`updates/`, `design/`, `map/`) keeps ICM's contract shape inside its `AGENTS.md`: **Inputs** (exact paths: what to load, then `Skip:` and what to leave unloaded), **Process** (numbered), **Outputs**, **Check**, each a `##` heading [`contract`].

## 3. The waterfall

The placement rules are in `SKILL.md` §4 (The Waterfall).

- Every workspace package (matched by `pnpm-workspace.yaml`, `package.json` `workspaces`, a Cargo `[workspace]` or `go.work`) has an `AGENTS.md` in its own folder or in its parent group folder [`area`]. If an area has nothing else to say, it still gets its heading and one paragraph: what it owns and what it never does.
- Each file's first line is `# <path or name> — <its job>` [`heading`], so `grep -rm1 '^# ' --include=AGENTS.md .` lists the whole waterfall.
- Each parent lists its children under "Where to go", one line each [`where-to-go`].
- An area file opens with one paragraph: what the area owns, what it never does, and why that boundary exists [`area-intro`]. Leave out the stack and commands the agent reads from the manifest. Rules follow, grouped under headings by concern.
- Budgets [`budget`]: root ≤ 900 words, area ≤ 1,200, sub-folder ≤ 500, every line ≤ 400 characters. A file inside `developer-docs/` counts as an area.
- A cold agent reads a file and every `AGENTS.md` above it: their sum stays ≤ 8,000 tokens, counted as `ceil(chars / 4)` [`context-cost`].

## 4. The root is small

Copy `assets/templates/AGENTS.root.md`. Its sections:

| Section | Holds | Source |
| --- | --- | --- |
| title + first paragraph | the product in one sentence; the manifesto's vision is binding | repo |
| Where to go | task → `AGENTS.md` or skill | repo |
| Terms | `- Product = \`code\` (_Avoid_: synonyms)` per line (multi-context monorepos may add area-level `## Terms`) | repo |
| Principles | foundational rules for the whole repo, each with its reason (max 5 [`principles`]) | repo |
| Gotchas | cross-area traps passing the 3-part bar: hard to reverse, surprising without context, real trade-off; delete when fixed | repo |
| Commands and gates | dev and verify commands; what must pass | repo |
| Working rules | how to change, commit, test and report here, each with its reason | **shared** |
| Agent files and docs | conventions 1, 2, 5, 6 in short | **shared** |
| Versions and changelog | where the version lives, the bullet rule | **shared** |

A **shared** section has no `{placeholder}` in the template. It must appear in every root `AGENTS.md` word for word [`shared`]. A repo with no root `AGENTS.md` fails [`root`], and one missing any template heading, placeholder sections included, fails [`root-sections`]. To change one, edit the template here and copy it into every repo so working rules never drift.

## 5. Now, once

- `AGENTS.md` describes the code as it is today. A change that makes a line wrong fixes that line in the same change. Edit, don't append.
- History, plans, dates and "we used to" stay out of it. They belong in `CHANGELOG.md` (each `[Unreleased]` bullet ≤ 120 characters [`changelog`]), `developer-docs/updates/` and `developer-docs/archive/`.
- Every backticked path in an `AGENTS.md` must exist [`stale-path`]. A stale path is the first sign of drift. The exception is a path the `developer-docs/` templates name themselves, such as `design/AGENTS.md` before the first design.
- No template `{placeholder}` is left in an `AGENTS.md`, the manifesto or the map schema [`placeholder`]: fill it, or delete its line when nothing fits. Braces of the repo's own, such as a route's `{id}`, are fine.
- One fact, one home: put it in the nearest `AGENTS.md` to the code it describes. Anywhere else, refer to it by path.
- Hold only what the agent can't learn from the code, each rule with its reason in a short clause. The keep and cut lists are in `tori-agents-writing` §7 (**Always-loaded agent files**); honor its one-hop reader load.
- No instruction habits written for older models [`legacy`]: all-caps emphasis, effort words (`think hard`), file trees. A step-by-step procedure that only some tasks need moves to a skill.
- `AGENTS.md` is the only home for agent instructions [`directives`]: no `.cursorrules`, `.cursor/rules/`, `.windsurfrules`, `.clinerules`, `.github/copilot-instructions.md`, `.github/instructions/`, `.claude/rules/` or `CLAUDE.local.md`, no `.agents/rules/` file but the generated pointers, and a `GEMINI.md` holds only `@`-imports. Move live rules into the nearest `AGENTS.md`.
- Comments in code never carry rules. The best comment is the code's contract and types: a comment survives only for an unchangeable external constraint, a legal header or a `shortcut:` tag; internal rules move into types, tests or lint, and live in `AGENTS.md`.

## 6. `developer-docs/` holds every doc

- It is committed, so a clone, a cloud agent and CI get every contract [`dev-docs`]. Only three things stay private: the plans in `updates/`, the shipped plans in `archive/`, and `tori-dev` run logs in `trails/`. Copy the lines from `assets/templates/.gitignore`: they ignore each folder's contents and re-include the contract, because git can't re-include a file whose parent folder is ignored.
- A plan already tracked stays tracked whatever `.gitignore` says: `git rm --cached` it. If it was pushed, it is still in the history, so tell the user.
- Search tools that respect `.gitignore` skip the private files, so read them by explicit path. No committed file links to one: the link breaks in every clone [`dev-docs-link`].
- Its code is drafts, never shipped: exclude `developer-docs/**` from the linter, the formatter and `jscpd`. This is the one `ignore` that convention 9 allows.
- Docs never live anywhere else: no `docs/`, no `apps/*/docs/`, no `PLAN.md` beside code [`stray-docs`]. The exceptions are the root `MANIFESTO.md` and each app's `design-contract.md`, at the app root. Under source folders, the only other Markdown files are `AGENTS.md`, `CLAUDE.md`, `README.md`, and product data such as prompt files.
- Required: `AGENTS.md`, `updates/`, `archive/` [`dev-docs`]. Add `design/` with the first design iteration and `map/` with the first card. Never create either one empty. `architecture.md` holds the latest `tori-review` architecture report.
- Every link and Inputs path inside it resolves [`doc-links`]. In `map/`, no card is stale and every `_index.md` matches its cards [`map`]. `scan.mjs` runs `links.py`, `stale.py` and `index.py` for both.
- Blank starters live in `_templates/`, never as a `TEMPLATE.md` inside the shelf they fill [`dev-docs`].

**Plans in worktrees** [`worktree`]: plans are git-ignored, so a new worktree starts without them. The main checkout holds the only real copy.

- Copy `assets/templates/tools/link-plans.mjs` and `assets/templates/t3.json`. T3 then links each plan before the agent starts, and again when the thread settles, so a plan written in a worktree moves to the main checkout instead of dying with it. The script needs only Node and git, never overwrites a plan, and does nothing in the main checkout.
- After the link command, add what a checkout needs before its first build: `&& pnpm install --frozen-lockfile` in a pnpm repo, or the stack's own install. With a `package.json`, also add a `link:plans` script and call that.
- T3 runs one create action and one settle action per project. Where a repo already has one, put the link command in front of its command instead of adding a second.
- While a repo still git-ignores all of `developer-docs/`, a worktree gets the files in `updates/` and no other doc, so open the folder first (convention 10).
- A worktree also lacks every other git-ignored file. When a build needs one, its script copies it from the main checkout.

**The plan line:** request → design options when UI changes → plan → approval → build → build review → ship → `archive/`. The contract is `developer-docs/updates/AGENTS.md`.

- One file per release; audits and follow-ups go under dated `## Notes` sections. Plans are implementation-ready: decisions made, ambiguity recorded as `Assumed: …`, and each step names its files, symbols, exact changes and test.
- Every file in `updates/` is named `X.Y.Z.md`, has `status:` `planned` or `in progress` and a `type:` of `patch`, `minor` or `major`, and sits above every archived version; every archived plan says `status: shipped YYYY-MM-DD` [`plans`].
- Design staging (`drafts/` → `final/` → `archive/`) follows `developer-docs/design/AGENTS.md`.
- Wireframes run the real frontend via `design/wireframes/app-kit/` (never copied tokens, primitives, components or icons); every active option lives under `<subject>/{drafts,final,archive}/` and loads from `app-kit/`, and a failing kit test keeps it honest [`wireframe-kit`].
- An option is built to move: what ships sits in its `view/`, and the root `package.json` has `wireframe`, `wireframe:shots` and `wireframe:move` [`wireframe-kit`]. Set all of it up with the first wireframe, from `<tori-design>/references/kit-architecture.md`. An older kit gets a Minor warning until it has the three commands; after that, an old-layout option is an error.

## 7. `tests/` mirrors the source

- Each area's tests live in `<area>/tests/` [`tests-beside-source`]. They are never `*.test.*` beside source, and never in `__tests__/`.
- Paths mirror the area's source tree, with `src/` and `app/` dropped: `apps/desktop/src/lib/modules/media.ts` → `apps/desktop/tests/lib/modules/media.test.ts` [`tests-mirror`]. One test file may cover one folder: `tests/lib/notes.test.ts` ↔ `src/lib/notes/`. Test a deep module at its public entry point rather than mirroring every private helper file (see `references/codebase-design.md`).
- An optional kind folder comes first and the mirror continues beneath it: `tests/unit/…`, `tests/integration/…`.
- Flow tests aren't mirrored because they cross files: `tests/e2e/`, `tests/evals/`. Name each one for the flow (`capture-to-done.test.ts`).
- Shared helpers go in `tests/support/` and data in `tests/fixtures/`. No `helpers/`, no `utils/`.
- Rust: cargo needs integration tests to be flat files in the crate's `tests/`, so mirror by module name: `src/waveform.rs` ↔ `tests/waveform.rs`. Inline `#[cfg(test)] mod tests` is allowed.
- Go: `_test.go` files sit beside the source, because the language requires it. Every other test follows this convention unchanged.
- A `packages/` group with one shared `tests/` mirrors the group folder: `packages/domain/src/time.ts` → `packages/tests/domain/time.test.ts`.

## 8. Skills live at the repo root

| Skill | Lives in | Claude entry |
| --- | --- | --- |
| local (repo-wide or area-specific) | `.agents/skills/<name>/` (committed) | `.claude/skills/<name>` → `../../.agents/skills/<name>` |
| from a plugin (`tori-design`, `tori-review`, `tori-dev`, `tori-repo`, `tori-agents-writing`, `typescript-best-practices`) | `.agents/skills/<name>` → symlink into the plugin's repo, git-ignored | none: the plugin serves Claude, and a second entry loads it twice |

[`skills`] enforces both rows and rejects nested `<area>/.agents/skills/` or `<area>/.claude/skills/` folders: every `.claude/skills/` entry is a symlink to its `.agents/skills/` twin, every local skill has one, and a symlink that leaves the repo is git-ignored and has no `.claude/skills/` entry. Keep all skills at the root because Antigravity, Gemini CLI and Codex do not walk down into `<area>/.agents/skills/` when opened at the repo root. Edit a plugin skill only in its own repo.

- **One folder per skill, never grouped** [`skills`]: agents scan only direct children of `.agents/skills/`. Share a name prefix (`tori-*`) instead of a parent folder, and ignore a plugin family with one glob (`.agents/skills/tori-*`).
- **Cross-harness contract** [`skills`]: frontmatter, names, a description within the standard's 1,024 chars, the three manual-only switches, bare skill names and guarded `$ARGUMENTS`. The rules live in [`skill-mechanics.md`](../../tori-agents-writing/references/skill-mechanics.md); read it before writing or editing a skill.
- **Skill files** [`skill-files`]: `SKILL.md` names every support file. The scan never flags a skill for its length, because many installed skills are someone else's.

## 9. Deterministic first

- Every repo has a linter, a formatter, a duplicate gate, and wired CI and/or git/agent hooks running them [`gates`]. The rule exists before the first feature does.
- **Pick the tools from the languages in the repo**, never from a fixed list. For each language in `git ls-files`:
  1. Keep the formatter and linter the repo already uses.
  2. Otherwise take the one the language ships or officially recommends, then the most widely used maintained one. Check its current docs, because the standard tool changes.
  3. Install it as a pinned dev dependency or toolchain component, and set the convention 12 limits: complexity 10, nesting 3, arguments 7. Where a linter lacks one of them, say so.
- The scan holds house configs for some stacks. Its `gates` findings name the exact config they want, so run it instead of guessing.
- **Declare them in `.tori-hooks.json`** [`hook-config`] at the root, committed. The plugin hooks run what it says in every agent, so never write a formatting or lint hook script per repo.

```json
{
  "format": {
    "**/migrations/**": null,
    "*.{ts,tsx,css,json}": "<formatter that rewrites one file>",
    "*.go": "gofmt -w",
    "*.md": null
  },
  "push": ["<lint command>", "<typecheck command>"]
}
```

- `format` runs after an agent writes a file. The first matching pattern wins, the file path is added at the end, and `null` leaves files alone. A pattern with no slash matches a file name in any folder. Give every text file type an entry; the scan lists the ones without.
- `push` runs before an agent's `git push`, in order, within 4 minutes together. Use the lint and typecheck commands from "Commands and gates", and leave out checks that need system libraries most machines lack. Use `[]` when the repo's own `pre-push` git hook decides.
- Commands run from the root without a shell, with `node_modules/.bin` on the path. They read no project defaults they are not given: `rustfmt`, for one, needs `--edition`.
- **Approve once:** the hooks ignore the file until the user approves it on this machine, and again after any change to it, so a cloned repo cannot run commands. The first write prints the approval command; run it, and Claude Code shows the user the commands. In another client, show them yourself first.
- **Prove both:** then write a badly formatted file through the edit tool for each language and see it fixed, then run each push command once. Without the plugin installed, run each format command by hand instead.
- The duplicate gate is `jscpd` with `.jscpd.json` at the root: `threshold` ≤ `0.7` (percent), `minTokens` 35, `mode` `weak`, tests and generated code ignored. `lint` runs it on every change. 0.7% is the ceiling, never a budget: lower `threshold` whenever duplication drops, never raise it, and never add an `ignore` to pass (`developer-docs/**` is the one exception, convention 6). Fix failures by extracting to the nearest shared home (convention 11).
- **pnpm, never npm** [`pnpm`]: every JS/TS repo uses `pnpm` (`pnpm-lock.yaml`, `pnpm-workspace.yaml` for a monorepo). No `package-lock.json`, and no `npm`/`npx` in scripts [`pnpm`], docs or `AGENTS.md` [`npm-prose`]: write `pnpm add`, `pnpm exec`, `pnpm dlx`.
- **Playwright in every web app** [`playwright`]: a script can only drive a browser from a folder that can load the package, and a Playwright MCP never provides it.
  - A web app is a package that serves a page a browser can open: it depends on a page framework (the scan holds the list) or has an `index.html` at its root, in `src/` or in `public/`. A desktop app whose window is such a page counts. An API, a worker, a library or a native shell does not.
  - `scripts/playwright.mjs` installs it with pnpm: once at the root of a workspace, otherwise in the app. It also downloads Chromium, adds no config or tests, and commits nothing. A repo with another browser test tool keeps it and gets Playwright beside it. The script refuses during a merge, and in a repo still on another package manager's lockfile.
- **Strongest rung wins:** put each rule as high as it fits: a type that cannot represent the bad state → a rule in `tools/oxlint-<repo>.mjs` [`lint-plugin`] with a failing fixture (`tests/fixtures/lint-bad.*`) → a primitive or prop (convention 11) → a `scan.mjs` check → one `AGENTS.md` line. An agent action that can't be undone gets a deny or ask rule as well (below). `AGENTS.md` holds only what no script can check (plus a 1-line reminder of an enforced rule so agents write it right the first time); delete prose duplicated by lint.
- **What can't be undone** [`deny`]: `.claude/settings.json` holds the template's deny rules (copy `assets/templates/.claude/settings.json`). A `Read` rule covers every `.env` file, because one read puts its secrets in the transcript. `Bash` rules block discarding uncommitted work and force-push. `ask` rules prompt before push, merge, tag and release, even in auto mode. A repo may move a `Bash` deny rule to `ask`, and the plugin hook then stops blocking it in Claude Code. Other clients have no ask decision, so there the hook keeps blocking it. A repo may drop the push prompt only when no push there deploys. Bash rules match only the command text, so `AGENTS.md` keeps one plain sentence for each. No allow rule pre-approves a push, merge, reset, clean, delete, publish or deploy: it skips auto mode's classifier.
- **Toris Stack is installed per user:** a repo's `.claude/settings.json` never enables it or adds its marketplace, because the entry overrides the user's own install. Delete an entry you find; never rename a dead one (`tori-design@toricodesthings`, `tori-stack@toricodesthings`) to the current name. Other plugins a repo needs stay.
- **Module boundaries** [`arch-boundaries`]: enforce acyclic imports with `import/no-cycle` (`ignoreTypes`) or `dependency-cruiser` `no-circular`, giant barrels with `oxc/no-barrel-file`, and hidden internals with `no-restricted-imports` blocking `**/internal/**` in `tests/**`.
- **Starters:** `assets/templates/oxlintrc.json` (root `.oxlintrc.json` with every gate above), `assets/templates/tools/oxlint-repo.mjs` (the repo plugin with two advisory rules) and `assets/templates/tests/fixtures/lint-bad.ts` (its failing fixture). A UI repo adds `tori-design/lint/tori.mjs` to `jsPlugins` [`lint-plugin`].
- **Guardrail wiring** [`gates`]: gates must be wired into CI (`.github/workflows/*.yml`, `.gitlab-ci.yml`, `.circleci/config.yml`) and/or git/agent hooks (`.husky/`, `.githooks/`, `lefthook.*`, `.pre-commit-config.yaml`, `.claude/settings*.json` `hooks`, root `hooks.json` for Agent Plugins 1.1, plugin `hooks/hooks.json`) with real runnable commands invoking `lint`, `test`, and `typecheck` (empty stubs fail `scan.mjs`). Copy `assets/templates/githooks/pre-commit` for cross-harness local gating.
- Gates that must pass before a change is done: `typecheck`, `lint` (including format check and `jscpd`), `test`, and per stack `lint:rust` and any repo checks (`check:time`). Name them in the root's "Commands and gates".
- Agent review covers what scripts can't: wrong placement, wrong depth, prose posing as rules, missing gotchas.

## 10. Change by map

`SKILL.md` §5 is the protocol. For repo alignment, also:

- Renaming `docs/` → `developer-docs/` also updates `.gitignore`, the root `CLAUDE.md` import, every `AGENTS.md` that names a doc path, and any `../<repo>/docs/` path in sibling repos.
- **Manifesto to the root:** `developer-docs/MANIFESTO.md` was private, and a commit makes it readable by everyone who can read the repo.
  1. Write the root `MANIFESTO.md` as the vision only (convention 1), and move its concrete rules to the root's Principles or Gotchas. Leave out anything not meant for the repo's readers.
  2. In a public repo, or when you can't tell, show the user the new text, the moved rules included, and ask the user once before committing it. Until they agree, leave the old file and every path to it alone and align the rest.
  3. Keep the original as `developer-docs/archive/MANIFESTO.md`, because git never had a copy. Update the `CLAUDE.md` import and every path that named it.
- **Opening `developer-docs/`:** in a repo aligned earlier, `.gitignore` hides the whole folder, and those files were written as private. The scan reports that as Minor and expects the shared root sections in their earlier wording until you do this.
  1. Read every file the new `.gitignore` lines would commit: `git ls-files --others --exclude-standard developer-docs` after the edit lists them. Take out secrets, personal details and anything about unreleased work, or move that file under `archive/`.
  2. In a public repo, or when you can't tell, list the files with what each reveals and ask the user once before the first commit, together with the manifesto. Until they agree, leave `.gitignore` alone and align the rest.
  3. Commit the folder, the new `.gitignore` lines, the shared root sections and the `.agents/rules/` pointers together, because the scan expects them together.
- Moving tests updates their relative imports and any `include` globs in test configs (`vitest.config.*`). Then the test run proves the move.
- Making a `CONTEXT.md` the folder's `AGENTS.md`: merge its contract into the existing `AGENTS.md` if there is one, add the `CLAUDE.md` pointer, and update every path that named it.
- An old `_tools/` folder under `developer-docs/` or `map/` moves to `archive/` once nothing else references it.
- Never move or edit a file that has uncommitted work. A clean file that such a file refers to stays put too, or the reference breaks. Align the rest, and list the files you left alone.

## 11. Build once, inherit everywhere

Every shared look or behaviour has exactly one implementation, and everything else inherits it. **Small functions inside, deep modules at the seam**: load `references/codebase-design.md` for vocabulary, the Deletion Test, seams/adapters, and deepening.

```
headless base (Radix, a driver, a framework)  →  primitive  →  shared component  →  feature
@radix-ui/react-dialog                         →  Dialog     →  SettingsDialog    →  page
<button>                                       →  Button     →  Navbar, Dialog    →  page
fetch / db client                              →  api client →  domain service    →  route
```

- **Primitive:** the only file that touches the headless base and owns the look (fill, border, focus, motion, type) or the mechanics (retries, errors, auth, idempotency). Frontend: `components/primitives/`. Backend: the shared client, repository or middleware in `packages/` or the area's `lib/`.
- **Shared component:** composes primitives and adds structure (`Navbar` and `Dialog` use `Button`). Never restyles a primitive's fill, border, focus or motion; picks a prop (`size`, `variant`, `tone`).
- **Feature:** composes shared components and primitives, supplying placement and content only.
- **Hide internals:** expose narrow entry points and keep implementation helpers in unexported sibling files or `internal/`; avoid giant barrel `index.ts` re-exports. Preserve `packages/` and area `lib/` as shared homes.
- **Banned:** a second implementation of a primitive (a hand-rolled `<button>`, a second dialog shell, a second fetch wrapper), importing the headless base outside `primitives/`, pass-through wrappers that fail the Deletion Test, and copying a component to change one detail. Add a prop or variant to the primitive instead.
- **Enforced by lint** [`arch-boundaries`], not prose: the headless base (`@radix-ui/*`, the DB driver) is a restricted import everywhere but its primitive folder; raw controls (`<button>`, `<input>`, `<select>`, `<dialog>`) are banned outside `primitives/` by the repo plugin; `jscpd` catches the copy that slips past both. The area `AGENTS.md` lists primitives by name.
- Rule of two: the second time a shape appears, it moves to the nearest shared home that both callers already depend on. Never across apps sideways; up into `packages/`.

## 12. One job per function

No god functions. A function achieves one goal, two at most: parse *or* validate *or* persist; render *or* fetch. Keep small single-job functions *inside* a deep module rather than leaking single-caller micro-files out of it (see `references/codebase-design.md`).

- **Lint holds the line, not review** [`gates`]: thresholds sit at `error` in the root lint config (convention 9 table). Every `if`, `case`, loop, `&&`, `||`, `??` and `?:` adds a path; past the parameter limit, pass one named object.
- Over the limit: split by goal into private helpers inside the module (guard clauses, lookup tables instead of `switch`, extracted branch bodies). Never raise the limit, never disable the rule inline, never fold branches into a cleverer one-liner to dodge the count.
- **Adopting it in an existing repo:** turn the rule on, then list today's offending files in one override that turns it off. That list is a baseline: a file you touch leaves it in the same change, and no file is ever added.
- What lint can't see, review checks: a function under the limit that still does three things (a short `saveAndNotifyAndLog`). An `And` in a function name is usually two goals.
