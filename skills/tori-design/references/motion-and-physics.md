# Motion Physics, Pointer Dualism & Lifecycle Performance

Motion shows mass, where something came from, and that a touch landed. It never loops for attention, bounces on hover, or delays input.

**Landing pages are the one exception:** [`landing-pages.md`](./landing-pages.md) defines them and wins there. Everywhere else this file applies in full.

## Contents

1. The Animation Decision Gate & Slop Bans
2. The Two-Engine Motion Architecture
3. Pointer-Modality Dualism (Signature Tactile Craft)
4. Expand/Collapse (`Reveal`) & Directional View Transitions
5. Compositor Discipline & Lifecycle Hygiene
6. Four-Signal Accessibility Adaptation
7. Gestures: Press, Track, Throw, Catch

---

## 1. The Animation Decision Gate & Slop Bans

Pass every candidate animation through this frequency filter before writing a single keyframe:

| Interaction Frequency | Rule |
| --- | --- |
| **100+ times/day** (keyboard shortcuts, command palette open, roving arrow-key focus, typing) | **Zero animation (`0ms`).** Animating keyboard-driven focus or switching makes an instrument feel laggy. |
| **Dozens of times/day** (press states, hover highlights, toggles, gliders, menus, inline reveals) | **Crisp & sub-200ms (`80ms–200ms`).** Instant launch (`--ease-out-expo`, or `--spring-snap`, whose `400ms` token is 99% settled by `200ms`), zero hover overshoot. |
| **Occasional spatial transitions** (island unfold/fold, sheets, side panels, column swipes, toasts) | **Physical & interruptible (`200ms–450ms`).** Damped springs with real mass; exits finish faster than entrances. |
| **Ambient / Environmental** (precipitation drift, sky light, active progress sheen, companion blink) | **Calm, compositor-only, tied to live state, paused automatically when hidden/stale, disabled under reduced motion.** |

**Name the purpose:** feedback, where something came from, a change of state, a jump softened, or how a feature works. Delight counts only for something seen rarely, such as a first run or a finished goal. Motion with no purpose loses its travel and keeps a fade or color change.

### Motion Coverage & The One-Owner Rule
- **Almost everything moves.** Every element that enters or leaves, changes state, value or selection, responds to hover, press or pointer focus, or expands, collapses or travels gets a motion response sized by the gate above. A state that snaps with no motion reads as broken. Exempt: `100+/day` keyboard actions (`0ms` above), typing, and static text that never changes.
- **Each transition animates once, at its owner.** A sliding menu slides; its items ride along inside it. A sheet rises; its rows do not also fade in. A child animates only when it changes on its own (its own hover or press). Only the page-load entrance below staggers, and never the children of a container that is already animating.

### Hard Motion Bans (AI Slop Tells)
- **No gratuitous infinite loops:** Ban `animate-pulse`, `animate-ping`, breathing neon glows, shimmering headings, floating/bobbing cards, and scroll-jacking parallax on static content. (A live status dot or active weather sky may move subtly **only** while genuinely live, freezing immediately when paused or stale.)
- **No `hover:scale` card jumps or bouncy UI:** Hovering a card or row shifts its surface tint and rim (`140ms`, tokens §3), never scales cards up across neighbors or wobbles with undamped springs.
- **One calm entrance:** At most **one** on initial page load (`6px–12px` rise + fade over `300ms–450ms`, `40ms–60ms` stagger across `≤ 6` independent siblings), never cards flying in from several directions.
- **No split units (common fate):** Shared motion reads as shared identity. Parts of one unit (a card's image, title and action; an island and its contents) move on one spring and one origin; unrelated elements never animate in lockstep.
- **Never start from `scale(0)`:** Nothing physical materializes from zero volume (`scale: 0.95–0.96` minimum).
- **Never lock input:** every transition stays clickable and interruptible mid-flight. State changes on the click, not when the animation ends. An opening overlay that is closed turns around from where it is (`motion.restarts`), so no `@keyframes` moves an overlay the user can reverse; `.morph-surface`, at `140ms`, is the one exception.
- **Same way in, same way out:** a surface leaves along the path it arrived on and returns to the control that opened it. In from the right and out through the bottom breaks the user's map.

---

## 2. The Two-Engine Motion Architecture

Use **CSS** for state changes and chrome that only opens and closes on a tap (compositor-driven even under main-thread load), and **JS velocity springs** for anything a finger can drag, throw or catch (§7).

### A. Canonical CSS Curves & Pre-Sampled `linear()` Springs
```css
:root {
  --ease-out-expo: cubic-bezier(0.16, 1, 0.3, 1);      /* Crisp UI snap: fast launch, long cushioned settle */
  --ease-out-quart: cubic-bezier(0.25, 1, 0.5, 1);     /* Hover gliders, micro-popovers, soft fades */
  --ease-in-out-quart: cubic-bezier(0.76, 0, 0.24, 1); /* Symmetric on-screen morphs */
  --ease-sheet: cubic-bezier(0.32, 0.72, 0, 1);        /* Native sheet deceleration */

  --spring-snap: 400ms linear(0, 0.2271, 0.5535, 0.7826, 0.9088, 0.9679, 0.9918, 0.9997, 1.0015, 1.0013, 1.0008, 1, 1);
  --spring-glide: 500ms linear(0, 0.0953, 0.2805, 0.4696, 0.6291, 0.7511, 0.8386, 0.8986, 0.9383, 0.9636, 0.9792, 0.9886, 0.9941, 0.9972, 0.9988, 0.9996, 1);
}
```
- **Never use `ease-in` on entering UI:** `ease-in` stalls on frame 1 right when the eye looks for acknowledgment (`--pop-out` exit is the lone exception).
- **Never write `transition: all` / `transition-all`:** Name exact properties (`background-color`, `border-color`, `box-shadow`, `color`, `opacity`, `translate`, `scale`, `filter`).

### B. Velocity-Inheriting JS Springs (`SPRINGS`)
Two damped presets cover every gesture: no per-component `stiffness`/`damping`, and `bounce ≤ 0.15` (`motion.raw-spring`). Ambient desktop islands morphing their outer glass shell may use a dedicated `--ease-unfold` / `--ease-fold` `linear()` spring with a gentle `≤ 0.22` settle.

| Preset | Parameters (`visualDuration` + `bounce`) | Apple's terms | Primary Uses |
| --- | --- | --- | --- |
| **`SNAP`** | `{ type: "spring", visualDuration: 0.20, bounce: 0.10 }` | damping `0.90`, response `0.24s` | Lens press/release scale, quick snap-backs, tactile toggles |
| **`GLIDE`** | `{ type: "spring", visualDuration: 0.32, bounce: 0.06 }` | damping `0.94`, response `0.38s` | Sheet settle, segmented/dock glider travel, column swipe paging |

**Overshoot comes from the throw, never from the preset.** Both presets settle flat after a tap. Pass a flick's release velocity and the same spring carries past its target by itself, so never raise `bounce` to make a throw feel lively. Use `visualDuration`: in current Motion a spring set by `duration` drops the velocity you hand it.

---

## 3. Pointer-Modality Dualism (Signature Tactile Craft)

A desktop mouse is a `1px` cursor that leaves the button visible; a human thumb is a `~45px` pad that **occludes small controls**. Adapt feedback via `@media (pointer: fine)` vs `@media (pointer: coarse)`:

### A. Dual Press Physics (`.press`)
- **Fine pointer (`mouse` / trackpad):** Pressing scales **inward** (`scale: 0.98` or `0.97` on compact tiles over `80ms–160ms`), like a precision keycap depressing.
- **Coarse touch (`finger`):** Pressing **swells outward and brightens** (`scale: 1.05` on standard controls, `scale: 1.08` on circular glass header icons, `scale: 1.025` on full-width bars + `filter: brightness(1.08)` on `--spring-snap`) so a luminous rim peeks around the thumb.

### B. Dual Floating Menu Entrance (`.morph-surface`)
- **Fine pointer:** Pops cleanly from `--transform-origin` (`opacity: 0.85 -> 1`, `scale: 0.96 -> 1` in `140ms var(--ease-out-quart)`).
- **Coarse touch:** Positions over its trigger, hides the underlying trigger (`opacity: 0`), and **morphs open from the trigger's exact bounds and radius** via `clip-path: inset(... round var(--morph-from-radius))` (`140ms var(--ease-out-expo)`), folding back on close (`130ms`). Guard against the opening tap's `pointerup`/`click` (`< 350ms` unless pointer dragged) so releasing the thumb never fires an item accidentally.

### C. Hover Gate & Gliding Selection (`Glide`)
- Gate hover effects behind `@media (hover: hover)` (and `@media (hover: hover) and (pointer: fine)` for hover gliders) so touch taps never leave sticky hover ghosts.
- When moving across adjacent tabs, segmented items, or forecast days, snap the hover highlight to the initial hovered slot (`opacity: 0 -> 1` with `translate` transition disabled on frame 1), then enable `translate 200ms cubic-bezier(0.23, 1, 0.32, 1)` on `requestAnimationFrame` so subsequent moves glide laterally from item to item instead of flying in from slot 0.

---

## 4. Expand/Collapse (`Reveal`) & Directional View Transitions

- **Unified `Reveal`:** Animate inline accordions and trays smoothly (`height: 0 <-> auto` or `grid-template-rows: 0fr <-> 1fr` + `opacity: 0 <-> 1` over `200ms var(--ease-out-expo)`, `overflow: hidden`). For OS windows that resize to fit morphing glass (such as desktop islands), expand the host window *before* unfolding and shrink it *after* the fold spring settles so glass edges never clip.
- **Big Moves Stay Gentle:** ease a theme switch as a `200ms` colour fade, and fade a large surface out and back in when it changes place instead of flying it across the screen.
- **Mobile Push Transitions:** On coarse touch hierarchical drill-downs, slide the incoming view `translate: 100% 0 -> 0` (`280ms var(--ease-sheet)`) while parallaxing the outgoing view `translate: -30% 0` (`brightness(0.8)`), keeping persistent bottom chrome still via `view-transition-name: dock`.

---

## 5. Compositor Discipline & Lifecycle Hygiene

1. **Compositor-Only Frame Loops:** Continuous or gesture-driven animations touch **only** `transform` (`translate`, `scale`, `rotate`), `opacity`, or `clip-path`, **never** `width`, `height`, `top`, `left`, `margin`, or per-frame `backdrop-filter` / `blur()`. Two exceptions: an island's outer shell (`.island`), whose morph is the design, and the `width` of an absolutely positioned glider or dock lens as it settles on its item, which moves nothing around it.
2. **The `<svg>` Wrapper Rule:** Browsers often repaint `<svg>` transform animations on CPU. Wrap moving SVGs inside a plain `<div>` and animate `translate`/`scale`/`opacity` on the wrapper; bake static SVG glow filters once rather than animating filter primitives.
3. **Leaf-Direct Style Writes:** Never update `--drag-y` or `--cursor-x` per frame on a high-level container (which invalidates styles across the entire subtree). Write `el.style.translate` / `el.style.transform` directly on the leaf element.
4. **Scroll-Driven Edge Masks (`.fade-scroll-y`):** Feather top/bottom scroll edges via CSS `animation-timeline: scroll(self block)` + `@property` mask stops instead of main-thread scroll listeners or hard `1px` borders.
5. **Zero Idle Drain (Automatic Lifecycle Pausing):**
   - Run `requestAnimationFrame` loops **only** while their view is mounted, visible, and actively running (for example, an active stopwatch or visible canvas), cancelling immediately on pause/unmount.
   - Pause CSS ambient loops behind modal scrims (`body:has(.layer-system-dialog, .layer-route-backdrop, .layer-stacked-backdrop) .ambient-loop`), during cold boot (`[data-startup-hidden]`), when the window/tab is unfocused (`:root[data-away]`), or when data is stale.
6. **Budget:** a 120Hz phone gives each frame `8ms`. A fast laptop hides most dropped frames.
7. **Busy moments:** motion that plays during navigation, fetching or hydration runs in CSS or the Web Animations API. A shared-layout animation runs on the main thread and stalls with it. Never update framework state on each frame.

---

## 6. Four-Signal Accessibility Adaptation

1. **Reduced Motion (`prefers-reduced-motion: reduce`, `[data-motion="reduced"]`, or `:root[data-calm="true"]`):** Gentler, never silent. Sheets and menus cross-fade in place over `150ms`; springs, slides and scale presses drop to `1ms`; ambient loops freeze in a calm pose; colour and opacity feedback stays. A drag still follows the finger; the throw settles without overshoot.
2. **Reduced Transparency (`prefers-reduced-transparency: reduce`, `[data-transparency="reduced"]`):** Fills go near-opaque (`92%–100%`) and `backdrop-filter` goes off. Safari doesn't support the query, so an app that runs on iPhone offers its own switch that sets the attribute.
3. **Increased Contrast (`prefers-contrast: more`):** Same solid fills, plus edges and muted ink stepped up until every surface has a defined border (`surface.no-increased-contrast`).
4. **Forced Colors (`@media (forced-colors: active)`):** Preserve explicit `1px–2px` `CanvasText` / `Highlight` borders on active indicators, toggles, and focus rings so state never depends on fills alone.

---

## 7. Gestures: Press, Track, Throw, Catch

A dragged surface feels alive when it moves from where it is, at the speed the finger gave it, toward where it was heading, and can be caught at any instant. Write each gesture once as a shared hook.

Use the app's own hook first, then the drawer in its headless library. Write a gesture only when neither covers it.

| Phase | Contract |
| --- | --- |
| **Press** | Feedback shows on pointer-down, within `100ms` (`motion.no-press-feedback`); the action commits on release. Sliding off cancels, sliding back re-arms. No debounce, timer or double-tap wait on a control that doesn't need one. |
| **Intent** | Follow every plausible gesture from the first move, then past `8px` lock one and cancel the rest. A recognizer that only reports a finished swipe throws away the tracking (`motion.swipe-event`). |
| **Track** | 1:1 with the finger from the exact point it grabbed, never snapping to the element's centre. `setPointerCapture` keeps the drag alive past the element's edge, `touch-action` leaves the browser only the other axis, and `pointercancel` settles it (`motion.drag-lost`). No transition runs on the surface while the finger is down (`.sheet-up[data-dragging]`). Keep the last `100ms` of samples for velocity. |
| **Edge** | Resist, never stop dead: `offset = 0.55·d·h / (h + 0.55·d)` for a pull of `d` past the limit of a surface `h` long. |
| **Throw** | Project where the finger was heading, rest at the nearest allowed point to that, and hand the spring the release velocity. Distance or speed alone misreads a drag the user flicked back. |
| **Catch** | A new touch takes over mid-flight from the on-screen position and speed, even while the surface is closing. Give 2D motion separate X and Y springs. |
| **Linked** | Scrim, parent scale and progress are computed from the dragged value, never animated beside it, so they stay in step when the finger turns back. |
| **Hold** | A hold-to-confirm fill is `linear`, because it shows time passing. Letting go early snaps back in `200ms`. |

```js
const project = (v, rate = 0.998) => ((v / 1000) * rate) / (1 - rate); // px/s in, px still to travel out
const rest = nearest(restPoints, y.get() + project(velocity));
animate(y, rest, { ...SPRINGS.GLIDE, velocity });
```

**Haptics and sound** mark a commit, a snap into place, success or an error, and nothing else. Fire them from the event that caused them, in the same frame as the visual, and never as the only signal. Safari has no `navigator.vibrate`, so an iPhone needs the native shell's haptics.
