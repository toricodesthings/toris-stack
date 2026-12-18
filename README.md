# Toris Stack

Toris Stack is a bundle of core Agent Skills for any AI Coding IDE or AI Agent project. It pairs the Tori Design UI system (for Svelte, React, Vue, Solid, Astro, plain HTML and CSS, Tauri, Electron, and PWA apps) with an engineering router, reviews, repo conventions, writing craft, and two prompt utilities.

## Install

### Claude Code

Register the marketplace and install the plugin:

```bash
claude plugin marketplace add toricodesthings/toris-stack
claude plugin install toris-stack@toricodesthings
```

Start a new Claude Code session or run `/reload-plugins` in an open one so all nine skills load. Pull future updates with:

```bash
claude plugin update toris-stack@toricodesthings
```

This updates the installed plugin in place for your next session or reload.

### Codex, Gemini CLI, and Antigravity

Link each skill folder directly under your project's `.agents/skills/` directory, because these tools scan only top-level folders there. The review skills read their `tori-*` siblings, so link the full `tori-*` group together and include `typescript-best-practices` and the two prompt utilities as needed:

```bash
mkdir -p .agents/skills
for s in tori-design tori-design-architect tori-repo tori-review tori-dev tori-agents-writing too-tired-for-ts you-get-me typescript-best-practices; do
  ln -s /path/to/toris-stack/skills/$s .agents/skills/$s
done
printf '%s\n' '.agents/skills/tori-*' '.agents/skills/too-tired-for-ts' '.agents/skills/you-get-me' '.agents/skills/typescript-best-practices' >> .gitignore
```

This creates top-level symlinks in `.agents/skills/` and keeps them out of your project's git status.

## Running Manual Skills

Four skills are manual-only and run only when you call them by name: `tori-dev`, `tori-review`, `too-tired-for-ts`, and `you-get-me`.

- In Claude Code and Antigravity, invoke them as slash commands such as `/tori-review` or `/you-get-me`.
- In Codex, invoke them with `$` such as `$tori-review` or `$you-get-me`.
- In any harness, including Gemini CLI, ask by exact name such as `"run tori-review on the settings sheet"`.

## Skills

| Skill | Invocation | What it does |
| --- | --- | --- |
| [`tori-design`](skills/tori-design/SKILL.md) | Automatic | Enforces the UI design system: `oklab` glass, `Outfit` and `Sora` type, spring motion, layout flows, `backbone.css`, `rules.md`, and `lint/tori.mjs`. |
| [`tori-design-architect`](skills/tori-design-architect/SKILL.md) | Automatic | Runs the start-of-work design contract before new screens, components, flows, or feel decisions: builds 3 wireframe options on the real frontend following `tori-design`. |
| [`tori-repo`](skills/tori-repo/SKILL.md) | Automatic | Defines shared repo conventions (`AGENTS.md` and `CLAUDE.md` waterfall, `developer-docs/`, mirrored tests, skills layout) with `scripts/scan.mjs` to catch drift. |
| [`tori-review`](skills/tori-review/SKILL.md) | Manual only | Routes a review goal to its playbooks (`design`: scored UI review with `scan.mjs` and `measure.mjs`; `repo`: twelve-convention audit; `comments`: comment and suppression audit; `state`: implicit state machines with `state-scan.mjs`), runs each in a fresh-context subagent, and merges the verdicts without editing files. |
| [`tori-dev`](skills/tori-dev/SKILL.md) | Manual only | Locks the goal and done predicate, then routes new work to `plan` and `implement`, bugs to `fix`, and refactors, speedups, spikes, harnesses and open-ended goals to their playbooks; a fresh worker proves every change. |
| [`tori-agents-writing`](skills/tori-agents-writing/SKILL.md) | Automatic | Sets writing craft for `AGENTS.md`, `README.md`, `SKILL.md`, plans, PRs, commits, and prompts using Diátaxis modes, reader-load limits, and an unslop pass. |
| [`typescript-best-practices`](skills/typescript-best-practices/SKILL.md) | Automatic | Loads on `.ts` and `.tsx` files: discriminated unions, explicit state transitions, exhaustive switches, branded types, and no `as` casts, with code examples. |
| [`too-tired-for-ts`](skills/too-tired-for-ts/SKILL.md) | Manual only | Rewrites the last explanation or request in short, jargon-free everyday language. |
| [`you-get-me`](skills/you-get-me/SKILL.md) | Manual only | Pauses on an unclear draft, clarifies goals and assumptions, reframes missing domain terms when needed, sharpens the task deeper (not bigger) with raw sources, methods, outside proof, and experimentable prototypes, then builds or hands back the agreed prompt. |

## Repository Layout

- `skills/`: nine skill folders (`SKILL.md`, plus `references/`, `resources/`, `assets/`, `scripts/`, `lint/`, `tests/`, and `agents/` where used).
- `skills/tori-design/references/`: philosophy, tokens and surfaces, typography and copy, motion physics, page flows, primitives, design contracts, visuals, Apple shell, RTL, and redlines.
- `skills/tori-design/resources/backbone.css`: greenfield token and utility stylesheet.
- `skills/tori-design/scripts/`: `snapshot.mjs`, `contract.mjs`, `story.mjs`, and `story-path.mjs`.
- `.claude-plugin/`: `plugin.json` and `marketplace.json` plugin manifests.

## License

Apache License 2.0. See [LICENSE](LICENSE) and [NOTICE](NOTICE).
