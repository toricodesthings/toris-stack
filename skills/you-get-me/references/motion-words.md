# Motion Words

Use the term in the rewritten prompt. **In Tori** is where its rule lives.

| What people say | Term | In Tori | Not to be confused with |
| --- | --- | --- | --- |
| Grows out of the button | Origin-aware entrance | `.morph-surface`, motion §3B | A centered fade |
| The card becomes the page | Shared element transition | View transitions, motion §4 | A sliding push |
| One after another | Stagger | One page entrance only, motion §1 | Separate steps |
| Bouncy | Spring overshoot | Throws only, motion §2B | Rubber-banding |
| Pulls and snaps back | Rubber-banding | Edge, motion §7 | Spring overshoot |
| Flick it away | Momentum dismiss | Throw, motion §7 | A swipe event |
| Follows my finger | Direct manipulation | Track, motion §7 | A swipe-triggered animation |
| Slides as I scroll | Scroll-driven animation | `animation-timeline`, motion §5 | Parallax, landing pages only |
| Blends into the other | Crossfade or morph | Morph, motion §3B | Two stacked fades |
| Numbers rolling | Number ticker | One owner, motion §1 | A width change |
| Gray loading shapes | Skeleton | Flows §3 | A spinner |
| Keeps moving by itself | Ambient loop | Only while live, `motion.attention-loop` | A progress indicator |
| Feels heavy | Long duration or slow start | Frequency gate, motion §1 | Dropped frames |
| Feels laggy | Dropped frames or input delay | `tori-dev` `perf` | A slow curve |
| Jumps | Layout shift | Flows §3, `layout.cls` | A restart, `motion.restarts` |
| Pops in from nowhere | Missing entrance | Coverage, motion §1 | `scale(0)`, banned |
