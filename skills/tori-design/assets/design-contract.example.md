# Design contract

## Files
tokens: src/app.css
primitives: src/ui/primitives
icons: src/ui/Icon.tsx
theme-attribute: data-theme=light|dark

## Tokens
ground.void: --ground-void
ground.deep: --ground-deep
ground.base: --ground-base
ink.primary: --ink-primary
ink.soft: --ink-soft
ink.muted: --ink-muted
accent.primary: --accent-primary
accent.ink: --accent-ink
accent.soft: --accent-soft
accent.on: --primary-foreground
feedback.error: --feedback-error
feedback.ok: --ok
glass.fill: --glass-fill
glass.rim: --glass-rim
shadow.ambient: --shadow-ambient

## Colours
accent: --accent-primary
supporting.hearth: --hearth | the warm lamp in the wood, moment light
world: --sky-top, --sky-mid, --sky-low, --moon, --moonlight, --ridge, --far, --mid, --near, --floor, --moss, --path, --fog, --star, --bark, --leaf, --bloom, --snow, --mote
foreign.google: #4285f4 | provider mark on the sign-in button
foreign.github: #a371f7 | provider mark on the sign-in button

## Type
ladder: --t-title, --t-body, --t-label, --t-fine
fonts: --font-display, --font-sans

## Shape
radius: --r-card, --r-item, --r-control
corner: --corner

## Motion
durations: --arrive
easings: --ease-out-expo, --ease-arrive
springs: --spring-snap, --spring-glide

## Primitives
Button: src/ui/primitives/Button.tsx
Switch: src/ui/primitives/Switch.tsx
Tip: src/ui/primitives/Tooltip.tsx
Dialog: src/ui/primitives/Dialog.tsx
AlertDialog: src/ui/primitives/AlertDialog.tsx
DropdownMenu: src/ui/primitives/DropdownMenu.tsx
Select: src/ui/primitives/Select.tsx
Tabs: src/ui/primitives/Tabs.tsx

## Vocabulary
login: sign in
authorize: allow
grant: allow
oauth: say what happens, such as sign in
token: say what happens, never the mechanism

## Deviations
