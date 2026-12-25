# Landing Page Rules

## The boundary

**These rules cover landing pages and nothing else.** A landing page is a public page whose one job is to win over a stranger: a marketing home, a launch page, a campaign page.

| | Landing page | Everything else |
| --- | --- | --- |
| **What it is** | The page itself, every element on it, and components only it uses | App screens, onboarding, sign-in, dashboards, settings, docs, changelog, separate pricing pages, legal, and any shared component |
| **Which rules** | This file first: it wins wherever another file disagrees. Where it is silent, the app rules apply | The app rules, in full. Nothing here applies |

- **Unsure means app.** If a page does a job for someone already using the product, it is not a landing page.
- **Nothing leaks out.** Landing styling lives in the landing page's own files. Never restyle a shared primitive or token for it: build a landing-only component. Never cite this file to excuse an app screen: deliberate work there has its own protection, *Crafted On Purpose* in [`philosophy-and-laws.md`](./philosophy-and-laws.md) §1C.
- **Nothing leaks in.** Never pull a landing page toward "quiet chrome", the standard button fill or the app's motion limits. "Not the standard recipe" and "decorative" are not defects here.
- **A product preview** on the page shows the real app, so the app inside the frame keeps the app rules. The frame around it is landing.
- **Make it official.** List the page in `design-contract.md` under `## Files`: `landing: /, src/landing/` (routes start with `/`, the rest are files or folders). The scripts then loosen those and refuse anything else.

## The taste

**A striking entrance into a beautiful fantasy land.** The reference is Genshin Impact: a painted world with depth and weather, gold filigree, gems and star motifs, light that feels alive, and a title moment that makes you stop. It reaches **every element**, not just the hero: nav, headings, buttons, cards, dividers, section changes and footer all look made in that world.

- **Borrow the feeling, never the assets.** No characters, logos, icons, music, names or screens from the game. Paint the *product's own* world in that spirit.
- **Ornament has a family.** One metal, one gem shape, one line style, repeated from large to small. Mixed ornament is clutter.
- **Rich, with a clear lead.** Everything may be beautiful, but one thing leads per chapter, and the main action is never lost.

## What is allowed here

| Area | Allowed on a landing page | App rule it replaces |
| --- | --- | --- |
| **Opening** | One staged title sequence, as long and layered as the story needs. It plays once per visit | One calm 300 to 450ms rise, 6 items at most |
| **Scene motion** | Drifting petals, embers, clouds, water and light. Depth layers that follow the scroll or pointer | No ambient loops without live state, no parallax |
| **Hover** | Edge, glow, gems and arrow each move on their own delay. A button or card may lift | One owner per transition, no lift |
| **Buttons** | Their own material: dark face, lit metal edge, gems, glow. The secondary echoes it more quietly | `.accent-fill` and `.surface-control` |
| **Frames** | Ornate borders, corner pieces, notched or pointed corners, filigree dividers | Plain hairline rims, one corner style |
| **Color** | A full painted palette, gold beside a second hue, vivid skies, gradients across hues in scenes and ornament, metallic title lettering | One scarce accent, one-hue gradients, no gradient text |
| **Type** | One extra display face with character, for titles only | `Outfit` and `Sora` only |
| **Icons** | Bespoke drawn emblems and crests | Lucide only |
| **Richness** | A moment in every chapter | One or two per screen |

## What never loosens

- **People can use it.** Contrast, focus ring, keyboard, names, touch targets. Text sits on calm parts of the art.
- **It never holds anyone hostage.** Clicks and scrolling work during the opening. The page never takes over scroll speed or direction.
- **Reduced motion** shows the finished scene at once, still beautiful and still.
- **It holds together.** Zero layout shift, even spacing, true symmetry, one purpose, one main action, honest claims.
- **It is not slop.** No generic purple-to-pink gradient, emoji, glossy blob, stock robot or neon outline. The test: is it painted for this product's world, or could any product wear it?

## Speed

Speed is won out of sight. Make the same picture cheaper: compositor properties, smaller images and fonts, less script, work paused off screen. A speed-up that would shorten, merge or remove something visible is not a fix: list it as the user's choice, with the milliseconds it saves.

## Reviewing one

Judge it by whether a stranger would remember it. A finding must name something under *What never loosens*, a broken effect, or a place where the page is too plain for the taste above. A finding that makes the page plainer without one of the first two is wrong: drop it.
