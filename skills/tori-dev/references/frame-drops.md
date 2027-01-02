# Frame Drops

## Measure first

Measure with a script ([`browser.md`](../../tori-review/references/browser.md)): Chromium with `4×` CPU throttling. During the interaction, collect `long-animation-frame` entries and the gaps between frames, over three runs. Print the WebGL renderer first: on SwiftShader or llvmpipe the browser draws in software, so its frame times say nothing about the app. Frame gaps cannot see motion the compositor runs, so a clean trace proves nothing about a CSS transform: watch that one.

## Find the cause

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| Always stutters | A layout or paint property animates | Move to `transform`, `opacity` or `clip-path` |
| Only while loading or navigating | The main thread is busy | Run that motion in CSS or the Web Animations API |
| Worse as a list grows | A variable inherited by every row, or state set on each move | Write to the moving element |
| Only on phones | Large blur or glass | Shrink the blurred area; never animate the blur |
| Shifts `1px` at the ends | The element moves to its own layer mid-motion | Add `will-change` to that element, last |
| Hitches once at the start | It mounts or decodes as it opens | Mount or decode before the motion begins |

The rules behind each fix are in `<tori-design>/references/motion-and-physics.md` §5.
