# Conventions — the detail

The twelve conventions from `SKILL.md`, one section each. `assets/templates/` holds copies to start from. `scripts/scan.mjs` enforces every rule here that a script can check; each rule names its check id in brackets.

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
   └─ _templates/       update.md and every other blank starter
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

The placement rules are in `SKILL.md` §4 (The Waterfall).

- Every workspace package (matched by `pnpm-workspace.yaml`, `package.json` `workspaces`, a Cargo `[workspace]` or `go.work`) has an `AGENTS.md` in its own folder or in its parent group folder [`area`]. If an area has nothing to say, it still gets three lines: what it is, its stack, its commands.
- Each file's first line is `# <path or name> — <its job>` [`heading`], so `grep -rm1 '^# ' --include=AGENTS.md .` lists the whole waterfall.
- Each parent lists its children under "Where to go", one line each.
- An area file opens with one paragraph: the stack, what the area owns, what it never does, and where its tests live. Rules follow, grouped under headings by concern.
- Budgets [`budget`]: root ≤ 900 words, area ≤ 1,200, sub-folder ≤ 500, every line ≤ 400 characters. A file inside `developer-docs/` counts as an area.
- A cold agent reads a file and every `AGENTS.md` above it: their sum stays ≤ 8,000 tokens, counted as `ceil(chars / 4)` [`context-cost`].

## 4. The root is small

Copy `assets/templates/AGENTS.root.md`. Its sections:

| Section | Holds | Source |
| --- | --- | --- |
| title + first paragraph | the product in one sentence; the manifesto is binding | repo |
| Where to go | task → `AGENTS.md` or skill | repo |
| Terms | product word = code word (Routines = `habit`), one line each | repo |
| Principles | at most five repo-wide non-negotiables the manifesto doesn't already state (a shared time model, "never lose a bounce") [`principles`] | repo |
| Gotchas | cross-area traps an agent hits unless told: mirrors, generated files, a wrong-looking-but-right choice | repo |
| Commands and gates | dev and verify commands; what must pass | repo |
| Before planning, coding or fixing | the working rules | **shared** |
| Agent files and docs | conventions 1, 2, 5, 6 in short | **shared** |
| Versions and changelog | where the version lives, the bullet rule | **shared** |

A **shared** section has no `{placeholder}` in the template. It must appear in every root `AGENTS.md` word for word [`shared`]. A repo with no root `AGENTS.md` fails [`root`], and one missing any template heading, placeholder sections included, fails [`root-sections`]. To change one, change the template in this skill and then copy it into every repo. That is how the working rules stop drifting between repos.

## 5. Now, once

- `AGENTS.md` describes the code as it is today. A change that makes a line wrong fixes that line in the same change. Edit, don't append.
- History, plans, dates and "we used to" stay out of it. They belong in `CHANGELOG.md`, `developer-docs/updates/` and `developer-docs/archive/`.
- Every backticked path in an `AGENTS.md` must exist [`stale-path`]. A stale path is the first sign of drift.
- One fact, one home: put it in the nearest `AGENTS.md` to the code it describes. Anywhere else, refer to it by path.
- Keep what is true now; drop what only records a change. Drop "we moved from npm to pnpm in March", keep "`pnpm` only; no `package-lock.json`". Drop "temporary until 1.4 ships", and move it to `updates/X.Y.Z.md`.
- Comments in code never carry rules (Wisp, Cadence). Rules live in `AGENTS.md` or the manifesto, and lint enforces them.

## 6. `developer-docs/` holds every doc

- It is git-ignored [`dev-docs`], never committed, and always present locally. Search tools that respect `.gitignore` skip it, so read it by explicit path.
- Committed files name its paths in backticks only, never as Markdown links [`dev-docs-link`].
- Docs never live anywhere else: no `docs/`, no `apps/*/docs/`, no `PLAN.md` beside code [`stray-docs`]. Under source folders, the only Markdown files are `AGENTS.md`, `CLAUDE.md`, `README.md`, and product data such as prompt files.
- Required: `AGENTS.md`, `MANIFESTO.md`, `updates/`, `archive/` [`dev-docs`]. Add `design/` with the first design iteration and `map/` with the first card. Never create either one empty.
- Blank starters live in `_templates/`, never as a `TEMPLATE.md` inside the shelf they fill [`dev-docs`].

**The plan line** (`updates/AGENTS.md`, from `assets/templates/developer-docs/updates/AGENTS.md`):

```
request → plan agent        (reads only what the plan touches; sweeps go to read-only subagents)
        ↓ design work only
design/<subject>/drafts/<feature>/   3 options → user keeps 1, rest → archive/ → refine in place → user approves → final/
        ↓
updates/X.Y.Z.md            (type: user's, else derived; links final/; no open questions; status: planned)
        ↓ optional: plan review by a second agent
        ↓ user approves
build                       (one agent, every step, one commit per concern, status: in progress)
        ↓
build review                (Playwright for UI + ## Check; a second agent if the builder lacks the tools)
        ↓
push → archive/X.Y.Z/X.Y.Z.md            (status: shipped YYYY-MM-DD; frozen)
```

- One file per release. Audits and follow-ups become dated sections under `## Notes` in that file, never new files.
- Every plan an agent writes, including plan-mode output, is saved here.
- Plans are implementation-ready: decisions made, ambiguity recorded as `Assumed: …`, and each step names its files, symbols and test.
- Every file in `updates/` is named `X.Y.Z.md`, has `status:` `planned` or `in progress` and a `type:` of `patch`, `minor` or `major`, and sits above every archived version; every archived plan says `status: shipped YYYY-MM-DD` [`plans`].
- Status lives on disk: the `status:` line in the plan, and which folder the plan sits in.

**Design** (`design/AGENTS.md`): every subject (mascot, wireframes, logo) stages `drafts/` → `final/` → `archive/`. Draft numbers never repeat. Folders move between stages and are never deleted, and `archive/` is never edited. Only the user approves. Anything specific to one repo (a wireframe index schema, a rig export) goes below the template's sections in that repo's file.

## 7. `tests/` mirrors the source

- Each area's tests live in `<area>/tests/` [`tests-beside-source`]. They are never `*.test.*` beside source, and never in `__tests__/`.
- Paths mirror the area's source tree, with `src/` and `app/` dropped: `apps/desktop/src/lib/modules/media.ts` → `apps/desktop/tests/lib/modules/media.test.ts` [`tests-mirror`]. One test file may cover one folder: `tests/lib/notes.test.ts` ↔ `src/lib/notes/`.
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
| from a plugin (`tori-design`, `tori-design-review`, `tori-repo`, `tori-repo-review`) | `.agents/skills/<name>` → symlink into the plugin's repo, git-ignored | none: the plugin serves Claude, and a second entry loads it twice |

[`skills`] enforces both rows and rejects nested `<area>/.agents/skills/` or `<area>/.claude/skills/` folders: every `.claude/skills/` entry is a symlink to its `.agents/skills/` twin, every local skill has one, and a symlink that leaves the repo is git-ignored and has no `.claude/skills/` entry. Keep all skills at the root because Antigravity, Gemini CLI and Codex do not walk down into `<area>/.agents/skills/` when opened at the repo root; progressive disclosure keeps startup cost low as long as each skill's description scopes when it applies. Edit a plugin skill only in its own repo.

**One folder per skill, never grouped** [`skills`]. Every agent scans only the direct children of `.agents/skills/`, so a family of skills shares a name prefix (`tori-*`) instead of a parent folder, and never merges into one skill: each keeps its own description, trigger and slash command. Ignore a plugin family with one glob (`.agents/skills/tori-*`) and link all of it, because a skill may read its siblings.

**Every skill works in every agent.** The open standard is the contract; Claude-only frontmatter is an extra on top of it.

- `name` equals the folder: `a-z`, `0-9` and single hyphens, ≤ 64 characters [`skills`].
- `description` is 1–1,024 characters and on its own says when to use the skill [`skills`]. `when_to_use` is read only by Claude Code: it may add phrases, never the only trigger.
- Manual-only takes three switches: `disable-model-invocation: true` (Claude Code), `agents/openai.yaml` with `policy.allow_implicit_invocation: false` (Codex), and a "use it only when the user asks for <name> by name" line in the description (Gemini CLI, Antigravity).
- The body never depends on `$ARGUMENTS`, which only Claude Code fills in. It says "what the user wrote with the request" and may add the variable after that. It names other skills bare (`tori-repo-review`), never with one agent's syntax (`/x`, `$x`).

## 9. Deterministic first

- Every repo has a linter, a formatter and a duplicate gate, whatever its language [`gates`]. The rule exists before the first feature does.

| Stack | Linter | Formatter | Duplicates | Complexity (convention 12) |
| --- | --- | --- | --- | --- |
| JS / TS | `oxlint` (+ the repo plugin) | `oxfmt` | `jscpd` | `eslint/complexity` max 10, `eslint/max-depth` max 3, `eslint/max-params` max 7 |
| Rust | `cargo clippy -- -D warnings` | `cargo fmt --check` | `jscpd` | `clippy::cognitive_complexity`, `cognitive-complexity-threshold = 10`, `too-many-arguments-threshold = 7` in `clippy.toml` |
| Python | `ruff check` | `ruff format --check` | `jscpd` | `C901` `max-complexity = 10`, `PLR0913` `max-args = 7` |
| Go | `golangci-lint` | `gofmt -l` | `jscpd` | `gocyclo` `min-complexity: 10`, `revive` `argument-limit: 7` |

- The duplicate gate is `jscpd` with `.jscpd.json` at the root: `threshold` ≤ `0.7` (percent), `minTokens` 35, `mode` `weak`, tests and generated code ignored (Cadence). `lint` runs it on every change. 0.7% is the ceiling, never a budget: lower `threshold` whenever duplication drops, never raise it, and never add an `ignore` to pass. A failure is fixed by extracting to the nearest shared home (convention 11).
- **pnpm, never npm** [`pnpm`]: every JS/TS repo uses `pnpm` (`pnpm-lock.yaml`, `pnpm-workspace.yaml` for a monorepo). No `package-lock.json`, and no `npm`/`npx` in scripts [`pnpm`], docs or `AGENTS.md` [`npm-prose`]: write `pnpm add`, `pnpm exec`, `pnpm dlx`. Migrate with `pnpm import`, then delete the npm lockfile.
- **Put each rule on the strongest rung available.** In order: a type that cannot represent the bad state; an oxlint repo-plugin rule with a failing fixture; a primitive or prop (convention 11); a `scan.mjs` check; one `AGENTS.md` line.
- **What lint can check, lint checks.** Each rule a script can decide (an import boundary, a banned element, a token, a threshold) becomes a lint rule, a test or a `scan.mjs` check. `AGENTS.md` holds only the residue no script can decide: where to look, what a word means, which shared home owns what. A rule stated in both places is drift; delete the prose.
- Each repo has one lint plugin, `tools/oxlint-<repo>.mjs`, that holds its code conventions [`lint-plugin`]. Each rule comes with a case in a failing fixture (`tests/fixtures/lint-bad.*`).
- A new convention a script can check becomes a rule there, a test, or a `scan.mjs` check, never a new `AGENTS.md` paragraph. `AGENTS.md` may name an enforced rule in one line, so an agent writes it right the first time.
- Gates that must pass before a change is done: `typecheck`, `lint` (including the format check and `jscpd`), `test`, and per stack `lint:rust` and any repo checks (`check:time`). Name them in the root's "Commands and gates".
- Agent review covers what scripts can't: wrong placement, wrong depth, prose posing as rules, missing gotchas.

## 10. Change by proposal

`SKILL.md` §5 is the protocol. For repo alignment, also:

- Renaming `docs/` → `developer-docs/` also updates `.gitignore`, the root `CLAUDE.md` import, every `AGENTS.md` that names a doc path, and any `../<repo>/docs/` path in sibling repos.
- Moving tests updates their relative imports and any `include` globs in test configs (`vitest.config.*`). Then the test run proves the move.
- Making a `CONTEXT.md` the folder's `AGENTS.md`: merge its contract into the existing `AGENTS.md` if there is one, add the `CLAUDE.md` pointer, and update every path that named it.
- Never align a repo that has uncommitted work in the files you would move. Ask the user to commit or stash first.

## 11. Build once, inherit everywhere

Every shared look or behaviour has exactly one implementation, and everything else inherits it. Change one file and the whole app follows.

```
headless base (Radix, a driver, a framework)  →  primitive  →  shared component  →  feature
@radix-ui/react-dialog                         →  Dialog     →  SettingsDialog    →  page
<button>                                       →  Button     →  Navbar, Dialog    →  page
fetch / db client                              →  api client →  domain service    →  route
```

- **Primitive:** the only file that touches the headless base and owns the look (fill, border, focus, motion, type) or the mechanics (retries, errors, auth, idempotency). Frontend: `components/primitives/` (Cadence, Mistwood). Backend: the shared client, repository or middleware in `packages/` or the area's `lib/`.
- **Shared component:** composes primitives and adds structure. A `Navbar` uses `Button`; a `Dialog` uses `Button` for its actions. It never restyles a primitive's fill, border, focus or motion; it picks a prop (`size`, `variant`, `tone`).
- **Feature:** composes shared components and primitives, and supplies placement and content only.
- **Banned:** a second implementation of a primitive (a hand-rolled `<button>`, a second dialog shell, a second fetch wrapper), importing the headless base outside `primitives/`, and copying a component to change one detail. Add a prop or variant to the primitive instead.
- **Enforced by lint**, not prose: the headless base (`@radix-ui/*`, the DB driver) is a restricted import everywhere but its primitive folder (`no-restricted-imports` with an override); raw controls (`<button>`, `<input>`, `<select>`, `<dialog>`) are banned outside `primitives/` by the repo plugin; `jscpd` catches the copy that slips past both. The area `AGENTS.md` lists the primitives by name so an agent finds one before writing one.
- Rule of two: the second time a shape appears, it moves to the nearest shared home that both callers already depend on. Never across apps sideways; up into `packages/`.

## 12. One job per function

No god functions. A function achieves one goal, two at most: parse *or* validate *or* persist; render *or* fetch. A function that does more is split by goal, and each piece is named for its goal.

- **Lint holds the line, not review** [`gates`]: cyclomatic complexity ≤ 10, nesting depth ≤ 3 and parameters ≤ 7, set to `error` in the root lint config (convention 9 table). Every `if`, `case`, loop, `&&`, `||`, `??` and `?:` adds a path. More than 10 paths is more than two goals. Past 7 parameters, pass one named object.
- Over the limit: split by goal (guard clauses, a lookup table in place of a `switch`, extract each branch's body into a named function). Never raise the limit, never disable the rule inline, never fold branches into a cleverer one-liner to dodge the count.
- **Adopting it in an existing repo:** turn the rule on, then list today's offending files in one override that turns it off (Cadence's pattern for `cadence/surface-tokens`). That list is a baseline. It only shrinks: a file you touch leaves it in the same change, and no file is ever added.
- What lint can't see, review checks: a function under the limit that still does three things (a short `saveAndNotifyAndLog`). The name gives it away: an `And` in a function name is two goals.

