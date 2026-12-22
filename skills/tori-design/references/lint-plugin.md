# The Shared `tori/*` Lint Plugin

One plugin, [`../lint/tori.mjs`](../lint/tori.mjs), for every app (Oxlint `jsPlugins`, ESLint-plugin format). It reads JSX, TSX, JS, TS and Svelte (`<script>`, markup and `<style>`), expands on the default linter rules rather than replacing them, and is application-agnostic: per-app inputs (token files, the primitives folder, font tokens, foreign colours, banned words) come from the app's [design contract](./design-contract.md), found upward from each linted file. `scan.mjs` and the plugin report the same rule IDs (`rules.md`).

| Rule | Registry IDs | Flags |
| --- | --- | --- |
| `tori/surface-tokens` | `color.tailwind-palette`, `color.stark-white-black`, `color.raw-colour`, `color.not-in-contract` | Palette and `white`/`black` classes, bracket colours, colour literals in CSS and in any string (`.ts` included); the contract's `foreign.*` colours and its token files are exempt. |
| `tori/focus-ring` | `access.outline-removed` | `outline-none` / `outline: none` with no `focus-visible` replacement in the same class list or rule. |
| `tori/layers` | `surface.raw-z-index` | `z-index` outside `-1..10` that is not a `var()`. |
| `tori/motion` | `motion.transition-all`, `motion.ease-in-entry` | `transition: all`, entering `ease-in`. |
| `tori/fonts` | `type.off-system-font` | `font-family` that is not the contract's font tokens (or `--font-*`) or `inherit`. |
| `tori/raw-size` | `type.raw-size` | `text-sm`, `text-[13px]`, `font-size: 13px`: every size comes from a `--t-*` token. |
| `tori/no-dom-title` | `access.dom-title` | `title=` on intrinsic elements and the `Button` primitive. |
| `tori/icon-label` | `access.unnamed-icon-control` | An icon-only `<button>` / `<Button>` without `aria-label`. |
| `tori/no-arbitrary-grid` | `space.off-grid-px` | Bracket spacing and sizing off the 4px grid. |
| `tori/primitive-boundary` | `primitive.raw-control`, `primitive.headless-outside-primitives` | Raw `<button>`/`<input>`/`<select>`/`<textarea>`/`<dialog>` and headless-base imports (Radix, Bits UI, Melt, Reka, Kobalte, Headless UI, Ark) outside the contract's primitives folder. |
| `tori/no-ui-emoji` | `icon.emoji` | Pictographic emoji in UI text and label attributes. |
| `tori/ui-vocabulary` | `copy.hype-word`, `copy.vocabulary` | Hype words, plus every word in the contract's `## Vocabulary`. |

**Wire it:** `"jsPlugins": ["<path to>/tori-design/lint/tori.mjs"]` in `.oxlintrc.json`, and `"tori/<rule>": "error"` for each rule on UI source. Svelte files need `svelte/compiler` resolvable from the file or the working directory (the plugin fails loudly otherwise, never silently skipping).

**Baseline for existing drift:** an unmigrated app does not turn every rule on as an error. List its legacy paths in an `overrides` block with the `tori/*` rules at `"warn"` (visible, non-blocking), then shrink that list as files are migrated; it never grows. A rule an app breaks on purpose is a contract deviation, not a baseline entry. Before any edit hook, pair this with `scan.mjs --since <ref>` so only changed lines report.

App conventions that are not Tori rules (Wisp's `Segmented`/`Search` guards, banner comments, test placement) stay in that app's own plugin.
