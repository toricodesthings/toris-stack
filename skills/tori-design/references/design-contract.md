# Design Contract: how an app maps onto Tori

Tori's rules are shared; an app's names are its own. The contract is the one small file that says which app token plays each Tori role, which colours the app may use, which primitives exist, and which rules it deliberately breaks. It is the first thing an agent reads in an app (SKILL.md Step 0) and the input `scan.mjs` reads for `token.undeclared`, `color.not-in-contract` and `type.raw-size`.

**Where:** `design-contract.md` at the app root, next to the token file (never under `developer-docs/`, away from the code it governs). A monorepo has one per app, and `landing` covers that app alone. From the repo root, `scan.mjs` and the lint plugin judge each file by the nearest contract above it. A URL names no app, so `measure.mjs` takes `--contract <app>/design-contract.md` there.

**Format, written for agents first:** the H2 headings below, in this order, then one fact per line as `key: value`. No prose, tables or nesting. Split a line on the first `: `. A list value is comma-separated; a value with a reason is `value | reason`. A `#` line is a comment. A section with no lines means "none". A complete example is [`../assets/design-contract.example.md`](../assets/design-contract.example.md).

| Section | Keys | Meaning |
| --- | --- | --- |
| `## Files` | `tokens` (comma list of files that may declare `--x:` or hold colour data, such as a theme-preset or palette module), `primitives` (folder), `icons` (`lucide` or the path of a custom icon module), `theme-attribute` (for example `data-theme=light\|dark`), `landing` (landing page routes, which start with `/`, and its files or folders: the only places [`landing-pages.md`](./landing-pages.md) applies) | Where things live. |
| `## Tokens` | `<tori role>: <app token>` | Tori role to app token. Roles: `ground.void\|deep\|base`, `ink.primary\|soft\|muted`, `accent.primary\|ink\|soft\|on`, `feedback.error\|ok`, `glass.fill\|rim`, `shadow.ambient`. An app that kept Tori's names writes identity lines. |
| `## Colours` | `accent`, `supporting.<name>: <token> \| <job>`, `moment` (token or `none`), `world` (comma list of scene-art tokens), `foreign.<name>: <literal> \| <why>` | The closed colour list. Any colour must be a listed token, a `foreign.*` literal, or `color-mix(in oklab, <listed>, …)`. |
| `## Type` | `ladder` (the `--t-*` tokens, five at most), `fonts` | Every text size comes from `ladder`. |
| `## Shape` | `radius` (tier tokens), `corner` | The radius tiers. |
| `## Motion` | `durations`, `easings`, `springs` | Token names only. |
| `## Primitives` | `<Name>: <file>` | The inventory. "Make a new dropdown" becomes "extend `DropdownMenu`". |
| `## Vocabulary` | `<banned word>: <say instead>` | Words that must not appear in UI copy (Law 7), checked by `tori/ui-vocabulary`. |
| `## Deviations` | `<rule-id>: <app value> \| <reason>` | A registry rule ID the app breaks on purpose, the value it uses and why. The scanner suppresses that ID and prints the reason. |

**Rules for writing one**
- A fact lives here once; AGENTS.md and the manifesto point at the contract instead of restating it (`tori-repo` convention: a rule stated in two places is drift).
- Never list a token that is not declared. `scan.mjs` reports contract tokens missing from the token file as `token.undeclared`.
- Only the user adds a deviation, with a reason. Propose one in the reply and build within the contract meanwhile; an app that is unmigrated has no deviation, it has findings. Those go in the app's per-app baseline, not here.
- The contract holds names, never thresholds. Thresholds live in [`../rules.md`](../rules.md).
