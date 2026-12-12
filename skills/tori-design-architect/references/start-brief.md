# Start-of-Work Brief

Read this at the start of a design session to complete the inventory, read the contract, structure each option's brief, and pick only the `tori-design` reference modules the task needs.

---

## 1. Inventory Checklist

Inspect every item below before sketching or writing option code (per `tori-design` [`SKILL.md`](../../tori-design/SKILL.md) §0):

| Inventory item | Typical location in a Tori repo | What to record |
| --- | --- | --- |
| **Design contract** | `developer-docs/design/design-contract.md` (or path named in `design/AGENTS.md`) | Token file path, closed colour list, `--t-*` type ladder, primitives inventory, declared deviations |
| **Primitives** | `src/ui/primitives/` | Exact component names, props, and variants available to compose |
| **Shared components** | `src/ui/` | Reusable domain/UI blocks already composed from primitives |
| **Token stylesheet** | `src/app.css` (or token file named in the contract) | Surface ladder, ink roles, accent token, radii, spacing, z-layers, springs |
| **Scene / atmosphere** | Scene module named in `src/AGENTS.md` or `app-kit/` mount entry | World lighting, backdrop composition, theme toggle mechanism |
| **Component catalogue** | `developer-docs/design/wireframes/app-kit/` catalogue page | Live visual reference of every primitive, shared component, and icon |
| **Existing screens** | Real views in `src/` (and `developer-docs/design/*/final/`) | Shell chrome, header rhythm, spacing, and copy voice to stay consistent with |

If an option needs a look or component absent from this inventory, add a variant or primitive in the **real frontend** (and register it on the kit catalogue) or list a contract change for user approval.

---

## 2. Reading `design-contract.md`

Format reference: [`design-contract.md`](../../tori-design/references/design-contract.md).

1. **Contract present:** treat its token map, closed colour list, type ladder, and primitives list as closed bounds. Only the **declared deviations** section permits departing from `tori-design`.
2. **Contract missing:** state plainly that `design-contract.md` is missing, inspect the token file and primitives folder directly, and stay strictly inside existing tokens and primitives.

---

## 3. Per-Option Brief & Caption Format

Write both artifacts for every option before building:

1. **Five-Line Direction + One Purpose:** fill out the five lines defined in [`philosophy-and-laws.md`](../../tori-design/references/philosophy-and-laws.md) §1B (Product, Character, World, Moments, Signature) and state the screen's one-sentence purpose (§1D). Each of the three options must make a distinct choice inside the contract.
2. **Option Caption:** pass `name` and `caption` to the kit's `mount(...)` call so every render displays the option's hypothesis:
   - `name`: `"NN Short direction name"` (e.g. `"01 Grouped rows"`)
   - `caption`: `"This option bets that <single-sentence hypothesis>."`

---

## 4. Render Matrix

Capture and visually inspect every option across this matrix before presenting to the user:

| Dimension | Required coverage |
| --- | --- |
| **Viewport widths** | Desktop `1440px` and phone `390px` (add tablet or island shell when the app ships them) |
| **Themes** | Light and dark (every theme the app supports) |
| **Feature states** | Default/populated, empty, loading, error, and key interactive states (e.g. open drawer, expanded row, active selection) |
| **Motion freeze** | Use the kit's still mode (`?still`) for steady-state comparison shots |

---

## 5. Reading List by Task (`tori-design` References)

Load only the `tori-design` modules relevant to the current design task instead of reading every reference file:

| Task involves | Load from `tori-design` |
| --- | --- |
| Five-Line Direction, one-purpose rule, laws, calm ergonomics | [`philosophy-and-laws.md`](../../tori-design/references/philosophy-and-laws.md) |
| Worlds, surface ladder, glass, `4px` spacing, Gestalt, radii, z-layers | [`tokens-surfaces-and-materials.md`](../../tori-design/references/tokens-surfaces-and-materials.md) |
| Fonts, type scale, icons, microcopy, plausible preview data | [`typography-and-copy.md`](../../tori-design/references/typography-and-copy.md) |
| Springs, pointer dualism, lifecycle pausing, reduced motion | [`motion-and-physics.md`](../../tori-design/references/motion-and-physics.md) |
| Shell modes, mobile dock, sheets, companion islands | [`apple-shell-and-mobile.md`](../../tori-design/references/apple-shell-and-mobile.md) |
| Page archetypes, width tiers, data views, skeletons | [`page-flows-and-archetypes.md`](../../tori-design/references/page-flows-and-archetypes.md) |
| Focal moments, scene art, studio objects, visual treatments | [`visuals-effects-and-refs.md`](../../tori-design/references/visuals-effects-and-refs.md) |
| Primitives, focus management, menus, dialogs, `44px` floor, lint | [`primitives-and-enforcement.md`](../../tori-design/references/primitives-and-enforcement.md) |
| Right-to-left scripts or bidirectional text | [`rtl-and-bidi.md`](../../tori-design/references/rtl-and-bidi.md) |
| Slop triage and redline checks | [`signs-and-redlines.md`](../../tori-design/references/signs-and-redlines.md) |
| Exact rule IDs cited by `scan.mjs` | [`rules.md`](../../tori-design/rules.md) |
