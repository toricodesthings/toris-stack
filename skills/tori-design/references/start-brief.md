# Start-of-Work Brief

Read this at the start of a design session to complete the inventory and structure each option's brief. `SKILL.md` §0 covers the contract, and its §1 table says which reference to open.

---

## 1. Inventory Checklist

Inspect every item below before sketching or writing option code (per `tori-design` [`SKILL.md`](../SKILL.md) §0):

| Inventory item | Typical location in a Tori repo | What to record |
| --- | --- | --- |
| **Design contract** | `design-contract.md` at the app root, next to the token file | Token file path, closed colour list, `--t-*` type ladder, primitives inventory, declared deviations |
| **Primitives** | `src/ui/primitives/` | Exact component names, props, and variants available to compose |
| **Shared components** | `src/ui/` | Reusable domain/UI blocks already composed from primitives |
| **Token stylesheet** | `src/app.css` (or token file named in the contract) | Surface ladder, ink roles, accent token, radii, spacing, z-layers, springs |
| **Scene / atmosphere** | Scene module named in `src/AGENTS.md` or `app-kit/` mount entry | World lighting, backdrop composition, theme toggle mechanism |
| **Kit card** | The page `app-kit/` generates | Each primitive's inputs and use. With a card, open a component's source only when the card leaves a question |
| **Component catalogue** | `developer-docs/design/wireframes/app-kit/` catalogue page | Live visual reference of every primitive, shared component, and icon |
| **Existing screens** | Real views in `src/` (and `developer-docs/design/*/final/`) | Shell chrome, header rhythm, spacing, and copy voice to stay consistent with |

A look or component missing from this inventory follows step 1 of [`wireframe-workflow.md`](./wireframe-workflow.md).

---

## 2. Per-Option Brief & Caption Format

Write both artifacts for every option before building:

1. **Five-Line Direction + One Purpose:** fill out the five lines defined in [`philosophy-and-laws.md`](./philosophy-and-laws.md) §1B (Product, Character, World, Moments, Signature) and state the screen's one-sentence purpose (§1D). Each option must make a distinct choice inside the contract.
2. **Option Caption:** pass `name` and `caption` to the kit's `mount(...)` call so every render displays the option's hypothesis:
   - `name`: `"NN Short direction name"` (for example `"01 Grouped rows"`)
   - `caption`: `"This option bets that <single-sentence hypothesis>."`

---

## 3. Render Matrix

Capture and visually inspect every option across this matrix before presenting to the user:

| Dimension | Required coverage |
| --- | --- |
| **Viewport widths** | Desktop `1440px` and phone `390px` (add tablet or island shell when the app ships them) |
| **Themes** | Light and dark (every theme the app supports) |
| **Feature states** | Default/populated, empty, loading, error, and key interactive states (for example open drawer, expanded row, active selection), and the keyboard open on a phone for a screen with a field |
| **Phone fit** | At `390px`, the whole design shows and no caption or state button covers it |
| **Motion freeze** | Use the kit's still mode (`?still`) for steady-state comparison shots |
