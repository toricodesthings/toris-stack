---
name: tori-design
description: >-
  Tori Design, the binding UI design system for every Tori frontend: invent nothing, use this app's own tokens and primitives. Load before writing or changing anything a user sees: a component, primitive, page, layout, style, CSS or Tailwind class, colour, font, icon, spacing, motion, state, empty or loading screen, UI copy, image or visual, in any web or hybrid frontend (React, Svelte, Vue, Solid, Astro, plain HTML/CSS, Tauri, Electron, PWA; desktop apps, widgets, dashboards, mobile shells, docs, landing pages), including RTL and localisation. Less is more: one clear purpose per screen, never busy or overwhelming. Brings the tokens and surface ladder, Outfit + Sora type, glass and spring physics, primitives built once and inherited, the accessibility floor and tori/* lint rules, and the anti-slop redlines (no purple gradients, neon glows, emoji chrome, hype copy, off-grid spacing or sterile SaaS templates). Not for terminal TUIs, native non-WebView toolkits or pure WebGL engines.
when_to_use: >-
  "build a page", "make a component", "style this", "make it look better", "fix the layout", "add a dialog", "add a button", "unslop", "polish", "dark mode", "animate this", "landing page", "pick colours", "pick icons", "change the font", "write the button copy", "make it RTL". Load it even for a one-class or one-string change in UI code. A full scored review is /tori-design-review, which only the user starts.
---

# Tori Design

Tori Design is a universal, framework-agnostic interface philosophy, CSS engineering architecture, and anti-slop redline discipline. It fuses **luminous, anime-inspired atmospheric beauty** with **Apple-grade optical materials, physical spring motion, neurodivergent-first calm, and razor-sharp redline craft**.

Opening or glancing at software built with Tori Design should feel like **a quiet, lantern-lit sanctuary or precision glass instrument overlooking a painterly horizon** — wondrous, tactile, effortless to read, and completely free of visual noise.

> **The Tone & Aesthetic Mandate (Non-Negotiable):**
> - **Cinematic Atmosphere — Without Cheapness or AI Slop:** Channel painterly twilight/daylight skies, `oklab` refractive glass, overhead specular catchlights, and intentional negative space (*ma*) — **never** vibecoded purple-to-pink gradients, neon outer glows, emoji-stuffed labels (`New ✨`, `🚀`), glossy 3D blobs, RPG kitsch, or gamer RGB chrome.
> - **Fiercely Anti-SaaS — Never Flattened into Grey Monotony:** Reject sterile `#fff`/`#09090b` enterprise cages and corporate blue slabs. **Equally important:** when unslopping a messy screen, **never** strip it down into lightless flat grey, default `Inter`, flat white buttons, or lifeless motion — unslopping removes noise so Tori's luminous glass, the chosen world's light, `Outfit` + `Sora` voices, squircles, and physical springs shine clearly.
> - **Where Richness Lives (Quiet Chrome, Luminous Moments):** Keep structural chrome calm on a single temperature-tuned elevation ladder with **one** semantic accent; concentrate rich multi-hue color, bespoke SVG/canvas craft, dials, or world art into **one or two memorable focal moments** per screen.
> - **Cutting-Edge Web Craft:** Lean into `color-mix(in oklab, ...)`, `superellipse(1.3)` squircles, subpixel XOR `.glass-edge` rims, top-lit `.accent-fill`/`.lit` controls, CSS `linear()` springs, scroll-driven edge masks, `@container` blocks, and pointer-modality dualism.

---

## 0. Step 0: Inventory Before You Invent

Before any UI change in an existing app, in this order:
1. Read the app's `design-contract.md` (format: [`design-contract.md`](./references/design-contract.md)). It names the token file, the closed colour list, the `--t-*` ladder, the primitives and the **declared deviations** (the only rules the app may break). No contract: read the token file and primitives folder directly, and say the contract is missing.
2. List the primitives folder and read the token file.
3. **Never create a token, colour, text size, radius, duration, z-value or primitive that is not already there.** A look the app lacks is a new variant on an existing primitive, or a contract change the user approves. Never copy a value from another app; map Tori's *role* to this app's token.
4. After editing, run `node <tori-design-review>/scripts/scan.mjs <edited files> --since HEAD`; fix what it reports on your lines. Findings cite rule IDs from [`rules.md`](./rules.md).

Tori's own `backbone.css` is a **greenfield starter only**. An existing app keeps its tokens: never wire `backbone.css` into it or add a second token vocabulary beside its own.

---

## 1. Principles of Thinking & The Five-Line Direction

Before writing or refactoring UI, think like an art director executing an ordered redline pass:

1. **Judge what humans actually see:** Render the screen or inspect a live screenshot first — never audit blindly from source text alone.
2. **Triage honestly:**
   - **Heavy Slop / Generic SaaS:** Pervasive tells across color, spacing, type, icons, and copy → confirm the 5-line Direction below with the user (unless told to build immediately) and run all ordered passes.
   - **Light Slop (Surgical Polish):** Sound structure and real brand identity with a few stray tells → fix only audited violations, keep existing brand/layout intact, and note optional moment ideas in your report.
   - **Already Strong:** Say so plainly, suggest at most `2–3` exact micro-refinements, and **never churn a good screen just to make it different**.
3. **Write the Five-Line Direction** (derived from what the product actually does and for whom — never trends):
   - **Product:** One plain sentence stating what it does and for whom.
   - **Character:** `2–3` concrete sensory words (*calm, exact, lantern-warm*) — **ban** empty template words (*clean, modern, sleek, minimal, premium*).
   - **World:** The physical light/material environment that sets ground temperature, accent pigment, and scene art inside Tori's optical system.
   - **Moments:** The `1–2` focal places on screen that earn rich color, custom dials/medallions, sculpted charts, or world visuals.
   - **Signature:** **One** unmistakable product-native detail used consistently where it belongs (e.g., living companion eyes, burning fuse, tactile `<kbd>` caps, split lap ribbon) — never five competing gimmicks.

---

## 2. Core Invariant, Seven Laws & Framework Mapping

**Master Invariant:** *Reduce cognitive load before adding capability.* Every feature must lower decisions, noise, and friction; sink complexity into smart defaults and progressive layers.

**Less is more, one screen, one purpose.** Removing is the default move; adding needs a reason. Every important screen (a landing page, a home or today view, a primary flow step, an editor) has **one clear purpose** a stranger can name in a sentence. Hub screens such as settings may hold several purposes, as calm, separate groups. No Tori app ever feels overwhelming or busy, on any screen, in any state. Ever. Detail in `philosophy-and-laws.md` §1D.

| # | Law | Engineering Mandate |
| --- | --- | --- |
| 1 | **Instant Comprehension** | Every screen has one clear purpose; every state answers one primary question in human order (`< 1s` for glances/islands, `< 10s` for full workspaces), with one primary action and each fact stated **once**. |
| 2 | **Progressive Discovery** | Layer 1 is unmistakable; Layer 2 opens via a clear trigger/alcove/switcher; Layer 3 (hotkeys, scrubbing, gestures) is **never** the sole path. |
| 3 | **Visible Trust** | Surface live/stale/offline/sync state honestly beside affected data, once. Never discard user input on error. |
| 4 | **Intact Identity** | One domain concept = one word + one icon + one behavior everywhere. Never create drifting shadow duplicates. |
| 5 | **At Home on Every Host** | Adapt to **host × viewport × pointer** (`wide`, `laptop`, `tablet`, `phone` + `isTouch`, plus `island` companion shells and `dir="rtl"` mirroring). |
| 6 | **Calm Before Power** | Priority order: **clarity → calm → confidence → speed → power**. Never invert for flash or widget density. |
| 7 | **Mind's Shape, Not Schema's** | Group and name by human intent, never database tables, ORM nouns, or API providers. |

| Tori Concept | Svelte 5 / SvelteKit | React / Next | Vue 3 / Nuxt | Vanilla / Astro / WC |
| --- | --- | --- | --- | --- |
| **Tokens & surfaces** | The app's token file (greenfield: `backbone.css`) | Same | Same | Same |
| **Shell / media state** | Reactive `$derived` + `MediaQuery` | `useSyncExternalStore` | `ref` composable | `EventTarget` + `data-shell` on `<html>` |
| **Gesture / scrub actions** | Attachments `{@attach}` / `use:*` | Pointer ref hook + spring | Custom directive | Pointer controller writing `el.style.translate` |
| **Theme / density / calm** | Synchronous `<head>` dataset (`data-theme`, `data-palette`, `data-density`, `data-calm` / `data-motion`) | Same `<head>` dataset | Same `<head>` dataset | Same `<head>` dataset |

---

## 3. Progressive Reference Modules, Assets & Scripts

Read the specific module(s) matching your current task — never guess token curves, physics, or script rules from memory:

1. **[Philosophy, Principles of Thinking & Behavioral Contracts](./references/philosophy-and-laws.md)** — *5-line Direction, Quiet Chrome vs. Moments, neurodivergent ergonomics, priority stack, reversible/neutral state, AI contract, behavioral anti-patterns.*
2. **[Diagnostic Signs of Slop, Redlines & Story Video](./references/signs-and-redlines.md)** — *Complete slop-to-Tori redline table (separating slop glass/glows/caps from Tori craft), audit triage, and how to record 10s morphing redline videos.*
3. **[Tokens, Surface Ladder, Refractive Glass, Spacing & Geometry](./references/tokens-surfaces-and-materials.md)** — *Choosing a world (example worlds, light, harmony) & translucent OS-island mode, `oklab` mixing, `4px` spacing, Gestalt perception (proximity, similarity, region, figure-ground, closure, common fate) & columnar alignment, 8-step surface ladder, specular rims, `.glass-edge`, `.accent-fill`/`.lit`, squircles & concentric radii, `.layer-*` z-scale.*
4. **[Typography, Iconography & Microcopy Discipline](./references/typography-and-copy.md)** — *`Outfit` + `Sora` voices, optical scale (`15px` UI row sweet spot, `16px` mobile input floor) sized to context, `450–550` poised figures, `tabular-nums` uniformity, zero-emoji single-stroke icon rules, hype-free copy & data plausibility.*
5. **[Motion Physics, Pointer Dualism & Lifecycle Performance](./references/motion-and-physics.md)** — *Frequency gate, slop loop bans, CSS `linear()` & JS velocity springs (`bounce ≤ 0.15`), `.press` & `.morph-surface` pointer dualism, `<svg>` wrapper rule, idle/away pausing, reduced-motion/transparency/forced-colors.*
6. **[Adaptive Shells, Ambient Islands, Mobile Chrome & Sheet Physics](./references/apple-shell-and-mobile.md)** — *`ShellMode` (`wide`/`laptop`/`tablet`/`phone` × `isTouch`), `Rest → Glance → Peek → Open` companion islands, `.glass` bottom dock & `LensScrub`, top-bar `Sheet` grammar & rubber-band physics, safe areas.*
7. **[Page Layout Flows, Universal Archetypes, Data Views & Skeletons](./references/page-flows-and-archetypes.md)** — *Width tiers, 7 universal archetypes (Command, Instrument Stage & Alcoves, Collection/Board, Analytical Charts & Stat Cards, Temporal/Matrix, Guided Wizard, Scene Heroes & Docs), zero-CLS skeletons.*
8. **[Visuals, Moments, Code Treatments & Reference Studies](./references/visuals-effects-and-refs.md)** — *When to build moments in code vs. generate scenes, 1-sentence visual test, studio objects & HTML-over-device, 7-part prompt recipe, canvas `glyphs`/halftone/dither/duotone + annotated studies in [`./references/refs/`](./references/refs/).*
9. **[Right-to-Left (RTL) & Bidirectional Interface Engineering](./references/rtl-and-bidi.md)** — *Root `dir`/`lang`, logical CSS properties, selective icon mirroring, `<bdi>` isolation, unified digits, Arabic/Persian/Hebrew/Urdu font pairings, mandatory `letter-spacing: 0` on Arabic, scripture integrity.*
10. **[UI Primitives, Accessibility Floor & Lint Enforcement](./references/primitives-and-enforcement.md)** — *`Button` (`control`/`lit`), `Segmented`, `<kbd>`, `⋮` menu grammar, `Dialog` vs `AlertDialog`, `[data-focus-container]`, `.tori-toast`, `<Tip>`, `44px` hit floor, the primitive → shared component → feature inheritance chain, and `tori/*` Oxlint/ESLint AST rules.*
11. **[Rule registry (`rules.md`)](./rules.md)** — *every checkable rule with an ID (`space.off-grid-px`), its dimension, hard line and check (scan, measure or judgment); findings, reviews and app contracts cite these IDs.*
12. **[Design Contract](./references/design-contract.md)** — *the per-app `design-contract.md` format: token map, closed colour list, type ladder, primitives inventory, declared deviations; example in [`assets/`](./assets/design-contract.example.md).*
13. **[Starter CSS Backbone (`backbone.css`)](./resources/backbone.css)** — *Drop-in global CSS starter with example worlds (Twilight, Daylight, Neutral), Island, squircle, `.glass`, `.lit`, `.press`, `.morph-surface`, `.fade-scroll-y`, and `.layer-*` utilities.*
14. **Executable Assistance Scripts ([`snapshot.mjs`](./scripts/snapshot.mjs), [`story.mjs`](./scripts/story.mjs), [`story-path.mjs`](./scripts/story-path.mjs))** — *Playwright page/live-site snapshotter (`.live.png` + self-contained HTML) and 10-second CSS-tweened redline transformation video renderer.*

---

## 4. Ordered Execution & Redline Workflow

Apply passes **in this exact dependency order** across the whole screen (when building fresh or rewriting heavily, plan all passes in sequence and write clean code in one cohesive pass; keep verification renders to `≤ 3`):

1. **Inspect & Audit:** Open/render the live screen (or capture external URLs via `node <skill>/scripts/snapshot.mjs`). Log every tell against [`signs-and-redlines.md`](./references/signs-and-redlines.md). If RTL applies, load [`rtl-and-bidi.md`](./references/rtl-and-bidi.md) first.
2. **Triage & Confirm Direction:** Classify (*Heavy*, *Light Polish*, or *Already Strong*), write the 5-line Direction, and confirm with the user on major redesigns before editing. *(Do not rename the product or invent features/claims.)*
3. **Pass 1 — Spacing & Alignment:** Snap to the `4px` grid, equalize sibling heights/paddings, make Gestalt cues (proximity, similarity, common region) agree with what belongs together, align icon, label, and right-aligned number columns, and size every mark to its neighbour (an icon beside title + subtext is the stack's exact height; controls in a row share one height). *(Spacing comes first because everything reads differently once rhythm locks in.)*
4. **Pass 2 — Atmosphere, Surfaces & Color:** Use the app's own tokens (greenfield only: wire `backbone.css`), place every container on the 8-step `oklab` surface ladder with overhead specular catchlights, restrict `--accent-primary` to primary intent/live focus, and strip hue-to-hue surface gradients and neon outer glows.
5. **Pass 3 — Icons:** Replace every UI emoji and generic `✨` badge with Lucide icons (`16–18px`, one explicit `1.5–1.8` stroke, ink-role color, fixed box), paired with their label by default — or remove unneeded icons.
6. **Pass 4 — Copy & Plausible Data:** Rewrite headlines in plain domain nouns, strip `!`, trailing periods, greetings, and hype words, anchor deltas (`+12% vs last month`), verify claims, and make preview data realistic and cross-surface consistent. *(Copy precedes Type & Layout because text length governs scale and balance.)*
7. **Pass 5 — Typography:** Set `Outfit` (`450–600`) for display/figures/buttons and `Sora` (`400–500`, `15px` rows, `≥ 16px` mobile inputs) for UI/prose, sentence case by default, uniform `tabular-nums`, zero small negative tracking, zero UI italics; at most `5` text sizes on screen, all from named `--t-*` tokens, none within `1.5px` of another.
8. **Pass 6 — Shell, Layout & Component Details:** Verify `ShellMode` / island / mobile sheet recomposition, concentric `superellipse(1.3)` radii, `<kbd>` keycaps, single hero chart hierarchy, and varied card rhythm.
9. **Pass 7 — Visuals & Focal Moments:** Build code-crafted dials/medallions/charts or generate a World Scene / studio object ([`visuals-effects-and-refs.md`](./references/visuals-effects-and-refs.md)), blending edges cleanly into the ground.
10. **Pass 8 — Motion, Accessibility & Gate Check:** Wire compositor-only transitions, `.press` / `.morph-surface`, lifecycle pausing, `prefers-reduced-motion` / `[data-calm="true"]`, `:focus-visible`, and run the checklist below. *(Render `story.mjs` video only when requested.)*

When presenting **UI Audit / Review** findings, always use a single **`Before` | `After` | `Rule / Why`** Markdown table. A full scored review is the `tori-design-review` skill: only the user starts it, so suggest it rather than invoking it. Its `scan.mjs` and `measure.mjs` may be run directly by path to check every deterministic rule here.

---

## 5. Final Verification Checklist

- [ ] **Wonder & Harmony:** The screen transports (a world with light, a chapter, one focal moment, optionally a spark of world-native decor), and nothing on it looks borrowed from another app.
- [ ] **5-Line Direction & Template Swap Test:** If you swapped the product name for another product's, would this screen still fit? If yes, sharpen the domain copy, world atmosphere, focal moment, and single signature detail.
- [ ] **Tori Look Preserved:** Luminous world chosen per `tokens-surfaces-and-materials.md` §1, lit by catchlights, glow and live content — neither purple neon AI slop nor lightless flat grey.
- [ ] **Symmetry & Comfort Size:** Equal-role siblings match to `0.5px`; boxes pad evenly; asymmetry follows a nameable rule. Text and icons are sized for their role and context, and nothing makes a reader squint.
- [ ] **One Striking Accent:** One primary accent app-wide that clearly pops against the ground; supporting hues only with a named job; one rare moment light at most.
- [ ] **One Purpose, Never Busy:** Name the screen's purpose in one sentence; everything on it serves that purpose or leaves (to Layer 2, another screen, or nowhere). Squint at it: if it reads as busy or overwhelming, cut until it doesn't.
- [ ] **Economy & Effort:** Every element earns its place, each fact once; main tasks take the fewest actions, decisions and things to remember.
- [ ] **Motion Coverage:** Everything that appears, leaves, changes or responds moves, once, at its owner (no stacked child animations).
- [ ] **Rhythm, Alignment & Gestalt:** `4px` spatial scale, equal sibling geometry, tighter intra-group than inter-group gaps, aligned icon/label/tabular-number columns, marks sized to their neighbour (icon = title + subtext stack height, one height per control row); groups read without labels, one focal point per screen, no box-in-box, no closure cue without content, and parts of one unit move together.
- [ ] **Materials & Restraint:** 3 ink roles (`--ink-primary`, `--ink-soft`, `--ink-muted`), 8-step surface ladder with overhead specular catchlights, `.lit`/`.accent-fill` reserved for primary actions, flat passive chips, concentric `superellipse(1.3)` radii (inner = outer − padding − border, never below half the outer radius; plain round accepted on phone), named `.layer-*` z-index.
- [ ] **Icons, Copy & Type:** Zero UI emoji/sparkles; Lucide icons at one size and stroke, paired with labels by default; `Outfit` + `Sora` (`≤ 5` tokenised text sizes on screen, `400–650` max, poised `450–550` figures, `tabular-nums` in one format); sentence case (`.micro` uppercase rare and icon-free); zero `!`, zero trailing periods on UI strings, baseline-anchored deltas, zero unverified claims.
- [ ] **Data, Heroes & Visuals:** At most one hero chart with one primary accent/ramp; clean figure-first stat cards/alcoves; authentic scene or code-built product moment with feathered edges and zero filler blobs.
- [ ] **Shell, RTL, Motion & A11y:** Desktop/touch/island recomposition intact; `44×44px` touch floor; `:focus-visible` + `aria-label` (zero DOM `title`); RTL rules applied where relevant; explicit compositor transitions, lifecycle pausing, and `prefers-reduced-motion` / `[data-calm="true"]` verified.

---

*Anti-slop redline workflow, visual composition studies (`references/refs/`), and snapshot/story scripts (`scripts/`) adapted from [unslop](https://heydamir.design/unslop) by Damir Sokolovsky ([@heydamir](https://x.com/heydamir)), licensed under CC BY 4.0.*
