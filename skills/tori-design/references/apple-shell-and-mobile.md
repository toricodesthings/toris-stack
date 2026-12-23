# Adaptive Shells, Ambient Islands, Mobile Chrome & Sheet Physics

A shell adapts to **host × viewport × pointer**. Full workspaces switch between desktop precision and thumb reach; small desktop companions follow a quiet attention ladder.

## Contents

1. Full-Viewport Shell Matrix (`ShellMode`)
2. Ambient, Companion & Overlay Shells (Islands, Menubar Popovers & HUDs)
3. Liquid-Glass Bottom Dock & Magnetic `LensScrub`
4. Top-Bar Sheet Grammar & Rubber-Band Physics
5. Safe Areas, Virtual Keyboard & Standalone Polish
6. Where Controls Go on a Phone

---

## 1. Full-Viewport Shell Matrix (`ShellMode`)

Raw width breakpoints (`sm:`, `md:`, `lg:`) cannot distinguish a `900px` mouse-driven desktop window from a `900px` touch tablet. Classify shells using **both** `width` and `isTouch` (`matchMedia("(hover: none) and (pointer: coarse)").matches`):

```ts
export type ShellMode = "wide" | "laptop" | "tablet" | "phone";

export function getShellMode(width: number, isTouch: boolean): ShellMode {
  if (width >= 1440) return "wide";
  if (width >= 1120 || (!isTouch && width >= 768)) return "laptop";
  if (width >= 768) return "tablet";
  return "phone";
}
// isDesktop = mode === "wide" || mode === "laptop"
// isCompact = mode === "tablet" || mode === "phone"
```

- **Mouse users keep desktop precision down to `768px`** (`laptop` mode preserves hover tooltips, popovers, dense `32px–36px` navigation rows, and context menus in split-screen desktop windows).
- **Real Desktop Proportions:** Full-viewport apps fill the viewport cleanly (`240px–280px` left sidebar + fluid canvas capped at `1440px–1600px`, `24px–32px` page gutters). **Never** shrink a desktop app into a cramped narrow centered column; if rendered inside a marketing preview frame, keep window chrome explicit and preserve real desktop proportions inside.
- **State Continuity Across Resizes:** Branch shell chrome on `ShellMode` (`data-shell` on `<html>`), never scattering structural `sm:`/`md:` hides that unmount active inputs or lose scroll position.

### Desktop versus Compact Touch Recomposition

| Architectural Slot | Desktop (`wide` / `laptop`) | Compact Touch (`tablet` / `phone`) |
| --- | --- | --- |
| **Primary Navigation** | Left `Sidebar` (`240px–280px`, dense `32px–36px` rows with `2px–4px` gap owned by the rows via `.nav-list`, section headers `24px` above / `8px` below; collapsible to an icon rail on `laptop`). | Floating `.glass .glass-edge` capsule **Bottom Dock** (`FloatingDock`) above the home indicator + hub route for secondary destinations. |
| **View Header** | `56px–72px` (`3.5rem–4.5rem`) bar, `20px` `Outfit` title + `·` inline metadata left, compact controls right. | `safe-header-top`, `min-h-[52px]`, `< Back` or micro context eyebrow above **`22px` `Outfit` title**, circular `.glass` icon buttons right (§6). |
| **Primary Action** | Header button, inline composer, or keyboard shortcut. | Optional bottom-right `.accent-fill` action orb (`bottom: calc(6.5rem + env(safe-area-inset-bottom))`) or the header's one prominent action (§6). |
| **Detail / Inspector** | Resizable right split rail (`320px–420px`) on `wide`, or slide-over panel on `laptop`. | Touch-draggable bottom `Sheet` (`rounded-t-[28px]`, `min(92dvh, 50rem)`). |
| **Row / Item Actions** | Right-click `ContextMenu` + hover controls. | Directional row swipe + tap-to-open sheet + `⋮` morph menu (suppress long-press menus where they fight scroll/drag). |
| **Date / Time / Wheel Pickers** | Anchored themed `Popover` or inline keyboard/drag dial. | Native OS `<input type="date|time">` (`pointer: coarse`) or docked picker sheet. |

---

## 2. Ambient, Companion & Overlay Shells (Islands, Menubar Popovers & HUDs)

When building a desktop island, menubar utility, floating media/timer companion, or picture-in-picture HUD (`:root[data-shell="island"]`), full-viewport chrome does not apply. Govern the surface with the **Four-State Attention Ladder**:

| State | Trigger | Footprint & Visual Density | Attention Contract |
| --- | --- | --- | --- |
| **1. Rest** | Default idle | Minimal pill/notch; widens subtly only for opted-in live activity (icon one side, tabular value the other). | **Asks nothing.** Near-zero CPU/GPU; live indicators toggleable in one tap. |
| **2. Glance** | System event (rare) | Expands briefly to show **one** meaningful transition (track change, timer done, upcoming event), then folds back automatically. | **Never steals focus** and never escalates into Open uninvited; ignoring it is always valid. |
| **3. Peek** | Pointer hover | Unfolds a calm summary of live state; leaving dismisses cleanly. | **Transient look.** Zero keyboard focus capture. |
| **4. Open** | Explicit click or global hotkey | Full interactive stage (symmetric alcoves, dials, segmented page switcher); dismisses on click-outside or `Escape`. | **Intentional engagement.** Takes keyboard focus only while editing inputs (`holdFocus`), hiding automatically during fullscreen apps/games by default. |

---

## 3. Liquid-Glass Bottom Dock & Magnetic `LensScrub`

On compact touch viewports (and inside `Segmented` switchers anywhere), primary selection uses a **floating refractive capsule** rather than an edge-to-edge opaque tab strip:

- **Dock Geometry:** `max-w-sm`, `rounded-full`, `p-1.5`, `.glass .glass-edge`, `padding-bottom: max(0.875rem, env(safe-area-inset-bottom))`, housing `3–5` primary destinations (`shell.dock-overflow`; `min-h-11`, `rounded-full`), each an icon over a one-word label.
- **Places, Never Actions:** the dock moves between sections. It stays put on every screen a modal doesn't cover, and a section with nothing in it explains itself instead of disabling its tab. It may shrink to the current tab while content scrolls down and return on scroll up.
- **One Prominent Item:** app-wide search or the app's one action sits as its own round button beside the capsule's trailing end. An app already built around a central `.accent-fill` orb (Cadence) keeps it, marked `data-lens-exclude`.
- **Magnetic Lens Scrubbing (`LensScrub`):**
  1. Render an absolute `.dock-lens` capsule (`rounded-full`, `color-mix(in oklab, var(--accent-primary) 14%–20%, transparent)`, `.glass-edge`) behind the items.
  2. On coarse `pointerdown`, measure `[data-lens-item]` rects and lift lens `scale` to **`1.12`** via `SPRINGS.SNAP`.
  3. Once horizontal travel exceeds **`6px` (`SCRUB_SLOP`)**, track finger `x` continuously (`x - lensWidth / 2`) and highlight the nearest item center (skipping `[data-lens-exclude]`).
  4. On `pointerup`, return `scale` to `1` (`SPRINGS.SNAP`), glide `x` and `width` to the active rect via **`SPRINGS.GLIDE`**, suppress synthetic `click` for `400ms`, and commit selection.
  5. **Overflow & Route Continuity:** If `scrollWidth > clientWidth`, disable scrubbing and fall back to native `touch-pan-x` scrolling; cache resting `{ left, width }` across route switches so the lens glides smoothly instead of snapping.

---

## 4. Top-Bar Sheet Grammar & Rubber-Band Physics

### A. Top-Bar Sheet Header (No Bottom Cancel/Submit Bars)
Bottom `Cancel` / `Save` bars collide with home indicators and jump over virtual keyboards. Mobile sheets place navigation and commit controls in the **top header bar**:

```text
┌──────────────────────────────────────────────┐
│                   ───────                    │  <- 40×4px grabber (resizable sheets)
│  [ ✕ ]          Sheet Title          [ ✓ ]   │  <- min-h-14 (56px) header bar
├──────────────────────────────────────────────┤
│          Scrollable Sheet Content            │  <- overscroll-behavior: contain
│          (inputs >= 16px font-size)          │
└──────────────────────────────────────────────┘
```
- **Left slot:** `44×44px` circular `✕`. From a flow's second step on, `<` replaces it; `✕` may move right only when no `✓` sits there. Never all three, and never `✓` as the only way out.
- **Center slot:** Mathematically centered `20px` `Outfit` title (`truncate`); render an `aria-hidden` `44×44px` spacer on the right whenever no confirm button is present so the title never drifts off-center.
- **Right slot (when confirming):** `44×44px` circular `.accent-fill` `✓` button (`onmousedown={(e) => e.preventDefault()}` so tapping `✓` never blurs an active input before commit runs).

### B. Heights & Layers
- **Two rest heights:** `medium` (about half) shows what most people came for, `large` (`min(92dvh, 50rem)`) shows the rest. Open a sheet someone writes in at `large` only.
- **Medium floats, large docks:** at `medium` the sheet sits `8px` in from the screen edges with all four corners rounded, so the page shows around it. Growing to `large` it meets the edges and turns near-opaque.
- **Grabber means resizable.** Show it only when there is a second height, as a real button: a tap steps through the heights, so nobody has to drag.
- **One sheet at a time.** A step inside a sheet replaces its content and gains `<`. Where a second layer can't be avoided, dim its parent and scale it back to `0.96`.
- **Scrim means stop.** A modal task dims the page; a panel the user works beside (formatting, map results) has no scrim and leaves the page live.
- **Swiping down never loses work:** keep the draft and close. Ask first only when it can't be kept.

### C. Sheet Drag (`SheetGesture`)
The gesture contract is [`motion-and-physics.md`](./motion-and-physics.md) §7. A sheet adds:
1. **Who owns the touch:** ignore multi-touch and touches starting in inputs, sliders or `[data-sheet-no-drag]`. Yield to horizontal scroll if `|dx| > |dy|`; take a downward pull only when the inner scroller is at `scrollTop <= 0`.
2. **Scrim follows the finger:** $\alpha(y) = 1 - 0.65 \cdot \min(1, \max(0, y / h))$.
3. **Rest points are the heights plus closed.** The projected landing point picks one, so a slow pull past halfway closes, a short flick closes, and a long pull flicked back up stays open.

---

## 5. Safe Areas, Virtual Keyboard & Standalone Polish

- **Viewport & Standalone Locks:** Include `viewport-fit=cover`, lock root overscroll in `standalone`/`fullscreen` display modes, and clamp edge chrome with `max()` (`padding-top: max(0.625rem, env(safe-area-inset-top))`, `padding-bottom: max(1rem, env(safe-area-inset-bottom))`, `orientation: landscape` `padding-inline` with `env(safe-area-inset-left/right)`).
- **Stable Viewport Heights (`shell.unstable-vh`):** size full-height layouts with `svh`, the viewport with the browser bars showing, so nothing hides under the phone's toolbars and nothing jumps when they slide away. Never `vh`, `lvh` or a `100vh` utility (`h-screen`); `dvh` only on a `position: fixed` overlay or sheet that must track the visible viewport (`min(92dvh, 50rem)`).
- **Virtual Keyboard Adaptation:** Track `window.visualViewport` to pin open sheets cleanly above the software keyboard and collapse bottom safe-area padding (`padding-bottom: 0`) while an input is focused so no dead band sits above the keys.
- **Phone Header Glass Orbs (`< 768px`):** Icon-only header controls wear `44×44px` circular frosted glass (`rounded-full`, `blur(12px) saturate(1.4)`, `1px` subtle rim, `scale: 1.08` touch swell).
- **Fields name their keyboard:** `inputmode`, `enterkeyhint`, and `autocapitalize="none"` with `autocorrect="off"` on codes and usernames.
- **`theme-color`:** one per color scheme, matching the top of the page, and updated when the app switches theme itself.
- **Touch surfaces:** a sideways swipe surface sets `touch-action: pan-y`; use `scroll-snap` before writing a carousel. Controls take `user-select: none` and `-webkit-touch-callout: none`; text people may copy never does.
- **Real phone only:** stuck hover, tap delay, the keyboard, safe areas and overscroll. List them under **Not checked** when no phone was used.

---

## 6. Where Controls Go on a Phone

People find a control where Apple's own apps keep it. Place by role; move one only when the app's contract says why.

| Place | Holds |
| --- | --- |
| **Top, leading** | `<` back, or `✕` in a sheet: the symbol alone, never the word. |
| **Top, centre** | The view's name in a word or two, never the app's name. The large title scrolls away with the content and its small copy fades into the bar. |
| **Top, trailing** | One or two quiet actions, then the one prominent action last. The rest go in `⋮`. |
| **Bottom** | The dock (§3), or on a detail view a toolbar for acting on that item. |
| **Bottom, trailing** | The create orb, in thumb reach above the dock. |

- **Group by job:** at most three groups to a bar. Icons that share a capsule do related work, and a text label never shares one with an icon, because the pair reads as a single button.
- **Search sits low:** at the bottom when it is a main way in, rising above the keyboard on focus. It goes at the top when the bottom belongs to content, and inline above a list it only filters.
- **Choices come from the control that asked:** a menu or a "delete or keep draft" choice grows out of the button that raised it, destructive option first and in `--feedback-error`. It never scrolls.
- **Swipe matches menu:** a row's swipe actions are the first items of its `⋮` menu, in the same order.
