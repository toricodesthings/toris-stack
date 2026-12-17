# {Name} — repo rules for agents

{One sentence: product and audience.} `developer-docs/MANIFESTO.md` holds the product's golden rules; when a request would break one, name the rule and stop.

## Where to go

| Task | Read first |
| --- | --- |
| {area work} | `{area}/AGENTS.md` |
| Plans, design, releasing | `developer-docs/AGENTS.md` |

## Terms

- {Product word} = `{code word}` (_Avoid_: {synonyms}). {Where used.}

## Principles

- {At most five repo-wide rules absent from the manifesto, each with its reason.}

## Gotchas

- {A cross-area trap the code hides: what goes wrong and what to do instead. Delete it when fixed.}

## Commands and gates

- {Dev command.}
- {Gates: `typecheck`, `lint`, `test`, `scan.mjs --fail-on major`, `links.py developer-docs`, `stale.py --check`, `index.py --check`; UI: `scan.mjs --fail-on hl`, `measure.mjs --fail-on hl`.}
- {Version file and release command.}

## Working rules

- **Smallest change:** reuse what the repo has, then the platform, then an installed dependency, and write new code last, because every added dependency or wrapper is maintained alone. Keep validation, error handling, security and accessibility while cutting.
- **Commits:** commit each concern on its own as you go, and undo with `git revert` or a new commit, so history stays a true record. `.claude/settings.json` denies force-push and discarding uncommitted work.
- **Proof:** prove each change works before calling it done: a deterministic test where one gives a clear yes or no (reuse or add one in `<area>/tests/`, mirroring the source), else real-surface output. Trivial changes need none; a fresh reviewer judges design work.
- **Gates:** fix a lint, `jscpd` or complexity failure by splitting or extracting code; thresholds only ever go down.
- **Comments:** the best comment is the code's contract and types; comment only an unchangeable external constraint, legal header, or `shortcut: <limit>, <when to upgrade>`, and encode internal rules in types, tests, or lint.
- **Report:** end with one or two lines on what you skipped or couldn't check, and any risk to the user.

## Agent files and docs

- **Waterfall:** before editing a file, read every `AGENTS.md` from the root down to its folder. Claude Code loads them itself; other agents only load the ones above where they started.
- **Truth:** `AGENTS.md` describes the code as it is now; `README.md` is for people and may lag, so take rules from `AGENTS.md` and never link the two. Edit a README only when asked or when your change makes a line wrong.
- **Pointers:** each `AGENTS.md` has a `CLAUDE.md` beside it holding `@AGENTS.md`, so every agent reads the same file.
- **Edits:** when a change makes an `AGENTS.md` line wrong, fix that line in the same change. History and plans go in `CHANGELOG.md` and `developer-docs/`.
- **Private docs:** `developer-docs/` is git-ignored, so search skips it. Open `developer-docs/AGENTS.md` by path, and cite its files in backticks, never as links, because those links break for everyone else.

## Versions and changelog

- **Version:** lives in the one file named under Commands and gates. Change it or tag only through the release command, and only when the user asks.
- **Changelog:** one plain bullet (≤ 120 chars) under `## [Unreleased]` in root `CHANGELOG.md` per user-visible change. Internal work gets none, and security fixes stay vague until shipped.
