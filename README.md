# Toris Stack

Toris Stack is a bundle of core Agent Skills for any AI Coding IDE or AI Agent project. It pairs the Tori Design UI system (for Svelte, React, Vue, Solid, Astro, plain HTML and CSS, Tauri, Electron, and PWA apps) with an engineering router, reviews, repo conventions, writing craft, and two prompt utilities.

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

Link each skill folder directly under your project's `.agents/skills/` directory, because these tools scan only top-level folders there. The review skills read their `tori-*` siblings, so link the full `tori-*` group together and include `typescript-best-practices` and the two prompt utilities as needed:

```bash
mkdir -p .agents/skills
for s in tori-design tori-repo tori-review tori-dev tori-agents-writing too-tired-for-ts you-get-me typescript-best-practices; do
  ln -s /path/to/toris-stack/skills/$s .agents/skills/$s
done
printf '%s\n' '.agents/skills/tori-*' '.agents/skills/too-tired-for-ts' '.agents/skills/you-get-me' '.agents/skills/typescript-best-practices' >> .gitignore
```

This creates top-level symlinks in `.agents/skills/` and keeps them out of your project's git status.

## Running Manual Skills

Seven skills are manual-only and run only when you call them by name. Three are front doors: `tori-dev` for engineering, `tori-design` for UI/UX, and `tori-review` for reviews. The front doors read `tori-repo` and `tori-agents-writing` by file path when the work needs them, and you can also call those two directly. `too-tired-for-ts` and `you-get-me` are prompt helpers. Only `typescript-best-practices` loads on its own, on `.ts` and `.tsx` files.

- In Claude Code and Antigravity, invoke them as slash commands such as `/tori-review` or `/you-get-me`.
- In Codex, invoke them with `$` such as `$tori-review` or `$you-get-me`.
- In any harness, including Gemini CLI, ask by exact name such as `"run tori-review on the settings sheet"`.

## Skills

| Skill | Invocation | What it does |
| --- | --- | --- |
| [`tori-design`](skills/tori-design/SKILL.md) | Manual only | Enforces the UI design system (`oklab` glass, `Outfit` and `Sora` type, spring motion, `backbone.css`, `rules.md`, `lint/tori.mjs`). Edits fixes and polish directly, hands reviews to `tori-review`, and builds 3 wireframe options on the real frontend only for brand-new screens, flows or feel decisions. |
| [`tori-repo`](skills/tori-repo/SKILL.md) | Manual only | Defines shared repo conventions (`AGENTS.md` and `CLAUDE.md` waterfall, `developer-docs/`, mirrored tests, skills layout) with `scripts/scan.mjs` to catch drift. |
| [`tori-review`](skills/tori-review/SKILL.md) | Manual only | Routes a review goal to its playbooks (`code`: diff and PR risk with run-proven adversarial review; `qa`: live-app verification through Playwright MCP, HTTP or CLI; `design`: scored UI review with `scan.mjs` and `measure.mjs`; `repo`: twelve-convention audit; `comments`: comment and suppression audit; `state`: implicit state machines with `state-scan.mjs`), runs each in a fresh-context subagent, and merges the verdicts without editing files. |
| [`tori-dev`](skills/tori-dev/SKILL.md) | Manual only | Locks the goal and done predicate, then routes new work to `plan` and `implement`, bugs to `fix`, and refactors, speedups, spikes, harnesses and open-ended goals to their playbooks; a fresh worker proves each non-trivial change, on the live surface when users can see it. |
| [`tori-agents-writing`](skills/tori-agents-writing/SKILL.md) | Manual only | Sets writing craft for `AGENTS.md`, `README.md`, `SKILL.md`, plans, PRs, commits, and prompts using Diátaxis modes, reader-load limits, and an unslop pass. |
| [`typescript-best-practices`](skills/typescript-best-practices/SKILL.md) | Automatic | Loads on `.ts` and `.tsx` files: discriminated unions, explicit state transitions, exhaustive switches, branded types, and no `as` casts, with code examples. |
| [`too-tired-for-ts`](skills/too-tired-for-ts/SKILL.md) | Manual only | Rewrites the last explanation or request in short, jargon-free everyday language. |
| [`you-get-me`](skills/you-get-me/SKILL.md) | Manual only | Turns an unclear draft into one agreed prompt: clarifies the goal and assumptions, names missing domain terms, and sharpens the task without growing its scope. |

## Repository Layout

- `skills/`: eight skill folders (`SKILL.md`, plus `references/`, `resources/`, `assets/`, `scripts/`, `lint/`, `tests/`, and `agents/` where used).
- `skills/tori-design/references/`: philosophy, tokens and surfaces, typography and copy, motion physics, page flows, primitives, design contracts, visuals, Apple shell, RTL, and redlines.
- `skills/tori-design/resources/backbone.css`: greenfield token and utility stylesheet.
- `skills/tori-design/scripts/`: `snapshot.mjs`, `contract.mjs`, `story.mjs`, and `story-path.mjs`.
- `evals/`: real tasks on a small full-stack app, run with and without the skills (`node evals/run.mjs --help`).
- `.claude-plugin/`: `plugin.json` and `marketplace.json` plugin manifests.

## License

Apache License 2.0. See [LICENSE](LICENSE) and [NOTICE](NOTICE).
