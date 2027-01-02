---
name: tori-design
description: >-
  Manual only: use it only when the user asks for tori-design by name.
  UI/UX front door and binding design system for Tori web and hybrid
  frontends: invent nothing, use the app's own tokens and primitives. Edits
  fixes and polish directly, starts tori-review for reviews, and builds 3
  wireframe options only for brand-new UI or feel decisions. Has
  tokens, type, glass, springs, a11y floor and redlines.
argument-hint: "[wireframe, screen, component, or UI polish]"
disable-model-invocation: true
---

# Tori Design

A design system for any web framework: anime-inspired light and atmosphere, Apple-grade glass, physical spring motion, exact craft. A Tori screen feels like a quiet, lantern-lit room over a painted horizon: beautiful, clear, never busy.

- **Never AI slop:** no purple-to-pink gradients, neon glows, emoji labels, glossy blobs or game-style chrome.
- **Never sterile:** no stark `#fff` or `#09090b` boxes, no corporate blue. Cleaning up removes noise and keeps the light; a flat grey result has failed.
- **Quiet chrome, bright moments:** one accent, with rich color and craft in one or two focal moments per screen.

**Landing pages only** trade this quiet for fantasy-land spectacle: read [`landing-pages.md`](./references/landing-pages.md) first. No other screen does.

`<tori-design>` means the absolute path of the folder holding this file, and `<tori-review>` the `tori-review` folder beside it. Replace both before running a command.

---

## Mode & Scope Gate

Read what the user wrote with the request (Claude Code passes it here: `$ARGUMENTS`) and take the first row that matches. A reviewer started by `tori-review` skips this gate and follows its own playbook.

| # | Mode | Matches | Do |
| --- | --- | --- | --- |
| 1 | **Review** | UI review, audit, score, critique, "how does this look" | Read `../tori-review/SKILL.md` and follow it now with the `design` domain, or `motion` when the question is only about movement: a fresh reviewer judges, you report its verdict. Never send the user to another command. Edit zero files. **0 options.** |
| 2 | **Minor fix / tweak / polish** | Spacing, colour step, copy line, icon swap, alignment, state bug, CSS fix, single-control edit, or "fix / polish / unslop / tighten" on existing UI | Edit directly: §0, the fix on the elements it touches, then §2. Polishing a whole screen also reads [`rework.md`](./references/rework.md) and takes only the passes it needs. **0 options.** |
| 3 | **Refinement on existing UI** | Targeted rework of a shipped or approved screen or component (if the user asks for options or a feel decision, use row 4) | Read [`rework.md`](./references/rework.md) and `philosophy-and-laws.md` §1 in one call, then edit directly. **0 options** by default; build **at most 1 prototype** only when the user explicitly asks for one. |
| 4 | **Wireframe (New UI / Feel)** | Brand-new screen, flow or major component with no precedent, or an explicit request for wireframes, options or a feel decision | Run [`wireframe-workflow.md`](./references/wireframe-workflow.md): **3 options** or the number the user names; "a wireframe" with a precedent is 1; the user picks one, you merge and polish, and their final OK moves it into the app. No other stops. |
| 5 | **Greenfield / Contract** | New app wiring `resources/backbone.css`, or creating or updating `design-contract.md` | Follow §0 and [`design-contract.md`](./references/design-contract.md); a new screen also reads [`rework.md`](./references/rework.md). **0 options.** |

Default is direct edit (0 options). Never trigger 3 wireframe options for a review, bug fix, minor tweak, polish, unslop, or edit to existing UI.

---

## 0. Step 0: Inventory Before You Invent

Before any UI change in an existing app, in this order:

1. Read the nearest `design-contract.md` (format: [`design-contract.md`](./references/design-contract.md)). It names the token file, the closed colour list, the `--t-*` type ladder, the primitives, and the **declared deviations**: the only Tori rules the app may break. If there is no contract, say so and work from the token file and primitives folder.
2. List the primitives folder and read the parts of the token file the change uses.
3. **Never create a token, colour, text size, radius, duration, z-value or primitive that is not already there.** A look the app lacks is a new variant on an existing primitive, or the nearest existing token now, with the contract change you propose listed in the reply. Never copy a value from another app; map Tori's *role* to this app's token.

`backbone.css` is a **greenfield starter only**. Never wire it into an app that already has tokens, and never add a second set of token names beside the app's own.

---

## 1. Files

Open only the row the change touches; never work token curves, physics or script rules from memory. For a change to a few elements, print just the sections it touches, all in one command (`§5` and `§6` here); a whole-screen job reads the file whole:

```sh
awk '/^## /{p=/^## [56]\./}p' "<tori-design>/references/tokens-surfaces-and-materials.md"
```

| Path | Read when |
| --- | --- |
| [`rework.md`](./references/rework.md) | reworking, polishing or building a whole screen: triage, laws, ordered passes, checklist |
| [`philosophy-and-laws.md`](./references/philosophy-and-laws.md) | writing the Five-Line Direction, triaging slop, or judging calm, focal moments and behavior |
| [`signs-and-redlines.md`](./references/signs-and-redlines.md) | auditing a screen for slop tells |
| [`tokens-surfaces-and-materials.md`](./references/tokens-surfaces-and-materials.md) | §1 worlds and color, §2 washes, §3 surfaces and hover, §4 glass, gradients and lit fills, §5 spacing and alignment, §6 radii, §7 z-layers |
| [`typography-and-copy.md`](./references/typography-and-copy.md) | §1 fonts, §2 sizes and weight, §3 icons (their size and placement: tokens file §5), §4 density, §5 microcopy and preview data |
| [`motion-and-physics.md`](./references/motion-and-physics.md) | §1 what may move, §2 curves and springs, §3 press, menus and hover, §4 reveals and page transitions, §5 performance, §6 reduced motion, transparency and contrast, §7 drag, swipe, flick and haptics |
| [`apple-shell-and-mobile.md`](./references/apple-shell-and-mobile.md) | §1 shell modes, §2 islands, §3 bottom dock, §4 sheets, §5 safe areas and viewport height, §6 where phone controls go (bars, search, orb) |
| [`page-flows-and-archetypes.md`](./references/page-flows-and-archetypes.md) | §1 width tiers, §2 page archetypes, §3 skeletons |
| [`landing-pages.md`](./references/landing-pages.md) | **landing pages only**: what counts as one, and the taste and rules that replace these there |
| [`visuals-effects-and-refs.md`](./references/visuals-effects-and-refs.md) | focal moments, scenes, chart treatments, canvas effects ([`refs/`](./references/refs/)) |
| [`rtl-and-bidi.md`](./references/rtl-and-bidi.md) | the app is localized to a right-to-left script; read it before Pass 1 |
| [`primitives-and-enforcement.md`](./references/primitives-and-enforcement.md) | §1 the button (padding, icon spacing, sizes), dialog, menu, toast or any other primitive, §2 the a11y floor |
| [`lint-plugin.md`](./references/lint-plugin.md) | wiring the `tori/*` lint plugin into an app |
| [`story-video.md`](./references/story-video.md) | recording a redline story video, or `snapshot.mjs` options |
| [`rules.md`](./rules.md) | explaining a rule ID a script printed: `grep` the ID, never read it whole |
| [`design-contract.md`](./references/design-contract.md) | creating or updating an app's contract ([example](./assets/design-contract.example.md)) |
| [`resources/backbone.css`](./resources/backbone.css) | wiring a greenfield app only |
| [`snapshot.mjs`](./scripts/snapshot.mjs), [`story.mjs`](./scripts/story.mjs), [`story-path.mjs`](./scripts/story-path.mjs) | run, don't read: capture an external URL, or render a redline video on request |
| [`wireframe-workflow.md`](./references/wireframe-workflow.md) | Wireframe mode (it names [`option-protocol.md`](./references/option-protocol.md), [`kit-architecture.md`](./references/kit-architecture.md), [`start-brief.md`](./references/start-brief.md) and [`assets/kit/`](./assets/kit/)) |

---

## 2. Gate and Reply

Run the scripts after every edit and paste their counts. Never judge by eye what they measure, such as symmetry, radii, text sizes or contrast.

- **Source gate:** `node <tori-review>/scripts/scan.mjs <edited files> --since HEAD --fail-on hl` (plus `oxlint` if wired) exits `0`. Paste `scan: N total, 0 HL`.
- **Rendered gate (new or layout-changed screens and components):** `node <tori-review>/scripts/measure.mjs <url> --matrix --fail-on hl` exits `0` across desktop and phone, light and dark. Add `--compare-skeleton <loading-url>` when the screen has a skeleton. Paste the `matrix:` line. Then look, before and after the edit: a small edit needs one `--shot <file.png>` pair each time, a whole screen is explored in the Playwright MCP ([`browser.md`](../tori-review/references/browser.md)).
- **Landing page:** `design-contract.md` lists it under `landing`; without that, pass `--landing <its files>` to `scan.mjs` and `--landing` to `measure.mjs`. Never on an app screen.
- **Hard lines:** zero `[HL]` findings remain, or each one cites a declared deviation ID from `design-contract.md`, or is an `[HL 5]`, `6`, `8` or `9` on *Crafted On Purpose* styling (philosophy §1C) that predates you or that the user asked for. List each one, since the gate then still exits `2`.

Fix a failing gate and run it again. A script that cannot run (no `playwright`, no browser, no running app) is reported as not checked, never as passed.

Present the change in one **`Before` | `After` | `Rule / Why`** table.
