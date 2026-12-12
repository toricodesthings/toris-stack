# Toris Stack

Toris Stack is a bundle of core Agent Skills for any AI Coding IDE or AI Agent project. It pairs the Tori Design UI system (for Svelte, React, Vue, Solid, Astro, plain HTML and CSS, Tauri, Electron, and PWA apps) with reviews, repo conventions, writing craft, and two prompt utilities.

## Install

### Claude Code

Register the marketplace and install the plugin:

```bash
claude plugin marketplace add toricodesthings/toris-stack
claude plugin install toris-stack@toricodesthings
```

Start a new Claude Code session or run `/reload-plugins` in an open one so all eight skills load. Pull future updates with:

```bash
claude plugin update toris-stack@toricodesthings
```

This updates the installed plugin in place for your next session or reload.

### Codex, Gemini CLI, and Antigravity

Link each skill folder directly under your project's `.agents/skills/` directory, because these tools scan only top-level folders there. The review skills read their `tori-*` siblings, so link the full `tori-*` group together and include the two prompt utilities as needed:

```bash
mkdir -p .agents/skills
for s in tori-design tori-design-architect tori-design-review tori-repo tori-repo-review tori-agents-writing too-tired-for-ts you-get-me; do
  ln -s /path/to/toris-stack/skills/$s .agents/skills/$s
done
printf '%s\n' '.agents/skills/tori-*' '.agents/skills/too-tired-for-ts' '.agents/skills/you-get-me' >> .gitignore
```

This creates top-level symlinks in `.agents/skills/` and keeps them out of your project's git status.

## Running Manual Skills

Four skills are manual-only and run only when you call them by name: `tori-design-review`, `tori-repo-review`, `too-tired-for-ts`, and `you-get-me`.

- In Claude Code and Antigravity, invoke them as slash commands such as `/tori-design-review` or `/you-get-me`.
- In Codex, invoke them with `$` such as `$tori-design-review` or `$you-get-me`.
- In any harness, including Gemini CLI, ask by exact name such as `"run tori-design-review on the settings sheet"`.

## Skills

| Skill | Invocation | What it does |
| --- | --- | --- |
| [`tori-design`](skills/tori-design/SKILL.md) | Automatic | Enforces the UI design system: `oklab` glass, `Outfit` and `Sora` type, spring motion, layout flows, `backbone.css`, `rules.md`, and `lint/tori.mjs`. |
| [`tori-design-architect`](skills/tori-design-architect/SKILL.md) | Automatic | Runs the start-of-work design contract before new screens, components, flows, or feel decisions: builds 3 wireframe options on the real frontend following `tori-design`. |
| [`tori-design-review`](skills/tori-design-review/SKILL.md) | Manual only | Runs a scored UI review as Tori using `references/rubric.md`, `scripts/scan.mjs` (source checks), and `scripts/measure.mjs` (rendered checks). |
| [`tori-repo`](skills/tori-repo/SKILL.md) | Automatic | Defines shared repo conventions (`AGENTS.md` and `CLAUDE.md` waterfall, `developer-docs/`, mirrored tests, skills layout) with `scripts/scan.mjs` to catch drift. |
| [`tori-repo-review`](skills/tori-repo-review/SKILL.md) | Manual only | Audits a repo against all twelve conventions in `references/checklist.md` and outputs a fix plan without editing files. |
| [`tori-agents-writing`](skills/tori-agents-writing/SKILL.md) | Automatic | Sets writing craft for `AGENTS.md`, `README.md`, `SKILL.md`, plans, PRs, commits, and prompts using Diátaxis modes, reader-load limits, and an unslop pass. |
| [`too-tired-for-ts`](skills/too-tired-for-ts/SKILL.md) | Manual only | Rewrites the last explanation or request in short, jargon-free everyday language. |
| [`you-get-me`](skills/you-get-me/SKILL.md) | Manual only | Pauses on an unclear draft, restates goals, intent, problem, and assumptions in plain words, and builds from the agreed prompt once both sides confirm. |

## Repository Layout

- `skills/`: eight skill folders (`SKILL.md`, plus `references/`, `resources/`, `assets/`, `scripts/`, `lint/`, `tests/`, and `agents/` where used).
- `skills/tori-design/references/`: philosophy, tokens and surfaces, typography and copy, motion physics, page flows, primitives, design contracts, visuals, Apple shell, RTL, and redlines.
- `skills/tori-design/resources/backbone.css`: greenfield token and utility stylesheet.
- `skills/tori-design/scripts/`: `snapshot.mjs`, `contract.mjs`, `story.mjs`, and `story-path.mjs`.
- `.claude-plugin/`: `plugin.json` and `marketplace.json` plugin manifests.

## License

Apache License 2.0. See [LICENSE](LICENSE) and [NOTICE](NOTICE).
