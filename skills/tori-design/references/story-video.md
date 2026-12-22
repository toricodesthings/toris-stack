# Live Snapshot & Redline Story Video Tooling

Tori Design ships two standalone Node + Playwright utilities in [`../scripts/`](../scripts/) for visual auditing and shareable before/after transformation reels (adapted from *unslop* by [@heydamir](https://x.com/heydamir), CC BY 4.0):

## A. Capture Live Sites or Local HTML (`scripts/snapshot.mjs`)
When asked to audit or redesign a live URL or standalone HTML page without source access:
```bash
node <tori-design>/scripts/snapshot.mjs <url-or-file> redesign/original.html [--dark | --light] [--width 1440] [--height 810]
```
- Scrolls through the page to hydrate lazy images, inlines stylesheets and assets into `original.html`, and saves `original.live.png` so you inspect what humans see before editing. (Describe any JS-canvas animated backgrounds from the live screenshot in your audit.)

## B. Render a 10-Second Redline Morph Video (`scripts/story.mjs`)
When the user asks for a shareable transformation video (study [`./refs/story-dashboard-frames.webp`](./refs/story-dashboard-frames.webp) first):
1. **Single morphing document (`story.html`):** Copy the original screen as step 0 (`1440px` wide, `≥ 900px` tall; never size containers from `100vh`). Declare 3–5 visible passes in `<meta name="unslop-steps" content="Spacing, Atmosphere and icons, Type and copy, Details">` and crop tightly onto the highest-impact region via `<meta name="unslop-frame" content="0 0 960">`.
2. **Additive CSS steps (`.s1`, `.s2`, …):** Change CSS values on top of identical DOM structure so padding, gaps, Tori surfaces, squircle radii, and colors tween smoothly in a top-left-to-bottom-right wave:
   - Fade old gradient/glow layers via `opacity: 0` over solid/tinted Tori surfaces underneath.
   - Write capsule radii as explicit half-heights (`22px`), never `9999px`, so corner radii interpolate smoothly across frames.
   - Crossfade emoji-to-icon replacements by stacking both inside one fixed box; reserve `<span class="swap" data-at="3"><span class="from">Old</span><span class="to">New</span></span>` strictly for changed words (`≤ 8` swaps total). Use `data-out="2"` and space-reserved `data-in="4"` for removed/added badges or legends.
3. **Live redline annotations:** Add `data-gap="sidebar"` / `data-gap="main"` (`5–7` blocks = `4–6` measured gaps per stack), `data-radius` on `2–4` controls/cards, and optional `data-slop="Gradient text"` (`≤ 5` tags). Red callouts count live as geometry settles and turn crisp white once fixed.
4. **Preview & render** (presentation-only; ship clean production code without `.s*` classes):
   ```bash
   node <tori-design>/scripts/story.mjs story/story.html --play
   node <tori-design>/scripts/story.mjs story/story.html story.mp4 [--wide]
   ```
   *(Requires `playwright` and `ffmpeg`; pull sample frames to verify before delivering.)*
