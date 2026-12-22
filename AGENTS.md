# Toris Stack — repo rules for agents

Cross-harness Agent Skills bundle and deterministic verification scripts for Tori repos and frontends. `developer-docs/MANIFESTO.md` holds the product's golden rules; when a request would break one, name the rule and stop.

## Where to go

| Task | Read first |
| --- | --- |
| Skills, scripts, and rule registry | `skills/tori-design/rules.md` |
| Portable (1.1) and Claude Code hooks | `hooks.json`, `hooks/hooks.json` |
| Skill evals: cases, runner, `evals/fixtures/roomly/` test app | `evals/cases.mjs` |
| Plans, design, releasing | `developer-docs/AGENTS.md` |

## Terms

- Skill = folder under `skills/<name>/` holding `SKILL.md` (_Avoid_: plugin command, workflow).
- Gate = deterministic script exiting `0` clean, `1` usage error, `2` policy violation (_Avoid_: advisory check).

## Principles

- Every checkable rule ships with a script check and a real exit code; prose holds only judgment.
- Skills stay cross-harness (bare skill names, no slash/dollar prefixes, 3-switch manual-only parity).
- Never allow tests to pass by silently skipping missing tools in CI.
- A new workflow is one `skills/tori-dev/playbooks/<name>.md` ending in a `**Reply:**` line, and a new review type is one `skills/tori-review/playbooks/<domain>.md`, each with one row in its `SKILL.md` §2; never a new top-level skill.

## Gotchas

- `hooks.json` + `plugin.json` at root serve Agent Plugins 1.1 (Codex, Antigravity, Copilot, Kiro); `hooks/hooks.json` is auto-discovered by Claude Code plugins; never duplicate a `"hooks"` entry in `.claude-plugin/plugin.json`, and keep `plugin.json` and `.claude-plugin/plugin.json` versions aligned.
- `skills/tori-design/resources/backbone.css` is copied into greenfield apps and must stay at 0 `scan.mjs` and 0 `[HL]` `measure.mjs` findings.

## Commands and gates

- Install tools: `pnpm install` (plus `pnpm exec playwright install chromium` for browser tests).
- Gates: `pnpm lint`, `pnpm test`, `pnpm check:repo`, `pnpm check:backbone` (or `pnpm check` for all).
- Evals: `node evals/run.mjs --case <name> --models haiku` after changing a router or playbook; paid, local only, never in CI.
- Version file: `.claude-plugin/plugin.json` (release via git commit + push, no tag script yet).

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
