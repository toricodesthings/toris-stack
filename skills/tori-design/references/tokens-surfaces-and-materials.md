# Tokens, Surface Ladder, Refractive Glass, Spacing & Geometry

All visual styling in Tori Design flows from a single global CSS source of truth (see [`../resources/backbone.css`](../resources/backbone.css)). Components **never** hardcode one-off hex literals, raw RGB/HSL/OKLCH values, framework default color utilities (`slate-*`, `gray-*`, `zinc-*`, `blue-*`, `violet-*`), or `bg-white/*` / `bg-black/*` classes.

## Contents

1. Colour: World, Light & Harmony
2. Ambient Light & Architectural Washes (Never Slop Blobs)
3. The 8-Step Surface Elevation Ladder
4. Refractive Glass & Lit-Material Physics
5. The `4px` Spatial Grid, Gestalt Perception & Columnar Alignment
6. Superellipse Squircles & Concentric Corner Radii
7. Universal Semantic Z-Index Scale (`.layer-*`)

---

## 1. Colour: World, Light & Harmony

Tori Design does not ship one palette. Each app chooses a **world** (its environment, the place its story happens) and derives every surface from it. The tone goals never change: cozy, warm-hearted, never sterile or corporate, a fantasy world with its own environment. What makes a screen feel alive is **light**, not slab hue. Mix every translucent step in **`oklab`** (`color-mix(in oklab, ...)`) so it never turns muddy.

### A. Choose a World
1. **One base hue**, base chroma `oklch` C ≤ 0.07 (C = 0 for a neutral world). The base is the world or canvas: it may be tinted but never jarring, and every element above it (accent, supporting hues, live content) must be more vivid than the base. Pick one base for dark and one for light.
2. **Ground ladder:** derive `--ground-void` … `--ground-elevated` by `oklab` lightness steps from that base. Never introduce a second surface hue.
3. **Ink (3 roles):** `--ink-primary`, `--ink-soft`, `--ink-muted` from the same base, each `≥ 4.5:1` on the surface it sits on.
4. **Edges and shadows:** from the base too: black (dark) or black at a low alpha (light) for a neutral world; the base darkened for a tinted world (umber in parchment). A shadow always takes the hue of the ground it falls on: on a tinted world or a coloured surface (an accent banner, a tinted card), neutral black or grey reads as dirt, so darken that ground's own hue instead (`surface.untinted-shadow`).

### B. Example Worlds (examples, never defaults)

| World | Dark ladder | Light ladder | Ink | Edges & shadows |
| --- | --- | --- | --- | --- |
| **Twilight (Cadence)** | `#070e1a` → `#1c2f50` (midnight indigo) | none | starlight `#e8edf5` / `#b8c5d4` / `#8899b0` | `white 8%–18%` hairlines, midnight shadows |
| **Daylight parchment (Cadence)** | none | `#f8f6f3` → `#d8d1c8` (warm alabaster) | slate `#1e293b` / `#475569` / `#64748b` | umber `rgb(60 40 10 / 0.08–0.14)` edges, `rgb(94 72 41 / 0.35–0.45)` floating shadows |
| **Blue Hour (Mixlog)** | `#060a14` → `#1b2848` (ink-deep night, a step deeper than Twilight so the accent glows) | `#f8f6f3` → `#d8d1c8` (warm cream, never cold white) | `#e8edf5` / `#b8c5d4` / `#8a9ab3`; light `#1e293b` / `#475569` / `#4f5b6e` | white `10%–20%` (dark) / black `8%–18%` (light) borders |
| **Neutral glass (Wisp)** | `#121212` → `#1a1a1a` | `#f4f4f4` → `#fafafa` | `#ededed` / `#bdbdbd` / `#949494`; light `#1c1c1c` / `#4a4a4a` / `#5e5e5e` | white-alpha (dark) / black-alpha (light) edges, `rgb(0 0 0 / …)` shadows |

*Blue Hour* is a roomy, slightly scientific, spacey control room after the session: the city in deep blue outside the glass, light only from the meters and one warm lamp. The interface wears audio-engineering instruments (meters, scopes, LEDs, readout lettering) as its language, never as decoration that adds a decision.

`resources/backbone.css` carries Twilight/Daylight as the default token blocks and `[data-world="neutral"]` as an alternative.

### C. Coziness Comes From Light
Glow, `inset 0 1px 0` sheen and catchlights, directional washes, and live content (album cover, sky, hour of day, companion tint) carry warmth and story. A neutral world **must** have them or it reads as a template; a tinted world still needs them, because hue alone is not atmosphere.

### D. Harmony
- Every hue on screen traces to one of three sources: the **world base**, the **one accent**, or **live content**.
- Content hues (weather, finance deltas, covers) are toned in `oklab` to sit inside the world's lightness band.
- **Light-mode pigment darkening for WCAG AA (`≥ 4.5:1`):** pastels that glow on dark (`#ffc98a` lantern, `#7eb8d4` moonlit) wash out on light grounds. Remap to rich earth/jewel pigments (`#964200` burnt amber, `#00637d` deep ocean, `#00692e` forest) with light `--accent-ink`.

### E. Banned
- **Lightless flat grey:** a surface with no catchlight, no glow, no wash and no depth. (Hueless is fine; lightless is not.)
- Stark `#fff` / `#000` slabs, saturated brand-colour slabs, and hue-to-hue surface gradients.

### F. Adaptive Translucent / Desktop Overlay Mode (Islands, HUDs & Mica Shells)
Desktop companions, floating islands, menubar popovers and translucent widgets sit directly over OS Mica, Acrylic or arbitrary wallpapers (`html, body { background: transparent; }`):
- **Clear glass derived from the chosen world:** `--glass-fill` is the world's dark/light base at roughly `70%–90%` in `oklab`, paired with an inner radial `--glass-glow` that adopts the warmth of what is live (album cover wash, solar hour, weather sky, or companion light) while text keeps its contrast over any wallpaper.

### G. Semantic Accent Discipline & Restraint
- Components reference **only** semantic tokens (`--accent-primary`, `--accent-ink` / `--primary-foreground`, `--accent-primary-soft`, `--accent-secondary`), never raw pigment variables, enabling `[data-palette]` or dynamic media/seasonal shifts with zero component edits.
- **One striking accent, app-wide:** Each app has **one** primary accent, the same token on every route, and it must be *striking*: clearly above the low-chroma ground in chroma and contrast, so it reads as light in the room (Cadence's lantern amber, Mixlog's Signal blue `#6cb4ff` / `#1449c2`), never a timid pastel. Supporting hues are allowed only with a named job and a quieter presence (Mixlog's *Tube* `#e8b26a` for the other side of an A/B, *Haze* `#aaa8f2` for kinds), plus at most one rare moment light per screen (Mixlog's *Phantom* `#ff6bd6`). If two hues compete for the primary role, one of them is wrong.
- **Scarcity gives the accent power:** In application chrome, `--accent-primary` covers only a few percent of the viewport (the single primary `.accent-fill` CTA, active toggle/selection state, or a live running figure). Semantic status colors (`--feedback-success`, `--feedback-error`) appear **only** when communicating real state or deltas, toned in `oklab` to sit inside the world.

---

## 2. Ambient Light & Architectural Washes (Never Slop Blobs)

- **Full-Viewport Sanctuary Ground (`.bg-sanctuary`):** Layer 2–3 ultra-low-opacity (`3%–6%`) asymmetric radial washes (`8% 0%` secondary cool light, `92% 8%` primary warm light, `50% 100%` horizon glow) over a `175deg` `--ground-deep` → `--ground-void` base.
- **Directional Alcove & Stage Washes:** Inside focal cards, stages, or active instruments (like a running timer or live weather alcove), cast a single restrained directional radial wash (`88% 95% at 22% 50%` or `78% 50%`, `10%–12%` `oklab` mix easing to `transparent` by `73%`, §4A) anchored behind the dial/medallion side, never a centered neon blob behind body copy.
- **Restrained Celestial Micro-Details:** 4-point star crests, `7px` rotated diamond gems and hover-only micro-embers belong in editorial mastheads, focal crests and main buttons that are *Crafted On Purpose* (philosophy §1C), never inside dense navigation, tables, or working lists.

---

## 3. The 8-Step Surface Elevation Ladder

Every container sits on **one** explicit rung from ground to floating overlay:

| Rung | Class / Role | Optical Composition |
| --- | --- | --- |
| 0 | `ground` (`.bg-sanctuary` / OS wallpaper) | Root environmental canvas. |
| 1 | `.surface-composer` | Focal input/command well (`62%` raised mix, subtle corner radial light, `1px` specular top inset, `4px` `10%` accent halo on `:focus-within`). |
| 2 | `.surface-shell` / `.glass` | Persistent structural chrome, islands, floating docks (`38%–80%` `oklab` ground mix + `backdrop-filter` or inner rim catchlights). |
| 3 | `.surface-card` / `.alcove` | Grouped containers & instrument alcoves (`4.2%–22%` mix, `1px` perimeter hairline with brighter `11%–18%` top specular catchlight, soft ambient shadow). |
| 4 | `.surface-item` / `.orb` | Nested tiles, `<kbd>` keycaps, icon medallions (`7%–40%` raised/ink mix). |
| 5 | `.surface-row` | Interactive list/table/lap rows (`8%` mix → `16%` on hover, stateful `--row-wash` overlay, never hardcode `background-color` per state). |
| 6 | `.surface-control` | Neutral buttons, chips, segmented tracks (`item` / `35%` mix + `inset 0 1px 0` `8%` white catchlight + `6%–8%` ink hover lift). |
| 7 | `.surface-dialog` / `.surface-floating` | Modals, popovers, menus, tooltips, toasts (`64%–80%` raised mix, `blur(12px–20px) saturate(≤1.4)`, `inset 0 1px 0` catchlight, deep ambient shadow). Mounted only while open, because each blurred layer is a GPU pass on every frame it changes. |

**Hover Must Read (from Mistwood):** A hovered surface at least **doubles** its resting fill alpha (`5.5%` → `12%` white) **and** gains or strengthens a `1px` inset ring (`9%` → `22%`). A `2%` tint shift alone is invisible on glass and over a busy ground. `surface.hover-faint` fires only when both are missing, so passing it is not enough. Keep both as tokens (`--hover-fill`, `--hover-ring`) so every control and row hovers the same way.

**Wallpaper / Photo Contrast Boost (`[data-bg-image="on"]`):** Globally step up `--card-tint`, `--item-tint`, `--row-tint`, `--control-tint`, and `--floating-tint` on `:root[data-bg-image="on"]` so every rung stays legible without per-component overrides.

---

## 4. Refractive Glass & Lit-Material Physics

### A. Overhead Specular Catchlights (Depth Without Neon Glows)
Light falls gently from above:
- Dark cards, alcoves, and controls carry `inset 0 1px 0 color-mix(in oklab, white 8%–18%, transparent)` paired with a `1px` `3.2%–10%` perimeter hairline (or `inset 0 -1px 0` bottom rim on suspended glass islands).
- Daylight surfaces invert or soften the rim (`inset 0 1px 0 color-mix(in oklab, white 70%–90%, transparent)` + `1px` edge darkened from the world base: umber in parchment, black-alpha in neutral) so panels sit crisply against warm alabaster.
- **No gradients across hues on surfaces:** Surface gradients are restricted to subtle single-tone `oklab` luminance shifts or whisper-level (`≤ 12%`) directional washes.
- **Every gradient eases, never a linear ramp (`surface.linear-ramp`):** a straight ramp between two stops leaves a hard band where it meets flat colour. Place at least `5` stops on an ease curve: across each span, step `0 / 16 / 50 / 84 / 100%` of the change at its quarters (smoothstep), or use more stops from an easing-gradient generator. This covers washes, scrims, scroll-fade masks and lit fills alike; a solid layer (`linear-gradient(x, x)`) is not a ramp. Utility gradients built from `from-`/`via-`/`to-` stops cannot ease, so write the stops out. `backbone.css` carries an eased version of every gradient it ships.

### B. Subpixel XOR-Masked Refractive Perimeter (`.glass-edge`)
Standard `border-image` breaks `border-radius`. Render diagonal refractive rims (`160deg`: `38%` white top-left → `6%` mid → `transparent` → `14%` bottom-right, each span eased per §4A) on `::before` (`inset: 0; padding: 1px; border-radius: inherit; pointer-events: none`) masked with `-webkit-mask-composite: xor; mask-composite: exclude`.

### C. Lit Interactive Fills (`.accent-fill` / `.lit`) versus Flat Passive Metadata
- **Primary interactive controls** (primary CTA, play/start button, active toggle thumb track, confirm checkmark) wear `.accent-fill` / `.lit` by default. A control that is *Crafted On Purpose* (philosophy §1C) keeps its own material. The default recipe:
  - **Fill:** a `180deg` `oklab` gradient, `14%–16%` white-lifted top → pure `--accent-primary` at `58%` → `6%` black-shaded base, both spans eased per §4A.
  - **Edges:** `inset 0 1px 0 rgb(255 255 255 / 0.28–0.40)` top specular highlight and `inset 0 -1px 0 rgb(0 0 0 / 0.12)` bottom lip.
  - **Shadow:** `0 6px 18px -6px`, tone-tinted.
  - **Hover:** `filter: brightness(1.07)` or `--fill-lift: 20%`.
- **Passive elements** (counts, category dots, status tags, keyboard `<kbd>` caps) stay **flat** on `.surface-item` with zero drop shadow or bevel so passive metadata never impersonates a button.

### D. Backdrop-Filter Discipline
- **Glass is for controls, not content.** It floats above the page: docks, bars, sheets, menus, orbs. Cards, rows and reading surfaces use `.surface-card` and `.surface-row`, with no blur. The larger the glass, the stronger its blur and shadow.
- **Text on glass** is `--ink-primary` or `--ink-soft` at `500`, never `--ink-muted`; colour goes on a solid fill, not on the glass. Over photo or video, thin the fill and put a `35%` dark layer behind bright media.
- **Edges carry the separation:** a darker rim and a brighter top catchlight define glass on a pale ground, before any extra shadow.
- **Scroll edges replace dividers.** Where content scrolls under a floating bar, fade and blur it at that edge, once per edge. Use a firm edge under a bar with bare text or many controls, a soft one under a few orbs, and none where nothing floats.
- **Mechanics:** pair `-webkit-backdrop-filter` before `backdrop-filter`, and **never nest a blurred translucent child inside an already-blurred parent** (use tint-only `.surface-item` / `.surface-control` inside blurred islands, sheets, and popovers).

---

## 5. The `4px` Spatial Grid, Gestalt Perception & Columnar Alignment

Spacing is the first pass of every layout and audit, because type, color and density read differently once rhythm and alignment are right:

1. **The `4px` Scale:** Margins, paddings, gaps, and fixed heights snap to multiples of `4px` (`4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80, 96, 128`: intermediate multiples like `28px` or `104px` are valid). `2px` micro-steps are allowed **only** inside compact controls/chips or to optically center an element. Delete arbitrary one-offs (`mt-[13px]`, `py-[11px]`, `ml-[7px]`).
2. **Equal Role = Equal Size:** Every sibling row in a list shares one height and one gap; every sibling card or alcove in a row shares one height and padding.
3. **Gestalt Proximity:** Space *inside* a group must be visibly smaller than space *between* groups (`2px–8px` between sibling rows; `12px–24px` between card groups; `32px–64px` between app sections; `80px–128px` between editorial landing chapters). A sidebar group label sits closer to its own items (`24px` above, `6px–8px` below) than to the group preceding it.
4. **Density-Matched Padding:** Compact sidebars, islands, and alcoves `12px–16px`; standard cards `20px–24px`; desktop page gutters `24px–32px`. Navigation is the densest chrome (`32px–36px` fine-pointer row height, `44px` coarse-touch floor, `2px–4px` gap).
5. **Strict Columnar Axes:** Leading icons sit in a fixed-width box (`16px–20px`) with a fixed label gap (`8px–12px`) so all labels start on one vertical line; trailing numbers (`tabular-nums`) align right (`inline-end`) in one clean column. Never nudge individual items off-grid with ad-hoc `translate` or margins.
6. **Gestalt Perception:** Users see patterns before they read labels, and every gap, rim, tint and motion signals a relationship whether intended or not. Visual grouping must match semantic grouping; if a label is needed to explain which things belong together, the structure has failed.

| Principle | Tori Mechanism | Failure Tell |
| --- | --- | --- |
| **Proximity** | The `4px` scale above: inner gap visibly tighter than outer gap; a label sits nearer its own field or group | One gap everywhere, so everything looks equally related |
| **Similarity** | Equal role = equal look: one primitive, icon box, ink role and number format per kind of thing | Same-kind controls styled differently, or unrelated things sharing a style (false kinship) |
| **Common Region** | One surface-ladder step or `.glass` shell encloses a group; overrides proximity | Box-in-box: a card where proximity already groups, cards inside cards |
| **Figure-Ground** | Elevation step + specular catchlight lifts the figure; scrim/blur behind overlays | Sibling surfaces on one step competing; anything the user must see (terms, opt-outs, destructive outcomes) sunk into ground |
| **Focal Point** | One `.accent-fill` / one hero per screen: a deliberate break in similarity | Accent or emphasis everywhere, so nothing stands out |
| **Closure** | A peeking next card or `.fade-scroll-y` edge mask means "more"; a partial arc implies its target | A peek or fade with nothing beyond it |
| **Continuity** | Columnar axes, shared baselines, steps on one line | Items nudged off-axis, breaking the line the eye follows |
| **Connectedness** | `Glide`/`Mark` indicators, connecting lines in flows and charts: the strongest cue | Lines or rims that join unrelated things |
| **Common Fate** | Parts of one unit move on one spring (island morph, `.morph-surface`, a sliding hover plate) | One unit's parts on different curves, or unrelated items animating in sync |
| **Prägnanz** | The simplest reading wins: fewest containers, one grouping structure, plain shapes | A structure the user must decode |

Cue strength when they conflict: **connectedness > common region > proximity > similarity**. Resolve a conflict by making the cues agree (adjust spacing, then styling, then add a region), never by adding explanatory labels.

7. **Symmetry to the Pixel:** Anything side by side lines up exactly: equal-role siblings share size and gap within `0.5px`, boxes carry equal start and end padding (an icon-led button stays symmetric: `.btn` pulls the icon in with its derived margin, never with extra padding on one side), centred content is centred, flanking alcoves mirror each other. A near miss is a bug. **Asymmetry is welcome as a style** when it follows a rule you can state in one sentence (`2/3` split, content offset one column); asymmetry without a nameable rule is a defect.
8. **Proportional Symmetry (Size to Your Neighbour):** Anything placed beside something else takes its size from it. A gap between neighbours is fine; a size mismatch is a defect.
   - **Mark beside a text stack:** an icon, medallion, avatar, app badge or thumbnail next to a title and subtext is **exactly as tall as the stack** (first line box top to last line box bottom, within `1px`). Example: `15px/20px` title + `4px` + `13px/16px` subtext = `40px` stack, so the mark is `40px`. Choose line-heights that make the stack a whole `4px` step, and centre the glyph inside the mark at about `0.5×` the mark. Never centre a `24px` icon against a `40px` stack, or let a `48px` avatar overhang a two-line row.
   - **Mark beside one line:** the icon box equals the line box (`20px` line, so a `20px` box holding a `16–18px` glyph), centred on it, never on the baseline.
   - **Controls in one row** (input + button, search + filter, segmented + action) share one height. Trailing values, chevrons and switches centre on the whole stack, not its first line.
   - **Scale together:** when the text steps up (phone, `lg`, user scaling), the mark steps with it. Size marks in the same `--t-*` / line-height terms as their text, never a fixed `px` that stops matching.
   - **Never by eye:** derive the size from the neighbour's line-heights and gap, and measure it.
9. **Fewest Alignment Lines:** Every edge is a line the eye has to track, so a screen uses as few as it can: one page gutter, one content inset, one start per column. Before a new start edge, snap to a line already on screen; separate groups by spacing and surface steps, never by nudging a group onto a line of its own. That is what lets a screen with many parts read as one symmetrical whole (`layout.alignment-lines`; `measure` prints the count as `alignment lines`).
   - **Near misses:** two edges within `4px` are one line drawn twice (`space.near-miss-edge`). Snap them onto one.
   - **Rims never move content:** draw a surface's `1px` rim as an `inset` box-shadow, never a `border`, so content inside a rimmed card starts on the same line as content beside it.
   - **Hung punctuation keeps the line:** an opening quote mark hangs outside it, so the letters, not the mark, sit on the line ([`typography-and-copy.md`](./typography-and-copy.md) §2, law 5).

---

## 6. Superellipse Squircles & Concentric Corner Radii

Apply progressive `corner-shape: superellipse(1.3)` inside `@supports (corner-shape: squircle)` on all rounded rectangular surfaces (`corner-shape: inherit` on `::before`/`::after`), while keeping `9999px` capsules, orbs, and circular dials `corner-shape: round`. On phone (`ShellMode` `phone`), plain round corners are accepted on rectangles too; concentric radii still apply.

**Concentric nested radii are mandatory**, in every app, on every nested element (card → row, menu → item, track → glider, island → tile):
`inner = max(outer − (padding + border), outer / 2)`

1. **Inner = Outer − padding.** The child's corner shares the parent's centre of curvature.
2. **Count the border.** A `1px` rim is part of the gap: `24px` outer, `8px` padding, `1px` border → `15px` inner.
3. **Subtraction only holds for small padding.** As the edges move apart the corners stop reading as concentric; past that point ease back to the child's own radius, and never go below half the card's radius (`24px` card, `16px` padding → `12px`, not `8px`).

| Tier | Radius | Canonical Targets |
| --- | --- | --- |
| **Island / Sheet / Dialog** | `24px` – `32px` | Desktop dialogs (`28px`), bottom sheets (`rounded-t-[28px]`), focal composers, morphing island shells. |
| **Alcove / Feature Card** | `20px` – `26px` | Instrument alcoves (`22px`), rich standalone cards (`24px–26px`; steps to `18px` in compact density). |
| **Panel / Container / Tile** | `14px` – `18px` | Toasts (`16px–20px`), forecast day tiles (`18px`), grouped rows (`14px`), segmented outer tracks. |
| **Control / Menu** | `10px` – `12px` | Inputs, standard rectangular controls, floating menus and popovers (`12px` outer with `4px` padding → `8px` inner menu item). Buttons take theirs from their size ([`primitives-and-enforcement.md`](./primitives-and-enforcement.md) §1A). |
| **Keycap / Micro Tag** | `6px` – `8px` | `<kbd>` shortcut keycaps (`7px`), compact inner cells, inline code tags (never `< 4px`). |
| **Capsule / Orb** | `9999px` | Tactile pill buttons, floating docks, circular icon orbs/medallions, toggles, segmented active gliders. |

---

## 7. Universal Semantic Z-Index Scale (`.layer-*`)

Arbitrary `z-index` values (`z-20`, `z-50`, `z-[9999]`) are banned in components (`-1` to `10` permitted strictly for local stacking inside an `isolation: isolate` component). All shell and overlay elevation uses named tokens:

| Token | Value | Utility | Role |
| --- | --- | --- | --- |
| `--z-shell-base` | `10` | `.layer-shell-base` | Sidebars, structural rails |
| `--z-shell-header` | `20` | `.layer-shell-header` | Sticky page headers, bottom docks, inline menus |
| `--z-floating-bar` | `30` | `.layer-floating-bar` | Contextual batch bars, floating action orbs |
| `--z-route-backdrop` | `60` | `.layer-route-backdrop` | Scrim behind side panels or primary sheets |
| `--z-route-overlay` | `70` | `.layer-route-overlay` | Primary detail panels & peek/bottom sheets |
| `--z-utility-surface` | `80` | `.layer-utility-surface` | Command palettes, secondary utility overlays |
| `--z-fullscreen-surface` | `90` | `.layer-fullscreen-surface` | Lightboxes, fullscreen media/focus views |
| `--z-stacked-backdrop` | `95` | `.layer-stacked-backdrop` | Scrim for secondary sheets stacked above an overlay |
| `--z-stacked-sheet` | `100` | `.layer-stacked-sheet` | Nested secondary sheets, connection banners |
| `--z-system-dialog` | `110` | `.layer-system-dialog` | Modal `Dialog` and `AlertDialog` |
| `--z-floating-ui` | `120` | `.layer-floating-ui` | `Popover`, `DropdownMenu`, `Select`, `Tooltip`, `Toast` (always above modals) |
| `--z-loading-screen` | `200` | `.layer-loading-screen` | Cold-boot splash layer only |
