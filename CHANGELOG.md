# Changelog

## [Unreleased]

### Changed

- The Stop hook shows each finding once per session and no longer checks map cards.
- Push checks also run before `pnpm release`, and the hook says when they passed.
- `tori-dev` reviews every round before a push or release, and ends with a verdict.
- `measure.mjs` refuses a login page instead of measuring it. `--storage-state` passes a signed-in session.
- Browser scripts use the GPU under WSL.

### Fixed

- Claude Code hooks now see files edited through Bash and work the session already committed.
- Hooks read a command the way bash does, so a commit message can't hide a blocked one or be blocked itself.
- An approval must spell out the repo's path, so the user sees which commands they allow.
- The design scan skips re-indented lines and fade masks, and finds a focus ring on the wrapper.
- The repo scan accepts Toris Stack's own scripts as gates, and a worktree without `developer-docs/`.
- `prove.mjs` ends the processes a command leaves behind and never waits past its timeout for them.

## [2.4.3] - 2027-01-02

### Changed

- Agents ask before merging a pull request, like a push, instead of being blocked.
- The Claude Code hook no longer blocks a `Bash` rule that the repo's settings moved from `deny` to `ask`.

## [2.4.2] - 2027-01-02

### Changed

- `tori-repo` tells agents to delete a repo's Toris Stack plugin entry, since the plugin is installed per user.

## [2.4.1] - 2027-01-01

### Changed

- The plan template no longer tells the builder not to use subagents, since agents already build themselves.

## [2.4.0] - 2027-01-01

### Added

- `tori-repo` templates start T3 threads in a worktree whose plans link to the main checkout.
- The repo scan flags, as Minor, a repo whose worktrees would start without their plans.

### Changed

- `tori-dev` works in the worktree it was started in, and still creates its own only in `achieve`.

## [2.3.4] - 2027-01-01

### Changed

- Shared root rules say limits only ever tighten, and agents skip an `AGENTS.md` they already loaded.

## [2.3.3] - 2026-12-31

### Fixed

- The repo scan accepts `design-contract.md` at the repo root and at each app root instead of calling it a stray doc.

## [2.3.2] - 2026-12-30

### Added

- Added the Toris Stack SVG icon (`favicon.svg`) and displayed it in `README.md`.

## [2.3.1] - 2026-12-30

### Fixed

- The design scan, repo scan, link check and map check fail on a wrong path or option instead of reporting it clean.
- Wireframe options are scanned in full, also in a repo that git-ignores its docs folder.

## [2.3.0] - 2026-12-29

### Added

- `tori-review` installs Playwright before a repo review when a web app lacks it, and leaves that uncommitted.
- The repo scan flags a web app that can't load Playwright. `tori-repo` installs it when it sets up or aligns a repo.

### Fixed

- Browser scripts look for Playwright in the repo, then the projects beside it, then use the MCP. Never the whole disk.
- Browser scripts also run in a project that has only `@playwright/test`.

## [2.2.3] - 2026-12-29

### Changed

- `you-get-me` prints each finding once, inside the prompt. Clarify and Sharpen stay as silent steps.
- `you-get-me` leaves out what the next skill already brings and checks its choices against the repo's bans.

## [2.2.2] - 2026-12-27

### Changed

- One browser rule for every skill: explore in the Playwright MCP, and check what you can name with a script.
- `tori-review` `qa` scripts the known flows, then explores the changed UI for what nobody thought to check.
- A bug found by exploring needs a script that reproduces it, or is listed as `unreproduced` with its steps.
- A failed sign-in stops a browser check. A faked session or API never counts as proof.

## [2.2.1] - 2026-12-26

### Changed

- `measure.mjs` asks for `--contract` when a URL could belong to several apps, instead of guessing.

### Fixed

- Design scans run from a monorepo root judge each app by its own `design-contract.md`.

## [2.2.0] - 2026-12-25

### Added

- Landing pages, and only they, get their own design rules: a staged opening, living scenery, ornate frames and buttons.
- `design-contract.md` lists landing pages under `landing`; the scripts loosen those and refuse any other page.
- `--landing` on `scan.mjs` and `measure.mjs` does the same for a repo without a contract.

### Changed

- Design reviews judge like a creative director: deliberate styling stays on every screen, and only its flaws get fixed.

### Fixed

- The contrast check reads the label itself, not the icons, gems or glow inside a button.
- The one-primary-button check no longer counts switches and checkboxes that are on.

## [2.1.0] - 2026-12-24

### Added

- `prove.mjs --break` breaks the fixed lines on purpose and lists each break the test missed.

### Changed

- `tori-dev` checks a risky bug fix with one short review for missed cases, instead of proving it twice.
- Once a script proves a risky fix, the live app is checked only if the repo has a `verify-<app>` skill.
- `tori-review` runs code for the fact a boundary change relies on and each confirmed risk, not for every risk.

## [2.0.1] - 2026-12-24

### Changed

- `tori-dev` builds an approved plan itself; subagents only review, search or explore.
- `/tori-dev implement 3.1.0` reads the plan and loads design and other skills for the steps that need them.
- The main agent fixes what a reviewer finds itself, and reruns that check instead of starting another review.
- The main agent can dismiss a reviewer's finding only with evidence, and lists each one it dismissed.
- New plans say what each step should read first.

## [2.0.0] - 2026-12-23

### Added

- `measure.mjs` checks slow cold loads (`--slow`), late shifts, restarting overlays and layout animation.
- `--fail-on` accepts rule IDs.
- `tori-dev` `correct` also learns from your silent edits and reverts.
- `you-get-me` names the movement you describe in everyday words.
- Design options must differ, say their cost and work fully; kits can flip between them with keys.
- `tori-dev` `perf` covers motion that stutters.
- Phone guidance for field keyboards, `theme-color`, touch surfaces and what only a real phone shows.
- Loading-without-jumps guidance, and `tori-dev` `fix` proves a jumping page with `measure.mjs`.
- `tori-review` has a `motion` review: what should not move, what moves badly and what changes in silence.
- Broad asks like "review all the design" and one-concern asks like "it feels off on my phone" now have a defined scope.
- The source scan flags unsized images and drags written to CSS variables.

### Fixed

- A sheet closed while it is still opening now turns around instead of jumping open first.

## [1.4.0] - 2026-12-23

- `tori-design` now covers Apple's gesture, glass and phone layout principles, so repos no longer need `apple-design`.
- Sheets settle where the throw was heading, so one you flick back up stays open.
- New phone guidance: where bars, search, sheet buttons and the create button go, and what a dock may hold.
- Reduced motion cross-fades sheets and menus; glass turns solid for reduced transparency and increased contrast.
- `backbone.css` text sizes follow the reader's own text size.
- `tori-review` `design` checks press feedback, dropped drags, off-preset springs, blocked zoom and crowded docks.

## [1.3.4] - 2026-12-23

- `tori-repo` commits `developer-docs/`, so clones and cloud agents get its contracts; plans and run logs stay private.
- The repo scan fails when git would commit a plan, already tracks one, or hides a contract.
- Antigravity opened at the repo root now loads each area's `AGENTS.md`, through generated `.agents/rules/` files.
- The repo scan fails an area with no Antigravity rule.
- Aligning an older repo lists what its docs would make public, and asks before the first commit.

## [1.3.3] - 2026-12-23

- `tori-repo` puts `MANIFESTO.md` at the repo root, committed, for the app's core vision; rules stay in `AGENTS.md`.
- Aligning a repo moves an old manifesto there, and shows you the text before it can become public.
- Repos that still keep it in `developer-docs/` load it as before until you align them.
- A correctly set up new repo now passes the repo scan.
- The repo scan fails while a template blank such as `{One sentence: product and audience.}` is still unfilled.
- `tori-review` `repo` no longer flags installed skills for being long.

## [1.3.2] - 2026-12-23

- Hooks format each file an agent writes and run your checks before its `git push`, in any language.
- Each repo names those commands in `.tori-hooks.json`; the hooks run them once you approve that file.
- `tori-repo` picks, installs and declares a formatter and linter for every language it finds in a repo.
- `tori-review` `repo` lists file types that have no formatter declared.
- Hooks block `git push --no-verify` and bundled forms such as `git commit -anm`.

## [1.3.1] - 2026-12-22

- Skill evals name the exact model they ran on, and no longer fail an agent for following the app's changelog rule.

## [1.3.0] - 2026-12-22

- `tori-dev` `fix` no longer starts a fresh agent for every bug: a script proves an ordinary fix.
- New `prove.mjs` runs your check without the fix (must fail) and with it (must pass) before anything is committed.
- A fresh agent still checks a fix that is risky, came back, cannot be scripted, or that you ask to have proven.
- `tori-dev` speedups are measured once, with fewer runs for slow commands, and not repeated by a second agent.
- Proof agents work in your checkout, never a fresh copy and install, and stop after 10 minutes.
- `tori-dev` runs the full test suite once at the end, not after every step.
- Risky fixes use one fresh agent, which also tries to break the fix, instead of two.

## [1.2.2] - 2026-12-22

- Skills are shorter: the TypeScript rules load 30% less text, and every house rule stays.
- `tori-review` `repo` now catches missing folder contracts, broken doc links and stale code maps.
- A repo that explains why it breaks a rule no longer passes `tori-review`; the exception is reported.

## [1.2.1] - 2026-12-22

- `/tori-dev plan and build …` builds without a second yes; a plain feature request still stops at the plan.
- New designs stop twice: you pick one of three, then OK the version polished with the best of the others.
- `tori-design` rework and polish no longer wait for you to confirm a direction.
- `tori-repo` shows its move map and goes on, never overwrites, and skips files with uncommitted work.
- `tori-review` fixes what it finds when you ask it to, with no second question.
- Agents decide the small things, list them as `Assumed`, and stop only for what cannot be undone.

## [1.2.0] - 2026-12-22

- `tori-dev` `fix` starts from one command that fails on your exact bug, then shrinks it before tracing code.
- `tori-review` hands each proven bug to `tori-dev` `fix` with the command that shows it.
- `tori-review` `code` checks a diff against its approved plan for missing, extra or wrong steps.
- Shared root rules add **Outside facts**: check the docs for the installed version before coding on it.
- `tori-dev` adds a `research` playbook: installed source and official docs first, every claim linked.
- `tori-review` adds an `architecture` review: finds the code most worth reshaping and ranks it with evidence.
- `you-get-me` asks only what you alone can settle; it researches or picks a sound default for the rest.
- `tori-design` runs the design review itself when you ask for one, instead of sending you to `tori-review`.
- A code review of up to 400 changed lines uses one reviewer for `code`, `state` and `comments`, not three.
- `tori-review` runs a design review on a diff only when the change alters how a screen looks.
- `tori-review` design scan of one folder reads tokens from the whole app, so they no longer show as undeclared.
- `tori-repo` scan prints the first 5 Minor findings per check; Blockers and Majors still print in full.
- `measure.mjs` saves screenshots with `--shot`, and `--matrix` prints a repeated finding once.
- `tori-design` loads half as much for a small fix; the full workflow moved to `references/rework.md`.
- `tori-dev`, `tori-review` and their workers batch reads and commands, so runs take fewer turns.

## [1.1.0] - 2026-12-21

- Stop hook blocks only on repo problems in files the session changed, and scans files in new folders.
- `tori-dev` and `tori-review` start their fresh workers even where agents are told not to spawn unasked.
- `tori-dev` `fix`, `refine`, `perf` and `achieve` always end with the proof verdict.
- Every script and the hook now run through a symlink; before, some printed nothing and passed.
- `tori-review` design reviews no longer bounce back to `tori-review`, and reviewers only report fixes.
- `tori-review` has a path for agents without subagents: run the review here, or in a fresh session.
- `tori-dev`, `tori-design` and `tori-agents-writing` give script and sibling paths that work from any repo.
- `tori-repo` scan adds `skill-files`: `SKILL.md` length, unnamed support files, missing contents lists.
- Skills use plainer wording and shorter instructions, and long references open with a contents list.

## [1.0.0] - 2026-12-21

The first release section, so it also covers 0.4.0 to 0.8.0.

- **Breaking:** pre-commit runs the design scan, unslop and an archive freeze; Stop also scans this session's commits.
- `tori-review` measures base chroma, alignment lines, one primary per view, mixed corners and hover fill.
- `tori-review` scans for off-range strokes, small `scale()` starts, `div` clicks, bare anchors, title case.
- `tori-repo` checks wireframe option sets, changelog bullets, plan readiness and parent `Where to go` lists.
- `tori-repo` oxlint template bans `any`, `as`, `console` and `@ts-ignore`; `shortcut:` tags need an upgrade trigger.
- `tori-agents-writing` `unslop.mjs` checks the `§2` word rules, one H1 and no skipped heading level.
- `tori-design` adds rules for fewest alignment lines, one-line button labels, eased gradients, WCAG focus rings, `svh`.
- `tori-design` adds rules for tinted shadows on coloured grounds and hung quote marks; bans thin weights on small text.
- `tori-review` checks the new rules: `scan.mjs` flags linear ramps, `vh`, thin weights; `measure.mjs` the rest.
- `backbone.css` eases every gradient, uses `svh`, draws a solid `2px` focus ring, swaps rim borders for inset shadows.
- `tori-dev` runs repo playbooks from `.agents/playbooks/`, or an approved one-off when no playbook fits.
- `tori-dev` `plan` sketches types, signatures and boundaries as code before writing steps.
- `tori-dev` `prototype` names the parts of the losing variants worth grafting onto the winner.
- `tori-dev` `correct` encodes a user correction from the current session at once, without waiting for a repeat.
- `tori-dev` adds `forensics`: diagnose a failure from a live process or a captured profile, trace or log.
- Bash hook no longer blocks read-only commands that mention `post-commit` alongside a `-n` flag such as `sed -n`.
- Add `code` (adversarial diff review) and `qa` (live app verification) playbooks to `tori-review`.
- Move `interrogate` and `blast-radius` into `tori-review`; `tori-dev` `proof` requires live `qa` sign-off.
- `tori-dev` adds `correct` (repeated mistakes become checks), `pause` and `resume` playbooks, adapted from `pstack`.
- Scan flags playbooks and references that expect `$ARGUMENTS`; only `SKILL.md` receives it.
- `unslop.mjs` allows unspaced and code-span ranges and arrows; the stack now passes its own `unslop` gate.
- `you-get-me` hands back the agreed prompt instead of building it; pass it to `tori-dev` to build.
- `tori-dev` follows `pstack`'s proof bar: trivial changes skip `proof`; others must not regress and pass own tests.
- **Breaking:** `tori-design-architect` folds into manual-only `tori-design`; reviews and fixes get no wireframes.
- `tori-repo` and `tori-agents-writing` go manual-only; `tori-dev` and `tori-review` read siblings by path.
- Bundle `typescript-best-practices` (from `pstack`) with explicit state-transition patterns for `.ts`/`.tsx` files.
- Add the `state` review and `state-scan.mjs` gate to `tori-review`; `tori-dev` bans implicit state machines.
- Add `tori-dev`, a manual-only engineering router with 14 playbooks, from `investigate` to `achieve`.
- Templates: a Proof rule replaces failing-test-first, and every build gets a fresh-context review.
- **Breaking:** `tori-design-review` and `tori-repo-review` merge into `tori-review`; relink `.agents/skills/` symlinks.
- `tori-review` runs each review domain (`design`, `repo`) in a fresh-context subagent and merges the verdicts.
- Add the `comments` (Comment Psycho) review playbook; shared rule: the best comment is the code's contract and types.
- Scan flags legacy agent instructions, missing deny rules and stray instruction files; leaner shared root rules.
- Enforce exit codes (`--fail-on`, `--strict`, `--check`), Agent Plugins 1.1 and Claude hooks, CI, browser tests.
- `you-get-me` adds domain reframing (`references/reframe.md`), prompt sharpening and a prompt-only mode.
- Validate `design-contract.md`: typos, unknown deviations and missing files report `contract.invalid`.
- Repo scan checks lint-plugin wiring and module boundaries (`arch-boundaries`); starter oxlint templates.
- Add `unslop.mjs`, a Markdown linter over the `prose-and-unslop.md` lexicon; UI hype words share one list.
- Add `rtl.*` checks to `scan.mjs` and `measure.mjs`, with `--rtl`.
- `measure.mjs` pixel-samples contrast over gradients, images and glass.
- `measure.mjs` discovers overlay and tab triggers and checks focus restoration and layout shift.
- `measure.mjs` adds `--matrix` and `--compare-skeleton`; `scan.mjs` flags bottom bars without safe-area padding.
