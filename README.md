# Tori Design

A framework-agnostic CSS design system for luminous, anime-inspired interfaces: tokens, refractive glass, spring motion, Outfit + Sora typography, layout flows and a redline workflow that removes AI-generated slop without flattening the look into grey SaaS.

It is a set of Agent Skills for Claude Code, Codex, Gemini CLI and Antigravity. It works with Svelte, React, Vue, Solid, Astro, plain HTML and CSS, and Tauri, Electron or PWA shells.

## Install

For Claude Code, install it as a plugin:

```bash
claude plugin marketplace add toricodesthings/toris-design
claude plugin install tori-design@toricodesthings
```

Then start a new Claude Code session, or run `/reload-plugins` in one that is already open.

For Codex, Gemini CLI and Antigravity, link all five skills into the project's `.agents/skills/`, one folder per skill. They only find skills that sit directly in that folder, so don't nest or merge them. The review skills read their siblings, so link all five:

```bash
mkdir -p .agents/skills
for s in tori-design tori-design-review tori-repo tori-repo-review tori-agents-writing; do ln -s /path/to/toris-design/skills/$s .agents/skills/$s; done
echo '.agents/skills/tori-*' >> .gitignore
```

Start a review by name: `/tori-design-review` in Claude Code and Antigravity, `$tori-design-review` in Codex, or "run tori-design-review on the settings sheet" in any of them, Gemini CLI included.

To update, run `claude plugin update tori-design@toricodesthings`.

## Layout

- `skills/tori-design/SKILL.md`: the entry point the skill loads
- `skills/tori-design-review/`: a critical, scored design review done as Tori (manual only; with no target it reviews what is being designed now, or asks), with a rubric and two scripts: `scan.mjs` checks source and `measure.mjs` measures the rendered page
- `skills/tori-repo/`: the repo conventions every Tori repo shares (agent files, `developer-docs/`, mirrored tests, skills), with `scan.mjs` to catch drift
- `skills/tori-repo-review/`: a full audit of a repo against every convention that ends in a proposed fix plan
- `skills/tori-agents-writing/`: harness-agnostic writing craft for `AGENTS.md`, humanized `README.md`, dual-audience plans, guides, PRs, prompts, and skills (Diátaxis modes, sentence craft, reader load, and anti-slop)
- `skills/tori-design/references/`: philosophy, tokens, typography, motion, layout flows, RTL and redline checklists
- `skills/tori-design/resources/`: `backbone.css`, the token and utility stylesheet
- `skills/tori-design/scripts/`: helper scripts for snapshots and story paths
- `.claude-plugin/`: plugin and marketplace manifests

## License

Apache License 2.0. See [LICENSE](LICENSE) and [NOTICE](NOTICE).
