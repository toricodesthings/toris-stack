# Tori rule registry

Every checkable Tori rule has one ID `<area>.<name>`, one row here, and one home in the references (the **Source** column). SKILL.md, the references, the rubric and the scripts cite the ID.

- **Check:** `scan` = `tori-review/scripts/scan.mjs` (source), `measure` = `measure.mjs` + `probe.js` (rendered page), `lint` = the shared `tori/*` plugin only (`lint/tori.mjs`), `judgment` = a reviewer decides, `a+b` = both scripts emit it.
- **Threshold:** the numbers the check uses, as `name=value` pairs. `scan.mjs` and `probe.js` read them from here through `scripts/rules.mjs` and never hard-code them. Prose may quote a number to teach the rule; when the two differ, this column wins.
- **HL:** hard line in `tori-review/playbooks/design.md`; empty when none.
- **Dim:** rubric dimension number. Its area prefix is fixed: 2, 4 `color` · 3 `primitive`, `token` or `contract` · 5 `flow` · 6 `layout` · 7 `copy` · 9 `space` · 10 `shape` · 11 `size` · 12 `icon` · 13 `type` · 14 `surface` · 15 `motion` · 16 `access`, `shell`; `rtl` sits in 13 or 16 and `layout` in 6 or 16 (load stability).
- The scripts print the ID from this table (`tori-review/scripts/rules.mjs`), and its `rules.test.mjs` fails when a check a script can emit has no row, a `scan` or `measure` row has no implementation, or a threshold is read but not listed (or listed but never read).
- A rule an app deliberately breaks is a **deviation** declared in that app's design contract (`design-contract.md`), by ID, with a reason.

## Contents

Search this file for the ID a script printed; you rarely need the whole table. Areas, in order: `color`, `token`, `contract`, `primitive`, `flow`, `layout`, `copy`, `space`, `shape`, `size`, `icon`, `type`, `surface`, `motion`, `access`, `rtl`, `shell`.

## Landing pages

The rules a landing page replaces ([`landing-pages.md`](./references/landing-pages.md)). `scan.mjs` drops them only in landing files and `measure.mjs` only on landing routes, and both print how often each fired. After the colon: what to judge by eye instead.

- `color.neon-glow`: the glow is light from the page's world, not a neon outline
- `color.no-accent`: the main action is still what the eye lands on
- `color.competing-accents`: the hues belong to one painted palette
- `color.accent-not-scarce`: the main action still stands out from the color around it
- `color.base-chroma`: the vivid ground is the scene, and text sits on a calm part of it
- `color.hue-gradient`: the gradient paints a sky, a scene or a metal, not a generic purple-to-pink wash
- `color.gradient-text`: metallic lettering on a title only, readable from end to end
- `primitive.raw-control`: a landing-only component, used nowhere in the app
- `primitive.restyle`: a landing-only component is the better home for the look
- `shape.mixed-corners`: the corners belong to one ornament family
- `shape.tiny-radius`: a sharp or notched corner is part of the ornament
- `shape.radius-under-4`: a sharp or notched corner is part of the ornament
- `icon.non-lucide-icon`: a drawn emblem from the page's world
- `type.off-system-font`: one display face, titles only
- `motion.stacked-motion`: the parts read as one gesture
- `motion.slow-transition`: the control reacts at once, even if the flourish takes longer
- `motion.hover-scale-jump`: nothing beside the lifted element moves
- `motion.scale-from-zero`: a spark, gem or flare, never a panel or text
- `motion.ambient-loops`: the loop belongs to the scene and stops when off screen

## Registry

| ID | Dim | HL | Check | Threshold | Rule | Source |
| --- | --- | --- | --- | --- | --- | --- |
| `color.tailwind-palette` | 2 | 5 | scan |  | No Tailwind default palette classes (`bg-slate-800`, `text-blue-500`). | tokens §1 |
| `color.stark-white-black` | 2 | 5 | scan |  | No `bg-white`, `text-black`, `#fff`, `#000`, `#09090b` slabs. | tokens §1E |
| `color.stark-slab` | 2 | 5 | measure |  | A large surface that is stark white or black, or a saturated brand slab. | tokens §1E |
| `color.gradient-text` | 2 | 5 | scan |  | No gradient-filled text (`bg-clip-text`, `background-clip: text`). | signs §2 |
| `color.neon-glow` | 2 | 5 | scan | `blur=4` | No neon outer glow: a zero-offset, non-inset shadow (`box-shadow: 0 0 Npx`, `shadow-[0_0_Npx…]`) with blur ≥ `blur`. | signs §1 |
| `color.raw-colour` | 4 | | scan |  | No colour literal in markup or script (`#hex`, `rgb()`, `oklch()`); use a token. | tokens §1 |
| `color.not-in-contract` | 4 | | scan |  | With a contract: a colour literal outside the token files is only a listed `foreign.*` colour; anything else is a breach (replaces the two raw-colour rows). | design-contract |
| `color.mix-srgb` | 4 | | scan |  | `color-mix()` mixes `in oklab`, never `in srgb`. | tokens §1 |
| `color.raw-colour-outside-token` | 4 | | scan |  | No colour literal in a stylesheet outside a `--token:` declaration. | tokens §1 |
| `color.hue-gradient` | 2 | | scan | `hue=30` | A surface gradient stays in one hue family: its `oklch` stops differ by at most `hue` degrees. | tokens §1E |
| `color.no-accent` | 4 | 6 | measure | `chroma=0.07` | Some colour on screen reaches accent chroma (`oklch` C ≥ 0.07). | tokens §1G |
| `color.competing-accents` | 4 | 6 | measure | `ratio=0.5` | One primary accent: two hues of near-equal weight compete. | tokens §1G |
| `color.one-primary` | 4 | 6 | measure | `max=1 pills=0` | One `.lit` / `.accent-fill` action per view (a toggle that is on is not one), and no pill badge above the hero `<h1>`. | primitives §1A, flows §2 |
| `color.accent-not-scarce` | 4 | | measure | `share=15` | The accent covers a few percent of the view, not a wash. | tokens §1G |
| `color.base-chroma` | 4 | | measure | `max=0.07` | Base ground chroma ≤ 0.07, tinted but never jarring; every element above the base is more vivid than it. | tokens §1A |
| `color.world` | 4 | | judgment |  | Every hue traces to the world base, the one accent, or live content. | tokens §1D |
| `token.undeclared` | 3 | | scan |  | With a contract: a `--token:` is declared only in the contract's token files (runtime vars `--radix-*`, `--vt*`, `--app*` excepted), and every token the contract lists is declared there. | design-contract |
| `token.undefined` | 3 | | scan |  | `var(--x)` with no fallback names a token declared nowhere: not in the app around the scanned files, the contract's token files, or a script that sets it. | design-contract |
| `contract.invalid` | 3 | | scan+measure |  | `design-contract.md` parses cleanly: known sections, Tori roles, registry deviation IDs with a reason, foreign colours with a reason, existing files, a ladder of five at most, a well-formed `theme-attribute`. | design-contract |
| `primitive.headless-outside-primitives` | 3 | | scan |  | A headless-base import (`@radix-ui/react-*`) sits only in the primitives folder. | primitives §0 |
| `primitive.raw-control` | 3 | | scan |  | A raw `<button>`, `<input>`, `<select>`, `<textarea>`, `<dialog>` in a component sits only in the primitives folder. | primitives §0 |
| `primitive.restyle` | 3 | 9 | scan |  | A consumer of a contract primitive sets layout only: never background, border, shadow or ring on it. | primitives §0 |
| `primitive.double-close` | 3 | | measure |  | A dialog has one way to close itself: a ✕ and a Cancel together is two. | primitives §1E |
| `primitive.one-look` | 3 | 9 | judgment |  | One look per role: no restyled or second implementation of a primitive. | primitives §0 |
| `flow.visual-reorder` | 5 | | measure |  | DOM order matches visual order. | flows §2 |
| `flow.focus-jumps-back` | 5 | | measure |  | Tab order never jumps up the page. | flows §2 |
| `layout.box-in-box` | 6 | | measure |  | No container whose only job is to hold one same-looking container. | tokens §5 |
| `layout.one-purpose` | 6 | 8 | judgment |  | One screen, one purpose, nameable in a sentence. | philosophy §1D |
| `layout.alignment-lines` | 6 | | measure | `near=8` | Fewest alignment lines: every start edge reuses a line another element already sits on; groups separate by spacing, never by a new line, so the whole reads symmetrical. | tokens §5 |
| `copy.title-case` | 7 | | scan |  | Headings, buttons and labels are sentence case: after the first word, no two capitalised words. | type §5 |
| `copy.generic-verb` | 7 | | scan |  | A button or link never reads `Submit`, `OK`, `Manage` or `Click here`: name the action. | type §5 |
| `copy.unverified-claim` | 7 | | scan |  | `Trusted by 10,000`, `500+ teams` and star strips need proof in the repo: without it, cut and list them. | type §5 |
| `copy.hype-word` | 7 | | scan+measure |  | No hype words (`seamless`, `supercharge`, `unlock`, `AI-powered`). | type §5 |
| `copy.chatty-greeting` | 7 | | scan+measure |  | No `Welcome back`, `Hi there`. | type §5 |
| `copy.exclamation` | 7 | | scan+measure |  | No `!` in UI strings. | type §5 |
| `copy.trailing-period` | 7 | | measure |  | No trailing period on a UI string outside multi-sentence prose. | type §5 |
| `copy.verbose-placeholder` | 7 | | scan+measure |  | Placeholders carry no `...`. | type §5 |
| `copy.placeholder-data` | 7 | | scan+measure |  | No `Lorem ipsum`, `[X]`, `123,456`. | type §5 |
| `copy.vocabulary` | 7 | | lint |  | UI copy never uses a word the app's contract bans (`## Vocabulary`), and says the word it names instead (Law 7). | design-contract |
| `copy.unanchored-delta` | 7 | | measure |  | A delta names its baseline (`+12% vs last month`). | type §5 |
| `copy.repeated-text` | 7 | 8 | measure |  | The same text twice on screen is an element to cut or merge. | philosophy §7 |
| `space.off-grid-px` | 9 | | scan | `grid=4 micro=2` | Margin, padding, gap and fixed sizes are multiples of 4px (2px only inside micro-controls). | tokens §5 |
| `space.button-formula` | 9 | 2 | scan |  | The Button primitive takes its padding from the `.btn` formula (`--py`, `--px`), never fixed padding. | primitives §1A |
| `space.half-step-spacing` | 9 | | scan |  | No `.5` Tailwind spacing steps (`py-2.5`). | tokens §5 |
| `space.off-4px-grid` | 9 | | measure | `grid=4 micro=2 microbox=40` | Rendered spacing sits on the 4px grid. | tokens §5 |
| `space.unequal-gaps` | 9 | 2 | measure | `tol=0.5` | Equal-role siblings share one gap (±0.5px). | tokens §5 |
| `space.unequal-sibling-size` | 9 | 2 | measure | `tol=0.5` | Equal-role siblings share one size (±0.5px). | tokens §5 |
| `space.uneven-inline-padding` | 9 | 2 | measure | `tol=0.5` | Start and end padding are equal. | tokens §5 |
| `space.uneven-block-padding` | 9 | 2 | measure | `tol=0.5` | Top and bottom padding are equal. | tokens §5 |
| `space.mark-stack-mismatch` | 9 | | measure | `tol=1` | A mark beside a text stack is exactly the stack's height (±1px). | tokens §5 |
| `space.uneven-row-controls` | 9 | | measure | `tol=0.5` | Controls in one row share one height. | tokens §5 |
| `space.off-centre` | 9 | 2 | measure | `tol=0.5` | Centred items are centred (±0.5px). | tokens §5 |
| `space.near-miss-edge` | 9 | 2 | measure | `tol=0.5 near=4` | Two start edges within `near` px are one alignment line drawn twice: snap them onto one. | tokens §5 |
| `shape.tiny-radius` | 10 | 3 | scan | `min=4` | No radius below 4px. | tokens §6 |
| `shape.radius-under-4` | 10 | 3 | measure | `min=4` | Rendered radius is at least 4px. | tokens §6 |
| `shape.not-concentric` | 10 | 3 | measure | `tol=1` | Inner radius = max(outer − padding − border, outer / 2), ±1px. | tokens §6 |
| `shape.mixed-corners` | 10 | 3 | measure |  | Siblings of one role share one corner style: not square beside rounded, nor capsule beside rounded. | signs §4 |
| `shape.no-squircle` | 10 | | scan+measure |  | Desktop rounded boxes use `corner-shape: superellipse(1.3)`. | tokens §6 |
| `size.text-below-floor` | 11 | 4 | scan+measure | `px=10` | No text under 10px. | type §2 |
| `size.small-text` | 11 | | measure | `px=12 words=4` | Four or more words under 12px is a candidate for "too small". | type §2 |
| `size.thin-weight` | 11 | 4 | scan+measure | `min=400` | No weight under 400, least of all on small text, where thin strokes break up first. | type §2 |
| `size.icon-squint` | 11 | 4 | scan+measure | `px=12` | No icon under 12px. | type §3 |
| `icon.emoji` | 12 | 1 | scan+measure |  | Zero emoji or `✨` in chrome. | type §3 |
| `icon.non-lucide-icon-library` | 12 | | scan |  | Icons come from Lucide, not another package. | type §3 |
| `icon.non-lucide-icon` | 12 | | measure |  | A rendered icon that is not Lucide is a bespoke focal-moment glyph or a finding. | type §3 |
| `icon.mixed-stroke-width` | 12 | | scan+measure |  | One explicit stroke width (1.5–1.8) app-wide. | type §3 |
| `icon.hand-rolled` | 12 | | scan |  | No hand-rolled icon set: a module of SVG path icons with no Lucide import, or a contract whose `icons` is not `lucide`. Bespoke glyphs are for focal moments and the brand mark only. | type §3 |
| `icon.stroke-off-range` | 12 | | scan+measure | `min=1.5 max=1.8` | A Lucide stroke width is inside the range, not the default `2`. | type §3 |
| `icon.stroke-unset` | 12 | | scan |  | Every Lucide icon sets its stroke width explicitly (`1.5–1.8`). | type §3 |
| `icon.mixed-icon-sizes` | 12 | | measure |  | One icon size per context. | type §3 |
| `icon.icon-only-not-universal` | 12 | | measure |  | Icon-only controls only for universal glyphs, with `aria-label`. | type §3 |
| `type.off-system-font` | 13 | | scan+measure |  | `font-family` is `--font-*` (Outfit, Sora, mono). | type §1 |
| `type.default-font` | 13 | | scan |  | No unchosen `Inter`, `Arial`, `Roboto`. | type §1 |
| `type.ui-italic` | 13 | | scan+measure |  | No UI italics. | type §2 |
| `type.heavy-weight` | 13 | | scan |  | No weight 800 or 900. | type §2 |
| `type.weight-over-650` | 13 | | measure | `max=650` | Rendered weight ≤ 650. | type §2 |
| `type.negative-tracking` | 13 | | scan | `display=32` | Negative tracking only on `.display` text or text ≥ 32px. | type §2 |
| `type.negative-tracking-small` | 13 | | measure | `px=16` | No negative tracking under 16px. | type §2 |
| `type.raw-size` | 13 | | scan |  | Every `font-size`, `text-[Npx]` and `text-xs…xl` comes from a `--t-*` token; no raw size outside the token files. | type §2 |
| `type.px-ladder` | 13 | | scan |  | A `--t-*` size is in `rem`, never `px`, so the reader's own text size applies. | type §2 |
| `type.size-count` | 13 | | scan | `max=5` | One file uses at most `max` distinct text sizes, tokens included. | type §2 |
| `type.uppercase` | 13 | | scan |  | Uppercase only through `.micro`. | type §2 |
| `type.uppercase-control` | 13 | | measure |  | No uppercase control labels. | type §2 |
| `type.uppercase-with-icon` | 13 | | measure |  | `.micro` is never paired with an icon. | type §2 |
| `type.cramped-control-label` | 13 | | measure | `px=14 heavy=16 weight=560` | A control label is `≥ 14px` in Outfit, Sora below. | type §2 |
| `type.wrapped-control-label` | 13 | | measure |  | A button or tab label sits on one line inside its box: never wrapped to a second line, never clipped. | primitives §1A |
| `type.too-many-sizes` | 13 | | measure | `max=5` | At most 5 text sizes in the view. | type §2 |
| `type.crowded-sizes` | 13 | | measure | `gap=1.5` | No two text sizes within 1.5px. | type §2 |
| `type.no-tabular-nums` | 13 | | measure |  | Figures use `tabular-nums`. | type §2 |
| `type.unhung-quote` | 13 | | measure |  | A start-aligned block that opens with a quote mark hangs the mark outside the text edge, so its letters sit on the alignment line. | type §2 |
| `surface.raw-z-index` | 14 | | scan+measure | `max=10` | z-index comes from a named `.layer-*`. | tokens §7 |
| `surface.backdrop-without-webkit` | 14 | | scan |  | `backdrop-filter` carries `-webkit-backdrop-filter`. | tokens §4D |
| `surface.no-reduced-transparency` | 14 | | scan |  | Backdrop blur is paired with a `prefers-reduced-transparency` block that makes the fills near-opaque. | motion §6 |
| `surface.no-increased-contrast` | 14 | | scan |  | Backdrop blur is paired with a `prefers-contrast: more` block that makes fills solid and edges defined; on iPhone it is the only one of the two signals Safari sends. | motion §6 |
| `surface.hover-faint` | 14 | | measure | `alpha=2` | A hover at least doubles a translucent control's fill alpha, or draws an inset ring. | tokens §3 |
| `surface.backdrop-bounds` | 14 | | scan+measure | `blur=20 saturate=1.4` | `backdrop-filter` stays within `blur(≤20px)` and `saturate(≤1.4)`. | tokens §3 |
| `surface.nested-blur` | 14 | | measure |  | No `backdrop-filter` inside another. | tokens §4D |
| `surface.linear-ramp` | 14 | | scan+measure | `stops=5` | Gradients ease: at least `stops` stops (colour stops plus hints) on an ease curve, never a linear ramp between fewer. | tokens §4A |
| `surface.untinted-shadow` | 14 | | measure | `chroma=0.02 neutral=0.01 hue=45` | A shadow on a coloured ground (oklch C ≥ `chroma`, tinted worlds included) carries the ground's hue (within `hue`°), darkened; never neutral black or grey (C < `neutral`). | tokens §1A |
| `motion.transition-all` | 15 | | scan+measure |  | No `transition: all`. | motion §1 |
| `motion.ease-in-entry` | 15 | | scan |  | No `ease-in` on entry (`--pop-out` exits excepted). | motion §2 |
| `motion.ease-in` | 15 | | measure |  | Rendered entry curve is not `ease-in`. | motion §2 |
| `motion.attention-loop` | 15 | | scan |  | No `animate-pulse`, `-ping`, `-bounce`. | motion §1 |
| `motion.hover-scale-jump` | 15 | | scan |  | No `hover:scale-*` or `hover:translate-y-*` jump. | motion §1 |
| `motion.scale-from-zero` | 15 | | scan | `min=0.95` | Nothing animates from below `scale(0.95)`: no `scale(0)`, `scale-0` or `scale-50`. | motion §1 |
| `motion.no-reduced-motion` | 15 | | scan |  | Motion is paired with `prefers-reduced-motion` or `data-calm`. | motion §6 |
| `motion.no-motion` | 15 | 7 | measure |  | Things that appear, leave or change must move. | motion §1 |
| `motion.stacked-motion` | 15 | 7 | measure |  | A child does not animate inside an animating parent. | motion §1 |
| `motion.change-without-motion` | 15 | 7 | measure |  | A state change with no animation. | motion §1 |
| `motion.slow-transition` | 15 | | measure |  | Transition duration follows the frequency gate. | motion §1 |
| `motion.ambient-loops` | 15 | | measure |  | Ambient loops tie to live state and pause when hidden. | motion §5 |
| `motion.layout-loop` | 15 | | measure |  | No looping animation of a layout property. | motion §5 |
| `motion.svg-animated` | 15 | | measure |  | Animate the `<svg>` wrapper, not its children. | motion §5 |
| `motion.loop-under-reduced-motion` | 15 | | measure |  | No infinite animation under reduced motion. | motion §6 |
| `motion.travel-under-reduced-motion` | 15 | | measure | `s=0.2` | No long transition under reduced motion. | motion §6 |
| `motion.no-press-feedback` | 15 | | measure | `ms=100` | A button or nav link changes visibly within `ms` of pointer-down, before release. | motion §7 |
| `motion.raw-spring` | 15 | | scan | `bounce=0.15` | Springs come from the `SNAP` and `GLIDE` presets: no raw `stiffness`, no `bounce` above the cap, and no `duration` on a spring given a `velocity`. | motion §2 |
| `motion.restarts` | 15 | | measure | `px=8` | An overlay closed mid-opening continues from where it is, within `px` plus a frame of travel. | motion §1 |
| `motion.layout-property` | 15 | | measure |  | An interaction never animates `width`, `top`, `left`, `margin` or `padding` on an element in the page flow. An island's outer shell (`.island`) is exempt. | motion §5 |
| `motion.swipe-event` | 15 | | scan |  | No recognizer that only reports a finished swipe (`swipeleft`, `onSwipedRight`): the surface follows the finger. | motion §7 |
| `motion.drag-lost` | 15 | | scan |  | A file that calls `setPointerCapture` also handles `pointercancel` or `lostpointercapture`. | motion §7 |
| `motion.drag-variable` | 15 | | scan |  | A drag writes to the moving element, not to a `--drag`, `--swipe` or `--offset` variable. | motion §5 |
| `access.click-on-div` | 16 | | scan |  | A click handler sits on a `<button>` or `<a>`, not on a `div` or `span` without a `role`. | primitives §2.2 |
| `access.anchor-no-href` | 16 | | scan |  | Every `<a>` has an `href`; an action is a `<button>`. | primitives §2.2 |
| `access.button-no-type` | 16 | | scan |  | Every `<button>` in the primitives folder sets `type`. | primitives §2.2 |
| `access.dom-title` | 16 | | scan+measure |  | No DOM `title` attribute; use `<Tip>` and `aria-label`. | primitives §2 |
| `access.img-no-alt` | 16 | 11 | scan+measure |  | Every `<img>` has `alt`. | primitives §2 |
| `access.outline-removed` | 16 | 11 | scan |  | Removing an outline needs a `:focus-visible` replacement. | primitives §2 |
| `access.contrast` | 16 | 11 | measure | `text=4.5 large=3` | Text is ≥ 4.5:1 on its ground. | tokens §1 |
| `access.small-target` | 16 | 11 | measure | `touch=44 fine=24` | Coarse-pointer targets are ≥ 44px. | primitives §2 |
| `access.unnamed-control` | 16 | 11 | measure |  | Every control has an accessible name. | primitives §2 |
| `access.unnamed-icon-control` | 16 | 11 | measure |  | Every icon-only control has an `aria-label`. | primitives §2 |
| `access.no-focus-indicator` | 16 | 11 | measure |  | Tab focus shows a visible change. | primitives §2 |
| `access.weak-focus-ring` | 16 | 11 | measure | `px=2 ratio=3` | The focus ring is at least `px` thick and `ratio`:1 against the ground it sits on (WCAG 2.4.13, 1.4.11). | primitives §2 |
| `access.focus-obscured` | 16 | 11 | measure |  | A focused control is never entirely hidden behind sticky or fixed content (WCAG 2.4.11). | primitives §2 |
| `access.keyboard-trap` | 16 | 11 | measure |  | Tab keeps moving. | primitives §2 |
| `access.horizontal-overflow` | 16 | | measure |  | No horizontal page overflow. | shell §4 |
| `access.phone-input-under-16` | 16 | | measure | `px=16` | Phone inputs are ≥ 16px. | type §2 |
| `rtl.physical-css` | 16 | | scan |  | In an RTL app (`--rtl`, `dir="rtl"` in the file, or `rtl: true` in the contract's `## Files`), no physical sides: `margin-left`, `padding-right`, `left:`, `text-align: left`, Tailwind `ml-`, `pr-`, `left-`, `text-right`, `rounded-l-`. Use logical properties. | rtl §1 |
| `rtl.scale-x-mirror` | 16 | | scan+measure |  | Never mirror a container holding text with `scaleX(-1)`; flip direction with `dir` and logical CSS, and mirror only directional icons. | rtl §1 |
| `rtl.dir-auto-table` | 16 | | scan+measure |  | No `dir="auto"` on `<td>`, `<th>` or `<tr>`: each cell then picks its own direction and columns stop lining up. Isolate the text inside the cell. | rtl §3 |
| `rtl.root-attrs` | 16 | 11 | measure |  | A page rendering Arabic or Hebrew script (or run with `--rtl`) sets `dir="rtl"` and a matching `lang` on `<html>`. | rtl §1 |
| `rtl.arabic-letter-spacing` | 13 | 4 | measure |  | Arabic, Persian and Urdu text has zero letter-spacing: tracking breaks the joined script. | rtl §5 |
| `rtl.mixed-digits` | 13 | | measure |  | One screen uses one digit system: Western `0-9` or Arabic-Indic `٠-٩` / Persian `۰-۹`, never both. | rtl §4 |
| `access.focus-not-restored` | 16 | 11 | measure |  | Closing an overlay (dialog, menu, popover, sheet) with Escape returns focus to the control that opened it. | primitives §2 |
| `layout.cls` | 16 | | measure | `max=0.05` | Cumulative Layout Shift during load and settle stays ≤ `max` (shifts right after input excluded). | flows §3 |
| `layout.skeleton-shift` | 16 | | measure | `tol=1` | With `--compare-skeleton`, each matched region (`data-skeleton-for`, `data-slot`, landmarks) keeps its top and height within `tol` px from skeleton to loaded. | flows §3 |
| `layout.control-moved` | 16 | | measure | `px=8` | While a page loads, no button, link or field moves more than `px`. | flows §3 |
| `layout.late-shift` | 16 | | measure | `px=8` | After a click, nothing moves more than `px` once the response to it is over. | flows §3 |
| `layout.img-no-size` | 16 | | scan |  | An `<img>` with no class or style, in a file with no `<style>`, has `width` and `height`. | flows §3 |
| `shell.missing-safe-area` | 16 | | scan |  | A `position: fixed` bar or dock at `bottom: 0` pads with `env(safe-area-inset-bottom)`. | shell §5 |
| `access.zoom-disabled` | 16 | 11 | scan |  | The viewport never blocks pinch zoom (`user-scalable=no`, `maximum-scale=1`) (WCAG 1.4.4). | type §2 |
| `shell.dock-overflow` | 16 | | measure | `max=5` | A phone dock holds at most `max` destinations. | shell §3 |
| `shell.unstable-vh` | 16 | | scan |  | Viewport heights use `svh`: never `vh`, `lvh` or `h-screen`, and `dvh` only on a fixed overlay, so nothing hides under or jumps with the phone's browser bars. | shell §5 |
