# Toris Stack — repo rules for agents

Cross-harness Agent Skills bundle and deterministic verification scripts for Tori repos and frontends. `developer-docs/MANIFESTO.md` holds the product's golden rules; when a request would break one, name the rule and stop.

## Where to go

| Task | Read first |
| --- | --- |
| Skills, scripts, and rule registry | `skills/tori-design/rules.md` |
| Portable (1.1) and Claude Code hooks | `hooks.json`, `hooks/hooks.json` |
| Skill evals: routing, tokens, baseline (Claude Code, Antigravity) | `evals/AGENTS.md` |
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

- `hooks.json` + `plugin.json` at root serve Agent Plugins 1.1 (Codex, Antigravity, Copilot, Kiro); `hooks/hooks.json` is auto-discovered by Claude Code plugins; never duplicate a `"hooks"` entry in `.claude-plugin/plugin.json`, and let `pnpm release` set every version.
- `skills/tori-design/resources/backbone.css` is copied into greenfield apps and must stay at 0 `scan.mjs` and 0 `[HL]` `measure.mjs` findings.

## Commands and gates

- Install tools: `pnpm install`, which also fetches the Node version pinned in `devEngines` (plus `pnpm exec playwright install chromium` for browser tests).
- Gates: `pnpm lint`, `pnpm test`, `pnpm check:repo`, `pnpm check:backbone` (or `pnpm check` for all).
- Evals: `node evals/run.mjs` after a major change to a router or playbook; paid, local only, never in CI. `--dry` is free.
- Version: root `package.json`. Release only when the user asks, with `pnpm release patch` (or `minor`, `major`, `1.4.0`; preview with `--dry-run`). It runs `pnpm check`, sets the version in all three manifests, dates the changelog, commits, tags and pushes. Never edit a version by hand.
- Cloud sessions can't push tags: release there with `pnpm release patch --no-git.tag`, and CI tags the release commit once `verify` passes on `main`.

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
