# Tori Design Review Rubric

What to check for each of the 16 dimensions, which script check covers it, where it fails and which rule it comes from.

**Sources** live in [`../../tori-design/references/`](../../tori-design/references/), named by short key: `philosophy` · `signs` · `tokens` · `type` (typography-and-copy) · `motion` · `shell` (apple-shell-and-mobile) · `flows` (page-flows-and-archetypes) · `visuals` · `rtl` · `primitives` · `T-SKILL` (tori-design `SKILL.md`).

**Scripts:** `scan` = `scripts/scan.mjs` (source), `measure` = `scripts/measure.mjs` (rendered page, via `scripts/probe.js`). Check IDs are the registry IDs in [`../../tori-design/rules.md`](../../tori-design/rules.md); the scripts print them. `HL n` = hard line *n* in `../playbooks/design.md` §4. A dimension marked *judgment* has no script: you are the instrument.

## Contents

- Lens I. Feel: 1 Wonder & Story, 2 Never Sterile, 3 Harmony, 4 Color & Accent
- Lens II. Read: 5 Scan Path, 6 Layout & Disclosure, 7 Element Economy & Copy, 8 Effort
- Lens III. Measure: 9 Spacing & Symmetry, 10 Geometry, 11 Size & Legibility, 12 Icons, 13 Typography, 14 Surfaces & Light
- Lens IV. Live: 15 Motion, 16 States, Shell & Access

---

## Lens I. Feel

### 1. Wonder & Story · *judgment*
*Sources: philosophy §1A–B, §4; tokens §1C, §2; visuals §1–2; T-SKILL §1*

| Check | Fails when |
| --- | --- |
| A world is present: you can write the Direction's **World** line from the screen alone | You can only describe it as "an app" |
| Light lives on the page: catchlights, glow, washes or live content | Hueless and lightless (HL 5) |
| 1–2 focal moments, built (dial, arc, scene, hero chart, studio object, instrument), framed by quiet chrome | No moment, a filler blob or orb, or five things competing |
| One signature detail, used where it belongs | None, or several gimmicks |
| Story framing: the view feels like a place or chapter (time or place title, masthead, scene), not a form | Titled `Dashboard`, `Overview`, `Welcome back` |
| Every view in the same world, including settings, empty, error and legal | One view drops to plain defaults (HL 9) |
| Spark: a restrained micro-detail (crest, gem, ember, wash, instrument cameo) in a masthead or focal crest | *Recommended, not required.* Missing → suggest in **Spark**. Scattered through dense lists → fail under 3 |

**Score anchor:** 9–10 Tori would show it to a friend · 5–6 pleasant, forgettable · ≤ 4 nothing to feel.

### 2. Never Sterile
*Sources: signs §1–6; philosophy §4, §9; tokens §1E* · **scan:** `color.tailwind-palette`, `color.stark-white-black`, `color.gradient-text`, `color.neon-glow`, `type.default-font` · **measure:** `color.stark-slab`, `type.off-system-font`

- **Template swap test** (judgment): swap the product name for a competitor's. Still fits → HL 5.
- **SaaS tells:** stark slabs, Tailwind default palette, corporate blue, unchosen `Inter`/`Arial`, equal widget grid, chatty greeting, admin-panel boxes.
- **Slop tells:** purple or multi-hue surface gradients, neon glows, `✨`, badge litter, gradient text, generic centred hero with a pill, glossy blobs.
- **Over-correction:** a screen unslopped into flat grey, flat white buttons, lifeless motion. This is sterile too.

### 3. Harmony · *mostly judgment*
*Sources: philosophy §4; tokens §5 (similarity), §6; primitives §1; visuals §2* · **measure:** `type.off-system-font`, `icon.non-lucide-icon`, `icon.mixed-icon-sizes` · **scan:** `primitive.headless-outside-primitives`, `primitive.raw-control`, `primitive.restyle`, `token.undeclared`, `token.undefined`, `contract.invalid` (also measure)

- One look per role: every button, input, menu and card comes from the shared primitive, never restyled ad hoc. Shared components (`Dialog`, `Navbar`) compose primitives too; a second implementation of a primitive is HL-grade drift.
- One radius family, one shadow language, one font pair, one icon family, one visual language for imagery.
- Third-party widgets (date pickers, embeds, toasts) are re-skinned into the world.
- **Odd-one-out scan:** blur the screenshot and find what pops for the wrong reason. Each hit is HL 9.

### 4. Color & Accent
*Sources: tokens §1A, §1D, §1G; signs §1* · **measure:** `hues` stats, `color.no-accent`, `color.competing-accents`, `color.accent-not-scarce` · **scan:** `color.raw-colour`, `color.raw-colour-outside-token`, `color.not-in-contract`, `color.mix-srgb`

- Every hue traces to the **world base**, the **accent** or **live content**.
- **One striking primary accent, app-wide:** the same token on every route, clearly above the ground in chroma and contrast. A timid pastel fails. *References: Cadence's lantern amber; Mixlog's Signal blue.*
- **Supporting hues need a named job** and a quieter presence (Mixlog's *Tube* for the other side of an A/B, *Haze* for kinds). **One rare moment light** per screen at most (Mixlog's *Phantom*). `color.competing-accents` means two hues near equal weight: decide whether one is a supporting hue with a job; if not → HL 6.
- **Scarce:** the primary covers a few percent of the view (primary CTA, active selection, live figure).
- Feedback colours only for real state or deltas; light-mode accents darkened to `≥ 4.5:1`.

---

## Lens II. Read

### 5. Scan Path
*Sources: T-SKILL §2 law 1; tokens §5 (continuity); flows §2; rtl §1* · **measure:** `flow.visual-reorder`, `flow.focus-jumps-back`

- Trace the eye on the screenshot and write it as `1 → 2 → 3`. It must match priority: context (top-start) → primary readout → primary action.
- Sections ordered by priority top to bottom; within a row, icon → label → value from start to end; numbers aligned to the end.
- No zig-zag: alignments don't alternate between rows or sections without a reason.
- DOM order = visual order; the Tab path follows the eye. RTL mirrors the whole path.
- **Fails:** the eye lands on decoration or a secondary control first; the primary action needs hunting.

### 6. Layout, Gestalt, Separation of Concerns & Progressive Disclosure
*Sources: tokens §5 (Gestalt table, 9 Fewest Alignment Lines); philosophy §5; flows §1–2; primitives §1D* · **measure:** `layout.box-in-box`, `layout.alignment-lines`, the `alignment lines` count

- **Cover-labels test:** with text blurred, groups still read correctly.
- Proximity, similarity and region agree; resolve conflicts by spacing, then styling, then a region. Never by an explanatory label.
- No box-in-box; no closure cue (peek, fade, `…`) with nothing behind it; parts of one unit move together.
- **Fewest alignment lines:** read `measure`'s `alignment lines` list. Every start edge should be a line another element already uses; groups separate by spacing and surface steps, never by sitting on a line of their own. A line with no job → snap its group onto an existing one.
- **Separation of concerns:** one region does one job. Status, content, settings and actions don't share a container.
- Right archetype for the task, right width tier, varied rhythm (not an equal-box grid).
- **Three layers:** Layer 1 unmistakable; Layer 2 one obvious step away with reset; Layer 3 (hotkeys, gestures, scrubbing) never the only path. At most one `⋮` per view header.

### 7. Element Economy & Copy
*Sources: philosophy §7; type §5; signs §5; unslop* · **measure:** `copy.repeated-text`, `copy.exclamation`, `copy.trailing-period`, `copy.chatty-greeting`, `copy.unanchored-delta`, `copy.hype-word`, `copy.placeholder-data`, `copy.verbose-placeholder` · **scan:** same copy IDs

**The purpose trial (judgment), first.** Name the screen's purpose in one sentence. An important screen (landing, home, primary flow step, editor) with more than one purpose → split or cut (HL 8). A hub (settings, account) may hold several, each in its own calm group. A screen that reads as busy or overwhelming at a squint fails here, whatever its parts score.

**The element trial (judgment).** For every visible element ask: *what job does this do that nothing else on screen already does?*
- No answer → **cut** (HL 8).
- Same job as another element → **merge** (HL 8).

Common defendants: eyebrows repeating the heading or tab, subtitles restating the title, units repeated in every cell when the header has them, decorative icons with no meaning, badges with no state, labels beside self-evident values, helper text repeating the placeholder, a second close button.

Copy rules: sentence case; zero `!`; no trailing periods outside multi-sentence prose; plain domain nouns, no hype; specific verbs (`Move to Trash`, not `Submit`); deltas anchored to a baseline; plausible data telling one story across linked views; errors as `Couldn't <verb> <noun>` + retry.

### 8. Effort (Neurodivergent, Low-Energy Users) · *judgment*
*Sources: philosophy §2, §3, §6, §9; T-SKILL §2 laws 1, 2, 6*

Walk the top 1–3 tasks in the browser and fill the report's effort table:

| Task | Actions | Decisions | Required fields | Screens | Things to remember |
| --- | --- | --- | --- | --- | --- |

- Primary task one action from where the user lands, when the domain allows it.
- No setup wall before first use; partial setup looks whole; defaults pre-filled and working.
- Undo over confirmation; input never lost on error, blur or offline.
- One primary action per view; few visible choices at once; text chunked, never paragraph walls in UI.
- After every action the user knows what happened and what's next, without a toast for the obvious.
- No time pressure, no shame states (streaks, red for missed targets), no nag.
- **Relief test:** a depleted user thinks *"this asks nothing of me."*
- **Fails:** an unneeded step, decision or setup → HL 10. Asking the user to remember or configure what the app could know → Major.

---

## Lens III. Measure

### 9. Spacing & Symmetry
*Sources: tokens §5 (incl. 7 Symmetry); signs §4; shell §4A; primitives §1A* · **measure:** `space.unequal-gaps`, `space.unequal-sibling-size`, `space.uneven-inline-padding`, `space.uneven-block-padding`, `space.mark-stack-mismatch`, `space.uneven-row-controls`, `space.off-centre`, `space.near-miss-edge`, `space.off-4px-grid` · **scan:** `space.off-grid-px`, `space.half-step-spacing`, `space.button-formula`

- `4px` grid on margins, paddings, gaps and fixed heights (`2px` steps only inside micro-controls or for optical centring).
- **Equal role = equal size, padding and gap** within `0.5px`. Over that → HL 2.
- Inner gap visibly smaller than outer gap; group labels closer to their own items.
- Columnar axes: fixed icon box, fixed label gap, labels on one line, numbers in one end-aligned column.
- **Symmetry:** equal start and end padding; centred items centred within `0.5px`; flanking alcoves mirror; sheet titles stay centred (spacer when there's no confirm button).
- **Proportional symmetry:** a mark (icon, medallion, avatar, badge) beside a text stack is the stack's exact height (`1px`); beside one line, its box is the line box; controls in one row share one height; marks scale with their text. A mismatch is an accident, never a style.
- **Near misses:** two start edges within `4px` (`space.near-miss-edge`) are one alignment line drawn twice → HL 2. The usual cause is a `border` rim pushing a card's content `1px` off its neighbours; the fix is an `inset` rim.
- **Asymmetry as style:** state the rule in one sentence (`2/3 split`, `content offset one column`). Can't → HL 2.
- **Buttons:** padding comes from the `.btn` formula (primitives §1A); fixed px padding, eyeballed sides, or a hardcoded icon margin → HL 2. Its derived, off-grid values are not grid defects (the probe skips `.btn`). Long and full-width CTAs may be wider than the formula.
- **Not defects:** optical nudges of play glyphs; push-apart gaps (`ml-auto`), which the probe ignores when over 3× the median gap.

### 10. Geometry
*Sources: tokens §6; signs §4* · **measure:** `shape.not-concentric`, `shape.radius-under-4`, `shape.no-squircle` · **scan:** `shape.tiny-radius`, `shape.no-squircle`

- **Concentric:** $R_{\text{inner}} = \max\big(R_{\text{outer}} - (\text{padding} + \text{border}),\ R_{\text{outer}} / 2\big)$, tolerance `1px`. Off → HL 3. A flag marked *(capsule)* is a pill in a card corner: judge whether the capsule is earned (chip, compact button) or should follow the card.
- **Desktop:** rounded rectangles use `corner-shape: superellipse(1.3)` inside `@supports`.
- **Phone:** plain round corners accepted (`measure --touch` skips the squircle check). Concentric still applies.
- Capsules, orbs, dials, toggles: `9999px`, round. No radius below `4px`; no sharp corner beside rounded siblings.

### 11. Size & Legibility
*Sources: type §2 (Comfort Is Contextual), §3, §4; primitives §2; flows §2* · **measure:** `size.text-below-floor`, `size.small-text`, `size.thin-weight`, `size.icon-squint`, text-size histogram · **scan:** `size.text-below-floor`, `size.thin-weight`, `size.icon-squint`

**Comfort is circumstantial, not a number.** The calibration is Cadence at its default (unscaled) size: if it would read comfortably there, it passes. Judge each small size by its role, not its pixel count:

- **Fine small:** short glanceable tokens with clear weight and spacing: count badges, eyebrows, keycaps, timestamps, axis ticks (`10–12px` in Cadence).
- **Too small:** anything someone has to *read*: a sentence, a helper line, an error, a setting's description, a label the task depends on. Those sit at `12px` or above (captions `13–14px`, rows `15px`, prose `17–18px`).
- **Size up for context:** glanced at or read from a distance, phone, low contrast or busy ground, the main readout of a screen.
- **Hard floors:** `16px` phone inputs, `44px` touch targets, user scaling kept (root size × a user setting).

**Squint test (judgment):** view the desktop and phone screenshots at 100%. Anything Tori would lean in for fails (HL 4). The scripts only point at candidates: `size.text-below-floor` (any text under `10px`), `size.small-text` (four or more words under `12px`) and `size.icon-squint` (icons under `12px`). Judge each by its role before it becomes a finding.

- Legibility is more than size: thin weights (nothing under `400`, least of all small text: `size.thin-weight`), `--ink-muted` over busy grounds, placeholder-grey text and text over imagery all count.

### 12. Icons
*Sources: type §3; signs §3; primitives §1D, §1H* · **measure:** `icon.emoji`, `icon.non-lucide-icon`, `icon.icon-only-not-universal`, `icon.mixed-stroke-width`, `icon.stroke-off-range`, `icon.mixed-icon-sizes` · **scan:** `icon.emoji`, `icon.non-lucide-icon-library`, `icon.mixed-stroke-width`, `icon.stroke-off-range`, `icon.hand-rolled`, `icon.stroke-unset`

- **Lucide only**, through the framework's package. Bespoke SVG only for focal moments and the brand glyph (judge each `icon.non-lucide-icon` flag against that).
- One size, one stroke width set explicitly (`1.5–1.8`), round caps and joins; ink roles; colour coding by a `6–8px` dot.
- **Icon + label is the default.** Icon-only only for universal glyphs (close, back, more, search, play, add) in dense toolbars, always with `aria-label` and `<Tip>`.
- One concept = one icon across the app; fixed icon box with a uniform label gap.
- **Zero emoji** and zero `✨` in chrome → HL 1.

### 13. Typography
*Sources: type §1–2; signs §2; rtl* · **measure:** `type.off-system-font`, `type.weight-over-650`, `type.negative-tracking-small`, `type.ui-italic`, `type.uppercase-control`, `type.cramped-control-label`, `type.too-many-sizes`, `type.crowded-sizes`, `type.uppercase-with-icon`, `type.no-tabular-nums`, `type.wrapped-control-label`, `type.unhung-quote`, `rtl.arabic-letter-spacing`, `rtl.mixed-digits` · **scan:** `type.off-system-font`, `type.default-font`, `type.ui-italic`, `type.heavy-weight`, `type.negative-tracking`, `type.uppercase`, `type.raw-size`, `type.size-count`

`Outfit` for display, buttons and figures (`450–600`); a control label in `Outfit` is `≥ 14px`, `500–520`, `+0.005em` (`560–600` only `≥ 16px` on `.lit`), and is `Sora` below `14px`; `Sora` for UI and prose (`400–500`); **at most `5` text sizes in the view as it stands (open overlays included), none within `1.5px` of another, all from named `--t-*` tokens** (hard limit; a sixth size is always a finding); mono only for code and readouts; weights `400–650`; `tabular-nums` everywhere with one format per context; sentence case; `.micro` uppercase rare and icon-free; no negative tracking under `16px`; no UI italics; no gradient text; truncation paired with `min-width: 0`; button and tab labels on one line, never clipped; opening quote marks hung outside the text edge. RTL script overrides win.

### 14. Surfaces & Light
*Sources: tokens §1A, §2–4, §7; signs §1* · **measure:** `surface.raw-z-index`, `surface.nested-blur`, `surface.backdrop-bounds`, `surface.linear-ramp`, `surface.untinted-shadow` · **scan:** `surface.raw-z-index`, `surface.backdrop-without-webkit`, `surface.backdrop-bounds`, `surface.linear-ramp`

Every container on one ladder rung; overhead catchlights; single-layer glass with no nested `backdrop-filter`; `.lit` / `.accent-fill` only on primary controls, passive metadata flat; hairline rims, no neon borders; every gradient eased, never a linear ramp; shadows in the hue of the ground they fall on; three ink roles; named `.layer-*` z-index; `[data-bg-image="on"]` boost over wallpapers. Lightless surfaces are judgment: check the screenshot.

---

## Lens IV. Live

### 15. Motion
*Sources: motion §1 (incl. Coverage & One-Owner Rule), §2–6; primitives §1D–G; shell §3–4* · **measure:** `motion.no-motion`, `motion.stacked-motion`, `motion.change-without-motion`, `motion.transition-all`, `motion.ease-in`, `motion.slow-transition`, `motion.svg-animated`, `motion.ambient-loops`, `motion.layout-loop`, `motion.loop-under-reduced-motion`, `motion.travel-under-reduced-motion` · **scan:** `motion.transition-all`, `motion.ease-in-entry`, `motion.attention-loop`, `motion.hover-scale-jump`, `motion.scale-from-zero`, `motion.no-reduced-motion`

**Coverage: almost everything moves.** Every element that enters or leaves, changes state, value or selection, responds to hover, press or pointer focus, or expands, collapses or travels has a motion response. **Exempt:** `100+/day` keyboard actions (`0ms`), typing, static text, reduced-motion mode. A covered element with no motion → HL 7.

**Animate once.** Each transition has one owner. A sliding menu slides; its items ride along inside it. A child animates only when it changes on its own. The single page-load entrance may stagger up to 6 independent siblings; never the children of a container that is already animating. `motion.stacked-motion` → HL 7.

**Discipline:** durations per the frequency gate; springs and ease-out curves, never `motion.ease-in` on entry (the `--pop-out` exit is the one exception); no `transition: all`; compositor-only properties; interruptible, never from `scale(0)`; common fate; hover gated behind `(hover: hover)`; no gratuitous loops or `hover:scale` jumps; ambient motion tied to live state and paused when hidden, away or stale; reduced motion, reduced transparency and forced colours honoured.

`measure` sees only the triggers it discovers or you pass with `--click` and `--hover`; anything not exercised goes under **Not checked**.

### 16. States, Shell & Access
*Sources: shell §1–5; flows §1, §3; primitives §1–2; philosophy §6; rtl* · **measure:** `access.contrast`, `access.small-target`, `access.unnamed-control`, `access.unnamed-icon-control`, `access.img-no-alt`, `access.dom-title`, `access.no-focus-indicator`, `access.weak-focus-ring`, `access.focus-obscured`, `access.keyboard-trap`, `access.horizontal-overflow`, `access.phone-input-under-16`, `access.focus-not-restored`, `layout.cls`, `layout.skeleton-shift`, `rtl.root-attrs`, `rtl.scale-x-mirror`, `rtl.dir-auto-table` · **scan:** `access.dom-title`, `access.img-no-alt`, `access.outline-removed`, `rtl.physical-css` (with `--rtl`), `rtl.scale-x-mirror`, `rtl.dir-auto-table`, `shell.missing-safe-area`, `shell.unstable-vh`

- **States (judgment):** empty (medallion, title, one line, optional action), loading (view-matched skeleton: `layout.skeleton-shift`; zero CLS: `layout.cls`), error (`Couldn't <verb> <noun>` + retry, input kept), stale and offline (honest, beside the data), success without needless toasts.
- **Shell (judgment):** `ShellMode` recomposition (sidebar ↔ dock, split rail ↔ sheet, context menu ↔ swipe + `⋮`); phone header and sheet grammar; safe areas; `svh` viewport heights; real desktop proportions.
- **Access:** `≥ 4.5:1` contrast over every ground (`access.contrast` pixel-samples text over gradients, images and glass, the first 50 such elements per run); a `:focus-visible` ring everywhere, `≥ 2px` and `≥ 3:1` against its ground, never hidden under sticky chrome (WCAG 2.4.7, 2.4.11, 2.4.13, 1.4.11); names and roles; zero DOM `title`; `44px` coarse targets; keyboard reaches everything; focus restored on close (`access.focus-not-restored`); colour and motion never carry meaning alone. Any break → HL 11.
- **RTL** when localized: the `rtl` checklist.
