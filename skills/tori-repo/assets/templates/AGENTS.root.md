# {Name} — repo rules for agents

{One sentence: what the product is and who it is for.} `developer-docs/MANIFESTO.md` holds the golden rules. Read it before any breaking or user-visible change. If a request conflicts with it, stop and name the rule.

## Where to go

| Task | Read first |
| --- | --- |
| {an area's work} | `{area}/AGENTS.md` |
| Plans, design, releasing | `developer-docs/AGENTS.md` |

## Terms

- {Product word} = `{code word}`. {One line on where each one appears.}

## Principles

- {At most five repo-wide non-negotiables the manifesto doesn't already state.}

## Gotchas

- {A cross-area trap an agent hits unless told. One line each.}

## Commands and gates

- {`pnpm dev`: what it runs.}
- {`pnpm typecheck`, `pnpm lint` and `pnpm test` must pass, plus any stack or repo gates.}
- {The file that holds the version, and the release command.}

## Before planning, coding or fixing

- **Think first:** trace the flow and state your assumptions. Ask before writing the plan, not inside it.
- **Simplest thing:** reuse what exists and add nothing speculative. Order: skip it if unneeded (name skipped extras in one line), existing code, platform feature, installed dependency, then minimum new code. Never add a dependency for a few lines. No wrapper, option, config or "for later" code; deletion beats addition; keep the existing layers and conventions.
- **Surgical:** every changed line traces to the request. Tests, the CHANGELOG bullet and stale `AGENTS.md` lines count as part of it. List every place the change must reach (callers, tests, fixtures, config, exports) and finish all of them. Code you move or merge keeps its error handling and validation.
- **Commits:** commit as you work, one concern per commit: a fix, a feature, a refactor and a docs change are four commits, never one. Undo with a new commit (`git revert` or a fix on top); never amend, reset, rebase or force-push. Push when the task's review passes. A concern too tangled to split goes in one commit whose message says so.
- **Verifiable:** for a bug, grep every caller of the function you touch, write a failing test, then fix the root cause once in the shared code. New non-trivial logic (branch, loop, parser, security) gets one small test. Tests live in the area's `tests/`, mirroring its source tree, never beside source.
- **Never cut:** validation at trust boundaries, error handling that prevents data loss, security, accessibility.
- **Build once:** each shared look or behaviour has one primitive; shared components compose it. Never copy, restyle or re-build a primitive, or import its headless base (Radix, a driver) outside it; add a prop instead.
- **One job:** a function achieves one goal, two at most. Lint holds complexity ≤ 10, nesting ≤ 3, params ≤ 7: over it, split by goal; never raise the limit or disable the rule.
- **Deterministic first:** what a script can check is a lint rule or test with a failing fixture; `AGENTS.md` holds only the rest. Duplication stays ≤ 0.7% (`jscpd`): extract to the nearest shared home, never raise the threshold. Typecheck, lint and tests outrank your own review.
- **Comments:** default is none. Write one only for a non-obvious why the code can't show (hidden constraint, workaround, surprising invariant), one line. Never restate the code, narrate history or put rules in comments. A shortcut with a known limit is the exception: `shortcut: <the limit>, <when to upgrade>`.
- **Report:** end the reply with one or two lines: what you skipped or didn't check, and any risk the user must know.

## Agent files and docs

- Skills: load `tori-repo` before adding or moving a file, folder, test, function, shared component, lint config or agent file, and `tori-design` before any UI change. `tori-design-review` and `tori-repo-review` run when the user asks.
- `AGENTS.md` is the source of truth and is for agents only. `README.md` is for humans only. Never read a README for context, never link one from the other, and edit a README only when the user asks or your change makes a line in it wrong.
- Every `AGENTS.md` has a `CLAUDE.md` beside it holding `@AGENTS.md`. Content goes in `AGENTS.md`, never the pointer.
- Read every `AGENTS.md` from the root down to the files you touch. Each describes the code as it is now: fix any line your change makes wrong; edit, don't append; no history or plans. One fact, one home: the nearest `AGENTS.md` to the code it describes.
- `developer-docs/` is private (git-ignored) and holds every doc: manifesto, plans, design, map. Start at `developer-docs/AGENTS.md` and read it by explicit path, since search tools skip it. Never commit it, never write docs anywhere else, and name its paths in backticks only, never as links.

## Versions and changelog

- The version lives in one file, named under Commands and gates. Never type it elsewhere, never bump or tag by hand; run the release command only when the user asks.
- A user-visible change gets one plain-language bullet (≤120 chars) under `## [Unreleased]` in root `CHANGELOG.md`. Internal-only work gets none. Word security fixes vaguely until they ship.
