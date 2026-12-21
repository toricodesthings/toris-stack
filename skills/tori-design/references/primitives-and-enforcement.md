# UI Primitives, Accessibility Floor & Lint Enforcement

**Specs here are CSS values and roles, in any framework.** Tailwind utilities, Svelte scoped CSS and plain CSS are different spellings of the same value; the mapping table at the end of §1 translates them, and a spec never depends on one spelling.

Every interactive control in Tori Design is built **once** as a shared primitive (`ui/primitives/`) and reused everywhere. Feature components supply **layout placement, size choice, and content**, never restyling a primitive's fill, border, focus ring, or hover physics ad hoc.

**Inheritance chain (hard rule).** Headless base (Radix, Bits UI, Melt, Reka, Kobalte or the framework's equivalent) → primitive (`ui/primitives/Button`, `Dialog`) → shared component (`Navbar`, `SettingsDialog`, which compose `Button`) → feature. Only a primitive imports the headless base or renders a raw `<button>`, `<input>`, `<select>`, `<textarea>` or `<dialog>`. A missing look is a new prop or variant on the primitive, never a copy. Change the primitive once and every screen follows. A second implementation of a primitive is banned; lint enforces it (`tori/primitive-boundary`, §3) and `jscpd` (≤ 0.7%) catches the copies that slip past. Repo-side detail: `tori-repo` convention 11.

## Contents

1. Core Primitive Specifications
2. Non-Negotiable Accessibility Floor
3. The Shared `tori/*` Lint Plugin

---

## 1. Core Primitive Specifications

### A. Buttons (`Button` & Editorial `ButtonLink`)
- **Base Contract:** `.btn` (from `backbone.css`) with `white-space: nowrap; cursor: pointer; user-select: none` + `.press` tactile physics + global `:focus-visible` ring. All buttons on a screen share consistent geometry; never drop sharp rectangular buttons beside capsule/squircle controls.
- **One Line, Always:** a button or tab label never wraps to a second line and never spills or clips out of its box (`type.wrapped-control-label`). When it doesn't fit, shorten the copy, let the layout give the button its width, or move the detail out of the label; never shrink the label below its floors to squeeze it in.
- **Padding Formula (`.btn`) (every button that fits its label):** never fixed pixel padding (`padding: 8px 16px`), never side padding set by eye, never a hardcoded icon margin (`margin-inline-start: -6px`).

  ```css
  .btn { --py: 0.5em; --px: calc(var(--py) + (1lh - 1cap) / 2); gap: var(--px); padding: var(--py) var(--px); }
  .btn > :is(svg, .icon) { height: 1lh; aspect-ratio: 1; margin-inline: calc(var(--py) - var(--px)); }
  ```

  - `--py` is the real top/bottom padding. Sizes set it from the height token, `--py: calc((40px - 1lh) / 2)`, so heights stay on the `4px` grid and the coarse-touch `44px` floor is one variable; with no size it is `0.5em` and scales with the font.
  - `--px` adds half the empty band above the cap height, so the **visual** side inset equals the **visual** top inset at any size. With Tori's `line-height: 1` label the band is small, and the formula still holds when an app changes the leading.
  - `gap: var(--px)` keeps icon spacing on the same rule. The icon fills the line box (`1lh`, so it scales with the label) and its negative margin pulls it in by exactly the extra side padding, leaving it `--py` from the edge and from the label. This replaces the old `+4px` trailing-pad trick.
  - **Exception (long and wide buttons):** full-width or layout-sized CTAs (`.w-full`, `data-press="wide"`) and long multi-word labels (Mistwood's `Send me a code`) get their width from the layout or a `min-inline-size`, with the label centred. Keep `.btn` for height and icon spacing, and never widen them by bumping `--px` or hand-padding the sides.
- **Label Legibility (calibrated on Mistwood's `.btn`: `font: 520 16px/1 Outfit; letter-spacing: 0.005em`):** `Outfit` is geometric and tight-set, so it closes up and goes muddy when small and heavy. The primitive owns these rules, so callers never set label type:
  - **`Outfit` floor `14px`.** At `≥ 14px` the label is `font-display`, weight `500–520`, tracking `+0.005em` to `+0.01em`, `line-height: 1` (the flex box centres it; never pad the text with leading).
  - **Below `14px` the label switches to `Sora`** (`font-sans`, `500`, `+0.01em`). Never shrink `Outfit` to fit a chip.
  - **`560–600` only at `≥ 16px`**, and only for a `.lit` primary label. Never go heavier to make a small label stand out; size it up or give it `--ink-primary`.
  - **Never negative tracking, `font-synthesis`, or `transform: scale()` on a label.** Use the real variable weight; a tight label is fixed with size or face, never by squeezing.
- **Variants:**
  - `lit` / `primary` (`.accent-fill` / `.lit`): `--primary-foreground` / `--accent-ink` over `180deg` `oklab` top-lit gradient, `inset 0 1px 0` specular top highlight, subtle bottom lip, and soft tone-tinted shadow. *(`color.one-primary`)*
  - `control` / `secondary` (`.surface-control`): Calm neutral surface tint + `inset 0 1px 0` `8%` white catchlight + `6%–8%` ink hover lift (`selected` state adds a crisp `1px` `50%` `--accent-primary` inner ring, never a neon outer glow).
  - `ghost` / `quiet`: Transparent fill, `--ink-soft` → `--ink-primary` + subtle hover wash (marketing `Log in` links stay quiet text beside one primary nav button; editorial links reveal a `1px` underline).
  - `danger`: `10%–15%` `--feedback-error` wash + `--feedback-error` label; solid `--feedback-error` fill reserved strictly for the final destructive confirmation button.
- **Sizes & Optical Icon Balance:**
  - `chip` (`data-size="chip"`): `28px` height (`12px–13px` `Sora` `500` label) on fine-pointer desktop instruments; expand hit area to `44px` on coarse touch.
  - `sm`: `32px` fine-pointer toolbar height (`44px` on coarse touch), `8px` radius or capsule, `14px` `Outfit` `520`.
  - `md`: `40px` (`44px` on coarse touch), `12px` radius or capsule, `15px–16px`.
  - `lg`: `48px`, `16px` radius or capsule, `16px–17px`, `--press-scale: 1.025`.
  - Side padding and icon spacing always come from the formula above, never per size.
  - `round` / `icon` (`number` diameter, or `44px` square): True `9999px` circular button (`38px–58px` on desktop stages, `≥ 44×44px` on touch; frosted `.glass` orb on `< 768px` headers).

### B. Segmented Switcher (`Segmented` + `Glide` / `LensScrub`)
- **Outer Track:** Recessed `.surface-control` or `--track` capsule/squircle (`4px` padding, `role="radiogroup"` or `role="tablist"` where semantically appropriate; use dedicated `Tabs` for top-level page navigation).
- **Active Glider:** Sliding `.glass-edge` / specular indicator driven by `LensScrub` / `Glide` (`translate` + `width` over `200ms–220ms`), supporting click, roving arrow keys, and coarse-touch horizontal scrubbing.

### C. Keycaps (`<kbd>`) & Passive Counts
- Render keyboard shortcuts as tactile `<kbd>` caps (`12px`, `padding: 2px 8px`, `border-radius: 7px`, `.surface-item` fill, `--ink-soft`, `inset 0 -1px 0 var(--glass-edge-line)`).
- Render sidebar/tab counts and metadata as quiet `tabular-nums` `--ink-muted` text, **never** glowing neon badge pills.

### D. Floating Menus & The `⋮` Overflow Grammar
`DropdownMenu`, `ContextMenu`, `Select`, and `Popover` share `.surface-floating .layer-floating-ui .glass-edge .morph-surface` (`12px` outer radius, `4px` padding → `8px` concentric item radius, `min-width: 200px`, `8px` viewport collision margin):
- **Menu Item:** `display: flex; align-items: center; gap: 8px; padding-inline: 12px; padding-block: 8px; min-height: 40px; font-size: 15px` (the row size), `8px` radius, + `8%` `--ink-primary` hover/highlight wash. The primitive owns the `8px` icon–label gap and `16px` icon box, callers never add ad-hoc icon margins.
- **At most one `⋮` (`EllipsisVertical`) menu per view header**, ordered strictly:
  1. `.micro` (`--t-fine`) uppercase `--ink-muted` group label (**no icon**)
  2. Embedded `Segmented` view switcher (if applicable)
  3. Radio sort items (`Check`)
  4. Inline `Switch` visibility rows (`pointer-events: none` thumb track on `inline-end`, never nested bordered boxes)
  5. `1px` `--border-subtle` divider + bottom `--feedback-error` destructive row

### E. Dialogs versus AlertDialogs
- Share `.surface-dialog .layer-system-dialog` (`28px` radius, `24px` padding, `16px` gap) above a `--scrim` scrim (a world-ink mix at `55%`, never a `bg-black/*` class) (`200ms` in / `150ms` out).
- **Desktop:** Centered (`max-width: 32rem`), `scale: 0.96 -> 1` + fade.
- **Touch Phone:** Standard `Dialog` docks as a draggable bottom sheet (`28px` top radius); destructive `AlertDialog` floats inset (`inset-inline: 16px; bottom: max(1rem, env(safe-area-inset-bottom))`) so high-consequence choices feel unmistakably distinct. Never render two `Cancel`/`✕` controls simultaneously (`:has([data-dialog-footer]) > [data-dialog-x] { display: none; }`).

### F. Composite Focus Containers (`[data-focus-container]`)
Mark composite input shells (search bars, command boxes, inline duration editors) with `data-focus-container`: suppress inner `<input>:focus-visible` rings and draw the §2 focus ring on the **outer** shell instead (`[data-focus-container]:has(:focus-visible)`, in `backbone.css`). A soft `4px` `10%` accent halo on `:focus-within` may add warmth, but it is never the indicator: it fails `3:1`. Auto-focus inside `requestAnimationFrame` with `{ preventScroll: true }`.

### G. Toasts (`.tori-toast`) & The "Where Did It Go?" Rule
- **Silence when obvious:** Never toast actions whose result is already visible at the pointer (toggling a switch, editing text in place).
- **Toast only when:** (1) an action fails (`Couldn't <verb> <noun>` + retry), (2) an item leaves the active view (name it, state where it went, and attach a `7000ms` **Undo** chip), or (3) an invisible background job completes (copied, exported, update ready).
- **Anatomy:** `.tori-toast` (`16px–20px` squircle, `blur(18px)`, subtle corner wash, `--t-label` `Outfit` title, `≤ 38ch` `Sora` detail, capsule action chip, and a `2px` bottom progress bar that pauses on hover, focus, or touch hold).

### H. Accessible Tooltips (`<Tip>`)
- **Ban native HTML `title="..."` attributes** everywhere except `<iframe>` (native tooltips lag, lack styling, fail on touch, and drop keyboard users).
- Pair every icon-only button with an explicit `aria-label` and optional `<Tip>` (`140ms` `scale(0.96 -> 1)`, `0ms` instant handoff between warm adjacent controls, `pointer-events: none` on wrapper, suppressed on touch-first pointers, and **never** hiding essential information solely inside a tooltip).

### I. Nav Lists (`.nav-list`) & No Dead Gaps
Sidebar, rail and settings link lists keep their `2px–4px` row gap, but the gap is never dead space: the pointer moving down the list must never fall through to nothing, flicker the hover wash off, or miss a click. Every gap belongs to the link **below** it, via a pseudo-element on every row except the first. Use `.nav-list` from `backbone.css`:

```css
.nav-list { --nav-gap: 4px; display: grid; gap: var(--nav-gap); }
.nav-list > li > :is(a, button) { position: relative; }
.nav-list > li + li > :is(a, button)::after {
  content: ""; position: absolute; inset-inline: 0; bottom: 100%; height: var(--nav-gap);
}
```

- **One value:** change the gap only through `--nav-gap` (`style="--nav-gap: 2px"`); never set `gap` or the pseudo's `height` to a different literal.
- **`position: relative` on the row**, or the pseudo anchors to the wrong ancestor.
- **`li + li`:** the first row gets no pseudo; there is no gap above it.
- **`::after`, not `::before`:** `.glass-edge` owns `::before` on the active row.
- **No `overflow: hidden` on the row:** it clips the pseudo sticking out above it. Clip inner content instead (`truncate` on the label).
- **Logical `inset-inline`:** the strip follows RTL mirroring for free.

### J. Framework Mapping

Specs above are written in CSS values. This table is the only place a spelling is chosen.

| Spec value | Tailwind | Scoped or plain CSS |
| --- | --- | --- |
| `padding: 4px` / `16px` / `24px` | `p-1` / `p-4` / `p-6` | `padding: 4px` |
| `border-radius: 8px` / `12px` / `16px` | `rounded-lg` / `rounded-xl` / `rounded-2xl` | the app's radius tier token |
| `44px` square | `size-11` | `inline-size: 44px; block-size: 44px` |
| `min-width: 200px` / `max-width: 32rem` | `min-w-[200px]` / `max-w-lg` | the same declaration |
| `display: flex; align-items: center; gap: 8px` | `flex items-center gap-2` | the same declarations |
| `pointer-events: none`, `white-space: nowrap` | `pointer-events-none`, `whitespace-nowrap` | the same declarations |
| `inset-inline: 16px` | `inset-x-4` | `inset-inline: 16px` |
| Headless base | Radix (React, Preact) | Bits UI or Melt (Svelte), Reka (Vue), Kobalte (Solid); native `<dialog>` and popover where enough |
| Primitive | a component wrapping the headless part, skinned by the app's classes | a component in the contract's `primitives` folder |

A Tailwind app uses the middle column and a plain-CSS or Svelte app the right one; neither changes the value. Never write a Tailwind utility into a rule above: add the value and, if it recurs, a row here.

---

## 2. Non-Negotiable Accessibility Floor

1. **Touch Targets `≥ 44×44px`:** Guarantee `44×44px` minimum hit area on coarse pointers (using invisible hit padding or negative margins when visual chrome is compact).
2. **Semantic DOM & Contrast (`≥ 4.5:1`):** Real `<button type="button">` for actions, real `<a href>` for links, labelled inputs, `≥ 4.5:1` contrast on text and accent fills (adjusting `--primary-foreground` dark/light accordingly), and distinct table/list row states (header, active, selected, keyboard-focused).
3. **Focus Restoration & Visible `:focus-visible`:** Restore focus (`{ preventScroll: true }`) to the trigger whenever a sheet, dialog, or menu closes. Never strip focus outlines without providing Tori's `:focus-visible` ring in the same scope.
4. **A Focus Ring That Meets WCAG (2.4.7, 2.4.11, 2.4.13, 1.4.11):** every focusable control shows Tori's ring on keyboard focus: a solid `2px` `--accent-primary` outline at `2px` offset, at least `2px` thick and `3:1` against the ground it sits on (`access.weak-focus-ring`; a translucent accent fails on light grounds). A focused control is never entirely hidden behind a sticky header, dock or toast: give scroll containers `scroll-padding` the height of that chrome (`access.focus-obscured`).

---

## 3. The Shared `tori/*` Lint Plugin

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
