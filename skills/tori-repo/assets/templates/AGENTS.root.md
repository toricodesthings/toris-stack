# {Name} — repo rules for agents

{One sentence: product and audience.} `developer-docs/MANIFESTO.md` holds binding golden rules; read it before breaking or user-visible changes, and stop to name the rule if a request conflicts.

## Where to go

| Task | Read first |
| --- | --- |
| {area work} | `{area}/AGENTS.md` |
| Plans, design, releasing | `developer-docs/AGENTS.md` |

## Terms

- {Product word} = `{code word}` (_Avoid_: {synonyms}). {Where used.}

## Principles

- {At most five repo-wide non-negotiables absent from the manifesto.}

## Gotchas

- {Cross-area trap surprising without context (real trade-off or hard to reverse). Delete when fixed.}

## Commands and gates

- {Dev command.}
- {Required gates (`typecheck`, `lint`, `test` + stack/repo checks).}
- {Version file and release command.}

## Before planning, coding or fixing

- **Think first:** trace flow and state assumptions; ask only if blocked before planning, and record non-blocking assumptions as `Assumed: …`, never open questions.
- **Simplest thing:** order `skip (name extras) → existing → platform → dep → minimal code`; add no dep for a few lines or speculative wrappers/configs; delete over add; keep existing layers.
- **Surgical:** trace every change (tests, changelog, `AGENTS.md`) to the request; update all callers, fixtures, configs, exports; preserve validation and error handling.
- **Commits:** commit per concern as you work (fix, feature, refactor, docs separate; note if tangled). Undo via `git revert` or new commit, never amend/reset/rebase/force-push; push after review.
- **Verifiable:** on bugs, grep callers, write failing test first, fix shared root cause. Test non-trivial logic in `<area>/tests/` mirroring source, never beside it.
- **Never cut:** trust-boundary validation, data-loss error handling, security, accessibility.
- **Build once:** one primitive per shared look or behaviour; components compose it. Add a prop rather than copy, restyle, rebuild or import headless bases outside `primitives/`.
- **One job:** max two goals per function (`complexity ≤ 10`, `depth ≤ 3`, `params ≤ 7`); split by goal, never raise limits or disable lint.
- **Deterministic first:** put checkable rules in lint or failing-fixture tests (`AGENTS.md` holds the rest). Keep `jscpd` ≤ 0.7% via extraction, never raising threshold; gates outrank review.
- **Comments:** omit by default; one line only for non-obvious *why*, never restating code, history or rules. Mark shortcuts `shortcut: <limit>, <when to upgrade>`.
- **Report:** end with 1–2 lines: skipped/unchecked items and user risks.

## Agent files and docs

- **Skills:** load `tori-repo` for structure, functions, primitives, lint or doc moves; `tori-agents-writing` for agent files, docs, READMEs, skills, plans, PRs or prompts; `tori-design-architect` before new design (screens, components, flows, feel); `tori-design` before UI edits. Run `tori-design-review` and `tori-repo-review` only when asked.
- **Truth vs humans:** `AGENTS.md` is agent truth; `README.md` is for humans. Skip reading READMEs, keep them unlinked, and edit them only when asked or when lines turn wrong.
- **Pointers:** place `CLAUDE.md` (`@AGENTS.md`) beside every `AGENTS.md`; keep content in `AGENTS.md`.
- **Waterfall:** read root-to-target `AGENTS.md`. State current code only (edit in place, zero history/plans); keep each fact once in its nearest `AGENTS.md`.
- **Private docs:** `developer-docs/` (git-ignored, never committed) holds all docs. Open `developer-docs/AGENTS.md` by explicit path (search skips it), cite paths in backticks only (never links), and keep docs out of other folders.

## Versions and changelog

- **Version:** keep in the one file under Commands and gates; never copy it, and update or tag only via the release command when asked.
- **Changelog:** one plain bullet (≤ 120 chars) under `## [Unreleased]` in root `CHANGELOG.md` per user-visible change (internal work gets none; word security fixes vaguely until shipped).
