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

- **Autonomy:** decide, act, and report it as `Assumed: …`; needless questions tire people. Ask once, only before deploying, publishing, spending, messaging outsiders, loosening permissions or losing what git can't restore, or when no source settles product direction. One yes covers the job.
- **Smallest change:** reuse the repo, then the platform, then an installed dependency; write new code last, because one person maintains it. Never cut validation, error handling, security or accessibility.
- **Commits:** commit each concern alone; undo with `git revert` or a new commit. `.claude/settings.json` denies force-push and discarding uncommitted work.
- **Proof:** prove each change works: a deterministic test where one gives a clear yes or no (reuse one, or add it in `<area>/tests/`, mirroring the source), else real-surface output. Trivial changes need none; a fresh reviewer judges design work.
- **Outside facts:** check library and platform behavior in the installed version's docs or source before coding on it, because training data is older than the lockfile.
- **Gates:** fix lint, `jscpd` and complexity failures by splitting or extracting code; thresholds only ever go down.
- **Comments:** let types and contracts explain the code. Comment only an unchangeable external constraint, a legal header, or `shortcut: <limit>, <when to upgrade>`; encode internal rules in types, tests or lint.
- **Report:** end with one or two lines: what you assumed, skipped or couldn't check, and any user risk.

## Agent files and docs

- **Waterfall:** before editing a file, read every `AGENTS.md` from the root down to its folder, because only Claude Code loads them all.
- **Truth:** `AGENTS.md` describes the code now. Take rules from it, never from `README.md`; never link them. Edit a README only when asked or when your change makes a line wrong.
- **Pointers:** each `AGENTS.md` has a `CLAUDE.md` beside it holding `@AGENTS.md`.
- **Edits:** fix any `AGENTS.md` line your change makes wrong, in that change. History and plans go in `CHANGELOG.md` and `developer-docs/`.
- **Private docs:** `developer-docs/` is git-ignored, so search skips it: open `developer-docs/AGENTS.md` by path. Cite its files in backticks, never as links.

## Versions and changelog

- **Version:** lives in the file named under Commands and gates. Change or tag it only with the release command, when asked.
- **Changelog:** one plain bullet (≤ 120 chars) under `## [Unreleased]` in root `CHANGELOG.md` per user-visible change; none for internal work, and security fixes stay vague until shipped.
