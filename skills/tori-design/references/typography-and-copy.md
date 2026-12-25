# Typography, Iconography & Microcopy Discipline

Two variable typefaces, few weights, one icon set and short copy carry warmth and legibility.

> **Order of Operations:** Always edit **Copy before Typography and Layout**. The real length of a headline, label, or metric determines its optical scale and how the layout balances around it.
> *(For Arabic, Persian, Urdu, or Hebrew interfaces, apply the script overrides in [`./rtl-and-bidi.md`](./rtl-and-bidi.md); they win wherever they differ from Latin rules below.)*

---

## 1. The Two-Voice Font Pairing

```css
--font-display: "Outfit Variable", "Outfit", system-ui, -apple-system, sans-serif;
--font-sans: "Sora Variable", "Sora", system-ui, -apple-system, sans-serif;
--font-mono: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
```

- **`Outfit Variable` (`--font-display`):** Geometric warmth with poised circular bowls. Use exclusively for:
  - Page titles (`<h1>`), sheet/dialog headings (`<h2>`), toast titles, and wordmarks
  - **Tactile button and tab labels at `≥ 14px`** (`500–520`, `+0.005em`; `560–600` only on a `≥ 16px` `.lit` primary). Below `14px` a control label is `Sora` `500`: small `Outfit` closes up and goes muddy
  - **Numerical readouts, dials, clocks, and stat figures** (`tabular-nums`, poised `450–550` weight)
- **`Sora Variable` (`--font-sans`):** Open apertures and crisp clarity at small sizes. Default on `html` for:
  - List/table rows, card bodies, navigation items, menus, form inputs, chips, captions, and long-form prose
- **`--font-mono`:** Reserved strictly for code snippets, commit hashes, raw IDs, `<kbd>` technical tokens, or dense telemetry tables, never as a substitute for `Outfit` figures.
- **Brand & Fallback Rules:**
  - If a product has a deliberate, non-slop brand typeface, keep it and apply Tori's scale/weight/tracking discipline. An unchosen default `Inter` or `Arial` may be upgraded to `Outfit` + `Sora`.
  - Preload variable `.woff2` files in `<head>`, set `font-optical-sizing: auto` and `-webkit-font-smoothing: antialiased` on `html`, and fall back cleanly to `system-ui` when external fonts are disallowed.

---

## 2. The Optical Type Ladder & Weight Restraint

Hierarchy comes from **scale, placement, and ink contrast (`--ink-primary` / `--ink-soft` / `--ink-muted`): never heavy bolding**. Keep UI weights between `400` and `600` (`650` max in prose `<strong>`); **ban `800–900` ultra-bold headings, gradient-clipped text, and UI italics**. Never go under `400`, least of all on small text: thin strokes break up first at small sizes and on dark grounds (`size.thin-weight`).

**Comfort Is Contextual:** Tori's eyes are not great, so nothing may make a reader squint or lean in. That is a judgment in context, never one fixed number. The ladder below is the reference, and Cadence at its default (unscaled) size is the calibration of comfortable: a `10–11px` count badge or eyebrow is fine there because of its role, weight and spacing, while the same size on a sentence someone has to read is not. Size up where the context asks for it: text read at a glance or from a distance, phones, long reading, low-contrast grounds, and anything the task depends on. Keep user scaling (`root font-size` × a user setting) so people can go bigger still.

**Five Sizes, Hard Limit (from Mistwood):** Whatever is on screen at one moment, open menus, dialogs and toasts included, shows **at most `5` distinct text sizes**, and no two of them within `1.5px` of each other. With fewer sizes, each step is clearly different, so hierarchy stays obvious.
- **One ladder of tokens:** each app defines its ladder once as named tokens (`backbone.css`: title `27`, body `16`, label `14`, fine `12`), written in `rem` so the reader's own text size applies (`type.px-ladder`). Every text size comes from a token, on floating surfaces too: no raw `px`/`rem` or `text-[13px]` in components.
- **The table below lists roles to choose from**, not sizes to stack.
- **Same size, different job:** separate the two by weight, ink role or face. Never add a sixth size, or a size `0.5px` from an existing one, to do it.
- **Exempt:** glyphs that are not text (a monogram in an app badge, an icon font).
- **User scaling** multiplies the whole ladder and never adds steps. The layout grows with it: rows get taller and side-by-side text stacks before anything clips, and the page never blocks pinch zoom (`access.zoom-disabled`).

| Role | Size | Face & Weight | Leading & Tracking | Discipline & Hidden Rules |
| --- | --- | --- | --- | --- |
| **Micro Structural Eyebrow (`.micro`)** | `--t-fine` (`12px`) | `sans`, `500–600`, `uppercase` | `1`, `+0.12em` to `+0.22em` | `--ink-muted`. **Use sparingly** (group headers in menus, timezone/date anchors, drill-down context). **Never** pair with an icon, and **never** use it on stat cards, chart axes, or buttons. |
| **Chips, Keycaps, Counts & Meta** | `--t-fine` (`12px`) | `sans`, `400–600` | `1.2–1.35`, `0` to `+0.01em` | Apply `tabular-nums` to all counts, percentages, and TOC indices (`01`, `02`). |
| **Secondary Captions & Sub-lines** | `13px` – `14px` | `sans`, `400–500` | `1.35–1.45`, `0` | Constrain toast/helper lines to `max-width: 38ch`. Compact density controls use `--t-label`; no half-pixel sizes. |
| **Button / Tab Label** | `14px` – `17px` (per size: [primitives §1A](./primitives-and-enforcement.md)) | `display`, **`500–520`** | `1`, `+0.005em` to `+0.01em` | `Outfit` floor is `14px`; chip labels under it are `Sora` `500`. `560–600` only at `≥ 16px` on `.lit`. Never negative tracking, synthetic bold or `scale()` on a label. |
| **Signature UI Row / Card / Menu** | **`15px`** | `sans`, `400–500` | `1.35–1.45`, `0` | **The Tori sweet spot** for list rows, navigation items, settings rows, and card titles. |
| **Mobile Form Input Floor** | **`max(1rem, 16px)`** | `sans`, `400` | `1.4`, `0` | **Mandatory on `< 768px` / coarse sheets** (`input`, `select`, `textarea`) to prevent iOS Safari viewport auto-zoom on focus. |
| **Long-Form Prose** | `17px` → **`18px`** | `sans`, `400` (`strong`: **`650`**) | `1.70` → `1.72`, `0` | Steps to `18px / 1.72` at `@media (pointer: fine) and (min-width: 768px)`. `650` stops bold text blooming on dark grounds. |
| **Dialog / Section Heading** | `18px` – `20px` | `display`, `500–600` | `1.15–1.2`, `-0.015em` to `-0.02em` | Desktop page/panel headers sit at `20px`; phone top-level headers step **up** to **`22px`** for wayfinding clarity. |
| **Stat Card / Alcove Figures** | `28px` – `32px` | `display`, **`450–500`** | `1`, `-0.02em` | `tabular-nums`. Poised `450–500` weight keeps large numbers instrument-sharp; inline units (`min`, `km/h`) step down to `14px` `--ink-muted` `letter-spacing: 0`. |
| **Focal Stage / Hero Readout** | `48px` – `56px` | `display`, **`450`** | `1`, `-0.025em` | Used on live clocks, timers, or primary hero metrics; secondary decimals/seconds sit at `18px–22px` `--ink-muted`. |
| **Editorial / Hero Display** | `clamp(2.25rem, 5vw, 4.5rem)` | `display`, `500–600` | `1.02–1.08`, `-0.025em` to `-0.035em` | Hero subheads sit below at `18px–20px`, `400`, `--ink-soft`, `max-width: 36rem`. |

### Optical & Numeric Laws
1. **Inverse Tracking Curve:** Negative `letter-spacing` is only for `.display` text and any text `≥ 32px`, which tightens to `-0.02em` to `-0.035em`. Never use it below `16px`: small `Sora` text stays at `0` or `+0.01em`.
2. **Uniform Number Formatting:** Every number on screen wears `font-variant-numeric: tabular-nums` and shares **one consistent format** per context (never place `$48,210` beside `$124,860.40`, or `7` beside `07`).
3. **No Italic UI Emphasis:** Browsers slant UI glyphs poorly and dark ink halates; differentiate secondary values (like forecast lows `12°` beside highs `19°`) via size, weight (`400` vs `550`), and `--ink-muted` (`font-style: normal`).
4. **Truncation & Contrast Safety:** Always pair `truncate` / `text-overflow: ellipsis` with `min-width: 0` on flex/grid wrappers, and never fade `--ink-muted` below `0.9` opacity (`0.7` allowed only on oversized decorative background type; use `opacity: 0.55–0.58` only to signal explicitly stale/offline data alongside a recovery action).
5. **Hang Opening Quotes:** A start-aligned block (pull quote, testimonial, quoted line) that opens with a quote mark hangs the mark outside the text edge, so the letters sit on the alignment line (`type.unhung-quote`). Pull the first line back by the mark's own width (`text-indent: -0.4em`, tuned to the face); where `@supports (hanging-punctuation: first)` holds, use that with `text-indent: 0` instead, or the mark hangs twice. Centred and end-aligned quotes stay as they are.

---

## 3. Iconography & Zero-Emoji Discipline

1. **Zero Emoji in Interface Chrome:** Never use emoji (`🏠`, `🚀`, `💰`, `👋`, `🔥`, `⚠️`, `👤`) as navigation icons, section prefixes, status badges, or inside counts (`18 👤`). Replace every UI emoji with a clean single-stroke line icon, or remove it entirely when words or numbers read faster alone.
2. **No `✨` Sparkle Slop:** Never attach sparkles to buttons, headings, or pills merely to advertise AI; use a concrete tool icon only where it clarifies function.
3. **Lucide, One Size, One Stroke:** Every UI icon comes from **Lucide**, through the framework's package (`lucide-react`, `lucide-svelte`, `lucide-vue-next`, `lucide-solid`, or `lucide` for vanilla). Bespoke SVG is reserved for focal moments and the brand glyph. Icons sit at **`16px` or `18px`** with **one** stroke width chosen in `1.5–1.8` and set explicitly on every icon (Lucide's default is `2`), `round` caps and joins.
4. **Icon With Label by Default:** An icon beside its word separates items and makes a column scannable at a glance, so pair them by default. Icon-only is reserved for universal glyphs (close, back, more, search, play/pause, add) in dense toolbars, always with `aria-label` and `<Tip>`.
5. **Monochrome Ink Roles & Fixed Columns:** Chrome icons inherit `--ink-soft` or `--ink-muted` (stepping to `--ink-primary` or `--accent-primary` on selection); never give each sidebar row a different rainbow icon. When categories need color, render a quiet `6px–8px` flat dot. Place icons in a fixed-width box with one label gap ([`tokens-surfaces-and-materials.md`](./tokens-surfaces-and-materials.md) §5, item 5).
6. **One Concept = One Icon, and Wordmark Integrity:** Never reuse the same icon for two unrelated actions across an app. Keep brand wordmarks clean (`Outfit` text + optional flat solid glyph, never a glossy gradient ball or glowing tile).

---

## 4. Information Density Mode (`[data-density="compact"]`)

Support desktop power density purely via `[data-density="compact"]` on `<html>`:
- Root `font-size` shifts to `87.5%` (`14px` by default), tightening `rem`-based spacing proportionally.
- Sidebar narrows (`240px` → `208px`), nav icons step `18px` → `16px`, row text shifts `15px` → `14px`, and large card radii tighten (`26px` → `18px`) to preserve concentric nesting.
- **Never** shrink coarse-touch hit targets below `44×44px`.

---

## 5. Microcopy, Claims & Data Plausibility

Every word taxes working memory. Enforce these copy laws across product UI, marketing heroes, and mock previews:

1. **Sentence Case Everywhere:** Write `Navigation`, `Paid this month`, `Wind from the NW`, `Mon`, never `PAID THIS MONTH` or `MON` (`copy.title-case` checks the rest).
2. **Zero Exclamation Marks & Zero Trailing Periods:** Ban `!` and `!!` across UI copy. Headlines, subheads, labels, buttons, chips, tooltips, and single-line captions end **without a period** (periods belong strictly inside multi-sentence paragraphs).
3. **Context Titles, Never Chatty Greetings:** Delete `Welcome back, Alex! 👋`. Title views by their real subject, place, or time (`October 2026`, `Weather`, or the live clock).
4. **Terse Labels & Specific Verbs:** Write `Search` (not `Search anything...`), `Move to Trash` or `Set a place` (`copy.generic-verb` lists the banned labels). Name a tab or nav item for what is inside it (`Library`, `Schedule`), never a catch-all (`Home`, `More`). State each fact **once**; delete eyebrows or subtitles that merely repeat the heading, active tab, or icon.
5. **Baseline-Anchored Deltas:** Every change metric states what it compares against (`+12% vs last month`, `3 fewer vs last week`, `Sunset in 2h 14m`, never a bare `+12%`).
6. **Ban Hype & Verify Every Claim:** Strip AI/SaaS buzzwords (*supercharge, seamless, unlock, magic, revolutionize, game-changing, next-gen, AI-powered*). Headlines state plainly what the product does and for whom using domain nouns. Never invent a claim (`copy.unverified-claim`): look for proof in the repo, make proven facts quiet and specific, and delete and list the rest.
7. **Coherent, Plausible Data:** Never ship `[X]`, `Lorem ipsum`, or `$123,456` in previews, stories, or empty states. Every linked surface on a screen must tell the **same story** (matching client names, invoice numbers, amounts, and timestamps).
8. **Structured Empty & Error States:** Format errors calmly as `"Couldn't <verb> <noun>"` paired with a direct retry button, never raw stack traces or HTTP codes. Render empty views with a calm squircle icon medallion, one plain title, one helpful line, and an optional action chip, never loose italic `"No items found."` text. On long legal/changelog documents, show `Updated <Date> · <N> min read` (`220 WPM`) above a plain-English `"In short"` summary card.
