# Conventions — the detail

The ten conventions from `SKILL.md`, one section each. `assets/templates/` holds copies to start from. `scripts/scan.mjs` enforces every rule here that a script can check; each rule names its check id in brackets.

## The canonical tree

```
<repo>/
├─ AGENTS.md            root: who, where to go, terms, principles, gotchas, gates + shared sections
├─ CLAUDE.md            @AGENTS.md
│                       @developer-docs/MANIFESTO.md
├─ README.md            humans: the GitHub page
├─ CHANGELOG.md         ## [Unreleased] on top
├─ .agents/skills/      all repo skills; plugin skills as git-ignored symlinks
├─ .claude/skills/      symlinks: <name> -> ../../.agents/skills/<name>
├─ tools/               lint plugin (oxlint-<repo>.mjs) and repo scripts
├─ apps/<area>/         AGENTS.md, CLAUDE.md, README.md, src/ (or app/), tests/
├─ packages/            AGENTS.md (may cover every package), tests/ mirroring packages/
└─ developer-docs/      git-ignored, always present locally
   ├─ AGENTS.md         agent rules for this tree: plans, design, changelog, releasing
   ├─ CLAUDE.md         @AGENTS.md
   ├─ README.md         the human start page
   ├─ MANIFESTO.md      binding golden rules: what and why
   ├─ <SPEC>.md         optional deep spec a manifesto rule points to (MASCOT.md)
   ├─ updates/          AGENTS.md (the plan contract) + X.Y.Z.md plans in flight
   ├─ archive/X.Y.Z/    shipped plans, frozen
   ├─ design/           AGENTS.md; <subject>/{drafts,final,archive}/; wireframes/
   ├─ map/              optional code map (references/map.md)
   ├─ _templates/       update.md and every other blank starter
   └─ _tools/           links.py and other doc scripts
```

In a single-app repo (no `apps/`), the areas are the top-level source folders that have their own stack: `src/` (UI), `src/server/` (backend), a native crate such as `meter/`.

---

## 1. AGENTS.md is the truth, for agents only

| File | Reader | Holds |
| --- | --- | --- |
| `AGENTS.md` | agents | terse rules about the code as it is now |
| `README.md` | humans | what it is, how to run it, written as prose |
| `developer-docs/*` | both | plans, design, manifesto: private, never committed |

- An agent never reads a `README.md` for context, including `developer-docs/README.md`. Anything an agent needs goes in `developer-docs/AGENTS.md`.
- A human isn't expected to read an `AGENTS.md`, so write it for agents: terse imperative lines, symbols and paths in backticks, no persuasion and no tour.
- No Markdown link from an `AGENTS.md` to a README, or the other way round [`cross-link`]. Mentioning the word is fine.
- Edit a README only when the user asks, or when your change makes one of its lines wrong.

## 2. Pointers, never copies

- Every `AGENTS.md` has a `CLAUDE.md` beside it [`pointer`]. Its first line is `@AGENTS.md`. Any further line is another `@`-import that the `AGENTS.md` also names (the root's `@developer-docs/MANIFESTO.md`), so Claude gets it loaded for free while other agents still read it by name.
- A `CLAUDE.md` or `GEMINI.md` with no `AGENTS.md` beside it is an orphan [`orphan-pointer`]. Either the content moves into a new `AGENTS.md`, or the file goes.
- No `CONTEXT.md` [`context-md`]. A folder's contract is its `AGENTS.md`: tools load `AGENTS.md` automatically and never load `CONTEXT.md`. A workflow folder (`updates/`, `design/`, `map/`) keeps ICM's contract shape inside its `AGENTS.md`: **Inputs** (exact paths: what to load and what not to load), **Process** (numbered), **Outputs**, **Check**.

## 3. The waterfall

The placement rules are in `SKILL.md` §4.

- Every workspace package matched by `pnpm-workspace.yaml` has an `AGENTS.md` in its own folder or in its parent group folder [`area`]. If an area has nothing to say, it still gets three lines: what it is, its stack, its commands.
- Each file's first line is `# <path or name> — <its job>` [`heading`], so `grep -rm1 '^# ' --include=AGENTS.md .` lists the whole waterfall.
- Each parent lists its children under "Where to go", one line each.
- An area file opens with one paragraph: the stack, what the area owns, what it never does, and where its tests live. Rules follow, grouped under headings by concern.
- Budgets [`budget`]: root ≤ 800 words, area ≤ 1,200, sub-folder ≤ 500, every line ≤ 400 characters. A file inside `developer-docs/` counts as an area.

## 4. The root is small

Copy `assets/templates/AGENTS.root.md`. Its sections:

| Section | Holds | Source |
| --- | --- | --- |
| title + first paragraph | the product in one sentence; the manifesto is binding | repo |
| Where to go | task → `AGENTS.md` or skill | repo |
| Terms | product word = code word (Routines = `habit`), one line each | repo |
| Principles | at most five repo-wide non-negotiables the manifesto doesn't already state (a shared time model, "never lose a bounce") | repo |
| Gotchas | cross-area traps an agent hits unless told: mirrors, generated files, a wrong-looking-but-right choice | repo |
| Commands and gates | dev and verify commands; what must pass | repo |
| Before planning, coding or fixing | the working rules | **shared** |
| Agent files and docs | conventions 1, 2, 5, 6 in short | **shared** |
| Versions and changelog | where the version lives, the bullet rule | **shared** |

A **shared** section has no `{placeholder}` in the template. It must appear in every root `AGENTS.md` word for word [`shared`]. To change one, change the template in this skill and then copy it into every repo. That is how the working rules stop drifting between repos.

## 5. Now, once

- `AGENTS.md` describes the code as it is today. A change that makes a line wrong fixes that line in the same change. Edit, don't append.
- History, plans, dates and "we used to" stay out of it. They belong in `CHANGELOG.md`, `developer-docs/updates/` and `developer-docs/archive/`.
- Every backticked path in an `AGENTS.md` must exist [`stale-path`]. A stale path is the first sign of drift.
- One fact, one home: put it in the nearest `AGENTS.md` to the code it describes. Anywhere else, refer to it by path.
- Comments in code never carry rules (Wisp, Cadence). Rules live in `AGENTS.md` or the manifesto, and lint enforces them.

## 6. `developer-docs/` holds every doc

- It is git-ignored [`dev-docs`], never committed, and always present locally. Search tools that respect `.gitignore` skip it, so read it by explicit path.
- Committed files name its paths in backticks only, never as Markdown links [`dev-docs-link`].
- Docs never live anywhere else: no `docs/`, no `apps/*/docs/`, no `PLAN.md` beside code [`stray-docs`]. Under source folders, the only Markdown files are `AGENTS.md`, `CLAUDE.md`, `README.md`, and product data such as prompt files.
- Required: `AGENTS.md`, `MANIFESTO.md`, `updates/`, `archive/` [`dev-docs`]. Add `design/` with the first design iteration and `map/` with the first card. Never create either one empty.
- Blank starters live in `_templates/`, never as a `TEMPLATE.md` inside the shelf they fill [`dev-docs`].

**The plan line** (`updates/AGENTS.md`, from `assets/templates/developer-docs/updates/AGENTS.md`):

```
design/<subject>/drafts → final   (user picks; ≥3 options for a new user-visible feature)
        ↓
updates/X.Y.Z.md                  (copied from _templates/update.md; implementation-ready; user approves)
        ↓
code + tests + CHANGELOG bullet   (gates pass)
        ↓
archive/X.Y.Z/X.Y.Z.md            (status: shipped YYYY-MM-DD; frozen)
```

- One file per release. Audits and follow-ups become dated sections under `## Notes` in that file, never new files.
- Agents write every plan here on their own, without being asked. Plans are implementation-ready: decisions made, each step names its files, symbols and test.
- Status lives on disk: the `status:` line in the plan, and which folder the plan sits in.

**Design** (`design/AGENTS.md`): every subject (mascot, wireframes, logo) stages `drafts/` → `final/` → `archive/`. Draft numbers never repeat. Folders move between stages and are never deleted, and `archive/` is never edited. Only the user approves. Anything specific to one repo (a wireframe index schema, a rig export) goes below the template's sections in that repo's file.

## 7. `tests/` mirrors the source

- Each area's tests live in `<area>/tests/` [`tests-beside-source`]. They are never `*.test.*` beside source, and never in `__tests__/`.
- Paths mirror the area's source tree, with `src/` and `app/` dropped: `apps/desktop/src/lib/modules/media.ts` → `apps/desktop/tests/lib/modules/media.test.ts` [`tests-mirror`]. One test file may cover one folder: `tests/lib/notes.test.ts` ↔ `src/lib/notes/`.
- An optional kind folder comes first and the mirror continues beneath it: `tests/unit/…`, `tests/integration/…`.
- Flow tests aren't mirrored because they cross files: `tests/e2e/`, `tests/evals/`. Name each one for the flow (`capture-to-done.test.ts`).
- Shared helpers go in `tests/support/` and data in `tests/fixtures/`. No `helpers/`, no `utils/`.
- Rust: cargo needs integration tests to be flat files in the crate's `tests/`, so mirror by module name: `src/waveform.rs` ↔ `tests/waveform.rs`.
- A `packages/` group with one shared `tests/` mirrors the group folder: `packages/domain/src/time.ts` → `packages/tests/domain/time.test.ts`.

## 8. Skills live at the repo root

| Skill | Lives in | Claude entry |
| --- | --- | --- |
| local (repo-wide or area-specific) | `.agents/skills/<name>/` (committed) | `.claude/skills/<name>` → `../../.agents/skills/<name>` |
| from a plugin (`tori-design`, `tori-review`, `tori-repo`) | `.agents/skills/<name>` → symlink into the plugin's repo, git-ignored | none: the plugin serves Claude, and a second entry loads it twice |

[`skills`] enforces both rows and rejects nested `<area>/.agents/skills/` or `<area>/.claude/skills/` folders: every `.claude/skills/` entry is a symlink to its `.agents/skills/` twin, every local skill has one, and a symlink that leaves the repo is git-ignored and has no `.claude/skills/` entry. Keep all skills at the root because Antigravity, Gemini CLI and Codex do not walk down into `<area>/.agents/skills/` when opened at the repo root; progressive disclosure keeps startup cost low as long as each skill's description scopes when it applies. Edit a plugin skill only in its own repo.

## 9. Deterministic first

- Each repo has one lint plugin, `tools/oxlint-<repo>.mjs`, that holds its code conventions. Each rule comes with a case in a failing fixture (`tests/fixtures/lint-bad.*`).
- A new convention a script can check becomes a rule there, a test, or a `scan.mjs` check, never a new `AGENTS.md` paragraph. `AGENTS.md` may name an enforced rule in one line, so an agent writes it right the first time.
- Gates that must pass before a change is done: `typecheck`, `lint` (including format check and the duplicate checker), `test`, and per stack `lint:rust` and any repo checks (`check:time`). Name them in the root's "Commands and gates".
- Agent review covers what scripts can't: wrong placement, wrong depth, prose posing as rules, missing gotchas.

## 10. Change by proposal

`SKILL.md` §5 is the protocol. For repo alignment, also:

- Renaming `docs/` → `developer-docs/` also updates `.gitignore`, the root `CLAUDE.md` import, every `AGENTS.md` that names a doc path, and any `../<repo>/docs/` path in sibling repos.
- Moving tests updates their relative imports and any `include` globs in test configs (`vitest.config.*`). Then the test run proves the move.
- Making a `CONTEXT.md` the folder's `AGENTS.md`: merge its contract into the existing `AGENTS.md` if there is one, add the `CLAUDE.md` pointer, and update every path that named it.
- Never align a repo that has uncommitted work in the files you would move. Ask the user to commit or stash first.
