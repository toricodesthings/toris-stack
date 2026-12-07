# Tori Design

A framework-agnostic CSS design system for luminous, anime-inspired interfaces: tokens, refractive glass, spring motion, Outfit + Sora typography, layout flows and a redline workflow that removes AI-generated slop without flattening the look into grey SaaS.

It is a skill for Claude Code. It works with Svelte, React, Vue, Solid, Astro, plain HTML and CSS, and Tauri, Electron or PWA shells.

## Install

For Claude Code, install it as a plugin:

```bash
claude plugin marketplace add toricodesthings/toris-design
claude plugin install tori-design@toricodesthings
```

Then start a new Claude Code session, or run `/reload-plugins` in one that is already open.

To update, run `claude plugin update tori-design@toricodesthings`.

## Layout

- `skills/tori-design/SKILL.md`: the entry point the skill loads
- `skills/tori-review/`: a critical, scored design review done as Tori (`/tori-review <target>`), with a rubric and two scripts: `scan.mjs` checks source and `measure.mjs` measures the rendered page
- `skills/tori-repo/`: the repo conventions every Tori repo shares (agent files, `developer-docs/`, mirrored tests, skills), with `scan.mjs` to catch drift (`/tori-repo <path>`)
- `skills/tori-design/references/`: philosophy, tokens, typography, motion, layout flows, RTL and redline checklists
- `skills/tori-design/resources/`: `backbone.css`, the token and utility stylesheet
- `skills/tori-design/scripts/`: helper scripts for snapshots and story paths
- `.claude-plugin/`: plugin and marketplace manifests

## License

Apache License 2.0. See [LICENSE](LICENSE) and [NOTICE](NOTICE).
