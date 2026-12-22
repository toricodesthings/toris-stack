# Rework

How to rework or build a screen: triage, laws, the ordered passes, and the eyes-only checklist. Read it whole for a rework, a new screen or a whole-screen polish. A single-control fix does not need it.

## Contents

1. Before Designing or Reworking a Screen
2. Core Rule, Seven Laws & Framework Mapping
3. Ordered Execution & Redline Workflow
4. Judgment Checklist (Eyes Only)

---

## 1. Before Designing or Reworking a Screen

1. **Look first:** render the screen or open a live screenshot. Never judge from source text alone.
2. **Triage:** call the screen *Heavy Slop*, *Light Slop* or *Already Strong* per [`philosophy-and-laws.md`](./philosophy-and-laws.md) §1C, then choose how much to change.
3. **Write the Five-Line Direction:** Product, Character, World, Moments and Signature, per [`philosophy-and-laws.md`](./philosophy-and-laws.md) §1B.

---

## 2. Core Rule, Seven Laws & Framework Mapping

**Core rule:** reduce cognitive load before adding capability. Every feature must lower decisions, noise and friction.

**One screen, one purpose.** Removing is the default; adding needs a reason. Every important screen (a landing page, a home view, a primary flow step, an editor) has **one clear purpose** a stranger can name in a sentence. Hub screens such as settings may hold several purposes as calm, separate groups. No screen feels busy, in any state. Detail: [`philosophy-and-laws.md`](./philosophy-and-laws.md) §1D.

| # | Law | What it requires |
| --- | --- | --- |
| 1 | **Instant Comprehension** | Every state answers one main question, in under 1 second at a glance and under 10 seconds in a full workspace. One primary action; each fact stated **once**. |
| 2 | **Progressive Discovery** | Layer 1 is unmistakable. Layer 2 opens from a clear trigger. Layer 3 (hotkeys, scrubbing, gestures) is **never** the only path. |
| 3 | **Visible Trust** | Show live, stale, offline and sync state honestly beside the data it affects, once. Never discard user input on error. |
| 4 | **Intact Identity** | One concept has one word, one icon and one behavior everywhere. |
| 5 | **At Home on Every Host** | Adapt to **host × viewport × pointer**: `wide`, `laptop`, `tablet`, `phone`, touch, `island` companion shells, and `dir="rtl"`. |
| 6 | **Calm Before Power** | Priority order: **clarity → calm → confidence → speed → power**. |
| 7 | **Mind's Shape, Not Schema's** | Group and name by what the user means, never by database tables or API providers. |

The rules are CSS values and roles, so they hold in every framework. Only the wiring differs:

| Tori concept | Svelte 5 / SvelteKit | React / Next | Vue 3 / Nuxt | Vanilla / Astro / WC |
| --- | --- | --- | --- | --- |
| **Shell / media state** | `$derived` + `MediaQuery` | `useSyncExternalStore` | `ref` composable | `EventTarget` + `data-shell` on `<html>` |
| **Gesture / scrub actions** | Attachments `{@attach}` / `use:*` | Pointer ref hook + spring | Custom directive | Pointer controller writing `el.style.translate` |

In every framework, tokens come from the app's token file, and an inline `<head>` script sets `data-theme`, `data-palette`, `data-density` and `data-calm` or `data-motion` before first paint. For a framework not listed, use its equivalent of the vanilla column.

---

## 3. Ordered Execution & Redline Workflow

Work **in this order**, because each pass depends on the one before it. New or reworked UI gets every pass on the whole screen; a minor fix gets only the passes it touches. When you build fresh, plan all passes first, then write the code once. Keep verification renders to `≤ 3`.

1. **Inspect:** open the live screen, or capture an external URL with `node <tori-design>/scripts/snapshot.mjs`. Log every tell from [`signs-and-redlines.md`](./signs-and-redlines.md).
2. **Confirm the direction:** for *Light Slop* or *Already Strong*, confirm the Five-Line Direction with the user before major edits. In Wireframe mode the user's pick replaces this step; a minor fix skips it. Never rename the product or invent features or claims.
3. **Pass 1: Spacing & Alignment**
   - Snap to the `4px` grid. Give siblings equal heights and padding.
   - Make proximity, similarity and shared regions agree with what belongs together.
   - Put every edge on the fewest alignment lines, with no near misses. Draw rims as `inset` shadows, never borders.
   - Size each mark to its neighbour: an icon beside a title and subtext is exactly as tall as the pair, and controls in one row share one height.
4. **Pass 2: Atmosphere, Surfaces & Color**
   - Use the app's own tokens. Place every container on one step of the 8-step surface ladder, with catchlights from above.
   - Keep `--accent-primary` for the primary action and live focus.
   - Ease every gradient, keep each in one hue, and tint each shadow with the hue of the ground under it. Remove neon glows.
5. **Pass 3: Icons**
   - Replace every UI emoji and `✨` badge with a Lucide icon: `16–18px`, one explicit `1.5–1.8` stroke, ink color, fixed box.
   - Pair icons with labels by default, and delete icons that add nothing.
6. **Pass 4: Copy & Plausible Data** (before type, because text length decides scale)
   - Write headlines in plain domain nouns. Remove `!`, trailing periods, greetings and hype words.
   - Anchor every delta (`+12% vs last month`) and verify every claim.
   - Make preview data realistic and the same across linked views. Keep button labels on one line.
7. **Pass 5: Typography**
   - `Outfit` (`450–600`) for display, figures and buttons; `Sora` (`400–500`, `15px` rows, `≥ 16px` mobile inputs) for UI and prose.
   - At most `5` text sizes on screen, all `--t-*` tokens, none within `1.5px` of another.
   - Sentence case, `tabular-nums`, no weight under `400`, no italics in UI, no negative tracking on small text, and opening quote marks hung outside the text edge.
8. **Pass 6: Shell, Layout & Component Details**
   - Check how the shell recomposes across `ShellMode`, island and mobile sheet. Use `svh` heights.
   - Check concentric `superellipse(1.3)` radii, `<kbd>` keycaps, one hero chart, and varied card rhythm.
9. **Pass 7: Visuals & Focal Moments**
   - Build dials, medallions or charts in code, or generate a scene or studio object ([`visuals-effects-and-refs.md`](./visuals-effects-and-refs.md)). Blend its edges into the ground.
10. **Pass 8: Motion & Accessibility**
    - Animate only compositor properties, with `.press` and `.morph-surface`. Pause ambient motion when hidden.
    - Honor `prefers-reduced-motion` and `[data-calm="true"]`. Show a `2px`, `3:1` `:focus-visible` ring that sticky chrome never hides.
    - Then run the `SKILL.md` §2 gate and §4 below. Render a `story.mjs` video only when asked.

Present before-and-after findings in one **`Before` | `After` | `Rule / Why`** table.

---

## 4. Judgment Checklist (Eyes Only)
- [ ] **Wonder & Harmony:** the screen feels like a place, with its own light and one focal moment. Nothing looks borrowed from another app.
- [ ] **Swap Test:** with a competitor's name on it, the screen would look wrong. If it still fits, sharpen the copy, world, focal moment and signature detail.
- [ ] **Tori Look Kept:** the world follows `tokens-surfaces-and-materials.md` §1, lit by catchlights, glow and live content. It is neither neon slop nor flat grey.
- [ ] **One Striking Accent:** one primary accent across the app, clearly above the ground. Supporting hues each have a named job, with at most one rare moment light.
- [ ] **One Purpose, Never Busy:** you can name the purpose in one sentence, and everything on screen serves it. Squint: if the screen reads as busy, cut until it doesn't.
- [ ] **Economy & Effort:** every element earns its place, and main tasks take the fewest actions, decisions and things to remember.
- [ ] **Grouping & Data:** groups read without labels, any asymmetry has a rule you can name, and preview data tells one story.
- [ ] **States, Shell & RTL:** empty, loading, error, stale, offline, desktop, touch, island and RTL are checked where they apply.
