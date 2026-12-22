---
name: tori-design
description: >-
  Manual only: use it only when the user asks for tori-design by name.
  UI/UX front door and binding design system for Tori web and hybrid
  frontends: invent nothing, use the app's own tokens and primitives. Runs
  reviews through tori-review, edits fixes and polish directly, and runs 3
  wireframe options only for brand-new UI or feel decisions. Brings
  tokens, type, glass, springs, a11y floor and redlines.
argument-hint: "[wireframe, screen, component, or UI polish]"
disable-model-invocation: true
---

# Tori Design

Tori Design is a design system for any web framework. It pairs anime-inspired light and atmosphere with Apple-grade glass, physical spring motion and exact craft. A Tori screen feels like a quiet, lantern-lit room over a painted horizon: beautiful, clear, and never busy.

- **Atmosphere, never AI slop:** use painterly skies, `oklab` glass, overhead catchlights and empty space. Never use purple-to-pink gradients, neon glows, emoji labels, glossy 3D blobs, or game-style chrome.
- **Never sterile either:** reject stark `#fff` and `#09090b` admin boxes and corporate blue. Cleaning up a messy screen removes noise and keeps the light: glass, `Outfit` and `Sora`, squircles, springs. A flat grey result has failed.
- **Quiet chrome, bright moments:** keep the structure calm, with one accent. Put rich color and custom craft into one or two focal moments per screen.

`<tori-design>` means the absolute path of the folder holding this file, and `<tori-review>` the `tori-review` folder beside it. Replace both before running a command.

---

## Mode & Scope Gate

Read what the user wrote with the request (Claude Code passes it here: `$ARGUMENTS`) and take the first row that matches. A reviewer started by `tori-review` skips this gate and follows its own playbook.

| # | Mode | Matches | Do |
| --- | --- | --- | --- |
| 1 | **Review** | UI review, audit, score, critique, "how does this look" | Read `../tori-review/SKILL.md` and follow it now with the `design` domain: a fresh reviewer judges, you report its verdict. Never send the user to another command. Edit zero files. **0 options.** |
| 2 | **Minor fix / tweak / polish** | Spacing, colour step, copy line, icon swap, alignment, state bug, CSS fix, single-control edit, or "fix / polish / unslop / tighten" on existing UI | Edit directly: §0, then only the §4 passes the fix touches, on the elements it touches, then §5A. **0 options.** |
| 3 | **Refinement on existing UI** | Targeted rework of a shipped or approved screen or component (if the user asks for options or a feel decision, use row 4) | Edit directly via §4. **0 options** by default; build **at most 1 prototype** only when the user explicitly asks for one. |
| 4 | **Wireframe (New UI / Feel)** | Brand-new screen, flow or major component with no precedent, or an explicit request for wireframes, options or a feel decision | Run [`references/wireframe-workflow.md`](./references/wireframe-workflow.md): **3 options** on `app-kit/`, then wait for the user's approval before production code. |
| 5 | **Greenfield / Contract** | New app wiring `resources/backbone.css`, or creating or updating `design-contract.md` | Follow §0 and [`design-contract.md`](./references/design-contract.md). **0 options.** |

Default is direct edit (0 options). Never trigger 3 wireframe options for a review, bug fix, minor tweak, polish, unslop, or edit to existing UI.

---

## 0. Step 0: Inventory Before You Invent

Before any UI change in an existing app, in this order:

1. Read the app's `design-contract.md` (format: [`design-contract.md`](./references/design-contract.md)). It names the token file, the closed colour list, the `--t-*` type ladder, the primitives, and the **declared deviations**: the only Tori rules the app may break. If there is no contract, say so and work from the token file and primitives folder.
2. List the primitives folder and read the token file.
3. **Never create a token, colour, text size, radius, duration, z-value or primitive that is not already there.** A look the app lacks is a new variant on an existing primitive, or a contract change the user approves. Never copy a value from another app; map Tori's *role* to this app's token.
4. After editing, run the §5A gate and fix every finding on your lines. Findings cite rule IDs from [`rules.md`](./rules.md).

Tori's own `backbone.css` is a **greenfield starter only**. Never wire it into an app that already has tokens, and never add a second set of token names beside the app's own.

---

## 1. Before Designing or Reworking a Screen

1. **Look first:** render the screen or open a live screenshot. Never judge from source text alone.
2. **Triage:** call the screen *Heavy Slop*, *Light Slop* or *Already Strong* per [`philosophy-and-laws.md`](./references/philosophy-and-laws.md) §1C, then choose how much to change.
3. **Write the Five-Line Direction:** Product, Character, World, Moments and Signature, per [`philosophy-and-laws.md`](./references/philosophy-and-laws.md) §1B.

---

## 2. Core Rule, Seven Laws & Framework Mapping

**Core rule:** reduce cognitive load before adding capability. Every feature must lower decisions, noise and friction.

**One screen, one purpose.** Removing is the default; adding needs a reason. Every important screen (a landing page, a home view, a primary flow step, an editor) has **one clear purpose** a stranger can name in a sentence. Hub screens such as settings may hold several purposes as calm, separate groups. No screen feels busy, in any state. Detail: `philosophy-and-laws.md` §1D.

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

## 3. Files

Read the file the task needs before acting; never work token curves, physics or script rules from memory.

| Path | Read when |
| --- | --- |
| [`references/philosophy-and-laws.md`](./references/philosophy-and-laws.md) | writing the Five-Line Direction, triaging slop, or judging calm, focal moments and behavior |
| [`references/signs-and-redlines.md`](./references/signs-and-redlines.md) | auditing a screen for slop tells, or recording a redline story video |
| [`references/tokens-surfaces-and-materials.md`](./references/tokens-surfaces-and-materials.md) | choosing a world, or touching color, surfaces, glass, spacing, radii or z-layers |
| [`references/typography-and-copy.md`](./references/typography-and-copy.md) | touching type, icons, microcopy or preview data |
| [`references/motion-and-physics.md`](./references/motion-and-physics.md) | adding motion, springs, press states, or reduced-motion handling |
| [`references/apple-shell-and-mobile.md`](./references/apple-shell-and-mobile.md) | touching shells, islands, docks, sheets, safe areas or touch layouts |
| [`references/page-flows-and-archetypes.md`](./references/page-flows-and-archetypes.md) | laying out a page, data view, wizard or skeleton |
| [`references/visuals-effects-and-refs.md`](./references/visuals-effects-and-refs.md) | building a focal moment, scene, chart treatment or canvas effect ([`refs/`](./references/refs/)) |
| [`references/rtl-and-bidi.md`](./references/rtl-and-bidi.md) | the app is localized to a right-to-left script; read it before Pass 1 |
| [`references/primitives-and-enforcement.md`](./references/primitives-and-enforcement.md) | building or changing a primitive, dialog, menu, toast, or the a11y floor |
| [`rules.md`](./rules.md) | citing or explaining a rule ID from `scan.mjs` or `measure.mjs` |
| [`references/design-contract.md`](./references/design-contract.md) | creating, reading or updating an app's `design-contract.md` ([example](./assets/design-contract.example.md)) |
| [`resources/backbone.css`](./resources/backbone.css) | wiring a greenfield app only |
| [`scripts/snapshot.mjs`](./scripts/snapshot.mjs), [`story.mjs`](./scripts/story.mjs), [`story-path.mjs`](./scripts/story-path.mjs) | run, don't read: capture an external URL, or render a redline video on request |
| [`references/wireframe-workflow.md`](./references/wireframe-workflow.md) | Wireframe mode (it names [`option-protocol.md`](./references/option-protocol.md), [`kit-architecture.md`](./references/kit-architecture.md), [`start-brief.md`](./references/start-brief.md) and [`assets/kit/`](./assets/kit/)) |

---

## 4. Ordered Execution & Redline Workflow

Work **in this order**, because each pass depends on the one before it. New or reworked UI gets every pass on the whole screen; a minor fix gets only the passes it touches. When you build fresh, plan all passes first, then write the code once. Keep verification renders to `≤ 3`.

1. **Inspect:** open the live screen, or capture an external URL with `node <tori-design>/scripts/snapshot.mjs`. Log every tell from [`signs-and-redlines.md`](./references/signs-and-redlines.md).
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
   - Build dials, medallions or charts in code, or generate a scene or studio object ([`visuals-effects-and-refs.md`](./references/visuals-effects-and-refs.md)). Blend its edges into the ground.
10. **Pass 8: Motion & Accessibility**
    - Animate only compositor properties, with `.press` and `.morph-surface`. Pause ambient motion when hidden.
    - Honor `prefers-reduced-motion` and `[data-calm="true"]`. Show a `2px`, `3:1` `:focus-visible` ring that sticky chrome never hides.
    - Then run §5. Render a `story.mjs` video only when asked.

Present before-and-after findings in one **`Before` | `After` | `Rule / Why`** table.

---

## 5. Final Verification Checklist

### 5A. Deterministic Gate (Script-Verified)
Run the scripts and paste their finding counts. Never judge by eye what they measure: symmetry, grid, near misses, radii, text sizes, touch targets, contrast and focus rings.
- [ ] **Source gate:** `node <tori-review>/scripts/scan.mjs <edited files> --since HEAD --fail-on hl` (plus `oxlint` if wired) exits `0`. Paste the counts (`scan: N total, 0 HL`).
- [ ] **Rendered gate (new or layout-changed screens and components):** `node <tori-review>/scripts/measure.mjs <url> --matrix --fail-on hl` exits `0` across desktop and phone, light and dark. Add `--compare-skeleton <loading-url>` when the screen has a skeleton. Paste the `matrix:` line.
- [ ] **Hard lines:** zero `[HL]` findings remain, or each one cites a declared deviation ID from `design-contract.md`.

A script that cannot run (no `playwright`, no browser, no running app) is reported as not checked, never as passed. When a gate fails, fix the finding and run it again.

### 5B. Judgment Checklist (Eyes Only)
- [ ] **Wonder & Harmony:** the screen feels like a place, with its own light and one focal moment. Nothing looks borrowed from another app.
- [ ] **Swap Test:** with a competitor's name on it, the screen would look wrong. If it still fits, sharpen the copy, world, focal moment and signature detail.
- [ ] **Tori Look Kept:** the world follows `tokens-surfaces-and-materials.md` §1, lit by catchlights, glow and live content. It is neither neon slop nor flat grey.
- [ ] **One Striking Accent:** one primary accent across the app, clearly above the ground. Supporting hues each have a named job, with at most one rare moment light.
- [ ] **One Purpose, Never Busy:** you can name the purpose in one sentence, and everything on screen serves it. Squint: if the screen reads as busy, cut until it doesn't.
- [ ] **Economy & Effort:** every element earns its place, and main tasks take the fewest actions, decisions and things to remember.
- [ ] **Grouping & Data:** groups read without labels, any asymmetry has a rule you can name, and preview data tells one story.
- [ ] **States, Shell & RTL:** empty, loading, error, stale, offline, desktop, touch, island and RTL are checked where they apply.

---

*Anti-slop redline workflow, visual composition studies (`references/refs/`), and snapshot/story scripts (`scripts/`) adapted from [unslop](https://heydamir.design/unslop) by Damir Sokolovsky ([@heydamir](https://x.com/heydamir)), licensed under CC BY 4.0.*
